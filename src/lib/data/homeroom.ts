import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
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
  const supabase = await createClient();
  const { data } = await supabase
    .from("classes")
    .select("id, nama, tingkat, wali_kelas_id")
    .eq("semester_id", semester.id)
    .eq("wali_kelas_id", teacherId)
    .is("deleted_at", null)
    .order("nama");
  return (data ?? []) as HomeroomClass[];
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
  const supabase = await createClient();
  const { data } = await supabase
    .from("classes")
    .select("id, nama, tingkat, wali_kelas_id")
    .eq("id", classId)
    .eq("semester_id", semester.id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!data) return null;
  const kelas = data as HomeroomClass;
  const names = await namesById(kelas.wali_kelas_id ? [kelas.wali_kelas_id] : []);
  return { ...kelas, waliName: kelas.wali_kelas_id ? names.get(kelas.wali_kelas_id) : undefined };
});

export type ClassSubject = { taId: string; subject: Subject; teacherName: string };

// Mata pelajaran yang terpasang di kelas (ruang mapel)
export const getClassSubjects = cache(async (classId: string): Promise<ClassSubject[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("teaching_assignments")
    .select("id, teacher_id, subject:subjects!inner(id, kode, nama, color)")
    .eq("class_id", classId)
    .is("deleted_at", null);
  type Row = { id: string; teacher_id: string; subject: Subject };
  const rows = (data ?? []) as unknown as Row[];
  const names = await namesById(rows.map((r) => r.teacher_id));
  return rows
    .map((r) => ({ taId: r.id, subject: r.subject, teacherName: names.get(r.teacher_id) ?? "-" }))
    .sort((a, b) => a.subject.nama.localeCompare(b.subject.nama, "id"));
});

// Rekap lintas mapel untuk wali kelas: rata-rata tugas dan kuis (tanpa nilai akhir)
// serta hitungan presensi per siswa per mapel. Hanya baca.
export async function getHomeroomRecap(classId: string) {
  const supabase = await createClient();
  const [students, subjects] = await Promise.all([getClassRoster(classId), getClassSubjects(classId)]);
  const taIds = subjects.map((s) => s.taId);
  if (!taIds.length) return { students, subjects, grades: new Map(), attendance: new Map() };

  const [{ data: recap }, { data: meetings }] = await Promise.all([
    supabase
      .from("v_rekap_nilai")
      .select("ta_id, student_id, nilai_tugas, nilai_kuis, tugas_total, tugas_dinilai, kuis_total, kuis_dikerjakan")
      .eq("class_id", classId),
    supabase.from("meetings").select("id, ta_id").in("ta_id", taIds),
  ]);
  const meetingTa = new Map((meetings ?? []).map((m) => [m.id, m.ta_id as string]));
  const { data: att } = meetingTa.size
    ? await supabase.from("attendance").select("meeting_id, student_id, status").in("meeting_id", [...meetingTa.keys()])
    : { data: [] as { meeting_id: string; student_id: string; status: AttendanceStatus }[] };

  type RecapRow = { ta_id: string; student_id: string; nilai_tugas: number | null; nilai_kuis: number | null };
  const grades = new Map<string, RecapRow>();
  for (const r of (recap ?? []) as RecapRow[]) grades.set(`${r.student_id}:${r.ta_id}`, r);

  const attendance = new Map<string, AttendanceCount>();
  for (const a of (att ?? []) as { meeting_id: string; student_id: string; status: AttendanceStatus }[]) {
    const key = `${a.student_id}:${meetingTa.get(a.meeting_id)}`;
    const c = attendance.get(key) ?? emptyCount();
    c[a.status]++;
    c.total++;
    attendance.set(key, c);
  }
  return { students, subjects, grades, attendance };
}
