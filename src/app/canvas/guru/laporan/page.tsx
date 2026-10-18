import { FilePdf, WhatsappLogo, CheckSquare, Square } from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/misc";
import { Field, Input, Select } from "@/components/ui/field";

const SEKSI = [
  { label: "Presensi kehadiran", aktif: true },
  { label: "Tugas dan kuis", aktif: true },
  { label: "Hafalan (tahfiz)", aktif: false },
  { label: "Catatan wali kelas", aktif: true },
];

export default function CanvasGuruLaporan() {
  return (
    <div className="grid gap-6" data-tema="emas">
      <PageTitle
        icon={<FilePdf weight="fill" aria-hidden />}
        title="Ringkasan Laporan"
        description="Wali kelas VII-A · Bu Rina Sari"
        crumbs={[{ label: "Beranda", href: "/canvas/guru" }, { label: "Laporan" }]}
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 gap-6">
          <Panel title="Pengaturan laporan">
            <div className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Periode" htmlFor="periode">
                  <Select id="periode" defaultValue="minggu">
                    <option value="minggu">Minggu ini</option>
                    <option value="bulan">Bulan ini</option>
                    <option value="rentang">Rentang tanggal khusus</option>
                  </Select>
                </Field>
                <Field label="Cakupan siswa" htmlFor="cakupan">
                  <Select id="cakupan" defaultValue="semua">
                    <option value="semua">Semua siswa (ZIP)</option>
                    <option value="satu">Satu siswa</option>
                  </Select>
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Dari tanggal" htmlFor="dari">
                  <Input id="dari" type="date" defaultValue="2026-10-12" />
                </Field>
                <Field label="Sampai tanggal" htmlFor="sampai">
                  <Input id="sampai" type="date" defaultValue="2026-10-18" />
                </Field>
              </div>

              <fieldset className="grid gap-2">
                <legend className="mb-1 text-sm font-medium text-tinta">Seksi laporan</legend>
                {SEKSI.map((s) => (
                  <label key={s.label} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-kontrol border border-garis bg-lembar px-4">
                    {s.aktif ? (
                      <CheckSquare aria-hidden weight="fill" className="size-5 text-biru" />
                    ) : (
                      <Square aria-hidden className="size-5 text-tinta-2" />
                    )}
                    <span className="text-[0.9375rem] text-tinta">{s.label}</span>
                  </label>
                ))}
              </fieldset>

              <div className="flex flex-wrap gap-2 border-t border-garis pt-4">
                <Button>
                  <FilePdf aria-hidden weight="fill" className="size-4" /> Buat PDF
                </Button>
                <Button variant="kedua">
                  <FilePdf aria-hidden className="size-4" /> Unduh ZIP semua siswa
                </Button>
              </div>
            </div>
          </Panel>
        </div>

        <div className="grid min-w-0 gap-6">
          <Panel title="Pratinjau">
            <Sheet className="grid gap-2 p-4 text-sm">
              <p className="font-display font-bold text-tinta">Ringkasan Laporan Belajar</p>
              <p className="text-tinta-2">Ahmad Rizki · VII-A</p>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-garis pt-3">
                <dt className="text-tinta-2">Kehadiran</dt>
                <dd className="angka text-right font-medium text-tinta">94%</dd>
                <dt className="text-tinta-2">Rata-rata tugas</dt>
                <dd className="angka text-right font-medium text-tinta">90</dd>
                <dt className="text-tinta-2">Rata-rata kuis</dt>
                <dd className="angka text-right font-medium text-tinta">85</dd>
              </dl>
            </Sheet>
            <Button variant="kedua" className="mt-3 w-full">
              <WhatsappLogo aria-hidden weight="fill" className="size-4" /> Bagikan via WhatsApp
            </Button>
          </Panel>
        </div>
      </div>
    </div>
  );
}
