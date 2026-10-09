import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Textarea } from "@/components/ui/field";
import { saveQuiz } from "@/app/guru/actions";
import { toWibInputValue } from "@/lib/format";
import type { Quiz } from "@/lib/types";

export function QuizSettings({ taId, quiz }: { taId: string; quiz?: Quiz }) {
  return (
    <ActionForm action={saveQuiz.bind(null, taId, quiz?.id ?? null)} submitLabel={quiz ? "Simpan pengaturan" : "Lanjut susun soal"} submitVariant={quiz ? "kedua" : "utama"}>
      <Field label="Judul kuis" htmlFor="title">
        <Input id="title" name="title" defaultValue={quiz?.title} required maxLength={160} />
      </Field>
      <Field label="Petunjuk (opsional)" htmlFor="description">
        <Textarea id="description" name="description" rows={3} defaultValue={quiz?.description ?? ""} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Durasi (menit)" htmlFor="duration_minutes" hint="Kuis otomatis selesai saat waktu habis.">
          <Input id="duration_minutes" name="duration_minutes" type="number" min={1} max={240} defaultValue={quiz?.duration_minutes ?? 30} required />
        </Field>
        <Field label="Dibuka (WIB)" htmlFor="opens_at" hint="Kosongkan bila langsung dibuka.">
          <Input id="opens_at" name="opens_at" type="datetime-local" defaultValue={toWibInputValue(quiz?.opens_at)} />
        </Field>
        <Field label="Ditutup (WIB)" htmlFor="closes_at" hint="Kosongkan bila tanpa batas.">
          <Input id="closes_at" name="closes_at" type="datetime-local" defaultValue={toWibInputValue(quiz?.closes_at)} />
        </Field>
      </div>
    </ActionForm>
  );
}
