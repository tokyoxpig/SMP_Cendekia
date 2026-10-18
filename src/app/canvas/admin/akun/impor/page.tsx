import { UploadSimple, FileCsv, DownloadSimple, WarningCircle, CheckCircle } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";

const BARIS = [
  { baris: 2, nama: "Ahmad Rizki", nisn: "0091234567", kelas: "VII-A", wa: "081234567890", status: "ok" },
  { baris: 3, nama: "Aisha Nabila", nisn: "0091234568", kelas: "VII-A", wa: "081298765432", status: "ok" },
  { baris: 4, nama: "Bayu Pratama", nisn: "0091234569", kelas: "VII-B", wa: "081200000000", status: "ok" },
  { baris: 5, nama: "Dewi Safitri", nisn: "0091234567", kelas: "VII-A", wa: "081211112222", status: "duplikat" },
  { baris: 6, nama: "Fikri Maulana", nisn: "0091234571", kelas: "VII-C", wa: "0812", status: "kelas" },
];

export default function CanvasAdminImpor() {
  const valid = BARIS.filter((b) => b.status === "ok").length;
  const invalid = BARIS.length - valid;

  return (
    <div className="grid gap-6" data-tema="emas">
      <PageTitle
        icon={<UploadSimple weight="fill" aria-hidden />}
        title="Impor Akun (CSV)"
        description="Unggah berkas, periksa tiap baris, lalu konfirmasi"
        crumbs={[{ label: "Beranda", href: "/canvas/admin" }, { label: "Impor CSV" }]}
        actions={
          <Button variant="kedua">
            <DownloadSimple aria-hidden className="size-4" /> Unduh template
          </Button>
        }
      />

      <Panel title="1. Unggah berkas">
        <label className="grid cursor-pointer justify-items-center gap-2 rounded-panel border-2 border-dashed border-garis-kuat bg-lembar-2/50 px-6 py-10 text-center transition-colors hover:border-biru">
          <FileCsv aria-hidden className="size-9 text-tinta-2" />
          <span className="text-sm text-tinta">Tarik berkas CSV ke sini, atau klik untuk memilih</span>
          <span className="text-xs text-tinta-2">Format UTF-8 · kolom: nama, NISN, kelas, nama wali, no WA wali</span>
          <input type="file" className="sr-only" />
        </label>
      </Panel>

      <Panel
        title="2. Periksa baris"
        action={
          <div className="flex items-center gap-2">
            <StatusChip tone="sukses">{valid} valid</StatusChip>
            <StatusChip tone="merah">{invalid} bermasalah</StatusChip>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-garis text-tinta-2">
                <th className="py-2.5 pr-4 font-medium">Baris</th>
                <th className="py-2.5 pr-4 font-medium">Nama</th>
                <th className="py-2.5 pr-4 font-medium">NISN</th>
                <th className="py-2.5 pr-4 font-medium">Kelas</th>
                <th className="py-2.5 pr-4 font-medium">No WA wali</th>
                <th className="py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-garis">
              {BARIS.map((b) => (
                <tr key={b.baris} className={b.status !== "ok" ? "bg-merah-muda/40" : undefined}>
                  <td className="angka py-3 pr-4 text-tinta-2">{b.baris}</td>
                  <td className="py-3 pr-4 font-medium text-tinta">{b.nama}</td>
                  <td className="angka py-3 pr-4 text-tinta">{b.nisn}</td>
                  <td className="py-3 pr-4 text-tinta">{b.kelas}</td>
                  <td className="angka py-3 pr-4 text-tinta">{b.wa}</td>
                  <td className="py-3">
                    {b.status === "ok" ? (
                      <span className="flex items-center gap-1.5 text-sukses">
                        <CheckCircle aria-hidden weight="fill" className="size-4" /> Siap
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-merah">
                        <WarningCircle aria-hidden weight="fill" className="size-4" />
                        {b.status === "duplikat" ? "NISN duplikat" : "Kelas tidak ada"}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Sheet className="mt-4 flex flex-wrap items-center justify-between gap-3 border-biru/30 bg-biru-muda/50 p-4">
          <p className="text-sm text-tinta">
            <span className="font-semibold">{valid} akun</span> siap dibuat. {invalid} baris bermasalah akan dilewati.
          </p>
          <Button>Konfirmasi impor</Button>
        </Sheet>
      </Panel>
    </div>
  );
}
