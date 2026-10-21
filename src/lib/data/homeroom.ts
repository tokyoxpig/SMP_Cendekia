import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { db, requireRole } from "@/lib/auth/dal";
import { getActiveSemester, getClassRoster, namesById } from "@/lib/data/queries";
import { emptyCount, type AttendanceCount } from "@/lib/attendance";
import type { AttendanceStatus, Subject } from "@/lib/types";

// Wali kelas (R-10): penanda pada kelas, bukan peran. Semua data di sini dibaca
// dengan sesi pengguna, jadi RLS (is_wali_kelas / wali_of_ta) tetap menjaga aksesnya.

export type HomeroomClass = { id: string; nama: string; tingkat: number; wali_kelas_id: string | null; waliName?: string };

// Kelas yang diwalikan guru ini pada semester aktif
export const getWaliClasses = cache(async (teacherId: string): Promise<HomeroomClass[]> => {
  const semester = await getActiveSemester();
  if (!semester) return [];
  return db((tx) =>
    tx.classes.findMany({
      where: { semester_id: semester.id, wali_kelas_id: teacherId, deleted_at: null },
      select: { id: true, nama: true, tingkat: true, wali_kelas_id: true },
      orderBy: { nama: "asc" },
    }),
  );
});

// Dipanggil di setiap halaman perwalian: guru yang login harus wali kelas ini
export async function requireWaliClass(classId: string) {
  const viewer = await requireRole("guru");
  const kelas = (await getWaliClasses(viewer.id)).find((c) => c.id === classId);
  if (!kelas) notFound();
  return { viewer, kelas };
}

// Satu kelas di semester aktif beserta nama wali kelasnya
export const getActiveClass = cache(async (classId: string): Promise<HomeroomClass | null> => {
  const semester = await getActiveSemester();
  if (!semester) return null;
  const [kelas] = await db((tx) =>
    tx.classes.findMany({
      where: { id: classId, semester_id: semester.id, deleted_at: null },
      select: { id: true, nama: true, tingkat: true, wali_kelas_id: true },
    }),
  );
  if (!kelas) return null;
  const names = await namesById(kelas.wali_kelas_id ? [kelas.wali_kelas_id] : []);
  return { ...kelas, waliName: kelas.wali_kelas_id ? names.get(kelas.wali_kelas_id) : undefined };
});

export type ClassSubject = { taId: string; subject: Subject; teacherName: string };

// Mata pelajaran yang terpasang di kelas (ruang mapel)
export const getClassSubjects = cache(async (classId: string): Promise<ClassSubject[]> => {
  const rows = await db((tx) =>
    tx.teaching_assignments.findMany({
      where: { class_id: classId, deleted_at: null, subjects: {} },
      select: { id: true, teacher_id: true, subjects: { select: { id: true, kode: true, nama: true, color: true } } },
    }),
  );
  const names = await namesById(rows.map((r) => r.teacher_id));
  return rows
    .map((r) => ({ taId: r.id, subject: r.subjects as Subject, teacherName: names.get(r.teacher_id) ?? "-" }))
    .sort((a, b) => a.subject.nama.localeCompare(b.subject.nama, "id"));
});

// Rekap lintas mapel untuk wali kelas: rata-rata tugas dan kuis (tanpa nilai akhir)
// serta hitungan presensi per siswa per mapel. Hanya baca.
export async function getHomeroomRecap(classId: string) {
  const [students, subjects] = await Promise.all([getClassRoster(classId), getClassSubjects(classId)]);
  const taIds = subjects.map((s) => s.taId);
  if (!taIds.length) return { students, subjects, grades: new Map(), attendance: new Map() };

  type RecapRow = { ta_id: string; student_id: string; nilai_tugas: number | null; nilai_kuis: number | null };
  const [recap, att] = await db((tx) =>
    Promise.all([
      tx.$queryRaw<RecapRow[]>`select ta_id::text, student_id::text, nilai_tugas, nilai_kuis from public.v_rekap_nilai where class_id = ${classId}::uuid`,
      tx.attendance.findMany({
        where: { meetings: { ta_id: { in: taIds } } },
        select: { student_id: true, status: true, meetings: { select: { ta_id: true } } },
      }),
    ]),
  );

  const grades = new Map<string, RecapRow>();
  for (const r of recap) grades.set(`${r.student_id}:${r.ta_id}`, r);

  const attendance = new Map<string, AttendanceCount>();
  for (const a of att) {
    const key = `${a.student_id}:${a.meetings.ta_id}`;
    const c = attendance.get(key) ?? emptyCount();
    c[a.status as AttendanceStatus]++;
    c.total++;
    attendance.set(key, c);
  }
  return { students, subjects, grades, attendance };
}
