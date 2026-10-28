import "server-only";
import { db } from "@/lib/auth/dal";
import { getActiveSemester, getClassRoster, getCourse, getRecapForCourse } from "@/lib/data/queries";
import type { TrendSeries, WeekPoint } from "@/lib/data/student";
import { finalizeExpiredAttempts } from "@/lib/data/quiz";
import { getAttendanceRecap } from "@/lib/data/presensi";

export type GradebookColumn = { id: string; kind: "tugas" | "kuis"; title: string; when: string | null };

// Buku nilai satu kelas-mapel: siswa x (tugas, kuis) + rekap rata-rata tanpa bobot (R-24)
export async function getGradebook(taId: string) {
  // Kuis yang waktunya habis difinalkan dulu agar nilainya ikut terhitung
  await finalizeExpiredAttempts();
  const course = await getCourse(taId);
  const [roster, recap, presence] = await Promise.all([getClassRoster(course.class.id), getRecapForCourse(taId), getAttendanceRecap({ taIds: [taId] })]);
  const { tasks, quizzes, subs, attempts, exempt } = await db(async (tx) => {
    const [tasks, quizzes] = await Promise.all([
      tx.tasks.findMany({ where: { ta_id: taId, is_published: true }, select: { id: true, title: true, due_at: true }, orderBy: { due_at: "asc" } }),
      tx.quizzes.findMany({
        where: { ta_id: taId, is_published: true },
        select: { id: true, title: true, closes_at: true, created_at: true },
        orderBy: { created_at: "asc" },
      }),
    ]);
    const [subs, attempts, exempt] = await Promise.all([
      tx.submissions.findMany({
            where: { task_id: { in: tasks.map((t) => t.id) } },
            select: { task_id: true, student_id: true, score: true, graded_at: true, first_submitted_at: true },
          }),
      tx.quiz_attempts.findMany({
            where: { quiz_id: { in: quizzes.map((q) => q.id) } },
            select: { quiz_id: true, student_id: true, total_score: true, is_final: true, submitted_at: true },
          }),
      tx.task_exemptions.findMany({ where: { task_id: { in: tasks.map((t) => t.id) } }, select: { task_id: true, student_id: true } }),
    ]);
    return { tasks, quizzes, subs, attempts, exempt };
  });
  const exempted = new Set(exempt.map((e) => `${e.task_id}:${e.student_id}`));

  const columns: GradebookColumn[] = [
    ...(tasks ?? []).map((t) => ({ id: t.id, kind: "tugas" as const, title: t.title, when: t.due_at })),
    ...(quizzes ?? []).map((q) => ({ id: q.id, kind: "kuis" as const, title: q.title, when: q.closes_at })),
  ];

  type Cell = { value: number | null; state: "nilai" | "belum-dinilai" | "kosong" | "terlambat" | "dibebaskan" };
  const cell = (studentId: string, col: GradebookColumn): Cell => {
    if (col.kind === "tugas") {
      if (exempted.has(`${col.id}:${studentId}`)) return { value: null, state: "dibebaskan" };
      const s = (subs ?? []).find((x) => x.task_id === col.id && x.student_id === studentId);
      if (!s) return { value: null, state: "kosong" };
      if (!s.graded_at) return { value: null, state: "belum-dinilai" };
      // Terlambat dihitung saat dibaca agar ikut tenggat terbaru (US-07)
      return { value: s.score, state: col.when && s.first_submitted_at > col.when ? "terlambat" : "nilai" };
    }
    const a = (attempts ?? []).find((x) => x.quiz_id === col.id && x.student_id === studentId);
    if (!a || !a.submitted_at) return { value: null, state: "kosong" };
    if (!a.is_final) return { value: null, state: "belum-dinilai" };
    return { value: a.total_score, state: "nilai" };
  };

  const recapByStudent = new Map(recap.map((r) => [r.student_id, r]));
  const presenceByStudent = new Map(presence.map((p) => [p.student_id, p]));
  const rows = roster.map((s) => ({
    student: s,
    cells: columns.map((c) => cell(s.id, c)),
    recap: recapByStudent.get(s.id) ?? null,
    // Rekap presensi ikut di buku nilai (US-11)
    presence: presenceByStudent.get(s.id) ?? null,
  }));

  return { course, columns, rows };
}

// ---------------------------------------------------------------------------
// Halaman Nilai guru: ringkasan semua kelas + analisis satu kelas-mapel
// ---------------------------------------------------------------------------
const avgOf = (xs: (number | null | undefined)[]) => {
  const v = xs.filter((x): x is number => x !== null && x !== undefined).map(Number);
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
};

export type StudentMetrics = { tugas: number | null; kuis: number | null; rata: number | null; hadir: number | null; tepat: number | null };
export type StudentSeries = { id: string; name: string; items: (number | null)[]; metrics: StudentMetrics };

const WEEK = 7 * 24 * 3600_000;

// Analisis satu kelas-mapel: buku nilai, tren mingguan, dan data pembanding siswa
export async function getClassAnalytics(taId: string) {
  const book = await getGradebook(taId);
  const taskIds = book.columns.filter((c) => c.kind === "tugas").map((c) => c.id);
  const semester = await getActiveSemester();
  const [subs, att] = await db((tx) =>
    Promise.all([
      tx.submissions.findMany({ where: { task_id: { in: taskIds } }, select: { task_id: true, student_id: true, first_submitted_at: true } }),
      tx.attendance.findMany({ where: { meetings: { ta_id: taId } }, select: { student_id: true, status: true } }),
    ]),
  );

  const now = Date.now();
  // Kolom urut waktu; tanpa tanggal di akhir
  const order = book.columns.map((c, i) => ({ c, i })).sort((a, b) => (a.c.when ?? "9999").localeCompare(b.c.when ?? "9999"));
  const columns = order.map(({ c }) => c);
  const passed = (when: string | null) => when !== null && new Date(when).getTime() < now;
  const dueTasks = columns.filter((c) => c.kind === "tugas" && passed(c.when));

  const students: StudentSeries[] = book.rows.map((row) => {
    // Sama dengan rekap: yang lewat tanpa dikumpulkan/dikerjakan dihitung 0
    const items = order.map(({ c, i }) => {
      const cell = row.cells[i];
      if (cell.state === "nilai" || cell.state === "terlambat") return cell.value === null ? null : Number(cell.value);
      if (cell.state === "kosong" && passed(c.when)) return 0;
      return null;
    });
    const mine = att.filter((a) => a.student_id === row.student.id);
    const onTime = dueTasks.filter((t) => subs.some((s) => s.task_id === t.id && s.student_id === row.student.id && s.first_submitted_at <= t.when!)).length;
    return {
      id: row.student.id,
      name: row.student.full_name,
      items,
      metrics: {
        tugas: row.recap?.nilai_tugas === null || row.recap?.nilai_tugas === undefined ? null : Number(row.recap.nilai_tugas),
        kuis: row.recap?.nilai_kuis === null || row.recap?.nilai_kuis === undefined ? null : Number(row.recap.nilai_kuis),
        rata: row.recap?.rata_rata === null || row.recap?.rata_rata === undefined ? null : Number(row.recap.rata_rata),
        hadir: mine.length ? Math.round((mine.filter((a) => a.status === "hadir").length / mine.length) * 100) : null,
        tepat: dueTasks.length ? Math.round((onTime / dueTasks.length) * 100) : null,
      },
    };
  });

  const average: StudentSeries = {
    id: "rata-rata",
    name: "Rata-rata kelas",
    items: columns.map((_, j) => avgOf(students.map((s) => s.items[j]))),
    metrics: {
      tugas: avgOf(students.map((s) => s.metrics.tugas)),
      kuis: avgOf(students.map((s) => s.metrics.kuis)),
      rata: avgOf(students.map((s) => s.metrics.rata)),
      hadir: avgOf(students.map((s) => s.metrics.hadir)),
      tepat: avgOf(students.map((s) => s.metrics.tepat)),
    },
  };

  // Tren mingguan (rata-rata tugas & kuis per minggu semester): kelas, lalu tiap siswa
  const start = semester?.starts_on
    ? new Date(`${semester.starts_on}T00:00:00+07:00`).getTime()
    : Math.min(now, ...columns.filter((c) => c.when).map((c) => new Date(c.when!).getTime()));
  const weekOf = (when: string) => Math.max(1, Math.floor((new Date(when).getTime() - start) / WEEK) + 1);
  const dated = columns.map((c, j) => ({ c, j })).filter(({ c }) => c.when && passed(c.when));
  const weeksAll = dated.map(({ c }) => weekOf(c.when!));
  const first = weeksAll.length ? Math.min(...weeksAll) : 1;
  const last = weeksAll.length ? Math.max(...weeksAll) : 0;
  const weekly = (pick: (j: number) => (number | null)[]) => {
    const out: WeekPoint[] = [];
    for (let w = first; w <= last; w++) {
      const inWeek = dated.filter(({ c }) => weekOf(c.when!) === w);
      const of = (kind: "tugas" | "kuis") => inWeek.filter(({ c }) => c.kind === kind).flatMap(({ j }) => pick(j));
      const t = of("tugas");
      const k = of("kuis");
      out.push({ week: w, tugas: avgOf(t), kuis: avgOf(k), tugasN: t.filter((x) => x !== null).length, kuisN: k.filter((x) => x !== null).length });
    }
    return out;
  };
  const trends: TrendSeries[] = dated.length
    ? [
        { key: "kelas", label: "Rata-rata kelas", weeks: weekly((j) => students.map((s) => s.items[j])) },
        ...students.map((s) => ({ key: s.id, label: s.name, weeks: weekly((j) => [s.items[j]]) })),
      ]
    : [];

  // Rata-rata kelas per minggu (semua tugas & kuis jadi satu), untuk membandingkan antarkelas
  const classWeekly: { week: number; value: number | null }[] = [];
  for (let w = first; w <= last; w++) {
    const inWeek = dated.filter(({ c }) => weekOf(c.when!) === w);
    classWeekly.push({ week: w, value: avgOf(inWeek.flatMap(({ j }) => students.map((s) => s.items[j]))) });
  }

  // itemColumns: urutan waktu untuk grafik; book.columns tetap sesuai urutan sel di tabel
  return { ...book, itemColumns: columns, students, average, trends, classWeekly };
}
