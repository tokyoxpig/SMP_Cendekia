import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCourses, namesById } from "@/lib/data/queries";
import type { Course } from "@/lib/types";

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
  const courses = (await getCourses()).filter((c) => c.teacher_id === teacherId);
  const taIds = courses.map((c) => c.id);
  if (taIds.length === 0) return { courses, items: [] as GradingItem[], upcoming: [] as { id: string; title: string; due_at: string; course: Course }[] };

  const supabase = await createClient();
  const [{ data: tasks }, { data: quizzes }] = await Promise.all([
    supabase.from("tasks").select("id, ta_id, title, due_at").in("ta_id", taIds),
    supabase.from("quizzes").select("id, ta_id, title").in("ta_id", taIds),
  ]);
  const taskIds = (tasks ?? []).map((t) => t.id);
  const quizIds = (quizzes ?? []).map((q) => q.id);
  const [{ data: subs }, { data: attempts }] = await Promise.all([
    taskIds.length
      ? supabase.from("submissions").select("task_id").in("task_id", taskIds).is("graded_at", null)
      : Promise.resolve({ data: [] as { task_id: string }[] }),
    quizIds.length
      ? supabase.from("quiz_attempts").select("quiz_id").in("quiz_id", quizIds).eq("is_final", false).not("submitted_at", "is", null)
      : Promise.resolve({ data: [] as { quiz_id: string }[] }),
  ]);

  const courseById = new Map(courses.map((c) => [c.id, c]));
  const items: GradingItem[] = [];
  for (const t of tasks ?? []) {
    const pending = (subs ?? []).filter((s) => s.task_id === t.id).length;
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
  const supabase = await createClient();
  const [{ data: subs }, { data: attempts }] = await Promise.all([
    taskIds.length
      ? supabase.from("submissions").select("task_id, graded_at").in("task_id", taskIds)
      : Promise.resolve({ data: [] as { task_id: string; graded_at: string | null }[] }),
    quizIds.length
      ? supabase.from("quiz_attempts").select("quiz_id, is_final").in("quiz_id", quizIds).not("submitted_at", "is", null)
      : Promise.resolve({ data: [] as { quiz_id: string; is_final: boolean }[] }),
  ]);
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
  const supabase = await createClient();
  const [{ data: subs }, { data: attempts }] = await Promise.all([
    taskIds.length
      ? supabase.from("submissions").select("task_id, submitted_at, graded_at").in("task_id", taskIds)
      : Promise.resolve({ data: [] as { task_id: string; submitted_at: string; graded_at: string | null }[] }),
    quizIds.length
      ? supabase.from("quiz_attempts").select("quiz_id, submitted_at, is_final").in("quiz_id", quizIds).not("submitted_at", "is", null)
      : Promise.resolve({ data: [] as { quiz_id: string; submitted_at: string; is_final: boolean }[] }),
  ]);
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

  const supabase = await createClient();
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const [{ data: tasks }, { data: monthTasks }, { data: monthQuizzes }, { data: members }, { data: visits }] = await Promise.all([
    supabase.from("tasks").select("id, ta_id, title").in("ta_id", taIds),
    supabase.from("tasks").select("id, ta_id, title, due_at").in("ta_id", taIds).eq("is_published", true).gte("due_at", month.start.toISOString()).lt("due_at", month.end.toISOString()),
    supabase.from("quizzes").select("id, ta_id, title, closes_at").in("ta_id", taIds).eq("is_published", true).gte("closes_at", month.start.toISOString()).lt("closes_at", month.end.toISOString()),
    supabase.from("class_students").select("class_id").in("class_id", classIds),
    supabase.rpc("my_recent_courses", { p_limit: 6 }),
  ]);
  const taskById = new Map((tasks ?? []).map((t) => [t.id, t]));

  // Aktivitas terakhir milik guru: isi kelas yang dibuat/diubah dan penilaian tugas
  const LIMIT = 8;
  const recentOf = (table: "materials" | "tasks" | "quizzes" | "course_sections") =>
    supabase.from(table).select("id, ta_id, title, created_at, updated_at").in("ta_id", taIds).order("updated_at", { ascending: false }).limit(LIMIT);
  const [mats, tsks, qzs, secs, { data: graded }] = await Promise.all([
    recentOf("materials"),
    recentOf("tasks"),
    recentOf("quizzes"),
    recentOf("course_sections"),
    taskById.size
      ? supabase.from("submissions").select("id, task_id, student_id, graded_at").eq("graded_by", teacherId).not("graded_at", "is", null).order("graded_at", { ascending: false }).limit(LIMIT)
      : Promise.resolve({ data: [] as { id: string; task_id: string; student_id: string; graded_at: string }[] }),
  ]);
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
  const gradedRows = graded ?? [];
  const studentNames = await namesById(gradedRows.map((g) => g.student_id));
  const activity: ActivityRow[] = [
    ...content("materi", mats.data as ContentRow[] | null, (r) => `/guru/kelas/${r.ta_id}/materi/${r.id}`),
    ...content("tugas", tsks.data as ContentRow[] | null, (r) => `/guru/kelas/${r.ta_id}/tugas/${r.id}`),
    ...content("kuis", qzs.data as ContentRow[] | null, (r) => `/guru/kelas/${r.ta_id}/kuis/${r.id}`),
    ...content("minggu", secs.data as ContentRow[] | null, (r) => `/guru/kelas/${r.ta_id}/minggu#minggu-${r.id}`),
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
    ...(monthTasks ?? []).map((t) => ({ kind: "tugas" as const, id: t.id, title: t.title, at: t.due_at, course: courseById.get(t.ta_id)! })),
    ...(monthQuizzes ?? []).map((q) => ({ kind: "kuis" as const, id: q.id, title: q.title, at: q.closes_at as string, course: courseById.get(q.ta_id)! })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  const recent = ((visits ?? []) as { ta_id: string }[]).map((v) => courseById.get(v.ta_id)).filter((c): c is Course => Boolean(c));
  const students = new Map<string, number>();
  for (const m of members ?? []) students.set(m.class_id, (students.get(m.class_id) ?? 0) + 1);

  return { courses, grading, calendar, activity, recent, students };
}
