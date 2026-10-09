import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCourses, getRecapForStudent, getStudentClass } from "@/lib/data/queries";
import type { AttendanceStatus, Course, Quiz, Submission, Task } from "@/lib/types";

// Dipakai bersama oleh halaman Siswa dan Orang Tua. RLS memastikan
// siswa hanya mendapat datanya sendiri dan orang tua hanya data anaknya.

export const getStudentCourses = cache(async (studentId: string): Promise<Course[]> => {
  const kelas = await getStudentClass(studentId);
  if (!kelas) return [];
  return (await getCourses()).filter((c) => c.class.id === kelas.id);
});

export type TaskStatus = "belum" | "terlewat" | "dikumpulkan" | "dinilai";
export type TaskItem = Task & { course: Course; submission: Submission | null; status: TaskStatus };

export const getStudentTasks = cache(async (studentId: string): Promise<TaskItem[]> => {
  const courses = await getStudentCourses(studentId);
  if (!courses.length) return [];
  const supabase = await createClient();
  const { data: tasks } = await supabase
    .from("tasks")
    .select("*")
    .in("ta_id", courses.map((c) => c.id))
    .eq("is_published", true)
    .order("due_at");
  const list = (tasks ?? []) as Task[];
  const { data: subs } = list.length
    ? await supabase.from("submissions").select("*").eq("student_id", studentId).in("task_id", list.map((t) => t.id))
    : { data: [] };
  const subByTask = new Map(((subs ?? []) as Submission[]).map((s) => [s.task_id, s]));
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const now = Date.now();
  return list.map((t) => {
    const submission = subByTask.get(t.id) ?? null;
    const status: TaskStatus = submission
      ? submission.graded_at
        ? "dinilai"
        : "dikumpulkan"
      : new Date(t.due_at).getTime() < now
        ? "terlewat"
        : "belum";
    return { ...t, course: courseById.get(t.ta_id)!, submission, status };
  });
});

export type QuizStatus = "tersedia" | "dijadwalkan" | "berlangsung" | "selesai" | "menunggu-nilai" | "ditutup";
export type QuizItem = Quiz & {
  course: Course;
  status: QuizStatus;
  score: number | null;
  questionCount?: number;
};

export const getStudentQuizzes = cache(async (studentId: string): Promise<QuizItem[]> => {
  const courses = await getStudentCourses(studentId);
  if (!courses.length) return [];
  const supabase = await createClient();
  const { data: quizzes } = await supabase
    .from("quizzes")
    .select("*")
    .in("ta_id", courses.map((c) => c.id))
    .eq("is_published", true)
    .order("created_at", { ascending: false });
  const list = (quizzes ?? []) as Quiz[];
  const { data: attempts } = list.length
    ? await supabase
        .from("quiz_attempts")
        .select("quiz_id, submitted_at, deadline_at, total_score, is_final")
        .eq("student_id", studentId)
        .in("quiz_id", list.map((q) => q.id))
    : { data: [] };
  type A = { quiz_id: string; submitted_at: string | null; deadline_at: string; total_score: number | null; is_final: boolean };
  const byQuiz = new Map(((attempts ?? []) as A[]).map((a) => [a.quiz_id, a]));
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
    return { ...q, course: courseById.get(q.ta_id)!, status, score: a?.is_final ? a.total_score : null };
  });
});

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
    tasks: tasks.filter((t) => t.ta_id === c.id && t.status === "dinilai"),
    quizzes: quizzes.filter((q) => q.ta_id === c.id && q.status === "selesai"),
  }));
  const recent = [
    ...tasks
      .filter((t) => t.status === "dinilai")
      .map((t) => ({ kind: "tugas" as const, id: t.id, title: t.title, course: t.course, score: t.submission?.score ?? null, at: t.submission?.graded_at ?? t.due_at })),
    ...quizzes
      .filter((q) => q.status === "selesai")
      .map((q) => ({ kind: "kuis" as const, id: q.id, title: q.title, course: q.course, score: q.score, at: q.closes_at ?? q.created_at })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return { perCourse, recent };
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
  const supabase = await createClient();
  const { data } = await supabase
    .from("attendance")
    .select("meeting_id, status, note, meeting:meetings!inner(number, meeting_date, topic, ta_id)")
    .eq("student_id", studentId)
    .in("meeting.ta_id", courses.map((c) => c.id));
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const rows = ((data ?? []) as unknown as AttendanceRow[])
    .map((r) => ({ ...r, course: courseById.get(r.meeting.ta_id)! }))
    .sort((a, b) => b.meeting.meeting_date.localeCompare(a.meeting.meeting_date) || b.meeting.number - a.meeting.number);
  return { courses, rows };
}
