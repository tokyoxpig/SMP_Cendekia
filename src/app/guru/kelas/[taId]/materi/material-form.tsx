import { UploadForm, FileOrLinkField } from "@/components/upload-form";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { ButtonLink } from "@/components/ui/button";
import { SectionField } from "@/components/section-field";
import { EditorLayout } from "@/components/editor-layout";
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
      footer={
        <ButtonLink href={`/guru/kelas/${taId}/minggu`} variant="polos">
          Batal
        </ButtonLink>
      }
    >
      <EditorLayout
        main={
          <>
            <Field label="Judul materi" htmlFor="title">
              <Input id="title" name="title" defaultValue={material?.title} required maxLength={160} className="min-h-12 font-display text-lg font-semibold" placeholder="Mis. Struktur sel tumbuhan" />
            </Field>
            <Field label="Isi atau penjelasan" htmlFor="body" hint="Opsional. Tuliskan ringkasan, tujuan belajar, atau petunjuk membaca.">
              <Textarea id="body" name="body" rows={12} defaultValue={material?.body ?? ""} />
            </Field>
            <FileOrLinkField
              allowBoth
              legend="Lampiran"
              existingFile={material?.file_path ? { name: material.file_name ?? "Berkas", size: material.file_size } : null}
              existingLink={material?.link_url}
            />
          </>
        }
        aside={
          <>
            <SectionField sections={sections} defaultValue={material?.section_id ?? defaultSection} from={from} />
            <Field label="Tampilkan ke siswa" htmlFor="is_published">
              <Select id="is_published" name="is_published" defaultValue={material?.is_published === false ? "0" : "1"}>
                <option value="1">Ya, langsung tampil</option>
                <option value="0">Belum, simpan sebagai draf</option>
              </Select>
            </Field>
          </>
        }
      />
    </UploadForm>
  );
}
