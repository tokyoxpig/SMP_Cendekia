import "server-only";
import { db } from "@/lib/auth/dal";
import { getActiveSemester, namesById } from "@/lib/data/queries";
import { ROLE_LABEL, isRole } from "@/lib/roles";

// Data beranda Admin dan Super Admin (PRD v1.3 fitur Dashboard, US-16):
// peringatan data, jumlah akun per peran, dan aktivitas terakhir. Grafik hanya
// untuk Super Admin. Semua dibaca dengan sesi admin, jadi RLS tetap berlaku.

export type DataWarning = { key: string; text: string; href: string; cta: string };

type Semester = NonNullable<Awaited<ReturnType<typeof getActiveSemester>>>;

// Siswa aktif yang belum masuk kelas di semester aktif / belum punya nomor WhatsApp wali
export async function getStudentGaps(semesterId: string | null) {
  const [students, enrolled, guardians] = await db((tx) =>
    Promise.all([
      tx.profiles.findMany({ where: { role: "siswa", is_active: true, deleted_at: null }, select: { id: true } }),
      tx.class_students.findMany({
        where: { classes: { semester_id: semesterId ?? undefined, deleted_at: null } },
        select: { student_id: true },
      }),
      tx.student_guardians.findMany({ where: { wa_wali: { not: null } }, select: { student_id: true } }),
    ]),
  );
  const inClass = new Set(enrolled.map((e) => e.student_id));
  const withWa = new Set(guardians.map((g) => g.student_id));
  const ids = students.map((s) => s.id);
  return {
    withoutClass: new Set(semesterId ? ids.filter((id) => !inClass.has(id)) : []),
    withoutWa: new Set(ids.filter((id) => !withWa.has(id))),
  };
}

export async function getAdminOverview() {
  const semester = await getActiveSemester();
  const gaps = await getStudentGaps(semester?.id ?? null);
  // Tanpa semester aktif: tidak ada kelas/pengampu yang dihitung
  const semesterId = semester?.id ?? "00000000-0000-0000-0000-000000000000";
  const [active, classes, assignments] = await db((tx) =>
    Promise.all([
      tx.profiles.findMany({ where: { is_active: true, deleted_at: null }, select: { id: true, role: true } }),
      tx.classes.findMany({ where: { semester_id: semesterId, deleted_at: null }, select: { id: true, wali_kelas_id: true } }),
      tx.teaching_assignments.findMany({
        where: { deleted_at: null, classes: { semester_id: semesterId, deleted_at: null } },
        select: { teacher_id: true },
      }),
    ]),
  );

  const count = (role: string) => active.filter((p) => p.role === role).length;
  const teachers = new Set(active.filter((p) => p.role === "guru").map((p) => p.id));
  // Pengampu selalu terisi di database, jadi "ruang mapel tanpa guru" = gurunya nonaktif atau dihapus
  const noTeacher = assignments.filter((a) => !teachers.has(a.teacher_id)).length;
  const noWali = classes.filter((c) => !c.wali_kelas_id || !teachers.has(c.wali_kelas_id)).length;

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
  /** Label peran pelaku; Super Admin dibedakan dari Admin Sekolah */
  roleLabel: string | null;
  created_at: string;
};

// Pelaku yang Super Admin (log hanya menyimpan peran "admin")
export async function superAdminIds(ids: string[]) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Set<string>();
  const rows = await db((tx) => tx.profiles.findMany({ where: { id: { in: unique }, is_super_admin: true }, select: { id: true } }));
  return new Set(rows.map((r) => r.id));
}

export function actorRoleLabel(actorId: string | null, role: string | null, supers: Set<string>) {
  if (actorId && supers.has(actorId)) return "Super Admin";
  return isRole(role) ? ROLE_LABEL[role] : null;
}

// Aktivitas terakhir dari log audit (R-28)
export async function getRecentAudit(limit = 8): Promise<RecentAudit[]> {
  const rows = await db((tx) =>
    tx.audit_logs.findMany({
      // Catatan masuk aplikasi tidak ditampilkan di beranda: isinya perubahan data saja
      where: { table_name: { not: "login" } },
      select: { id: true, table_name: true, action: true, actor_id: true, actor_role: true, created_at: true },
      orderBy: { created_at: "desc" },
      take: limit,
    }),
  );
  const ids = rows.map((r) => r.actor_id ?? "");
  const [names, supers] = await Promise.all([namesById(ids), superAdminIds(ids)]);
  return rows.map(({ actor_id, ...r }) => ({
    ...r,
    actor: actor_id ? (names.get(actor_id) ?? "Pengguna") : "Sistem",
    roleLabel: actorRoleLabel(actor_id, r.actor_role, supers),
  }));
}

// Grafik beranda, khusus Super Admin: siswa per tahun ajaran dan per jenjang
export async function getAdminCharts(semester: Semester | null) {
  const rows = await db((tx) =>
    tx.class_students.findMany({
      where: { classes: { deleted_at: null } },
      select: { student_id: true, classes: { select: { tingkat: true, semesters: { select: { tahun_ajaran: true, is_active: true } } } } },
    }),
  );
  const enrollments = rows.map((r) => ({ student_id: r.student_id, class: { tingkat: r.classes.tingkat, semester: r.classes.semesters } }));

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
