import { Gauge, ShieldCheck, Users, WarningDiamond, UploadSimple, FilePdf, ClockCounterClockwise } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { Panel } from "@/components/ui/panel";
import { StatCard } from "@/components/emas/stat-card";
import { ButtonLink } from "@/components/ui/button";
import { Sheet } from "@/components/ui/misc";

const PERINGATAN = [
  "2 mata pelajaran belum punya guru pengampu",
  "1 kelas belum punya wali kelas",
  "5 siswa belum punya nomor WhatsApp wali",
];

const AKTIVITAS = [
  { pelaku: "Admin TU", aksi: "Menambah akun siswa", waktu: "10 menit lalu" },
  { pelaku: "Bu Rina Sari", aksi: "Mengisi presensi Matematika VII-A", waktu: "1 jam lalu" },
  { pelaku: "Pak Hendra", aksi: "Membuat kuis Bab 2", waktu: "3 jam lalu" },
  { pelaku: "Admin TU", aksi: "Mengimpor 28 akun siswa", waktu: "Kemarin" },
];

export default function CanvasAdminHome() {
  return (
    <div className="grid gap-6" data-tema="emas">
      <PageTitle
        icon={<Gauge weight="fill" aria-hidden />}
        title="Beranda Admin"
        description="Tata Usaha · SMP Cendekia Darussalam"
        actions={<ButtonLink href="/canvas/admin/akun/impor" variant="kedua">
          <UploadSimple aria-hidden className="size-4" /> Impor CSV
        </ButtonLink>}
      />

      <Sheet className="grid gap-2 border-merah/40 bg-merah-muda/40 p-4">
        <p className="flex items-center gap-2 font-display font-bold text-merah">
          <WarningDiamond aria-hidden weight="fill" className="size-5" /> Perlu tindakan
        </p>
        <ul className="grid gap-1 text-sm text-tinta">
          {PERINGATAN.map((p) => (
            <li key={p} className="flex items-center gap-2">
              <span aria-hidden className="size-1.5 rounded-full bg-merah" />
              {p}
            </li>
          ))}
        </ul>
      </Sheet>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total siswa" value="327" />
        <StatCard label="Total guru" value="24" />
        <StatCard label="Total admin" value="3" />
        <StatCard label="Mata pelajaran" value="15" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Aksi cepat">
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/canvas/admin/akun/impor">
              <UploadSimple aria-hidden className="size-4" /> Impor akun CSV
            </ButtonLink>
            <ButtonLink href="/canvas/admin/akun/pdf" variant="kedua">
              <FilePdf aria-hidden className="size-4" /> PDF daftar akun
            </ButtonLink>
            <ButtonLink href="/canvas/admin/log-aktivitas" variant="kedua">
              <ClockCounterClockwise aria-hidden className="size-4" /> Log aktivitas
            </ButtonLink>
          </div>
          <div className="mt-4 grid gap-2 border-t border-garis pt-4 text-sm">
            <p className="flex items-center gap-2 text-tinta">
              <ShieldCheck aria-hidden className="size-4 text-sukses" /> Super admin aktif (1 akun bersama)
            </p>
            <p className="flex items-center gap-2 text-tinta">
              <Users aria-hidden className="size-4 text-tinta-2" /> Rata-rata akun aktif bulan ini: 289
            </p>
          </div>
        </Panel>

        <Panel title="Aktivitas terakhir">
          <ul className="divide-y divide-garis border-y border-garis">
            {AKTIVITAS.map((a, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="grid min-w-0 gap-0.5">
                  <span className="truncate font-medium text-tinta">{a.aksi}</span>
                  <span className="text-tinta-2">
                    {a.pelaku} · {a.waktu}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

    </div>
  );
}
