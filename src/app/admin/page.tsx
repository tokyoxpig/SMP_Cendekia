import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle, FileText, PencilSimple, PlusCircle, Trash } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { getAdminCharts, getAdminOverview, getRecentAudit } from "@/lib/data/admin";
import { DataWarnings } from "@/components/data-warnings";
import { Block } from "@/components/emas/block";
import { CompositionDonut, LevelBars, StudentsPerYear } from "@/components/charts/admin-charts";
import { JudulBagian, KepalaTanggal, TautanSemua } from "@/components/kalender/kalender";
import { AUDIT_ACTION_LABEL, AUDIT_TABLE_LABEL } from "@/lib/audit-labels";
import { formatRelative } from "@/lib/format";

export const metadata: Metadata = { title: "Beranda Admin" };

const ACTION_ICON: Record<string, typeof FileText> = { INSERT: PlusCircle, UPDATE: PencilSimple, DELETE: Trash, EVENT: FileText };

// Beranda Admin (PRD v1.3), tema Kalender Sekolah seperti beranda guru dan siswa:
// pita tanggal navy dengan jumlah akun aktif, lalu data yang perlu ditindak di kolom utama
// dan aktivitas terakhir di kolom samping. Grafik statistik sekolah hanya untuk Super Admin.
export default async function AdminHome() {
  const viewer = await requireRole("admin");
  const [{ semester, counts, warnings }, activity] = await Promise.all([getAdminOverview(), getRecentAudit(8)]);
  const charts = viewer.isSuperAdmin ? await getAdminCharts(semester) : null;
  const now = new Date();

  const jumlah = [
    { n: counts.siswa, label: "siswa aktif", href: "/admin/pengguna?peran=siswa" },
    { n: counts.guru, label: "guru aktif", href: "/admin/pengguna?peran=guru" },
    { n: counts.admin, label: "admin aktif", href: viewer.isSuperAdmin ? "/admin/akun-admin" : "/admin/pengguna" },
  ];

  return (
    <div className="grid grid-cols-1 gap-8">
      <h1 className="sr-only">Beranda</h1>

      <KepalaTanggal
        now={now}
        sapaan={`Assalamu'alaikum, ${viewer.fullName}`}
        keterangan={semester ? `Semester aktif: ${semester.periode} ${semester.tahun_ajaran}` : "Belum ada semester aktif."}
        ringkas
      >
        <ul aria-label="Akun aktif" className="flex flex-wrap gap-x-8 gap-y-3">
          {jumlah.map((j) => (
            <li key={j.label}>
              <Link href={j.href} className="group flex items-baseline gap-2 rounded-kontrol text-white">
                <span className="angka text-[1.75rem] font-black leading-none">{j.n}</span>
                <span className="text-[0.9375rem] text-(--emas-on-navy-2) underline decoration-white/30 underline-offset-4 group-hover:text-white group-hover:decoration-white">
                  {j.label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </KepalaTanggal>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="grid min-w-0 gap-8">
          <section aria-labelledby="judul-tindak">
            <JudulBagian id="judul-tindak" tingkat={1}>
              Perlu ditindak{warnings.length ? <span className="ml-2 align-middle text-[1rem] font-bold text-tinta-2">({warnings.length})</span> : null}
            </JudulBagian>
            {warnings.length ? (
              <DataWarnings warnings={warnings} />
            ) : (
              <p className="flex items-center gap-2 rounded-panel bg-lembar px-5 py-4 text-sukses">
                <CheckCircle aria-hidden className="size-5 shrink-0" weight="bold" />
                Data sekolah sudah lengkap. Tidak ada yang perlu ditindak.
              </p>
            )}
          </section>

          {charts ? (
            <section aria-labelledby="judul-statistik" className="grid gap-5">
              <JudulBagian id="judul-statistik">Statistik sekolah</JudulBagian>
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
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
              {/* Garis baru bermakna setelah ada dua tahun ajaran; sebelum itu cukup satu kalimat */}
              {charts.yearPoints.length > 1 ? (
                <Block title="Perkembangan jumlah siswa" description="Jumlah siswa yang terdaftar di kelas pada tiap tahun ajaran.">
                  <StudentsPerYear points={charts.yearPoints} />
                </Block>
              ) : charts.yearPoints.length === 1 ? (
                <p className="text-[0.9375rem] text-tinta-2">
                  Perkembangan jumlah siswa per tahun ajaran tampil mulai tahun ajaran berikutnya. Tahun ajaran {charts.yearPoints[0].label}:{" "}
                  <span className="angka font-semibold text-tinta">{charts.yearPoints[0].value} siswa</span>.
                </p>
              ) : null}
            </section>
          ) : null}
        </div>

        <section aria-labelledby="judul-aktivitas" className="min-w-0">
          <JudulBagian id="judul-aktivitas" tingkat={3} aksi={<TautanSemua href="/admin/log">Lihat log</TautanSemua>}>
            Aktivitas terakhir
          </JudulBagian>
          {activity.length === 0 ? (
            <p className="rounded-panel bg-lembar px-5 py-4 text-tinta-2">Belum ada perubahan data yang tercatat.</p>
          ) : (
            <ul className="divide-y divide-garis rounded-panel bg-lembar">
              {activity.map((a) => {
                const ActionIcon = ACTION_ICON[a.action] ?? FileText;
                const label = AUDIT_TABLE_LABEL[a.table_name];
                return (
                  <li key={a.id}>
                    <Link
                      href={label ? `/admin/log?tabel=${a.table_name}` : "/admin/log"}
                      className="group grid grid-cols-[1.25rem_minmax(0,1fr)] gap-3 px-4 py-3 hover:bg-lembar-2"
                    >
                      <ActionIcon aria-hidden className="mt-0.5 size-5 text-tinta-3" />
                      <span className="grid min-w-0 gap-0.5 text-[0.9375rem] leading-snug">
                        <span className="text-tinta">
                          <span className="font-semibold">{a.actor}</span>
                          {a.roleLabel ? <span className="text-tinta-2"> ({a.roleLabel})</span> : null}{" "}
                          {AUDIT_ACTION_LABEL[a.action] ?? a.action}{" "}
                          <span className="group-hover:underline">{label ?? a.table_name}</span>
                        </span>
                        <span className="text-[0.8125rem] text-tinta-2">{formatRelative(a.created_at, now)}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
