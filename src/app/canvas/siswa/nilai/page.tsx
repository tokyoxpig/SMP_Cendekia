import { ChartLineUp } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { Panel } from "@/components/ui/panel";
import { StatusChip } from "@/components/ui/status-chip";

const NILAI: Record<string, { jenis: string; judul: string; nilai: number | null }[]> = {
  Matematika: [
    { jenis: "Tugas", judul: "Latihan Aljabar", nilai: 90 },
    { jenis: "Kuis", judul: "Kuis Bab 1", nilai: 85 },
    { jenis: "Tugas", judul: "Latihan Soal Pecahan", nilai: null },
  ],
  IPA: [
    { jenis: "Kuis", judul: "Kuis Bab 1", nilai: 85 },
    { jenis: "Tugas", judul: "Laporan Pengamatan", nilai: 88 },
  ],
  "Bahasa Indonesia": [{ jenis: "Tugas", judul: "Menulis Puisi", nilai: 78 }],
};

export default function CanvasSiswaNilai() {
  return (
    <div className="grid gap-6">
      <PageTitle
        icon={<ChartLineUp weight="fill" aria-hidden />}
        title="Nilai"
        description="Nilai bersifat indikatif dan ditampilkan setelah dinilai guru"
        crumbs={[{ label: "Beranda", href: "/canvas/siswa" }, { label: "Nilai" }]}
      />

      {Object.entries(NILAI).map(([mapel, daftar]) => (
        <Panel key={mapel} title={mapel}>
          <ul className="divide-y divide-garis border-y border-garis">
            {daftar.map((n, i) => (
              <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                <span className="grid min-w-0 gap-0.5">
                  <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-tinta-2">{n.jenis}</span>
                  <span className="truncate font-medium text-tinta">{n.judul}</span>
                </span>
                {n.nilai === null ? (
                  <StatusChip tone="netral">Belum dinilai</StatusChip>
                ) : (
                  <span className="angka font-display text-2xl font-bold text-tinta">{n.nilai}</span>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      ))}
    </div>
  );
}
