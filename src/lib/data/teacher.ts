import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCourses } from "@/lib/data/queries";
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
