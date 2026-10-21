import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester, getClassRoster } from "@/lib/data/queries";
import { getActiveClass, getClassSubjects } from "@/lib/data/homeroom";
import { emptyCount, type AttendanceCount } from "@/lib/attendance";
import { getHafalan } from "@/lib/data/tahfiz";
import { wibDayEnd, wibDayStart } from "@/lib/format";
import type { AttendanceStatus } from "@/lib/types";
import type { HafalanEntry } from "@/lib/tahfiz";

// Ringkasan laporan siswa untuk orang tua (US-23, R-25, TR-11).
// Semua data dibaca dengan sesi pengguna, jadi wali kelas hanya mendapat
// kelasnya sendiri dan Admin semua kelas (RLS).

export const SECTIONS = {
  presensi: "Presensi",
  nilai: "Tugas dan kuis",
  hafalan: "Hafalan",
  catatan: "Catatan wali kelas",
} as const;
export type Section = keyof typeof SECTIONS;

export function parseSections(values: string[]): Section[] {
  const picked = values.filter((v): v is Section => v in SECTIONS);
  return [...new Set(picked)];
}

export type Period = { start: string; end: string };

export type ItemResult = {
  mapel: string;
  jenis: "Tugas" | "Kuis";
  judul: string;
  waktu: string; // tenggat tugas / tutup kuis (ISO)
  nilai: number | null;
  status: string; // dipakai bila belum ada nilai
};

export type StudentReport = {
  id: string;
  nama: string;
  nisn: string | null;
  presensi: { mapel: string; count: AttendanceCount }[];
  items: ItemResult[];
  hafalan: HafalanEntry[];
  catatan: string | null;
};

export type ReportData = {
  sekolah: string;
  kelas: string;
  waliKelas: string | null;
  semester: string;
  period: Period;
  sections: Section[];
  students: StudentReport[];
};

export const SCHOOL_NAME = "SMP Islam Cendekia Darussalam Aceh";

export async function getReportData(classId: string, studentIds: string[] | "semua", period: Period, sections: Section[]): Promise<ReportData | null> {
  const [kelas, semester, roster, subjects] = await Promise.all([
    getActiveClass(classId),
    getActiveSemester(),
    getClassRoster(classId),
    getClassSubjects(classId),
  ]);
  if (!kelas || !semester) return null;
  const students = studentIds === "semua" ? roster : roster.filter((s) => studentIds.includes(s.id));
  if (!students.length) return null;

  const ids = students.map((s) => s.id);
  const taIds = subjects.map((s) => s.taId);
  const mapelOf = new Map(subjects.map((s) => [s.taId, s.subject.nama]));
  const want = new Set(sections);
  const supabase = await createClient();
  const from = wibDayStart(period.start);
  const to = wibDayEnd(period.end);
  const now = Date.now();

  // Presensi: pertemuan dalam periode
  const attendance = new Map<string, AttendanceCount>(); // `${student}:${ta}`
  if (want.has("presensi") && taIds.length) {
    const { data: meetings } = await supabase
      .from("meetings")
      .select("id, ta_id")
      .in("ta_id", taIds)
      .gte("meeting_date", period.start)
      .lte("meeting_date", period.end);
    const meetingTa = new Map((meetings ?? []).map((m) => [m.id as string, m.ta_id as string]));
    if (meetingTa.size) {
      const { data: rows } = await supabase
        .from("attendance")
        .select("meeting_id, student_id, status")
        .in("meeting_id", [...meetingTa.keys()])
        .in("student_id", ids);
      for (const r of (rows ?? []) as { meeting_id: string; student_id: string; status: AttendanceStatus }[]) {
        const key = `${r.student_id}:${meetingTa.get(r.meeting_id)}`;
        const c = attendance.get(key) ?? emptyCount();
        c[r.status]++;
        c.total++;
        attendance.set(key, c);
      }
    }
  }

  // Tugas (tenggat dalam periode) dan kuis (tutup dalam periode)
  const items = new Map<string, ItemResult[]>();
  if (want.has("nilai") && taIds.length) {
    const [{ data: tasks }, { data: quizzes }] = await Promise.all([
      supabase.from("tasks").select("id, ta_id, title, due_at").in("ta_id", taIds).eq("is_published", true).gte("due_at", from).lte("due_at", to).order("due_at"),
      supabase.from("quizzes").select("id, ta_id, title, closes_at").in("ta_id", taIds).eq("is_published", true).gte("closes_at", from).lte("closes_at", to).order("closes_at"),
    ]);
    const taskIds = (tasks ?? []).map((t) => t.id as string);
    const quizIds = (quizzes ?? []).map((q) => q.id as string);
    const [{ data: subs }, { data: attempts }] = await Promise.all([
      taskIds.length
        ? supabase.from("submissions").select("task_id, student_id, score, graded_at, is_late").in("task_id", taskIds).in("student_id", ids)
        : Promise.resolve({ data: [] }),
      quizIds.length
        ? supabase.from("quiz_attempts").select("quiz_id, student_id, total_score, is_final, submitted_at").in("quiz_id", quizIds).in("student_id", ids)
        : Promise.resolve({ data: [] }),
    ]);
    type Sub = { task_id: string; student_id: string; score: number | null; graded_at: string | null; is_late: boolean };
    type Att = { quiz_id: string; student_id: string; total_score: number | null; is_final: boolean; submitted_at: string | null };
    for (const s of students) {
      const list: ItemResult[] = [];
      for (const t of (tasks ?? []) as { id: string; ta_id: string; title: string; due_at: string }[]) {
        const sub = ((subs ?? []) as Sub[]).find((x) => x.task_id === t.id && x.student_id === s.id);
        const base = { mapel: mapelOf.get(t.ta_id) ?? "-", jenis: "Tugas" as const, judul: t.title, waktu: t.due_at };
        // R-17: tidak mengumpulkan setelah tenggat = 0; menunggu penilaian belum dihitung
        if (sub?.graded_at) list.push({ ...base, nilai: sub.score === null ? null : Number(sub.score), status: sub.is_late ? "Terlambat" : "" });
        else if (sub) list.push({ ...base, nilai: null, status: "Menunggu penilaian" });
        else if (new Date(t.due_at).getTime() < now) list.push({ ...base, nilai: 0, status: "Tidak mengumpulkan" });
        else list.push({ ...base, nilai: null, status: "Belum tenggat" });
      }
      for (const q of (quizzes ?? []) as { id: string; ta_id: string; title: string; closes_at: string }[]) {
        const a = ((attempts ?? []) as Att[]).find((x) => x.quiz_id === q.id && x.student_id === s.id);
        const base = { mapel: mapelOf.get(q.ta_id) ?? "-", jenis: "Kuis" as const, judul: q.title, waktu: q.closes_at };
        // R-21: sebelum semua esai dinilai tampil "Menunggu penilaian", bukan 0
        if (a?.is_final) list.push({ ...base, nilai: a.total_score === null ? null : Number(a.total_score), status: "" });
        else if (a?.submitted_at) list.push({ ...base, nilai: null, status: "Menunggu penilaian" });
        else if (new Date(q.closes_at).getTime() < now) list.push({ ...base, nilai: 0, status: "Tidak mengerjakan" });
        else list.push({ ...base, nilai: null, status: "Belum ditutup" });
      }
      list.sort((a, b) => a.mapel.localeCompare(b.mapel, "id") || a.waktu.localeCompare(b.waktu));
      items.set(s.id, list);
    }
  }

  const hafalan = want.has("hafalan") ? await getHafalan(classId, { from: period.start, to: period.end, studentIds: ids }) : [];

  const notes = new Map<string, string>();
  if (want.has("catatan")) {
    const { data } = await supabase.from("catatan_wali").select("student_id, catatan").eq("class_id", classId).in("student_id", ids);
    for (const n of (data ?? []) as { student_id: string; catatan: string }[]) notes.set(n.student_id, n.catatan);
  }

  return {
    sekolah: SCHOOL_NAME,
    kelas: kelas.nama,
    waliKelas: kelas.waliName ?? null,
    semester: `${semester.periode} ${semester.tahun_ajaran}`,
    period,
    sections,
    students: students.map((s) => ({
      id: s.id,
      nama: s.full_name,
      nisn: s.nomor_induk ?? null,
      presensi: subjects.map((sub) => ({ mapel: sub.subject.nama, count: attendance.get(`${s.id}:${sub.taId}`) ?? emptyCount() })),
      items: items.get(s.id) ?? [],
      hafalan: hafalan.filter((h) => h.student_id === s.id).reverse(), // urut tanggal naik
      catatan: notes.get(s.id) ?? null,
    })),
  };
}
