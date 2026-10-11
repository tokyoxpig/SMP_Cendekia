"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, X } from "@phosphor-icons/react";
import { saveAssignment } from "@/app/admin/actions";
import { useFormAction } from "@/lib/use-form-action";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { buttonClass } from "@/components/ui/button";
import { SectionTitle } from "@/components/ui/misc";
import { cn } from "@/lib/cn";

const action = saveAssignment.bind(null, null);
const ROMAN: Record<number, string> = { 7: "VII", 8: "VIII", 9: "IX" };

type Option = { id: string; label: string };

// Tombol "Tetapkan pengampu" yang membuka formulir. Bisa untuk satu kelas atau
// sekaligus semua kelas di satu tingkat. Setelah berhasil, admin ditanya mau
// menetapkan lagi (formulir tetap terbuka) atau selesai (formulir ditutup).
export function AddAssignment({
  classes,
  subjects,
  teachers,
  levels,
  defaultClass,
}: {
  classes: (Option & { tingkat: number })[];
  subjects: Option[];
  teachers: Option[];
  levels: number[]; // tingkat yang punya kelas
  defaultClass?: string;
}) {
  const [open, setOpen] = useState(Boolean(defaultClass));
  const [target, setTarget] = useState<"kelas" | "tingkat">("kelas");
  const formRef = useRef<HTMLFormElement>(null);
  const subjectRef = useRef<HTMLSelectElement>(null);
  const { state, pending, onSubmit } = useFormAction(action);
  const { confirm, dialog } = useConfirm();
  const handled = useRef<number | null>(null);

  useEffect(() => {
    if (!state?.success || handled.current === state.at) return;
    handled.current = state.at ?? null;
    void confirm({
      title: state.success,
      message: "Mau menetapkan pengampu lain lagi?",
      confirmLabel: "Ya, tetapkan lagi",
      cancelLabel: "Tidak, selesai",
    }).then((again) => {
      if (again) {
        // Kelas/tingkat, guru, dan bobot dibiarkan; mata pelajaran dipilih ulang
        if (subjectRef.current) subjectRef.current.value = "";
        subjectRef.current?.focus();
      } else {
        formRef.current?.reset();
        setOpen(false);
      }
    });
  }, [state, confirm]);

  const segment = (value: "kelas" | "tingkat", label: string) => (
    <label
      className={cn(
        "flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-md px-3 text-sm transition-colors duration-150",
        target === value ? "bg-lembar font-semibold text-tinta shadow-[0_1px_2px_rgb(15_26_51/0.12)]" : "text-tinta-2 hover:text-tinta",
      )}
    >
      <input type="radio" name="target" value={value} checked={target === value} onChange={() => setTarget(value)} className="sr-only" />
      {label}
    </label>
  );

  return (
    <>
      {dialog}
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className={buttonClass("utama", "md", "justify-self-start")}>
          <Plus aria-hidden /> Tetapkan pengampu
        </button>
      ) : (
        <section aria-labelledby="judul-tetapkan" className="rounded-md border border-garis bg-lembar p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div id="judul-tetapkan">
              <SectionTitle>Tetapkan pengampu</SectionTitle>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Tutup formulir" className={buttonClass("polos", "sm", "px-2")}>
              <X aria-hidden />
            </button>
          </div>
          <form ref={formRef} onSubmit={onSubmit} className="grid gap-4">
            {state?.error ? <FormMessage state={state} /> : null}

            <fieldset className="grid gap-1.5">
              <legend className="mb-1.5 text-sm font-medium text-tinta">Berlaku untuk</legend>
              <div className="flex max-w-md gap-1 rounded-kontrol bg-lembar-2 p-1">
                {segment("kelas", "Satu kelas")}
                {segment("tingkat", "Semua kelas setingkat")}
              </div>
            </fieldset>

            <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_9rem]">
              {target === "kelas" ? (
                <Field label="Kelas" htmlFor="class_id">
                  <Select id="class_id" name="class_id" required defaultValue={defaultClass ?? ""}>
                    <option value="" disabled>
                      Pilih kelas
                    </option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : (
                <Field label="Tingkat" htmlFor="tingkat" hint="Kelas yang sudah punya pengampu untuk mapel ini dilewati.">
                  <Select id="tingkat" name="tingkat" required defaultValue={String(levels[0] ?? 7)}>
                    {levels.map((t) => (
                      <option key={t} value={t}>
                        Semua kelas {ROMAN[t]} ({classes.filter((c) => c.tingkat === t).length} kelas)
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              <Field label="Mata pelajaran" htmlFor="subject_id">
                <Select ref={subjectRef} id="subject_id" name="subject_id" required defaultValue="">
                  <option value="" disabled>
                    Pilih mata pelajaran
                  </option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Guru pengampu" htmlFor="teacher_id">
                <Select id="teacher_id" name="teacher_id" required defaultValue="">
                  <option value="" disabled>
                    Pilih guru
                  </option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Bobot tugas (%)" htmlFor="bobot_tugas" hint="Sisanya untuk kuis.">
                <Input id="bobot_tugas" name="bobot_tugas" type="number" min={0} max={100} defaultValue={50} />
              </Field>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <SubmitButton pending={pending} pendingText="Menyimpan...">
                Simpan
              </SubmitButton>
              <button type="button" onClick={() => setOpen(false)} className={buttonClass("polos")}>
                Batal
              </button>
            </div>
          </form>
        </section>
      )}
    </>
  );
}
