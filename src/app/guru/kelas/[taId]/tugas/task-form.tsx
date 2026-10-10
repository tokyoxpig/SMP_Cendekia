import { UploadForm, FileOrLinkField } from "@/components/upload-form";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { SectionField } from "@/components/section-field";
import { saveTask } from "@/app/guru/actions";
import { toWibInputValue } from "@/lib/format";
import type { Task } from "@/lib/types";

export function TaskForm({
  taId,
  task,
  defaultDue,
  sections,
  defaultSection,
}: { taId: string; task?: Task; defaultDue: string; sections: { id: string; title: string }[]; defaultSection?: string | null }) {
  return (
    <UploadForm
      action={saveTask.bind(null, taId, task?.id ?? null)}
      bucket="materi"
      pathPrefix={taId}
      submitLabel={task ? "Simpan perubahan" : "Buat tugas"}
    >
      <Field label="Judul tugas" htmlFor="title">
        <Input id="title" name="title" defaultValue={task?.title} required maxLength={160} />
      </Field>
      <Field label="Petunjuk pengerjaan" htmlFor="instructions">
        <Textarea id="instructions" name="instructions" rows={6} defaultValue={task?.instructions ?? ""} />
      </Field>
      <SectionField sections={sections} defaultValue={task?.section_id ?? defaultSection} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Batas waktu (WIB)" htmlFor="due_at">
          <Input id="due_at" name="due_at" type="datetime-local" required defaultValue={task ? toWibInputValue(task.due_at) : defaultDue} />
        </Field>
        <Field
          label="Setelah batas waktu"
          htmlFor="allow_late"
          hint="Pengumpulan terlambat diberi label Terlambat."
        >
          <Select id="allow_late" name="allow_late" defaultValue={task?.allow_late === false ? "0" : "1"}>
            <option value="1">Tetap diterima, diberi label</option>
            <option value="0">Ditolak</option>
          </Select>
        </Field>
      </div>
      <FileOrLinkField
        allowBoth
        legend="Lampiran soal (opsional)"
        existingFile={task?.file_path ? { name: task.file_name ?? "Berkas" } : null}
        existingLink={task?.link_url}
      />
      <Field label="Tampilkan ke siswa" htmlFor="is_published">
        <Select id="is_published" name="is_published" defaultValue={task?.is_published === false ? "0" : "1"} className="sm:w-64">
          <option value="1">Ya, langsung tampil</option>
          <option value="0">Belum, simpan sebagai draf</option>
        </Select>
      </Field>
    </UploadForm>
  );
}
