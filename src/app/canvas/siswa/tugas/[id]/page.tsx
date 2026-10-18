import {
  ClipboardText,
  UploadSimple,
  LinkSimple,
  Clock,
  WarningCircle,
  PaperPlaneTilt,
} from "@phosphor-icons/react/dist/ssr";
import { PageTitle } from "@/components/emas/page-title";
import { Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Sheet, Stabilo } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";
import { Field, Input, Textarea } from "@/components/ui/field";

export default function CanvasTugasKumpul() {
  return (
    <div className="grid gap-6">
      <PageTitle
        icon={<ClipboardText weight="fill" aria-hidden />}
        title="Latihan Soal Pecahan"
        description="Matematika · Bu Rina Sari"
        crumbs={[{ label: "Tugas", href: "/canvas/siswa" }, { label: "Latihan Soal Pecahan" }]}
        actions={<StatusChip tone="merah">Tenggat 22 Okt · 23:59</StatusChip>}
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="grid min-w-0 gap-6">
          <Panel title="Instruksi">
            <div className="grid gap-3 text-[0.9375rem] text-tinta">
              <p>Kerjakan soal latihan pecahan halaman 45–46 nomor 1 sampai 10.</p>
              <p>Tuliskan langkah pengerjaan dengan jelas. Jawaban boleh diketik langsung, diunggah sebagai foto/PDF, atau dibagikan lewat tautan.</p>
            </div>
          </Panel>

          <Panel title="Kirim jawaban">
            <div className="grid gap-6">
              <div className="grid gap-2">
                <p className="flex items-center gap-2 text-sm font-medium text-tinta">
                  <UploadSimple aria-hidden className="size-4" /> Unggah berkas
                </p>
                <label className="grid cursor-pointer justify-items-center gap-2 rounded-panel border-2 border-dashed border-garis-kuat bg-lembar-2/50 px-6 py-8 text-center transition-colors hover:border-biru">
                  <UploadSimple aria-hidden className="size-8 text-tinta-2" />
                  <span className="text-sm text-tinta">Tarik berkas ke sini, atau klik untuk memilih</span>
                  <span className="text-xs text-tinta-2">Maksimal 5 berkas · 10 MB per berkas</span>
                  <input type="file" className="sr-only" />
                </label>
              </div>

              <Field label="Atau kirim tautan" htmlFor="tautan" hint="mis. tautan Google Drive atau Google Docs">
                <div className="flex gap-2">
                  <Input id="tautan" name="tautan" placeholder="https://..." />
                  <Button variant="kedua" className="shrink-0">
                    <LinkSimple aria-hidden className="size-4" /> Tambah
                  </Button>
                </div>
              </Field>

              <Field label="Atau jawab langsung di sini" htmlFor="jawaban">
                <Textarea id="jawaban" name="jawaban" placeholder="Tulis jawabanmu..." />
              </Field>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-garis pt-4">
                <span className="flex items-center gap-2 text-sm text-tinta-2">
                  <Clock aria-hidden className="size-4" />
                  Status: <span className="font-medium text-merah">Belum dikumpulkan</span>
                </span>
                <Button>
                  <PaperPlaneTilt aria-hidden weight="fill" className="size-4" /> Kumpulkan tugas
                </Button>
              </div>
            </div>
          </Panel>
        </div>

        <div className="grid min-w-0 gap-6">
          <Panel title="Ketentuan">
            <dl className="grid gap-0 divide-y divide-garis text-sm">
              <Row label="Jenis pengumpulan">Berkas, tautan, atau teks</Row>
              <Row label="Batas berkas">5 berkas · 10 MB</Row>
              <Row label="Terlambat">Diperbolehkan</Row>
              <Row label="Nilai ditampilkan">Setelah guru menilai</Row>
            </dl>
          </Panel>

          <Sheet className="p-4">
            <p className="flex items-start gap-2 text-sm text-tinta">
              <WarningCircle aria-hidden weight="bold" className="mt-0.5 size-4 shrink-0 text-merah" />
              <span>
                Tenggat <Stabilo>kurang dari 48 jam</Stabilo>. Pastikan jawaban sudah lengkap sebelum mengumpulkan.
              </span>
            </p>
          </Sheet>
        </div>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-2 py-2.5">
      <dt className="text-tinta-2">{label}</dt>
      <dd className="text-tinta">{children}</dd>
    </div>
  );
}
