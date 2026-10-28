import "server-only";
import { db } from "@/lib/auth/dal";
import { toDbDate } from "@/lib/db/serialize";
import { getActiveSemester, getClassRoster } from "@/lib/data/queries";
import { getActiveClass, getClassSubjects } from "@/lib/data/homeroom";
import { emptyCount, type AttendanceCount } from "@/lib/attendance";
import { getHafalan } from "@/lib/data/tahfiz";
import { wibDayEnd, wibDayStart } from "@/lib/format";
import type { AttendanceStatus } from "@/lib/types";
import type { HafalanEntry } from "@/lib/tahfiz";
import { finalizeExpiredAttempts } from "@/lib/data/quiz";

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
  await finalizeExpiredAttempts();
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
  const from = wibDayStart(period.start);
  const to = wibDayEnd(period.end);
  const now = Date.now();

  // Presensi: pertemuan dalam periode
  const attendance = new Map<string, AttendanceCount>(); // `${student}:${ta}`
  if (want.has("presensi") && taIds.length) {
    const rows = await db((tx) =>
      tx.attendance.findMany({
        where: {
          student_id: { in: ids },
          meetings: { ta_id: { in: taIds }, meeting_date: { gte: toDbDate(period.start), lte: toDbDate(period.end) } },
        },
        select: { student_id: true, status: true, meetings: { select: { ta_id: true } } },
      }),
    );
    for (const r of rows) {
      const key = `${r.student_id}:${r.meetings.ta_id}`;
      const c = attendance.get(key) ?? emptyCount();
      c[r.status as AttendanceStatus]++;
      c.total++;
      attendance.set(key, c);
    }
  }

  // Tugas (tenggat dalam periode) dan kuis (tutup dalam periode)
  const items = new Map<string, ItemResult[]>();
  if (want.has("nilai") && taIds.length) {
    const { tasks, quizzes, subs, attempts, exempt } = await db(async (tx) => {
      const [tasks, quizzes] = await Promise.all([
        tx.tasks.findMany({
          where: { ta_id: { in: taIds }, is_published: true, due_at: { gte: new Date(from), lte: new Date(to) } },
          select: { id: true, ta_id: true, title: true, due_at: true },
          orderBy: { due_at: "asc" },
        }),
        tx.quizzes.findMany({
          where: { ta_id: { in: taIds }, is_published: true, closes_at: { gte: new Date(from), lte: new Date(to) } },
          select: { id: true, ta_id: true, title: true, closes_at: true },
          orderBy: { closes_at: "asc" },
        }),
      ]);
      const [subs, attempts] = await Promise.all([
        tx.submissions.findMany({
          where: { task_id: { in: tasks.map((t) => t.id) }, student_id: { in: ids } },
          select: { task_id: true, student_id: true, score: true, graded_at: true, first_submitted_at: true },
        }),
        tx.quiz_attempts.findMany({
          where: { quiz_id: { in: quizzes.map((q) => q.id) }, student_id: { in: ids } },
          select: { quiz_id: true, student_id: true, total_score: true, is_final: true, submitted_at: true },
        }),
      ]);
      const exempt = await tx.task_exemptions.findMany({ where: { task_id: { in: tasks.map((t) => t.id) }, student_id: { in: ids } }, select: { task_id: true, student_id: true } });
      return { tasks, quizzes, subs, attempts, exempt };
    });
    const exempted = new Set(exempt.map((e) => `${e.task_id}:${e.student_id}`));
    type Sub = { task_id: string; student_id: string; score: number | null; graded_at: string | null; first_submitted_at: string };
    type Att = { quiz_id: string; student_id: string; total_score: number | null; is_final: boolean; submitted_at: string | null };
    for (const s of students) {
      const list: ItemResult[] = [];
      for (const t of (tasks ?? []) as { id: string; ta_id: string; title: string; due_at: string }[]) {
        const sub = ((subs ?? []) as Sub[]).find((x) => x.task_id === t.id && x.student_id === s.id);
        const base = { mapel: mapelOf.get(t.ta_id) ?? "-", jenis: "Tugas" as const, judul: t.title, waktu: t.due_at };
        // R-17: tidak mengumpulkan setelah tenggat = 0; menunggu penilaian belum dihitung
        if (exempted.has(`${t.id}:${s.id}`)) list.push({ ...base, nilai: null, status: "Dibebaskan" });
        else if (sub?.graded_at) list.push({ ...base, nilai: sub.score === null ? null : Number(sub.score), status: sub.first_submitted_at > t.due_at ? "Terlambat" : "" });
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
    const data = await db((tx) => tx.catatan_wali.findMany({ where: { class_id: classId, student_id: { in: ids } }, select: { student_id: true, catatan: true } }));
    for (const n of data) notes.set(n.student_id, n.catatan);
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
