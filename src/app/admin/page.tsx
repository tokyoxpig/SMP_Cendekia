import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle, FileText, PencilSimple, PlusCircle, Trash, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getAdminCharts, getAdminOverview, getRecentAudit } from "@/lib/data/admin";
import { PageHeader, SectionTitle } from "@/components/ui/misc";
import { Block } from "@/components/emas/block";
import { StatCard } from "@/components/emas/stat-card";
import { CompositionDonut, LevelBars, StudentsPerYear } from "@/components/charts/admin-charts";
import { AUDIT_ACTION_LABEL, AUDIT_TABLE_LABEL } from "@/lib/audit-labels";
import { formatRelative } from "@/lib/format";
import { ROLE_LABEL, isRole } from "@/lib/roles";

export const metadata: Metadata = { title: "Beranda Admin" };

const ACTION_ICON: Record<string, typeof FileText> = { INSERT: PlusCircle, UPDATE: PencilSimple, DELETE: Trash, EVENT: FileText };

// Beranda Admin (PRD v1.3): peringatan data yang perlu ditindak, jumlah akun per peran,
// dan aktivitas terakhir, tanpa grafik. Grafik statistik sekolah hanya untuk Super Admin.
export default async function AdminHome() {
  const viewer = await requireRole("admin");
  const [{ semester, counts, warnings }, activity] = await Promise.all([getAdminOverview(), getRecentAudit(8)]);
  const charts = viewer.isSuperAdmin ? await getAdminCharts(semester) : null;
  const now = new Date();

  return (
    <>
      <PageHeader
        title="Beranda"
        description={semester ? `Semester aktif: ${semester.periode} ${semester.tahun_ajaran}` : "Belum ada semester aktif."}
      />

      <div className="grid gap-5">
        {warnings.length ? (
          <section aria-label="Peringatan data" className="grid gap-2">
            {warnings.map((w) => (
              <div key={w.key} className="flex flex-wrap items-center gap-3 rounded-md border border-(--emas-kuning-tekan)/40 bg-(--emas-kuning-muda) px-4 py-3">
                <WarningCircle aria-hidden className="size-5 shrink-0 text-merah" weight="bold" />
                <p className="min-w-0 flex-1">{w.text}</p>
                <Link href={w.href} className="text-sm font-semibold text-(--emas-tautan) hover:underline">
                  {w.cta}
                </Link>
              </div>
            ))}
          </section>
        ) : (
          <p className="flex items-center gap-2 rounded-md bg-sukses-muda px-4 py-3 text-sukses">
            <CheckCircle aria-hidden className="size-5 shrink-0" weight="bold" />
            Data sekolah sudah lengkap. Tidak ada yang perlu ditindak.
          </p>
        )}

        {/* Jumlah akun aktif per peran */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard label="Siswa aktif" value={String(counts.siswa)} href="/admin/pengguna?peran=siswa" />
          <StatCard label="Guru aktif" value={String(counts.guru)} href="/admin/pengguna?peran=guru" />
          <StatCard label="Admin aktif" value={String(counts.admin)} href="/admin/pengguna?peran=admin" />
        </div>

        <Block
          title="Aktivitas terakhir"
          action={
            <Link href="/admin/log" className="text-sm font-semibold text-(--emas-tautan) hover:underline">
              Lihat log
            </Link>
          }
        >
          {activity.length === 0 ? (
            <p className="text-sm text-tinta-2">Belum ada aktivitas yang tercatat.</p>
          ) : (
            <ul className="grid gap-0.5">
              {activity.map((a) => {
                const ActionIcon = ACTION_ICON[a.action] ?? FileText;
                const label = AUDIT_TABLE_LABEL[a.table_name];
                return (
                  <li key={a.id}>
                    <Link
                      href={label ? `/admin/log?tabel=${a.table_name}` : "/admin/log"}
                      className="group grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2.5 rounded-md px-1.5 py-2 hover:bg-lembar-2"
                    >
                      <ActionIcon aria-hidden className="mt-0.5 size-5 text-tinta-2" />
                      <span className="grid min-w-0 gap-0.5 text-sm leading-snug">
                        <span className="text-tinta">
                          <span className="font-semibold">{a.actor}</span>
                          {isRole(a.actor_role) ? <span className="text-tinta-2"> ({ROLE_LABEL[a.actor_role]})</span> : null}{" "}
                          {AUDIT_ACTION_LABEL[a.action] ?? a.action}{" "}
                          <span className="group-hover:underline">{label ?? a.table_name}</span>
                        </span>
                        <span className="text-xs text-tinta-2">{formatRelative(a.created_at, now)}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Block>

        {charts ? (
          <>
            <SectionTitle>Statistik sekolah</SectionTitle>
            <Block title="Perkembangan jumlah siswa" description="Jumlah siswa yang terdaftar di kelas pada tiap tahun ajaran.">
              <StudentsPerYear points={charts.yearPoints} />
            </Block>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Block fill title="Komposisi pengguna" description="Akun aktif menurut peran.">
                <CompositionDonut
                  centerLabel="pengguna"
                  parts={[
                    { key: "siswa", label: "Siswa", count: counts.siswa, color: "var(--grafik-tugas, #1f4fa8)" },
                    { key: "guru", label: "Guru", count: counts.guru, color: "var(--grafik-kuis, #b8901a)" },
                    { key: "admin", label: "Admin", count: counts.admin, color: "var(--mapel-daun, #2f8f5b)" },
                  ]}
                />
              </Block>
              <Block title="Siswa per jenjang" description={semester ? `Semester ${semester.periode} ${semester.tahun_ajaran}.` : "Belum ada semester aktif."}>
                <LevelBars bars={charts.levelBars} />
              </Block>
            </div>
          </>
        ) : null}
      </div>
    </>
  );
}
