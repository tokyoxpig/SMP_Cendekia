import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Course, Person, Recap } from "@/lib/types";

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
// ortu: milik anak, admin: semua) pada semester aktif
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
    .select("id, tahun_ajaran, periode")
    .eq("is_active", true)
    .maybeSingle();
  return data as { id: string; tahun_ajaran: string; periode: string } | null;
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

// Anak-anak yang tertaut dengan akun orang tua
export const getChildren = cache(async (parentId: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("parent_students")
    .select("hubungan, student:profiles!parent_students_student_id_fkey(id, full_name, is_active, deleted_at)")
    .eq("parent_id", parentId);
  type Row = { hubungan: string; student: { id: string; full_name: string; is_active: boolean; deleted_at: string | null } };
  return ((data ?? []) as unknown as Row[])
    .filter((r) => r.student && r.student.is_active && !r.student.deleted_at)
    .map((r) => ({ id: r.student.id, full_name: r.student.full_name, hubungan: r.hubungan }))
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "id"));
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
