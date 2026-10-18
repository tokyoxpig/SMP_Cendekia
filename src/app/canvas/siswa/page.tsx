import Link from "next/link";
import { Gauge, Clock, ClipboardText, Exam, CaretRight } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { Panel } from "@/components/ui/panel";
import { Sheet, Stabilo } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";
import { CourseTile } from "@/components/canvas/course-tile";

const MAPEL = [
  { nama: "Matematika", kode: "MTK", guru: "Bu Rina Sari", progres: 75, tugas: 2 },
  { nama: "Ilmu Pengetahuan Alam", kode: "IPA", guru: "Pak Hendra", progres: 60, tugas: 1 },
  { nama: "Bahasa Indonesia", kode: "BIND", guru: "Bu Nur Aisyah", progres: 40, tugas: 3 },
];

const NILAI = [
  { judul: "Kuis Bab 1", mapel: "IPA", nilai: 85, jenis: "kuis" },
  { judul: "Latihan Aljabar", mapel: "Matematika", nilai: 90, jenis: "tugas" },
  { judul: "Menulis Puisi", mapel: "Bahasa Indonesia", nilai: 78, jenis: "tugas" },
];

const KEHADIRAN = [
  { label: "Hadir", value: "48", tone: "var(--grafik-hadir)" },
  { label: "Sakit", value: "2", tone: "var(--grafik-sakit)" },
  { label: "Izin", value: "1", tone: "var(--grafik-izin)" },
  { label: "Alpa", value: "0", tone: "var(--grafik-alpa)" },
];

export default function CanvasSiswaHome() {
  return (
    <div className="grid gap-6">
      <PageTitle
        icon={<Gauge weight="fill" aria-hidden />}
        title="Beranda"
        description="Halo, Ahmad Rizki — VII-A · Semester Ganjil 2026/2027"
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 gap-6">
          <Panel title="Linimasa">
            <ul className="grid gap-2">
              <TodoRow
                href="/canvas/siswa/tugas/1"
                title="Latihan Soal Pecahan"
                meta="Tugas · Matematika · Bu Rina Sari"
                urgent="Selasa, 22 Okt · 23:59"
              />
              <TodoRow
                href="/canvas/siswa/kuis/1"
                title="Kuis Bab 1: Klasifikasi Makhluk Hidup"
                meta="Kuis · IPA · Pak Hendra · 30 menit"
                chip={<StatusChip tone="sukses">Sedang dibuka</StatusChip>}
              />
              <TodoRow
                href="/canvas/siswa/tugas/2"
                title="Rangkuman Bab 3: Teks Eksposisi"
                meta="Tugas · Bahasa Indonesia · Bu Nur Aisyah"
                urgent="Sabtu, 25 Okt · 23:59"
              />
            </ul>
          </Panel>

          <Panel title="Mata pelajaranmu" action={<SeeAll href="/canvas/siswa/mapel" />}>
            <div className="grid gap-3 sm:grid-cols-2">
              {MAPEL.map((m, i) => (
                <CourseTile
                  key={m.kode}
                  index={i}
                  nama={m.nama}
                  kode={m.kode}
                  guru={m.guru}
                  href="/canvas/siswa/mapel"
                  meta={`${m.progres}% selesai`}
                  aside={m.tugas ? <StatusChip tone="stabilo">{m.tugas} tugas</StatusChip> : null}
                />
              ))}
            </div>
          </Panel>

          <div className="grid gap-6 xl:grid-cols-2">
            <Panel title="Nilai terbaru" action={<SeeAll href="/canvas/siswa/nilai" />}>
              <ul>
                {NILAI.map((n) => {
                  const Icon = n.jenis === "tugas" ? ClipboardText : Exam;
                  return (
                    <li
                      key={n.judul}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-garis py-2.5 last:border-0"
                    >
                      <span className="grid min-w-0 gap-0.5 leading-snug">
                        <span className="text-[0.8125rem] text-tinta-2">
                          {n.jenis === "tugas" ? "Tugas" : "Kuis"} · {n.mapel}
                        </span>
                        <span className="truncate font-medium text-tinta">{n.judul}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="angka font-display text-xl font-bold text-tinta">{n.nilai}</span>
                        <Icon aria-hidden className="size-4 text-tinta-3" />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Panel>

            <Panel title="Kehadiran" action={<SeeAll href="/canvas/siswa/presensi" />}>
              <ul>
                {KEHADIRAN.map((k) => (
                  <li key={k.label} className="flex items-center gap-3 border-b border-garis py-2 last:border-0">
                    <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: k.tone }} />
                    <span className="text-[0.9375rem] text-tinta-2">{k.label}</span>
                    <span className="angka ml-auto font-display text-[0.9375rem] font-bold text-tinta">
                      {k.value}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 border-t border-garis pt-3 text-[0.8125rem] text-tinta-2">
                Persentase kehadiran{" "}
                <span className="angka font-semibold text-tinta">94%</span> dari 51 pertemuan.
              </p>
            </Panel>
          </div>
        </div>

        <div className="grid min-w-0 gap-6">
          <Panel title="Tenggat terdekat">
            <p className="rounded-kontrol bg-stabilo-muda px-3 py-2 text-sm text-tinta">
              <span className="font-semibold">Latihan Soal Pecahan</span> harus dikumpulkan dalam{" "}
              <Stabilo>kurang dari 48 jam</Stabilo>.
            </p>
          </Panel>
          <Panel title="Kalender">
            <Sheet className="p-4">
              <div className="grid grid-cols-7 gap-1 text-center text-xs text-tinta-2">
                {["S", "S", "R", "K", "J", "S", "A"].map((d, i) => (
                  <span key={i} className="py-1 font-semibold">
                    {d}
                  </span>
                ))}
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <span
                    key={d}
                    className={
                      d === 18
                        ? "grid aspect-square place-items-center rounded-kontrol bg-biru font-semibold text-on-biru"
                        : [22, 25].includes(d)
                          ? "grid aspect-square place-items-center rounded-kontrol bg-stabilo-muda font-semibold text-tinta"
                          : "grid aspect-square place-items-center rounded-kontrol text-tinta"
                    }
                  >
                    {d}
                  </span>
                ))}
              </div>
            </Sheet>
            <p className="mt-3 flex items-center gap-2 text-xs text-tinta-2">
              <span className="size-3 rounded-sm bg-stabilo-muda" /> Ada tenggat tugas/kuis
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}

function SeeAll({ href }: { href: string }) {
  return (
    <Link href={href} className="text-sm font-medium text-biru hover:underline">
      Semua
    </Link>
  );
}

function TodoRow({
  href,
  title,
  meta,
  urgent,
  chip,
}: {
  href: string;
  title: string;
  meta: string;
  urgent?: string;
  chip?: React.ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-garis py-3 transition-colors last:border-0 hover:bg-lembar-2"
      >
        <span className="grid min-w-0 gap-0.5 leading-snug">
          <span className="truncate font-medium text-tinta group-hover:underline">{title}</span>
          <span className="truncate text-[0.8125rem] text-tinta-2">{meta}</span>
          {urgent ? (
            <span className="flex items-center gap-1.5 text-[0.8125rem] text-tinta-2">
              <Clock aria-hidden className="size-3.5" />
              <Stabilo>{urgent}</Stabilo>
            </span>
          ) : null}
        </span>
        <span className="flex items-center gap-2">
          {chip}
          <CaretRight aria-hidden className="size-4 text-tinta-3" />
        </span>
      </Link>
    </li>
  );
}
