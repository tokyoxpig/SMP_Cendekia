"use client";

import { Fragment, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { Plus, X } from "@phosphor-icons/react";
import type { ActionState } from "@/lib/action-state";
import { Field, Input, Textarea } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/cn";
import { PG_MAX_OPTIONS } from "@/lib/types";

const LETTERS = ["A", "B", "C", "D", "E"];

export function QuestionForm({ action }: { action: (prev: ActionState, formData: FormData) => Promise<ActionState> }) {
  const [type, setType] = useState<"pg" | "esai">("pg");
  const [optionCount, setOptionCount] = useState(4);
  // Isian dikosongkan dengan merender ulang bagian isian (ganti key), bukan form.reset():
  // reset() mengembalikan radio "Jenis soal" ke pilihan awal di DOM padahal state masih
  // "esai", sehingga soal berikutnya terkirim sebagai pilihan ganda tanpa opsi.
  const [round, setRound] = useState(0);
  const { state, pending, onSubmit } = useFormAction(async (prev, formData) => {
    const result = await action(prev, formData);
    if (result?.success) {
      setRound((n) => n + 1);
      setOptionCount(4);
    }
    return result;
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <FormMessage state={state} />
      <div role="radiogroup" aria-label="Jenis soal" className="flex gap-1 rounded-kontrol bg-lembar-2 p-1 sm:w-80">
        {(
          [
            ["pg", "Pilihan ganda"],
            ["esai", "Esai"],
          ] as const
        ).map(([value, label]) => (
          <label
            key={value}
            className={cn(
              "flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-md text-sm",
              type === value ? "bg-lembar font-semibold shadow-[0_1px_2px_rgb(15_26_51/0.12)]" : "text-tinta-2",
            )}
          >
            <input type="radio" name="type" value={value} checked={type === value} onChange={() => setType(value)} className="sr-only" />
            {label}
          </label>
        ))}
      </div>

      <Fragment key={round}>
      <Field label="Pertanyaan" htmlFor="prompt">
        <Textarea id="prompt" name="prompt" rows={3} required />
      </Field>

      {type === "pg" ? (
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-medium">Pilihan jawaban dan kunci</legend>
          <p className="mb-1 text-sm text-tinta-2">2 sampai 5 pilihan. Tandai satu pilihan yang benar; soal tanpa kunci tidak bisa disimpan.</p>
          {Array.from({ length: optionCount }, (_, i) => (
            <div key={i} className="flex items-center gap-2">
              <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-kontrol border border-garis-kuat px-2 has-[:checked]:border-sukses has-[:checked]:bg-sukses-muda has-[:checked]:text-sukses">
                <input type="radio" name="correct" value={i} className="size-4 accent-(--sukses)" aria-label={`Pilihan ${LETTERS[i]} benar`} />
                <span className="text-sm font-semibold">{LETTERS[i]}</span>
              </label>
              <Input name={`option_${i}`} aria-label={`Pilihan ${LETTERS[i]}`} required={i < 2} />
            </div>
          ))}
          {optionCount < PG_MAX_OPTIONS ? (
            <button
              type="button"
              onClick={() => setOptionCount((n) => Math.min(PG_MAX_OPTIONS, n + 1))}
              className="inline-flex min-h-10 w-fit cursor-pointer items-center gap-1.5 text-sm font-medium text-biru hover:underline"
            >
              <Plus aria-hidden className="size-4" /> Tambah pilihan
            </button>
          ) : null}
          {optionCount > 2 ? (
            <button
              type="button"
              onClick={() => setOptionCount((n) => Math.max(2, n - 1))}
              className="inline-flex min-h-10 w-fit cursor-pointer items-center gap-1.5 text-sm text-tinta-2 hover:text-tinta"
            >
              <X aria-hidden className="size-4" /> Kurangi pilihan
            </button>
          ) : null}
        </fieldset>
      ) : (
        <p className="text-sm text-tinta-2">Jawaban esai dinilai manual setelah siswa selesai. Nilai kuis menjadi final setelah semua esai dinilai.</p>
      )}

      <Field label="Poin" htmlFor="points" className="w-32">
        <Input id="points" name="points" type="number" min={0.5} max={100} step={0.5} defaultValue={type === "esai" ? 5 : 1} key={type} />
      </Field>
      </Fragment>
      <div>
        <SubmitButton pending={pending}>Tambah soal</SubmitButton>
      </div>
    </form>
  );
}
