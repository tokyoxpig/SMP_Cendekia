import "server-only";
import { db } from "@/lib/auth/dal";
import { getCourses, namesById } from "@/lib/data/queries";
import type { Course } from "@/lib/types";
import { finalizeExpiredAttempts } from "@/lib/data/quiz";
import { getWaliClasses, type HomeroomClass } from "@/lib/data/homeroom";
import { getUstadzClasses } from "@/lib/data/tahfiz";
import { todayWib } from "@/lib/format";

export type GradingItem = {
  kind: "tugas" | "kuis";
  id: string; // task id atau quiz id
  title: string;
  course: Course;
  pending: number;
  href: string;
};

// Antrean penilaian guru: tugas yang sudah dikumpulkan tetapi belum dinilai,
// dan kuis yang esainya belum dinilai (Dashboard di PRD)
export async function getTeacherQueue(teacherId: string) {
  // Kuis yang waktunya habis difinalkan dulu agar esainya ikut masuk antrean
  await finalizeExpiredAttempts();
  const courses = (await getCourses()).filter((c) => c.teacher_id === teacherId);
  const taIds = courses.map((c) => c.id);
  if (taIds.length === 0) return { courses, items: [] as GradingItem[], upcoming: [] as { id: string; title: string; due_at: string; course: Course }[] };

  const { tasks, quizzes, subs, attempts } = await db(async (tx) => {
    const [tasks, quizzes] = await Promise.all([
      tx.tasks.findMany({ where: { ta_id: { in: taIds } }, select: { id: true, ta_id: true, title: true, due_at: true } }),
      tx.quizzes.findMany({ where: { ta_id: { in: taIds } }, select: { id: true, ta_id: true, title: true } }),
    ]);
    const [subs, attempts] = await Promise.all([
      tx.submissions.findMany({ where: { task_id: { in: tasks.map((t) => t.id) }, graded_at: null }, select: { task_id: true, submitted_at: true, returned_at: true } }),
      tx.quiz_attempts.findMany({
            where: { quiz_id: { in: quizzes.map((q) => q.id) }, is_final: false, submitted_at: { not: null } },
            select: { quiz_id: true },
          }),
    ]);
    return { tasks, quizzes, subs, attempts };
  });

  const courseById = new Map(courses.map((c) => [c.id, c]));
  const items: GradingItem[] = [];
  for (const t of tasks ?? []) {
    // Yang dikembalikan untuk revisi dan belum dikirim ulang siswa tidak menunggu nilai
    const pending = (subs ?? []).filter((s) => s.task_id === t.id && !(s.returned_at && s.returned_at > s.submitted_at)).length;
    if (pending) items.push({ kind: "tugas", id: t.id, title: t.title, course: courseById.get(t.ta_id)!, pending, href: `/guru/kelas/${t.ta_id}/tugas/${t.id}` });
  }
  for (const q of quizzes ?? []) {
    const pending = (attempts ?? []).filter((a) => a.quiz_id === q.id).length;
    if (pending) items.push({ kind: "kuis", id: q.id, title: q.title, course: courseById.get(q.ta_id)!, pending, href: `/guru/kelas/${q.ta_id}/kuis/${q.id}/hasil` });
  }
  items.sort((a, b) => b.pending - a.pending);

  const now = Date.now();
  const upcoming = (tasks ?? [])
    .filter((t) => {
      const due = new Date(t.due_at).getTime();
      return due >= now && due <= now + 7 * 24 * 3600_000;
    })
    .sort((a, b) => a.due_at.localeCompare(b.due_at))
    .map((t) => ({ id: t.id, title: t.title, due_at: t.due_at, course: courseById.get(t.ta_id)! }));

  return { courses, items, upcoming };
}

export type ActivityStats = { done: number; pending: number };

// Info aktivitas di beranda kelas, seperti "18/30 mengumpulkan · 4 perlu dinilai".
// tugas: done = jumlah pengumpulan, pending = belum dinilai
// kuis:  done = siswa yang sudah mengirim, pending = esai belum dinilai
export async function getOutlineStats(taskIds: string[], quizIds: string[]) {
  const [subs, attempts] = await db((tx) =>
    Promise.all([
      tx.submissions.findMany({ where: { task_id: { in: taskIds } }, select: { task_id: true, graded_at: true } }),
      tx.quiz_attempts.findMany({ where: { quiz_id: { in: quizIds }, submitted_at: { not: null } }, select: { quiz_id: true, is_final: true } }),
    ]),
  );
  const tasks = new Map<string, ActivityStats>();
  for (const s of subs ?? []) {
    const cur = tasks.get(s.task_id) ?? { done: 0, pending: 0 };
    tasks.set(s.task_id, { done: cur.done + 1, pending: cur.pending + (s.graded_at ? 0 : 1) });
  }
  const quizzes = new Map<string, ActivityStats>();
  for (const a of attempts ?? []) {
    const cur = quizzes.get(a.quiz_id) ?? { done: 0, pending: 0 };
    quizzes.set(a.quiz_id, { done: cur.done + 1, pending: cur.pending + (a.is_final ? 0 : 1) });
  }
  return { tasks, quizzes };
}

export type CalendarEvent = { kind: "tugas" | "kuis"; id: string; title: string; at: string; course: Course };

// Antrean penilaian beserta waktu pengumpulan paling lama yang belum dinilai
export type GradingRow = GradingItem & { oldest: string | null; submitted: number };

// Antrean penilaian lengkap (opsional satu kelas-mapel): jumlah yang menunggu,
// jumlah pengumpulan, dan pengumpulan paling lama yang belum dinilai
export async function getGradingRows(teacherId: string, taId?: string) {
  const { courses, items } = await getTeacherQueue(teacherId);
  const list = taId ? items.filter((i) => i.course.id === taId) : items;
  const taskIds = list.filter((i) => i.kind === "tugas").map((i) => i.id);
  const quizIds = list.filter((i) => i.kind === "kuis").map((i) => i.id);
  const [subs, attempts] = await db((tx) =>
    Promise.all([
      tx.submissions.findMany({ where: { task_id: { in: taskIds } }, select: { task_id: true, submitted_at: true, graded_at: true } }),
      tx.quiz_attempts.findMany({
            where: { quiz_id: { in: quizIds }, submitted_at: { not: null } },
            select: { quiz_id: true, submitted_at: true, is_final: true },
          }),
    ]),
  );
  const rows: GradingRow[] = list
    .map((i) => {
      const mine = i.kind === "tugas" ? (subs ?? []).filter((s) => s.task_id === i.id) : [];
      const tries = i.kind === "kuis" ? (attempts ?? []).filter((a) => a.quiz_id === i.id) : [];
      const waiting = i.kind === "tugas" ? mine.filter((s) => !s.graded_at).map((s) => s.submitted_at) : tries.filter((a) => !a.is_final).map((a) => a.submitted_at as string);
      return { ...i, oldest: waiting.sort()[0] ?? null, submitted: i.kind === "tugas" ? mine.length : tries.length };
    })
    // Yang paling lama menunggu di atas
    .sort((a, b) => (a.oldest ?? "9999").localeCompare(b.oldest ?? "9999"));
  return { courses, rows };
}

// Aktivitas guru sendiri yang terbaru (seperti blok "Recent activity" EMAS):
// membuat/mengubah materi, tugas, kuis, minggu, dan menilai tugas
export type ActivityKind = "materi" | "tugas" | "kuis" | "minggu" | "nilai";
export type ActivityRow = { key: string; kind: ActivityKind; verb: string; title: string; detail: string | null; at: string; course: Course; href: string };

// Data beranda guru ala Dashboard EMAS: antrean penilaian, kalender bulan,
// aktivitas terakhir, dan kelas yang baru diakses
export async function getTeacherHome(teacherId: string, month: { start: Date; end: Date }) {
  const { courses, rows: grading } = await getGradingRows(teacherId);
  const taIds = courses.map((c) => c.id);
  const classIds = [...new Set(courses.map((c) => c.class.id))];
  if (!taIds.length) {
    return { courses, grading: [] as GradingRow[], calendar: [] as CalendarEvent[], activity: [] as ActivityRow[], recent: [] as Course[], students: new Map<string, number>() };
  }

  const courseById = new Map(courses.map((c) => [c.id, c]));
  // Aktivitas terakhir milik guru: isi kelas yang dibuat/diubah dan penilaian tugas
  const LIMIT = 8;
  const recentArgs = {
    where: { ta_id: { in: taIds } },
    select: { id: true, ta_id: true, title: true, created_at: true, updated_at: true },
    orderBy: { updated_at: "desc" as const },
    take: LIMIT,
  };
  const { tasks, monthTasks, monthQuizzes, members, visits, mats, tsks, qzs, secs, graded } = await db(async (tx) => {
    const [tasks, monthTasks, monthQuizzes, members, visits, mats, tsks, qzs, secs, graded] = await Promise.all([
      tx.tasks.findMany({ where: { ta_id: { in: taIds } }, select: { id: true, ta_id: true, title: true } }),
      tx.tasks.findMany({
        where: { ta_id: { in: taIds }, is_published: true, due_at: { gte: month.start, lt: month.end } },
        select: { id: true, ta_id: true, title: true, due_at: true },
      }),
      tx.quizzes.findMany({
        where: { ta_id: { in: taIds }, is_published: true, closes_at: { gte: month.start, lt: month.end } },
        select: { id: true, ta_id: true, title: true, closes_at: true },
      }),
      tx.class_students.findMany({ where: { class_id: { in: classIds } }, select: { class_id: true } }),
      tx.$queryRaw<{ ta_id: string }[]>`select ta_id::text from public.my_recent_courses(6)`,
      tx.materials.findMany(recentArgs),
      tx.tasks.findMany(recentArgs),
      tx.quizzes.findMany(recentArgs),
      tx.course_sections.findMany(recentArgs),
      tx.submissions.findMany({
        where: { graded_by: teacherId, graded_at: { not: null } },
        select: { id: true, task_id: true, student_id: true, graded_at: true },
        orderBy: { graded_at: "desc" },
        take: LIMIT,
      }),
    ]);
    return { tasks, monthTasks, monthQuizzes, members, visits, mats, tsks, qzs, secs, graded };
  });
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  type ContentRow = { id: string; ta_id: string; title: string; created_at: string; updated_at: string };
  const NOUN = { materi: "materi", tugas: "tugas", kuis: "kuis", minggu: "minggu" } as const;
  const content = (kind: "materi" | "tugas" | "kuis" | "minggu", list: ContentRow[] | null, path: (r: ContentRow) => string) =>
    (list ?? []).map((r) => {
      // Diubah bila tersimpan lagi lebih dari semenit setelah dibuat
      const edited = new Date(r.updated_at).getTime() - new Date(r.created_at).getTime() > 60_000;
      return {
        key: `${kind}-${r.id}`,
        kind,
        verb: `${edited ? "Mengubah" : kind === "materi" || kind === "minggu" ? "Menambahkan" : "Membuat"} ${NOUN[kind]}`,
        title: r.title,
        detail: null,
        at: edited ? r.updated_at : r.created_at,
        course: courseById.get(r.ta_id)!,
        href: path(r),
      };
    });
  const gradedRows = graded.filter((g) => taskById.has(g.task_id)) as { id: string; task_id: string; student_id: string; graded_at: string }[];
  const studentNames = await namesById(gradedRows.map((g) => g.student_id));
  const activity: ActivityRow[] = [
    ...content("materi", mats, (r) => `/guru/kelas/${r.ta_id}/materi/${r.id}`),
    ...content("tugas", tsks, (r) => `/guru/kelas/${r.ta_id}/tugas/${r.id}`),
    ...content("kuis", qzs, (r) => `/guru/kelas/${r.ta_id}/kuis/${r.id}`),
    ...content("minggu", secs, (r) => `/guru/kelas/${r.ta_id}/minggu#minggu-${r.id}`),
    ...gradedRows.flatMap((g) => {
      const t = taskById.get(g.task_id);
      if (!t) return [];
      return [{
        key: `nilai-${g.id}`,
        kind: "nilai" as const,
        verb: "Menilai tugas",
        title: t.title,
        detail: studentNames.get(g.student_id) ?? "Siswa",
        at: g.graded_at,
        course: courseById.get(t.ta_id)!,
        href: `/guru/kelas/${t.ta_id}/tugas/${t.id}`,
      }];
    }),
  ]
    .filter((a) => a.course)
    .sort((x, y) => y.at.localeCompare(x.at))
    .slice(0, LIMIT);

  const calendar: CalendarEvent[] = [
    ...monthTasks.map((t) => ({ kind: "tugas" as const, id: t.id, title: t.title, at: t.due_at, course: courseById.get(t.ta_id)! })),
    ...monthQuizzes.map((q) => ({ kind: "kuis" as const, id: q.id, title: q.title, at: q.closes_at as string, course: courseById.get(q.ta_id)! })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  const recent = visits.map((v) => courseById.get(v.ta_id)).filter((c): c is Course => Boolean(c));
  const students = new Map<string, number>();
  for (const m of members) students.set(m.class_id, (students.get(m.class_id) ?? 0) + 1);

  return { courses, grading, calendar, activity, recent, students };
}

// Blok tambahan beranda guru (US-27): tenggat terdekat, kuis yang sedang
// berlangsung, tanggal presensi terakhir per mapel, kartu wali kelas, dan
// kartu tahfiz (siswa yang belum ada setoran minggu ini).
export type Upcoming = { kind: "tugas" | "kuis"; id: string; title: string; at: string; course: Course; href: string };
export type TahfizCard = { classId: string; nama: string; missing: { id: string; full_name: string }[]; total: number };

export async function getTeacherDashboard(teacherId: string) {
  const courses = (await getCourses()).filter((c) => c.teacher_id === teacherId);
  const taIds = courses.map((c) => c.id);
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const now = new Date();
  const weekAhead = new Date(now.getTime() + 7 * 24 * 3600_000);
  const [wali, tahfizClasses] = await Promise.all([getWaliClasses(teacherId), getUstadzClasses(teacherId)]);

  // Minggu berjalan (Senin-Minggu) dalam WIB
  const today = todayWib();
  const dow = (new Date(`${today}T12:00:00+07:00`).getUTCDay() + 6) % 7;
  const weekStart = new Date(Date.parse(`${today}T00:00:00Z`) - dow * 86400_000).toISOString().slice(0, 10);

  const { tasks, quizzes, meetings, members, setoran } = await db(async (tx) => {
    const [tasks, quizzes, meetings, members, setoran] = await Promise.all([
      taIds.length
        ? tx.tasks.findMany({
            where: { ta_id: { in: taIds }, is_published: true, due_at: { gte: now, lte: weekAhead } },
            select: { id: true, ta_id: true, title: true, due_at: true },
          })
        : [],
      taIds.length
        ? tx.quizzes.findMany({
            where: { ta_id: { in: taIds }, is_published: true, closes_at: { gte: now } },
            select: { id: true, ta_id: true, title: true, opens_at: true, closes_at: true },
          })
        : [],
      taIds.length
        ? tx.meetings.groupBy({ by: ["ta_id"], where: { ta_id: { in: taIds } }, _max: { meeting_date: true } })
        : [],
      tahfizClasses.length
        ? tx.class_students.findMany({
            where: { class_id: { in: tahfizClasses.map((c) => c.id) }, profiles: { is_active: true, deleted_at: null } },
            select: { class_id: true, profiles: { select: { id: true, full_name: true } } },
          })
        : [],
      tahfizClasses.length
        ? tx.hafalan.findMany({
            where: { class_id: { in: tahfizClasses.map((c) => c.id) }, tanggal: { gte: new Date(`${weekStart}T00:00:00Z`) } },
            select: { class_id: true, student_id: true },
          })
        : [],
    ]);
    return { tasks, quizzes, meetings, members, setoran };
  });

  const upcoming: Upcoming[] = [
    ...tasks.map((t) => ({ kind: "tugas" as const, id: t.id, title: t.title, at: t.due_at, course: courseById.get(t.ta_id)!, href: `/guru/kelas/${t.ta_id}/tugas/${t.id}` })),
    ...quizzes
      .filter((q) => q.closes_at && q.closes_at <= weekAhead.toISOString())
      .map((q) => ({ kind: "kuis" as const, id: q.id, title: q.title, at: q.closes_at!, course: courseById.get(q.ta_id)!, href: `/guru/kelas/${q.ta_id}/kuis/${q.id}` })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  const running = quizzes
    .filter((q) => q.opens_at && q.opens_at <= now.toISOString())
    .map((q) => ({ id: q.id, title: q.title, closes_at: q.closes_at!, course: courseById.get(q.ta_id)!, href: `/guru/kelas/${q.ta_id}/kuis/${q.id}/hasil` }));

  const lastMeeting = new Map(meetings.map((m) => [m.ta_id, m._max.meeting_date as string | null]));
  const attendance = courses.map((c) => ({ course: c, last: lastMeeting.get(c.id) ?? null, href: `/guru/kelas/${c.id}/presensi` }));

  const done = new Set(setoran.map((h) => `${h.class_id}:${h.student_id}`));
  const tahfiz: TahfizCard[] = tahfizClasses.map((c) => {
    const students = members.filter((m) => m.class_id === c.id).map((m) => m.profiles);
    return {
      classId: c.id,
      nama: c.nama,
      total: students.length,
      missing: students.filter((st) => !done.has(`${c.id}:${st.id}`)).sort((a, b) => a.full_name.localeCompare(b.full_name, "id")),
    };
  });

  return { upcoming, running, attendance, wali: wali as HomeroomClass[], tahfiz };
}
