import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester, getClassRoster, getCourse, getRecapForCourse } from "@/lib/data/queries";
import type { TrendSeries, WeekPoint } from "@/lib/data/student";

export type GradebookColumn = { id: string; kind: "tugas" | "kuis"; title: string; when: string | null };

// Buku nilai satu kelas-mapel: siswa x (tugas, kuis) + rekap rata-rata tanpa bobot (R-24)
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
  const supabase = await createClient();
  const taskIds = book.columns.filter((c) => c.kind === "tugas").map((c) => c.id);
  const [{ data: meetings }, { data: subs }, semester] = await Promise.all([
    supabase.from("meetings").select("id").eq("ta_id", taId),
    taskIds.length
      ? supabase.from("submissions").select("task_id, student_id, is_late").in("task_id", taskIds)
      : Promise.resolve({ data: [] as { task_id: string; student_id: string; is_late: boolean }[] }),
    getActiveSemester(),
  ]);
  const meetingIds = (meetings ?? []).map((m) => m.id);
  const { data: att } = meetingIds.length
    ? await supabase.from("attendance").select("student_id, status").in("meeting_id", meetingIds)
    : { data: [] as { student_id: string; status: string }[] };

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
    const mine = (att ?? []).filter((a) => a.student_id === row.student.id);
    const onTime = dueTasks.filter((t) => (subs ?? []).some((s) => s.task_id === t.id && s.student_id === row.student.id && !s.is_late)).length;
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
