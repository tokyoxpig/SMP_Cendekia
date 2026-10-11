import type { ReactNode } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { ButtonLink } from "@/components/ui/button";
import { SectionField } from "@/components/section-field";
import { EditorLayout } from "@/components/editor-layout";
import { saveQuiz } from "@/app/guru/actions";
import { toWibInputValue } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Quiz } from "@/lib/types";

// Pengaturan kuis. Kuis baru: tata letak editor (lebar). Di halaman susun soal:
// satu kolom di panel samping (sempit).
export function QuizSettings({
  taId,
  quiz,
  sections,
  defaultSection,
}: { taId: string; quiz?: Quiz; sections: { id: string; title: string }[]; defaultSection?: string | null }) {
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
      <Field label="Durasi (menit)" htmlFor="duration_minutes" hint="Selesai otomatis saat waktu habis.">
        <Input id="duration_minutes" name="duration_minutes" type="number" min={1} max={240} defaultValue={quiz?.duration_minutes ?? 30} required />
      </Field>
      <Field label="Dibuka (WIB)" htmlFor="opens_at" hint="Kosongkan bila langsung dibuka.">
        <Input id="opens_at" name="opens_at" type="datetime-local" defaultValue={toWibInputValue(quiz?.opens_at)} />
      </Field>
      <Field label="Ditutup (WIB)" htmlFor="closes_at" hint="Kosongkan bila tanpa batas.">
        <Input id="closes_at" name="closes_at" type="datetime-local" defaultValue={toWibInputValue(quiz?.closes_at)} />
      </Field>
    </fieldset>
  );
  const order = (
    <fieldset className="grid gap-0.5">
      <legend className="mb-1 text-sm font-medium text-tinta">Urutan</legend>
      <Checkbox name="shuffle_questions" value="1" defaultChecked={quiz?.shuffle_questions} label="Acak urutan soal untuk tiap siswa" />
      <Checkbox name="shuffle_options" value="1" defaultChecked={quiz?.shuffle_options} label="Acak urutan pilihan jawaban" />
    </fieldset>
  );
  const review = (
    <Field label="Setelah mengerjakan, siswa melihat" htmlFor="review_mode" hint="Pembahasan berisi jawaban siswa, kunci, dan skor tiap soal.">
      <Select id="review_mode" name="review_mode" defaultValue={quiz?.review_mode ?? "nilai"}>
        <option value="nilai">Hanya nilai</option>
        <option value="setelah_tutup">Nilai + pembahasan setelah ditutup</option>
        <option value="langsung">Nilai + pembahasan langsung</option>
      </Select>
    </Field>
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
          {review}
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
      {review}
    </>
  );

  return (
    <ActionForm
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
