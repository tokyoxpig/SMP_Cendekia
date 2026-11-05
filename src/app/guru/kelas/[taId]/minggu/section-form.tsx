import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { saveSection } from "@/app/guru/actions";
import type { CourseSection } from "@/lib/types";

export function SectionForm({ taId, section, suggestedTitle }: { taId: string; section?: CourseSection; suggestedTitle?: string }) {
  return (
    <ActionForm toast action={saveSection.bind(null, taId, section?.id ?? null)} submitLabel={section ? "Simpan perubahan" : "Simpan minggu"}>
      <Field label="Judul minggu" htmlFor="title" hint="Contoh: Minggu ke-1 & 2 – Identifikasi Masalah dan Kebutuhan">
        <Input id="title" name="title" defaultValue={section?.title ?? suggestedTitle} required maxLength={160} />
      </Field>
      <Field
        label="Tujuan pembelajaran"
        htmlFor="description"
        hint="Opsional. Tulis capaian, tujuan, atau indikator. Baris baru tetap tampil seperti yang Anda ketik."
      >
        <Textarea
          id="description"
          name="description"
          rows={8}
          defaultValue={section?.description ?? ""}
          placeholder={"Tujuan pembelajaran:\nSetelah minggu ini, siswa mampu …\n\nIndikator:\n1. …\n2. …"}
        />
      </Field>
      <Field label="Tampilkan ke siswa" htmlFor="is_published">
        <Select id="is_published" name="is_published" defaultValue={section?.is_published === false ? "0" : "1"} className="sm:w-64">
          <option value="1">Ya, langsung tampil</option>
          <option value="0">Belum, simpan sebagai draf</option>
        </Select>
      </Field>
    </ActionForm>
  );
}
