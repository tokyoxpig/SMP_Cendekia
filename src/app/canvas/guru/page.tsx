import Link from "next/link";
import {
  Gauge,
  ChalkboardTeacher,
  ClipboardText,
  Exam,
  UserCheck,
  Timer,
  FilePdf,
} from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { Panel } from "@/components/ui/panel";
import { StatCard } from "@/components/emas/stat-card";
import { Sheet } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";
import { Button, ButtonLink } from "@/components/ui/button";

const KELAS = [
  { nama: "Matematika", kelas: "VII-A", siswa: 28 },
  { nama: "Matematika", kelas: "VII-B", siswa: 27 },
  { nama: "Matematika", kelas: "VIII-A", siswa: 30 },
];

export default function CanvasGuruHome() {
  return (
    <div className="grid gap-6" data-tema="emas">
      <PageTitle
        icon={<Gauge weight="fill" aria-hidden />}
        title="Beranda"
        description="Bu Rina Sari · Guru Matematika · Wali Kelas VII-A"
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Tugas belum dinilai" value="8" />
        <StatCard label="Esai kuis belum dinilai" value="3" />
        <StatCard label="Presensi belum diisi" value="2" tone="merah" />
        <StatCard label="Kuis berlangsung" value="1" />
      </div>

      <Panel title="Mata pelajaran yang diampu">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {KELAS.map((k, i) => (
            <Sheet key={i} className="grid gap-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="grid gap-0.5">
                  <p className="flex items-center gap-2 font-display font-bold text-tinta">
                    <ChalkboardTeacher aria-hidden className="size-5 text-biru" />
                    {k.nama}
                  </p>
                  <p className="text-sm text-tinta-2">
                    Kelas {k.kelas} · {k.siswa} siswa
                  </p>
                </div>
                <StatusChip tone="netral">{k.kelas}</StatusChip>
              </div>
              <div className="flex flex-wrap gap-2">
                <ButtonLink href="/canvas/guru/presensi" variant="kedua" size="sm">
                  Presensi
                </ButtonLink>
                <ButtonLink href="/canvas/guru/tugas" variant="kedua" size="sm">
                  Tugas
                </ButtonLink>
                <ButtonLink href="/canvas/guru/kuis" variant="kedua" size="sm">
                  Kuis
                </ButtonLink>
                <ButtonLink href="/canvas/guru/nilai" variant="polos" size="sm">
                  Nilai
                </ButtonLink>
              </div>
            </Sheet>
          ))}
        </div>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Perlu dinilai" action={<Link href="/canvas/guru/nilai" className="text-sm font-medium text-(--emas-tautan) hover:underline">Semua</Link>}>
          <ul className="grid gap-2">
            <GradingRow Icon={ClipboardText} title="Latihan Soal Pecahan" sub="Matematika VII-A · 12 dari 28 terkumpul" />
            <GradingRow Icon={Exam} title="Kuis Bab 1 (esai)" sub="IPA VII-B · 9 esai menunggu" />
            <GradingRow Icon={ClipboardText} title="Rangkuman Bab 3" sub="Matematika VII-A · 5 dari 28 terkumpul" />
          </ul>
        </Panel>

        <Panel title="Wali kelas — VII-A">
          <div className="grid gap-3">
            <p className="text-[0.9375rem] text-tinta">
              Susun ringkasan laporan untuk wali murid, lalu bagikan lewat WhatsApp.
            </p>
            <div className="flex flex-wrap gap-2">
              <ButtonLink href="/canvas/guru/laporan">
                <FilePdf aria-hidden weight="fill" className="size-4" />
                Buat laporan PDF
              </ButtonLink>
              <ButtonLink href="/canvas/guru/presensi" variant="kedua">
                <UserCheck aria-hidden className="size-4" />
                Isi presensi
              </ButtonLink>
            </div>
            <div className="mt-1 flex items-center gap-2 rounded-kontrol bg-stabilo-muda px-3 py-2 text-sm text-tinta">
              <Timer aria-hidden className="size-4" />
              <span>2 presensi pertemuan minggu ini belum diisi.</span>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function GradingRow({ Icon, title, sub }: { Icon: typeof ClipboardText; title: string; sub: string }) {
  return (
    <li className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-3 rounded-kontrol border border-garis bg-lembar p-3">
      <span aria-hidden className="grid size-9 place-items-center rounded-full bg-lembar-2 text-tinta-2">
        <Icon className="size-5" />
      </span>
      <span className="grid min-w-0 gap-0.5">
        <span className="truncate font-semibold text-tinta">{title}</span>
        <span className="truncate text-sm text-tinta-2">{sub}</span>
      </span>
      <Button variant="bahaya" size="sm">
        Nilai
      </Button>
    </li>
  );
}
