import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { db } from "@/lib/auth/dal";
import { Prisma } from "@/lib/db";
import type { Course, CourseSection, Person, Recap } from "@/lib/types";

// Semua fungsi di sini memakai sesi pengguna yang login (db()),
// jadi hasilnya sudah dibatasi RLS sesuai perannya.

// Kelas dan mapel ikut dibaca; filter relasi memastikan baris yang kelas atau
// mapelnya tersembunyi RLS ikut tersaring (setara !inner di PostgREST).
const COURSE_QUERY = {
  where: { deleted_at: null, classes: {}, subjects: {} },
  select: {
    id: true,
    teacher_id: true,
    classes: { select: { id: true, nama: true, tingkat: true } },
    subjects: { select: { id: true, kode: true, nama: true, color: true } },
  },
} as const;

type CourseRow = {
  id: string;
  teacher_id: string;
  classes: Course["class"];
  subjects: { id: string; kode: string; nama: string; color: string };
};

const toCourse = (r: CourseRow, names: Map<string, string>): Course => ({
  id: r.id,
  teacher_id: r.teacher_id,
  class: r.classes,
  subject: r.subjects as Course["subject"],
  teacherName: names.get(r.teacher_id),
});

function sortCourses(courses: Course[]) {
  return courses.sort(
    (a, b) => a.class.nama.localeCompare(b.class.nama, "id") || a.subject.nama.localeCompare(b.subject.nama, "id"),
  );
}

export async function namesById(ids: string[]) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return new Map<string, string>();
  const rows = await db((tx) => tx.$queryRaw<{ id: string; full_name: string }[]>`select id::text, full_name from public.people where id = any(${unique}::uuid[])`);
  return new Map(rows.map((p) => [p.id, p.full_name]));
}

// Kelas-mapel yang terlihat oleh pengguna (guru: yang diampu, siswa: yang diikuti,
// admin: semua) pada semester aktif
export const getCourses = cache(async (): Promise<Course[]> => {
  const rows = await db((tx) => tx.teaching_assignments.findMany(COURSE_QUERY));
  const names = await namesById(rows.map((c) => c.teacher_id));
  return sortCourses(rows.map((r) => toCourse(r, names)));
});

export const getCourse = cache(async (taId: string): Promise<Course> => {
  const [row] = await db((tx) => tx.teaching_assignments.findMany({ ...COURSE_QUERY, where: { ...COURSE_QUERY.where, id: taId } }));
  if (!row) notFound();
  const names = await namesById([row.teacher_id]);
  return toCourse(row, names);
});

// Outline per minggu: minggu-minggu beserta materi, tugas, dan kuisnya.
// RLS menyaring yang masih draf untuk siswa; guru pengampu melihat semuanya.
export type OutlineMaterial = { id: string; title: string; body: string | null; section_id: string | null; is_published: boolean; file_name: string | null; link_url: string | null; created_at: string };
export type OutlineTask = { id: string; title: string; section_id: string | null; is_published: boolean; due_at: string };
export type OutlineQuiz = { id: string; title: string; section_id: string | null; is_published: boolean; duration_minutes: number; closes_at: string | null };

export const getCourseOutline = cache(async (taId: string) => {
  const [sections, materials, tasks, quizzes] = await db((tx) =>
    Promise.all([
      tx.course_sections.findMany({
        where: { ta_id: taId },
        select: { id: true, ta_id: true, position: true, title: true, description: true, is_published: true },
        orderBy: [{ position: "asc" }, { created_at: "asc" }],
      }),
      tx.materials.findMany({
        where: { ta_id: taId },
        select: { id: true, title: true, body: true, section_id: true, is_published: true, file_name: true, link_url: true, created_at: true },
        orderBy: { created_at: "asc" },
      }),
      tx.tasks.findMany({
        where: { ta_id: taId },
        select: { id: true, title: true, section_id: true, is_published: true, due_at: true },
        orderBy: { due_at: "asc" },
      }),
      tx.quizzes.findMany({
        where: { ta_id: taId },
        select: { id: true, title: true, section_id: true, is_published: true, duration_minutes: true, closes_at: true },
        orderBy: { created_at: "asc" },
      }),
    ]),
  );
  return {
    sections: sections as CourseSection[],
    materials: materials as OutlineMaterial[],
    tasks: tasks as OutlineTask[],
    quizzes: quizzes as OutlineQuiz[],
  };
});

export type Participant = { id: string; full_name: string; role: string; last_seen_at: string | null };

// Catat bahwa guru/siswa membuka kelas-mapel ini (untuk "akses terakhir")
export async function touchCourse(taId: string) {
  await db((tx) => tx.$executeRaw`select public.touch_course(${taId}::uuid)`);
}

// Peserta kelas-mapel (guru + siswa) lewat RPC: nama, peran, akses terakhir
export const getCourseParticipants = cache(async (taId: string) => {
  const rows = await db((tx) =>
    tx.$queryRaw<Participant[]>`select id::text, full_name, role::text, last_seen_at from public.course_participants(${taId}::uuid)`,
  );
  const byName = (a: { full_name: string }, b: { full_name: string }) => a.full_name.localeCompare(b.full_name, "id");
  return {
    teachers: rows.filter((r) => r.role === "guru").sort(byName),
    students: rows.filter((r) => r.role === "siswa").sort(byName),
  };
});

// Pilihan minggu untuk formulir materi/tugas/kuis
export const getSectionOptions = cache(async (taId: string) => {
  return db((tx) =>
    tx.course_sections.findMany({
      where: { ta_id: taId },
      select: { id: true, title: true },
      orderBy: [{ position: "asc" }, { created_at: "asc" }],
    }),
  );
});

// Daftar siswa di kelas (untuk guru pengampu / admin)
export const getClassRoster = cache(async (classId: string): Promise<Person[]> => {
  const rows = await db((tx) =>
    tx.class_students.findMany({
      where: { class_id: classId, profiles: { is_active: true, deleted_at: null } },
      select: { profiles: { select: { id: true, full_name: true, nomor_induk: true } } },
    }),
  );
  return rows.map((r) => r.profiles).sort((a, b) => a.full_name.localeCompare(b.full_name, "id"));
});

export const getActiveSemester = cache(async () => {
  const [row] = await db((tx) =>
    tx.semesters.findMany({ where: { is_active: true }, select: { id: true, tahun_ajaran: true, periode: true, starts_on: true }, take: 1 }),
  );
  return (row ?? null) as { id: string; tahun_ajaran: string; periode: string; starts_on: string | null } | null;
});

// Kelas siswa pada semester aktif
export const getStudentClass = cache(async (studentId: string) => {
  const semester = await getActiveSemester();
  if (!semester) return null;
  const [row] = await db((tx) =>
    tx.class_students.findMany({
      where: { student_id: studentId, classes: { semester_id: semester.id } },
      select: { classes: { select: { id: true, nama: true, tingkat: true } } },
      take: 1,
    }),
  );
  return row?.classes ?? null;
});

const RECAP_COLUMNS = Prisma.raw(`ta_id::text, class_id::text, subject_id::text, student_id::text, nilai_tugas, nilai_kuis, rata_rata,
  tugas_total::int, tugas_dikumpulkan::int, tugas_dinilai::int, kuis_total::int, kuis_dikerjakan::int`);

export async function getRecapForStudent(studentId: string): Promise<Recap[]> {
  return db((tx) => tx.$queryRaw<Recap[]>`select ${RECAP_COLUMNS} from public.v_rekap_nilai where student_id = ${studentId}::uuid`);
}

export async function getRecapForCourse(taId: string): Promise<Recap[]> {
  return db((tx) => tx.$queryRaw<Recap[]>`select ${RECAP_COLUMNS} from public.v_rekap_nilai where ta_id = ${taId}::uuid`);
}
