import { UploadForm, FileOrLinkField } from "@/components/upload-form";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { ButtonLink } from "@/components/ui/button";
import { SectionField } from "@/components/section-field";
import { EditorLayout } from "@/components/editor-layout";
import { saveTask } from "@/app/guru/actions";
import { toWibInputValue } from "@/lib/format";
import type { Task } from "@/lib/types";
import { FormatPicker } from "./format-picker";

export function TaskForm({
  taId,
  task,
  defaultOpen,
  defaultDue,
  sections,
  defaultSection,
}: { taId: string; task?: Task; defaultOpen: string; defaultDue: string; sections: { id: string; title: string }[]; defaultSection?: string | null }) {
  return (
    <UploadForm
      action={saveTask.bind(null, taId, task?.id ?? null)}
      bucket="materi"
      targetId={taId}
      submitLabel={task ? "Simpan perubahan" : "Buat tugas"}
      footer={
        <ButtonLink href={task ? `/guru/kelas/${taId}/tugas/${task.id}` : `/guru/kelas/${taId}/minggu`} variant="polos">
          Batal
        </ButtonLink>
      }
    >
      <EditorLayout
        main={
          <>
            <Field label="Judul tugas" htmlFor="title">
              <Input id="title" name="title" defaultValue={task?.title} required maxLength={160} className="min-h-12 font-display text-lg font-semibold" placeholder="Mis. Laporan pengamatan fotosintesis" />
            </Field>
            <Field label="Petunjuk pengerjaan" htmlFor="instructions" hint="Jelaskan apa yang harus dikerjakan dan dikumpulkan siswa.">
              <Textarea id="instructions" name="instructions" rows={12} defaultValue={task?.instructions ?? ""} />
            </Field>
            <FileOrLinkField
              allowBoth
              legend="Lampiran soal (opsional)"
              existingFile={task?.file_path ? { name: task.file_name ?? "Berkas" } : null}
              existingLink={task?.link_url}
            />
          </>
        }
        aside={
          <>
            <Field label="Dibuka (WIB)" htmlFor="opens_at" hint="Siswa bisa mengumpulkan mulai waktu ini.">
              <Input id="opens_at" name="opens_at" type="datetime-local" required defaultValue={task ? toWibInputValue(task.opens_at) : defaultOpen} />
            </Field>
            <Field label="Tenggat (WIB)" htmlFor="due_at">
              <Input id="due_at" name="due_at" type="datetime-local" required defaultValue={task ? toWibInputValue(task.due_at) : defaultDue} />
            </Field>
            <Field label="Setelah tenggat" htmlFor="allow_late">
              <Select id="allow_late" name="allow_late" defaultValue={task?.allow_late === false ? "0" : "1"}>
                <option value="1">Terima terlambat, diberi label Terlambat</option>
                <option value="0">Tutup setelah tenggat</option>
              </Select>
            </Field>
            <FormatPicker value={task?.submission_types} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Maks. berkas" htmlFor="max_files" hint="1 sampai 10">
                <Input id="max_files" name="max_files" type="number" inputMode="numeric" min={1} max={10} required defaultValue={task?.max_files ?? 3} />
              </Field>
              <Field label="MB per berkas" htmlFor="max_file_mb" hint="1 sampai 10">
                <Input id="max_file_mb" name="max_file_mb" type="number" inputMode="numeric" min={1} max={10} required defaultValue={task?.max_file_mb ?? 5} />
              </Field>
            </div>
            <Field label="Nilai dan komentar" htmlFor="nilai_tampil" hint="Bisa diubah kapan saja, misalnya setelah semua jawaban dinilai.">
              <Select id="nilai_tampil" name="nilai_tampil" defaultValue={task?.nilai_tampil ? "1" : "0"}>
                <option value="0">Sembunyikan dari siswa</option>
                <option value="1">Tampilkan ke siswa</option>
              </Select>
            </Field>
            <SectionField sections={sections} defaultValue={task?.section_id ?? defaultSection} />
            <Field label="Tampilkan ke siswa" htmlFor="is_published">
              <Select id="is_published" name="is_published" defaultValue={task?.is_published === false ? "0" : "1"}>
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
