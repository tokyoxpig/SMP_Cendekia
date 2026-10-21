import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester, namesById } from "@/lib/data/queries";

// Data beranda Admin dan Super Admin (PRD v1.3 fitur Dashboard, US-16):
// peringatan data, jumlah akun per peran, dan aktivitas terakhir. Grafik hanya
// untuk Super Admin. Semua dibaca dengan sesi admin, jadi RLS tetap berlaku.

export type DataWarning = { key: string; text: string; href: string; cta: string };

type Semester = NonNullable<Awaited<ReturnType<typeof getActiveSemester>>>;

// Siswa aktif yang belum masuk kelas di semester aktif / belum punya nomor WhatsApp wali
export async function getStudentGaps(semesterId: string | null) {
  const supabase = await createClient();
  const [{ data: students }, { data: enrolled }, { data: guardians }] = await Promise.all([
    supabase.from("profiles").select("id").eq("role", "siswa").eq("is_active", true).is("deleted_at", null),
    semesterId
      ? supabase.from("class_students").select("student_id, classes!inner(semester_id, deleted_at)").eq("classes.semester_id", semesterId).is("classes.deleted_at", null)
      : Promise.resolve({ data: [] as { student_id: string }[] }),
    supabase.from("student_guardians").select("student_id").not("wa_wali", "is", null),
  ]);
  const inClass = new Set((enrolled ?? []).map((e) => e.student_id));
  const withWa = new Set((guardians ?? []).map((g) => g.student_id));
  const ids = (students ?? []).map((s) => s.id);
  return {
    withoutClass: new Set(semesterId ? ids.filter((id) => !inClass.has(id)) : []),
    withoutWa: new Set(ids.filter((id) => !withWa.has(id))),
  };
}

export async function getAdminOverview() {
  const supabase = await createClient();
  const semester = await getActiveSemester();
  const [{ data: profiles }, { data: classes }, { data: assignments }, gaps] = await Promise.all([
    supabase.from("profiles").select("id, role").eq("is_active", true).is("deleted_at", null),
    semester
      ? supabase.from("classes").select("id, wali_kelas_id").eq("semester_id", semester.id).is("deleted_at", null)
      : Promise.resolve({ data: [] as { id: string; wali_kelas_id: string | null }[] }),
    semester
      ? supabase
          .from("teaching_assignments")
          .select("teacher_id, classes!inner(semester_id, deleted_at)")
          .eq("classes.semester_id", semester.id)
          .is("classes.deleted_at", null)
          .is("deleted_at", null)
      : Promise.resolve({ data: [] as { teacher_id: string }[] }),
    getStudentGaps(semester?.id ?? null),
  ]);

  const active = profiles ?? [];
  const count = (role: string) => active.filter((p) => p.role === role).length;
  const teachers = new Set(active.filter((p) => p.role === "guru").map((p) => p.id));
  // Pengampu selalu terisi di database, jadi "ruang mapel tanpa guru" = gurunya nonaktif atau dihapus
  const noTeacher = (assignments ?? []).filter((a) => !teachers.has(a.teacher_id)).length;
  const noWali = (classes ?? []).filter((c) => !c.wali_kelas_id || !teachers.has(c.wali_kelas_id)).length;

  const warnings = [
    !semester && { key: "semester", text: "Belum ada semester aktif. Guru dan siswa belum bisa melihat kelas.", href: "/admin/semester", cta: "Atur semester" },
    noTeacher > 0 && { key: "pengampu", text: `${noTeacher} ruang mapel belum punya guru aktif.`, href: "/admin/pengampu", cta: "Atur pengampu" },
    noWali > 0 && { key: "wali", text: `${noWali} kelas belum punya wali kelas.`, href: "/admin/kelas", cta: "Atur wali kelas" },
    gaps.withoutClass.size > 0 && {
      key: "kelas",
      text: `${gaps.withoutClass.size} siswa belum masuk kelas di semester ini.`,
      href: "/admin/pengguna?perlu=kelas",
      cta: "Lihat siswa",
    },
    gaps.withoutWa.size > 0 && {
      key: "wa",
      text: `${gaps.withoutWa.size} siswa belum punya nomor WhatsApp wali.`,
      href: "/admin/pengguna?perlu=wa",
      cta: "Lihat siswa",
    },
  ].filter(Boolean) as DataWarning[];

  return { semester, counts: { siswa: count("siswa"), guru: count("guru"), admin: count("admin") }, warnings };
}

export type RecentAudit = {
  id: number | string;
  table_name: string;
  action: string;
  actor: string;
  actor_role: string | null;
  created_at: string;
};

// Aktivitas terakhir dari log audit (R-28)
export async function getRecentAudit(limit = 8): Promise<RecentAudit[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("audit_logs")
    .select("id, table_name, action, actor_id, actor_role, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  const rows = (data ?? []) as { id: number | string; table_name: string; action: string; actor_id: string | null; actor_role: string | null; created_at: string }[];
  const names = await namesById(rows.map((r) => r.actor_id ?? ""));
  return rows.map(({ actor_id, ...r }) => ({ ...r, actor: actor_id ? (names.get(actor_id) ?? "Pengguna") : "Sistem" }));
}

type Enrollment = { student_id: string; class: { tingkat: number; semester: { tahun_ajaran: string; is_active: boolean } } };

// Grafik beranda, khusus Super Admin: siswa per tahun ajaran dan per jenjang
export async function getAdminCharts(semester: Semester | null) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("class_students")
    .select("student_id, class:classes!inner(tingkat, deleted_at, semester:semesters!inner(tahun_ajaran, is_active))")
    .is("class.deleted_at", null);
  const enrollments = (data ?? []) as unknown as Enrollment[];

  // Siswa unik per tahun ajaran (gabungan semester Ganjil & Genap)
  const perYear = new Map<string, Set<string>>();
  for (const e of enrollments) {
    const year = e.class.semester.tahun_ajaran;
    if (!perYear.has(year)) perYear.set(year, new Set());
    perYear.get(year)!.add(e.student_id);
  }
  const yearPoints = [...perYear.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([label, set]) => ({ label, value: set.size }));

  // Siswa per jenjang pada semester aktif
  const active = semester ? enrollments.filter((e) => e.class.semester.is_active) : [];
  const level = (t: number) => new Set(active.filter((e) => e.class.tingkat === t).map((e) => e.student_id)).size;
  const levelBars = [
    { label: "Kelas VII", value: level(7) },
    { label: "Kelas VIII", value: level(8) },
    { label: "Kelas IX", value: level(9) },
  ];
  return { yearPoints, levelBars };
}
