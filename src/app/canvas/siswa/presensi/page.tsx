import { CalendarCheck } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { Panel } from "@/components/ui/panel";
import { StatCard } from "@/components/emas/stat-card";

const REKAP = [
  { tanggal: "18 Okt 2026", mapel: "Matematika", status: "Hadir" },
  { tanggal: "18 Okt 2026", mapel: "IPA", status: "Hadir" },
  { tanggal: "17 Okt 2026", mapel: "Bahasa Indonesia", status: "Izin" },
  { tanggal: "16 Okt 2026", mapel: "Matematika", status: "Hadir" },
  { tanggal: "15 Okt 2026", mapel: "Bahasa Inggris", status: "Sakit" },
  { tanggal: "14 Okt 2026", mapel: "IPA", status: "Hadir" },
];

const TONE: Record<string, string> = {
  Hadir: "text-(--grafik-hadir)",
  Sakit: "text-(--grafik-sakit)",
  Izin: "text-(--grafik-izin)",
  Alpa: "text-(--grafik-alpa)",
};

export default function CanvasSiswaPresensi() {
  return (
    <div className="grid gap-6">
      <PageTitle
        icon={<CalendarCheck weight="fill" aria-hidden />}
        title="Presensi"
        description="Rekap kehadiranmu pada semester ini"
        crumbs={[{ label: "Beranda", href: "/canvas/siswa" }, { label: "Presensi" }]}
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Hadir" value="48" />
        <StatCard label="Sakit" value="2" />
        <StatCard label="Izin" value="1" />
        <StatCard label="Alpa" value="0" />
      </div>

      <Panel title="Riwayat kehadiran">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-garis text-tinta-2">
                <th className="py-2.5 pr-4 font-medium">Tanggal</th>
                <th className="py-2.5 pr-4 font-medium">Mata pelajaran</th>
                <th className="py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-garis">
              {REKAP.map((r, i) => (
                <tr key={i}>
                  <td className="angka py-3 pr-4 text-tinta">{r.tanggal}</td>
                  <td className="py-3 pr-4 text-tinta">{r.mapel}</td>
                  <td className={`py-3 font-semibold ${TONE[r.status]}`}>{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
