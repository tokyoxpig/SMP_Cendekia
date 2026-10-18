import { ChartLineUp, DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";

const BARIS = [
  { nama: "Ahmad Rizki", tugas: 90, kuis: 85 },
  { nama: "Aisha Nabila", tugas: 88, kuis: 92 },
  { nama: "Bayu Pratama", tugas: 75, kuis: 70 },
  { nama: "Dewi Safitri", tugas: 95, kuis: 90 },
  { nama: "Fikri Maulana", tugas: null, kuis: 80 },
];

function warna(n: number | null) {
  if (n === null) return "text-tinta-2";
  if (n >= 85) return "text-sukses";
  if (n >= 70) return "text-tinta";
  return "text-merah";
}

export default function CanvasGuruNilai() {
  return (
    <div className="grid gap-6" data-tema="emas">
      <PageTitle
        icon={<ChartLineUp weight="fill" aria-hidden />}
        title="Nilai"
        description="Rekap nilai per siswa · Matematika VII-A"
        crumbs={[{ label: "Beranda", href: "/canvas/guru" }, { label: "Nilai" }]}
        actions={
          <Button variant="kedua">
            <DownloadSimple aria-hidden className="size-4" /> Ekspor CSV
          </Button>
        }
      />

      <Panel title="Rekap nilai">
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <label className="grid gap-1.5 text-sm font-medium text-tinta">
            Kelas
            <Select defaultValue="viia">
              <option value="viia">VII-A</option>
              <option value="viib">VII-B</option>
            </Select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-tinta">
            Mata pelajaran
            <Select defaultValue="mtk">
              <option value="mtk">Matematika</option>
            </Select>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-garis text-tinta-2">
                <th className="py-2.5 pr-4 font-medium">No</th>
                <th className="py-2.5 pr-4 font-medium">Nama siswa</th>
                <th className="py-2.5 pr-4 font-medium">Tugas</th>
                <th className="py-2.5 font-medium">Kuis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-garis">
              {BARIS.map((b, i) => (
                <tr key={b.nama}>
                  <td className="angka py-3 pr-4 text-tinta-2">{i + 1}</td>
                  <td className="py-3 pr-4 font-medium text-tinta">{b.nama}</td>
                  <td className={`angka py-3 pr-4 font-display text-lg font-bold ${warna(b.tugas)}`}>
                    {b.tugas ?? "—"}
                  </td>
                  <td className={`angka py-3 font-display text-lg font-bold ${warna(b.kuis)}`}>{b.kuis}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
