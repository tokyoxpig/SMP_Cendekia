import "server-only";
import { cache } from "react";
import { db } from "@/lib/auth/dal";
import { getActiveSemester, getCourses, getRecapForStudent, getStudentClass } from "@/lib/data/queries";
import { finalizeExpiredAttempts } from "@/lib/data/quiz";
import { awaitingRevision, type AttendanceStatus, type Course, type Quiz, type Submission, type Task } from "@/lib/types";

// Data halaman Siswa. RLS memastikan siswa hanya mendapat datanya sendiri.

export const getStudentCourses = cache(async (studentId: string): Promise<Course[]> => {
  const kelas = await getStudentClass(studentId);
  if (!kelas) return [];
  return (await getCourses()).filter((c) => c.class.id === kelas.id);
});

// Status tugas bagi siswa. "dinilai" hanya bila nilainya sudah ditampilkan guru;
// yang sudah dinilai tetapi masih tersembunyi tetap "dikumpulkan" (dan terkunci).
export type TaskStatus = "belum-dibuka" | "belum" | "terlewat" | "dikumpulkan" | "revisi" | "dinilai" | "dibebaskan";
export type TaskItem = Task & { course: Course; submission: Submission | null; status: TaskStatus; exempt: boolean };

export const getStudentTasks = cache(async (studentId: string): Promise<TaskItem[]> => {
  const courses = await getStudentCourses(studentId);
  if (!courses.length) return [];
  const { list, subs, exempt } = await db(async (tx) => {
    const list = await tx.tasks.findMany({
      where: { ta_id: { in: courses.map((c) => c.id) }, is_published: true },
      orderBy: { due_at: "asc" },
    });
    const ids = list.map((t) => t.id);
    // Siswa membaca pengumpulannya lewat view: nilai tersembunyi sudah dikosongkan database
    const subs = ids.length ? await tx.$queryRaw<Submission[]>`select * from public.v_pengumpulan_siswa where task_id = any(${ids}::uuid[])` : [];
    const exempt = ids.length ? await tx.task_exemptions.findMany({ where: { student_id: studentId, task_id: { in: ids } }, select: { task_id: true } }) : [];
    return { list, subs, exempt };
  });
  const subByTask = new Map(subs.map((s) => [s.task_id, s]));
  const exemptIds = new Set(exempt.map((e) => e.task_id));
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const now = Date.now();
  return (list as unknown as Task[]).map((t) => {
    const submission = subByTask.get(t.id) ?? null;
    let status: TaskStatus;
    if (exemptIds.has(t.id)) status = "dibebaskan";
    else if (submission) status = submission.graded_at ? "dinilai" : awaitingRevision(submission) ? "revisi" : "dikumpulkan";
    else if (new Date(t.opens_at).getTime() > now) status = "belum-dibuka";
    else status = new Date(t.due_at).getTime() < now ? "terlewat" : "belum";
    return { ...t, course: courseById.get(t.ta_id)!, submission, status, exempt: exemptIds.has(t.id) };
  });
});

// Siswa masih bisa mengirim atau mengganti jawaban tugas ini (aturan yang sama
// diperiksa ulang oleh submit_task di database)
export function canSubmitTask(task: TaskItem, now = Date.now()) {
  if (task.exempt || new Date(task.opens_at).getTime() > now) return false;
  const sub = task.submission;
  if (sub?.dinilai) return false;
  if (sub && awaitingRevision(sub)) return true;
  return task.allow_late || new Date(task.due_at).getTime() >= now;
}

export type QuizStatus = "tersedia" | "dijadwalkan" | "berlangsung" | "selesai" | "menunggu-nilai" | "ditutup";
export type QuizItem = Quiz & {
  course: Course;
  status: QuizStatus;
  score: number | null;
  submittedAt: string | null; // waktu siswa mengirim kuis (untuk grafik per minggu)
  questionCount?: number;
};

export const getStudentQuizzes = cache(async (studentId: string): Promise<QuizItem[]> => {
  const courses = await getStudentCourses(studentId);
  if (!courses.length) return [];
  // Percobaan yang waktunya habis difinalkan dulu walau halaman kuis sudah ditutup (US-09)
  await finalizeExpiredAttempts();
  const { quizzes, attempts } = await db(async (tx) => {
    const quizzes = await tx.quizzes.findMany({
      where: { ta_id: { in: courses.map((c) => c.id) }, is_published: true },
      orderBy: { created_at: "desc" },
    });
    // Lewat view: nilai kuis yang disembunyikan guru sudah dikosongkan database
    const attempts = quizzes.length
      ? await tx.$queryRaw<{ quiz_id: string; submitted_at: string | null; deadline_at: string; total_score: number | null; is_final: boolean }[]>`
          select quiz_id, submitted_at, deadline_at, total_score, is_final from public.v_percobaan_siswa
          where quiz_id = any(${quizzes.map((q) => q.id)}::uuid[])`
      : [];
    return { quizzes, attempts };
  });
  const list = quizzes as Quiz[];
  const byQuiz = new Map(attempts.map((a) => [a.quiz_id, a]));
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const now = Date.now();
  return list.map((q) => {
    const a = byQuiz.get(q.id);
    let status: QuizStatus;
    if (a) {
      if (!a.submitted_at && new Date(a.deadline_at).getTime() > now) status = "berlangsung";
      else if (a.is_final) status = "selesai";
      else status = "menunggu-nilai";
    } else if (q.closes_at && new Date(q.closes_at).getTime() <= now) status = "ditutup";
    else if (q.opens_at && new Date(q.opens_at).getTime() > now) status = "dijadwalkan";
    else status = "tersedia";
    return { ...q, course: courseById.get(q.ta_id)!, status, score: a?.is_final ? a.total_score : null, submittedAt: a?.submitted_at ?? null };
  });
});

// Kemajuan per mapel: tugas yang sudah dikumpulkan + kuis yang sudah dikerjakan
export function courseProgress(taId: string, tasks: TaskItem[], quizzes: QuizItem[]) {
  const t = tasks.filter((x) => x.ta_id === taId);
  const q = quizzes.filter((x) => x.ta_id === taId);
  const done =
    t.filter((x) => x.status === "dikumpulkan" || x.status === "dinilai").length +
    q.filter((x) => x.status === "selesai" || x.status === "menunggu-nilai").length;
  return { done, total: t.length + q.length, pendingTasks: t.filter((x) => x.status === "belum").length };
}

export async function getStudentGrades(studentId: string) {
  const [courses, recap, tasks, quizzes] = await Promise.all([
    getStudentCourses(studentId),
    getRecapForStudent(studentId),
    getStudentTasks(studentId),
    getStudentQuizzes(studentId),
  ]);
  const recapByTa = new Map(recap.map((r) => [r.ta_id, r]));
  const perCourse = courses.map((c) => ({
    course: c,
    recap: recapByTa.get(c.id) ?? null,
    // Ikut ditampilkan: yang terlewat tanpa dikumpulkan/dikerjakan, karena rekap menghitungnya 0
    // Tugas bernilai tersembunyi tidak ikut, sama seperti rekap dari database (R-18)
    tasks: tasks.filter((t) => t.ta_id === c.id && (t.status === "dinilai" || (t.status === "terlewat" && t.nilai_tampil))),
    quizzes: quizzes.filter((q) => q.ta_id === c.id && q.nilai_tampil && (q.status === "selesai" || q.status === "ditutup")),
  }));
  const recent = [
    ...tasks
      .filter((t) => t.status === "dinilai")
      .map((t) => ({ kind: "tugas" as const, id: t.id, title: t.title, course: t.course, score: t.submission?.score ?? null, at: t.submission?.graded_at ?? t.due_at })),
    ...quizzes
      .filter((q) => q.status === "selesai" && q.nilai_tampil)
      .map((q) => ({ kind: "kuis" as const, id: q.id, title: q.title, course: q.course, score: q.score, at: q.closes_at ?? q.created_at })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return { perCourse, recent };
}

// Data grafik halaman Nilai: rata-rata tugas & kuis per minggu semester,
// dan rata-rata per mapel. Aturan sama dengan rekap: yang terlewat dihitung 0.
export type WeekPoint = { week: number; tugas: number | null; kuis: number | null; tugasN: number; kuisN: number };
export type TrendSeries = { key: string; label: string; weeks: WeekPoint[] };
export type SubjectScore = { name: string; kode: string; rata: number | null; tugas: number | null; kuis: number | null };

const WEEK = 7 * 24 * 3600_000;

export async function getGradeCharts(studentId: string) {
  const [{ perCourse }, semester] = await Promise.all([getStudentGrades(studentId), getActiveSemester()]);

  const points: { kode: string; kind: "tugas" | "kuis"; at: string; score: number }[] = [];
  for (const c of perCourse) {
    const kode = c.course.subject.kode;
    for (const t of c.tasks) points.push({ kode, kind: "tugas", at: t.due_at, score: t.status === "terlewat" ? 0 : Number(t.submission?.score ?? 0) });
    for (const q of c.quizzes) {
      const at = q.submittedAt ?? q.closes_at ?? q.created_at;
      points.push({ kode, kind: "kuis", at, score: q.status === "ditutup" ? 0 : Number(q.score ?? 0) });
    }
  }

  // Minggu ke-1 = minggu awal semester (atau minggu data pertama bila tanggal semester kosong)
  const times = points.map((p) => new Date(p.at).getTime());
  const start = semester?.starts_on ? new Date(`${semester.starts_on}T00:00:00+07:00`).getTime() : times.length ? Math.min(...times) : Date.now();
  const weekOf = (t: number) => Math.max(1, Math.floor((t - start) / WEEK) + 1);

  // Rentang minggu sama untuk semua pilihan filter agar sumbu X tidak berubah-ubah
  const allWeeks = points.map((p) => weekOf(new Date(p.at).getTime()));
  const first = allWeeks.length ? Math.min(...allWeeks) : 1;
  const last = allWeeks.length ? Math.max(...allWeeks, weekOf(Date.now())) : 0;
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
  const weekly = (subset: typeof points): WeekPoint[] => {
    const byWeek = new Map<number, { tugas: number[]; kuis: number[] }>();
    for (const p of subset) {
      const w = weekOf(new Date(p.at).getTime());
      const bucket = byWeek.get(w) ?? { tugas: [], kuis: [] };
      bucket[p.kind].push(p.score);
      byWeek.set(w, bucket);
    }
    const out: WeekPoint[] = [];
    for (let w = first; w <= last; w++) {
      const b = byWeek.get(w);
      out.push({ week: w, tugas: avg(b?.tugas ?? []), kuis: avg(b?.kuis ?? []), tugasN: b?.tugas.length ?? 0, kuisN: b?.kuis.length ?? 0 });
    }
    return out;
  };
  // Pilihan filter grafik garis: semua mapel, lalu tiap mapel
  const trends: TrendSeries[] = points.length
    ? [
        { key: "semua", label: "Semua mata pelajaran", weeks: weekly(points) },
        ...perCourse.map((c) => ({
          key: c.course.subject.kode,
          label: c.course.subject.nama,
          weeks: weekly(points.filter((p) => p.kode === c.course.subject.kode)),
        })),
      ]
    : [];

  const subjects: SubjectScore[] = perCourse.map(({ course, recap }) => ({
    name: course.subject.nama,
    kode: course.subject.kode,
    rata: recap?.rata_rata === null || recap?.rata_rata === undefined ? null : Number(recap.rata_rata),
    tugas: recap?.nilai_tugas === null || recap?.nilai_tugas === undefined ? null : Number(recap.nilai_tugas),
    kuis: recap?.nilai_kuis === null || recap?.nilai_kuis === undefined ? null : Number(recap.nilai_kuis),
  }));

  return { trends, subjects };
}

export type AttendanceRow = {
  meeting_id: string;
  status: AttendanceStatus;
  note: string | null;
  meeting: { number: number; meeting_date: string; topic: string | null; ta_id: string };
};

export async function getStudentAttendance(studentId: string) {
  const courses = await getStudentCourses(studentId);
  if (!courses.length) return { courses, rows: [] as (AttendanceRow & { course: Course })[] };
  const data = await db((tx) =>
    tx.attendance.findMany({
      where: { student_id: studentId, meetings: { ta_id: { in: courses.map((c) => c.id) } } },
      select: { meeting_id: true, status: true, note: true, meetings: { select: { number: true, meeting_date: true, topic: true, ta_id: true } } },
    }),
  );
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const rows = data
    .map(({ meetings, ...r }) => ({ ...r, meeting: meetings, course: courseById.get(meetings.ta_id)! }))
    .sort((a, b) => b.meeting.meeting_date.localeCompare(a.meeting.meeting_date) || b.meeting.number - a.meeting.number);
  return { courses, rows };
}
