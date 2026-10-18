import { ClockCounterClockwise, MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { Panel } from "@/components/ui/panel";
import { Input, Select } from "@/components/ui/field";
import { StatusChip } from "@/components/ui/status-chip";

const LOG = [
  { waktu: "18 Okt 2026 · 09:12", pelaku: "Admin TU", peran: "admin", aksi: "Menambah akun siswa", entitas: "Ahmad Rizki" },
  { waktu: "18 Okt 2026 · 08:40", pelaku: "Bu Rina Sari", peran: "guru", aksi: "Mengisi presensi", entitas: "Matematika VII-A" },
  { waktu: "18 Okt 2026 · 07:55", pelaku: "Pak Hendra", peran: "guru", aksi: "Membuat kuis", entitas: "Kuis Bab 2: Wujud Zat" },
  { waktu: "17 Okt 2026 · 16:20", pelaku: "Admin TU", peran: "admin", aksi: "Mengubah pengampu", entitas: "IPA VII-B" },
  { waktu: "17 Okt 2026 · 14:03", pelaku: "Ahmad Rizki", peran: "siswa", aksi: "Mengumpulkan tugas", entitas: "Latihan Soal Pecahan" },
];

const TONE: Record<string, "sukses" | "stabilo" | "netral"> = {
  admin: "stabilo",
  guru: "sukses",
  siswa: "netral",
};

export default function CanvasAdminLog() {
  return (
    <div className="grid gap-6" data-tema="emas">
      <PageTitle
        icon={<ClockCounterClockwise weight="fill" aria-hidden />}
        title="Log Aktivitas"
        description="Riwayat perubahan data (hanya baca)"
        crumbs={[{ label: "Beranda", href: "/canvas/admin" }, { label: "Log Aktivitas" }]}
      />

      <Panel title="Filter">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="grid gap-1.5 text-sm font-medium text-tinta">
            Cari
            <div className="relative">
              <MagnifyingGlass aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-tinta-2" />
              <Input className="pl-9" placeholder="Nama pelaku atau entitas" />
            </div>
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-tinta">
            Peran
            <Select defaultValue="">
              <option value="">Semua peran</option>
              <option value="admin">Admin</option>
              <option value="guru">Guru</option>
              <option value="siswa">Siswa</option>
            </Select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-tinta">
            Aksi
            <Select defaultValue="">
              <option value="">Semua aksi</option>
              <option value="buat">Buat</option>
              <option value="ubah">Ubah</option>
              <option value="hapus">Hapus</option>
            </Select>
          </label>
        </div>
      </Panel>

      <Panel title="Riwayat">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-garis text-tinta-2">
                <th className="py-2.5 pr-4 font-medium">Waktu</th>
                <th className="py-2.5 pr-4 font-medium">Pelaku</th>
                <th className="py-2.5 pr-4 font-medium">Peran</th>
                <th className="py-2.5 pr-4 font-medium">Aksi</th>
                <th className="py-2.5 font-medium">Entitas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-garis">
              {LOG.map((l, i) => (
                <tr key={i}>
                  <td className="angka whitespace-nowrap py-3 pr-4 text-tinta-2">{l.waktu}</td>
                  <td className="py-3 pr-4 font-medium text-tinta">{l.pelaku}</td>
                  <td className="py-3 pr-4">
                    <StatusChip tone={TONE[l.peran]}>{l.peran}</StatusChip>
                  </td>
                  <td className="py-3 pr-4 text-tinta">{l.aksi}</td>
                  <td className="py-3 text-tinta-2">{l.entitas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
