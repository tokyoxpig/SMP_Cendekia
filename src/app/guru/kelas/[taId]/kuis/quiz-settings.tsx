import type { ReactNode } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { ButtonLink } from "@/components/ui/button";
import { SectionField } from "@/components/section-field";
import { EditorLayout } from "@/components/editor-layout";
import { saveQuiz } from "@/app/guru/actions";
import { toWibInputValue } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Quiz } from "@/lib/types";

// Pengaturan kuis. Kuis baru: tata letak editor (lebar). Di halaman susun soal:
// satu kolom di panel samping (sempit). locked: sudah ada siswa yang mulai, jadi
// durasi dan jadwal tidak bisa diubah lagi (US-08).
export function QuizSettings({
  taId,
  quiz,
  sections,
  defaultSection,
  locked = false,
}: { taId: string; quiz?: Quiz; sections: { id: string; title: string }[]; defaultSection?: string | null; locked?: boolean }) {
  const wide = !quiz;

  const title = (
    <Field label="Judul kuis" htmlFor="title">
      <Input
        id="title"
        name="title"
        defaultValue={quiz?.title}
        required
        maxLength={160}
        className={cn(wide && "min-h-12 font-display text-lg font-semibold")}
        placeholder={wide ? "Mis. Kuis sel dan fotosintesis" : undefined}
      />
    </Field>
  );
  const description = (
    <Field label="Petunjuk (opsional)" htmlFor="description" hint={wide ? "Ditampilkan sebelum siswa mulai mengerjakan." : undefined}>
      <Textarea id="description" name="description" rows={wide ? 8 : 3} defaultValue={quiz?.description ?? ""} />
    </Field>
  );
  const timing = (
    <fieldset className={cn("grid gap-4", wide && "sm:grid-cols-3")}>
      <legend className="sr-only">Waktu</legend>
      <Field label="Durasi (menit)" htmlFor="duration_minutes" hint="Selesai otomatis oleh server saat waktu habis.">
        <Input id="duration_minutes" name="duration_minutes" type="number" min={1} max={240} defaultValue={quiz?.duration_minutes ?? 30} required readOnly={locked} />
      </Field>
      <Field label="Dibuka (WIB)" htmlFor="opens_at">
        <Input id="opens_at" name="opens_at" type="datetime-local" defaultValue={toWibInputValue(quiz?.opens_at)} required readOnly={locked} />
      </Field>
      <Field label="Ditutup (WIB)" htmlFor="closes_at" hint="Siswa yang mulai mendekati jadwal tutup mendapat waktu lebih singkat.">
        <Input id="closes_at" name="closes_at" type="datetime-local" defaultValue={toWibInputValue(quiz?.closes_at)} required readOnly={locked} />
      </Field>
    </fieldset>
  );
  // Urutan soal dan pilihan selalu diacak per siswa (R-19), jadi hanya keterangan
  const order = (
    <div className="grid gap-3">
      <Field label="Nilai kuis" htmlFor="nilai_tampil" hint="Bisa diubah kapan saja.">
        <Select id="nilai_tampil" name="nilai_tampil" defaultValue={quiz?.nilai_tampil === false ? "0" : "1"}>
          <option value="1">Tampilkan ke siswa setelah selesai</option>
          <option value="0">Sembunyikan dari siswa</option>
        </Select>
      </Field>
      <p className="text-[0.8125rem] text-tinta-2">Urutan soal dan pilihan jawaban selalu diacak untuk tiap siswa.</p>
      {locked ? <p className="text-[0.8125rem] text-tinta-2">Durasi dan jadwal terkunci karena sudah ada siswa yang mengerjakan.</p> : null}
    </div>
  );
  const section = <SectionField sections={sections} defaultValue={quiz?.section_id ?? defaultSection} />;

  const body: ReactNode = wide ? (
    <EditorLayout
      main={
        <>
          {title}
          {description}
          {timing}
        </>
      }
      aside={
        <>
          {section}
          {order}
        </>
      }
    />
  ) : (
    <>
      {title}
      {description}
      {section}
      {timing}
      {order}
    </>
  );

  return (
    <ActionForm toast
      action={saveQuiz.bind(null, taId, quiz?.id ?? null)}
      submitLabel={quiz ? "Simpan pengaturan" : "Lanjut susun soal"}
      submitVariant={quiz ? "kedua" : "utama"}
      footer={
        wide ? (
          <ButtonLink href={`/guru/kelas/${taId}/minggu`} variant="polos">
            Batal
          </ButtonLink>
        ) : undefined
      }
    >
      {body}
    </ActionForm>
  );
}
