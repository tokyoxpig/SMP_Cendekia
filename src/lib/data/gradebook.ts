import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getClassRoster, getCourse, getRecapForCourse } from "@/lib/data/queries";

export type GradebookColumn = { id: string; kind: "tugas" | "kuis"; title: string; when: string | null };

// Buku nilai satu kelas-mapel: siswa x (tugas, kuis) + rekap berbobot
export async function getGradebook(taId: string) {
  const course = await getCourse(taId);
  const supabase = await createClient();
  const [roster, recap, { data: tasks }, { data: quizzes }] = await Promise.all([
    getClassRoster(course.class.id),
    getRecapForCourse(taId),
    supabase.from("tasks").select("id, title, due_at").eq("ta_id", taId).eq("is_published", true).order("due_at"),
    supabase.from("quizzes").select("id, title, closes_at, created_at").eq("ta_id", taId).eq("is_published", true).order("created_at"),
  ]);
  const taskIds = (tasks ?? []).map((t) => t.id);
  const quizIds = (quizzes ?? []).map((q) => q.id);
  const [{ data: subs }, { data: attempts }] = await Promise.all([
    taskIds.length
      ? supabase.from("submissions").select("task_id, student_id, score, graded_at, is_late").in("task_id", taskIds)
      : Promise.resolve({ data: [] as { task_id: string; student_id: string; score: number | null; graded_at: string | null; is_late: boolean }[] }),
    quizIds.length
      ? supabase.from("quiz_attempts").select("quiz_id, student_id, total_score, is_final, submitted_at").in("quiz_id", quizIds)
      : Promise.resolve({ data: [] as { quiz_id: string; student_id: string; total_score: number | null; is_final: boolean; submitted_at: string | null }[] }),
  ]);

  const columns: GradebookColumn[] = [
    ...(tasks ?? []).map((t) => ({ id: t.id, kind: "tugas" as const, title: t.title, when: t.due_at })),
    ...(quizzes ?? []).map((q) => ({ id: q.id, kind: "kuis" as const, title: q.title, when: q.closes_at })),
  ];

  type Cell = { value: number | null; state: "nilai" | "belum-dinilai" | "kosong" | "terlambat" };
  const cell = (studentId: string, col: GradebookColumn): Cell => {
    if (col.kind === "tugas") {
      const s = (subs ?? []).find((x) => x.task_id === col.id && x.student_id === studentId);
      if (!s) return { value: null, state: "kosong" };
      if (!s.graded_at) return { value: null, state: "belum-dinilai" };
      return { value: s.score, state: s.is_late ? "terlambat" : "nilai" };
    }
    const a = (attempts ?? []).find((x) => x.quiz_id === col.id && x.student_id === studentId);
    if (!a || !a.submitted_at) return { value: null, state: "kosong" };
    if (!a.is_final) return { value: null, state: "belum-dinilai" };
    return { value: a.total_score, state: "nilai" };
  };

  const recapByStudent = new Map(recap.map((r) => [r.student_id, r]));
  const rows = roster.map((s) => ({
    student: s,
    cells: columns.map((c) => cell(s.id, c)),
    recap: recapByStudent.get(s.id) ?? null,
  }));

  return { course, columns, rows };
}
