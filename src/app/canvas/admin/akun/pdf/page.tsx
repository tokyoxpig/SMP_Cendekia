import { FilePdf, Eye, WarningCircle, DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/misc";

const AKUN = [
  { nama: "Ahmad Rizki", username: "ahmad.rizki", sandi: "cd-8f3k2", peran: "Siswa" },
  { nama: "Aisha Nabila", username: "aisha.nabila", sandi: "cd-2m9x7", peran: "Siswa" },
  { nama: "Bu Rina Sari", username: "rina.sari", sandi: "cd-5p1q4", peran: "Guru" },
];

export default function CanvasAdminPdf() {
  return (
    <div className="grid gap-6" data-tema="emas">
      <PageTitle
        icon={<FilePdf weight="fill" aria-hidden />}
        title="PDF Daftar Akun"
        description="Bagikan daftar username dan kata sandi sekali saja"
        crumbs={[{ label: "Beranda", href: "/canvas/admin" }, { label: "PDF Daftar Akun" }]}
        actions={
          <Button>
            <DownloadSimple aria-hidden weight="fill" className="size-4" /> Unduh PDF
          </Button>
        }
      />

      <Sheet className="flex items-start gap-2 border-merah/40 bg-merah-muda/40 p-4 text-sm text-tinta">
        <WarningCircle aria-hidden weight="bold" className="mt-0.5 size-4 shrink-0 text-merah" />
        <span>
          Kata sandi hanya ditampilkan sekali di halaman ini. Setelah ditutup, kata sandi tidak dapat dilihat lagi.
          Bagikan berkas PDF hanya kepada yang berhak.
        </span>
      </Sheet>

      <Panel title="Pratinjau daftar akun">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-garis text-tinta-2">
                <th className="py-2.5 pr-4 font-medium">Nama</th>
                <th className="py-2.5 pr-4 font-medium">Username</th>
                <th className="py-2.5 pr-4 font-medium">Kata sandi</th>
                <th className="py-2.5 font-medium">Peran</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-garis">
              {AKUN.map((a) => (
                <tr key={a.username}>
                  <td className="py-3 pr-4 font-medium text-tinta">{a.nama}</td>
                  <td className="angka py-3 pr-4 text-tinta">{a.username}</td>
                  <td className="py-3 pr-4">
                    <span className="angka rounded-kontrol bg-lembar-2 px-2 py-1 text-tinta">{a.sandi}</span>
                  </td>
                  <td className="py-3 text-tinta">{a.peran}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-garis pt-4">
          <Button>
            <Eye aria-hidden className="size-4" /> Tampilkan sekali lagi
          </Button>
          <Button variant="kedua">
            <DownloadSimple aria-hidden className="size-4" /> Unduh sebagai CSV
          </Button>
        </div>
      </Panel>
    </div>
  );
}
