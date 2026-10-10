import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Course, CourseSection, Person, Recap } from "@/lib/types";

// Semua fungsi di sini memakai sesi pengguna yang login,
// jadi hasilnya sudah dibatasi RLS sesuai perannya.

const COURSE_SELECT =
  "id, bobot_tugas, teacher_id, class:classes!inner(id, nama, tingkat), subject:subjects!inner(id, kode, nama, color)";

function sortCourses(courses: Course[]) {
  return courses.sort(
    (a, b) => a.class.nama.localeCompare(b.class.nama, "id") || a.subject.nama.localeCompare(b.subject.nama, "id"),
  );
}

export async function namesById(ids: string[]) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return new Map<string, string>();
  const supabase = await createClient();
  const { data } = await supabase.from("people").select("id, full_name").in("id", unique);
  return new Map((data ?? []).map((p: { id: string; full_name: string }) => [p.id, p.full_name]));
}

// Kelas-mapel yang terlihat oleh pengguna (guru: yang diampu, siswa: yang diikuti,
// admin: semua) pada semester aktif
export const getCourses = cache(async (): Promise<Course[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("teaching_assignments").select(COURSE_SELECT).is("deleted_at", null);
  const courses = (data ?? []) as unknown as Course[];
  const names = await namesById(courses.map((c) => c.teacher_id));
  return sortCourses(courses.map((c) => ({ ...c, teacherName: names.get(c.teacher_id) })));
});

export const getCourse = cache(async (taId: string): Promise<Course> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("teaching_assignments")
    .select(COURSE_SELECT)
    .eq("id", taId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!data) notFound();
  const course = data as unknown as Course;
  const names = await namesById([course.teacher_id]);
  return { ...course, teacherName: names.get(course.teacher_id) };
});

// Outline per minggu: minggu-minggu beserta materi, tugas, dan kuisnya.
// RLS menyaring yang masih draf untuk siswa; guru pengampu melihat semuanya.
export type OutlineMaterial = { id: string; title: string; body: string | null; section_id: string | null; is_published: boolean; file_name: string | null; link_url: string | null; created_at: string };
export type OutlineTask = { id: string; title: string; section_id: string | null; is_published: boolean; due_at: string };
export type OutlineQuiz = { id: string; title: string; section_id: string | null; is_published: boolean; duration_minutes: number; closes_at: string | null };

export const getCourseOutline = cache(async (taId: string) => {
  const supabase = await createClient();
  const [sections, materials, tasks, quizzes] = await Promise.all([
    supabase.from("course_sections").select("id, ta_id, position, title, description, is_published").eq("ta_id", taId).order("position").order("created_at"),
    supabase.from("materials").select("id, title, body, section_id, is_published, file_name, link_url, created_at").eq("ta_id", taId).order("created_at"),
    supabase.from("tasks").select("id, title, section_id, is_published, due_at").eq("ta_id", taId).order("due_at"),
    supabase.from("quizzes").select("id, title, section_id, is_published, duration_minutes, closes_at").eq("ta_id", taId).order("created_at"),
  ]);
  return {
    sections: (sections.data ?? []) as CourseSection[],
    materials: (materials.data ?? []) as OutlineMaterial[],
    tasks: (tasks.data ?? []) as OutlineTask[],
    quizzes: (quizzes.data ?? []) as OutlineQuiz[],
  };
});

export type Participant = { id: string; full_name: string; role: string; last_seen_at: string | null };

// Catat bahwa guru/siswa membuka kelas-mapel ini (untuk "akses terakhir")
export async function touchCourse(taId: string) {
  const supabase = await createClient();
  await supabase.rpc("touch_course", { p_ta: taId });
}

// Peserta kelas-mapel (guru + siswa) lewat RPC: nama, peran, akses terakhir
export const getCourseParticipants = cache(async (taId: string) => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("course_participants", { p_ta: taId });
  const rows = (data ?? []) as Participant[];
  const byName = (a: { full_name: string }, b: { full_name: string }) => a.full_name.localeCompare(b.full_name, "id");
  return {
    teachers: rows.filter((r) => r.role === "guru").sort(byName),
    students: rows.filter((r) => r.role === "siswa").sort(byName),
  };
});

// Pilihan minggu untuk formulir materi/tugas/kuis
export const getSectionOptions = cache(async (taId: string) => {
  const supabase = await createClient();
  const { data } = await supabase.from("course_sections").select("id, title").eq("ta_id", taId).order("position").order("created_at");
  return (data ?? []) as { id: string; title: string }[];
});

// Daftar siswa di kelas (untuk guru pengampu / admin)
export const getClassRoster = cache(async (classId: string): Promise<Person[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("class_students")
    .select("student:profiles!inner(id, full_name, nomor_induk, is_active, deleted_at)")
    .eq("class_id", classId);
  type Row = { student: Person & { is_active: boolean; deleted_at: string | null } };
  return ((data ?? []) as unknown as Row[])
    .map((r) => r.student)
    .filter((s) => s.is_active && !s.deleted_at)
    .map(({ id, full_name, nomor_induk }) => ({ id, full_name, nomor_induk }))
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "id"));
});

export const getActiveSemester = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("semesters")
    .select("id, tahun_ajaran, periode, starts_on")
    .eq("is_active", true)
    .maybeSingle();
  return data as { id: string; tahun_ajaran: string; periode: string; starts_on: string | null } | null;
});

// Kelas siswa pada semester aktif
export const getStudentClass = cache(async (studentId: string) => {
  const semester = await getActiveSemester();
  if (!semester) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("class_students")
    .select("class:classes!inner(id, nama, tingkat, semester_id)")
    .eq("student_id", studentId)
    .eq("class.semester_id", semester.id)
    .maybeSingle();
  return (data as unknown as { class: { id: string; nama: string; tingkat: number } } | null)?.class ?? null;
});

export async function getRecapForStudent(studentId: string): Promise<Recap[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("v_rekap_nilai").select("*").eq("student_id", studentId);
  return (data ?? []) as Recap[];
}

export async function getRecapForCourse(taId: string): Promise<Recap[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("v_rekap_nilai").select("*").eq("ta_id", taId);
  return (data ?? []) as Recap[];
}

// URL sementara untuk mengunduh berkas privat
export async function signedUrl(bucket: "materi" | "tugas", path: string | null | undefined, fileName?: string | null) {
  if (!path) return null;
  const supabase = await createClient();
  const { data } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, 60 * 30, fileName ? { download: fileName } : undefined);
  return data?.signedUrl ?? null;
}
