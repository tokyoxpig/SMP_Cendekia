import { UploadForm, FileOrLinkField } from "@/components/upload-form";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { SectionField } from "@/components/section-field";
import { saveMaterial } from "@/app/guru/actions";
import type { Material } from "@/lib/types";

export function MaterialForm({
  taId,
  material,
  sections,
  defaultSection,
  from,
}: { taId: string; material?: Material; sections: { id: string; title: string }[]; defaultSection?: string | null; from?: string }) {
  return (
    <UploadForm
      action={saveMaterial.bind(null, taId, material?.id ?? null)}
      bucket="materi"
      pathPrefix={taId}
      submitLabel={material ? "Simpan perubahan" : "Simpan materi"}
    >
      <Field label="Judul" htmlFor="title">
        <Input id="title" name="title" defaultValue={material?.title} required maxLength={160} />
      </Field>
      <Field label="Isi atau penjelasan" htmlFor="body" hint="Opsional. Tuliskan ringkasan, tujuan belajar, atau petunjuk membaca.">
        <Textarea id="body" name="body" rows={6} defaultValue={material?.body ?? ""} />
      </Field>
      <SectionField sections={sections} defaultValue={material?.section_id ?? defaultSection} from={from} />
      <FileOrLinkField
        allowBoth
        legend="Lampiran"
        existingFile={material?.file_path ? { name: material.file_name ?? "Berkas", size: material.file_size } : null}
        existingLink={material?.link_url}
      />
      <Field label="Tampilkan ke siswa" htmlFor="is_published">
        <Select id="is_published" name="is_published" defaultValue={material?.is_published === false ? "0" : "1"} className="sm:w-64">
          <option value="1">Ya, langsung tampil</option>
          <option value="0">Belum, simpan sebagai draf</option>
        </Select>
      </Field>
    </UploadForm>
  );
}
