"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, X } from "@phosphor-icons/react";
import { saveClass } from "@/app/admin/actions";
import { useFormAction } from "@/lib/use-form-action";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { buttonClass } from "@/components/ui/button";
import { SectionTitle } from "@/components/ui/misc";

const action = saveClass.bind(null, null);

// Tombol "Tambah kelas" yang membuka formulir. Setelah berhasil, admin ditanya
// apakah mau menambah lagi (formulir dikosongkan) atau selesai (formulir ditutup).
export function AddClass({ teachers }: { teachers: { id: string; full_name: string }[] }) {
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const { state, pending, onSubmit } = useFormAction(action);
  const { confirm, dialog } = useConfirm();
  const handled = useRef<number | null>(null);

  useEffect(() => {
    if (!state?.success || handled.current === state.at) return;
    handled.current = state.at ?? null;
    void confirm({
      title: state.success,
      message: "Mau menambahkan kelas lain lagi?",
      confirmLabel: "Ya, tambah lagi",
      cancelLabel: "Tidak, selesai",
    }).then((again) => {
      if (again) {
        // Tingkat dan wali kelas dibiarkan, biasanya kelas berikutnya setingkat
        if (nameRef.current) nameRef.current.value = "";
        nameRef.current?.focus();
      } else {
        formRef.current?.reset();
        setOpen(false);
      }
    });
  }, [state, confirm]);

  useEffect(() => {
    if (open) nameRef.current?.focus();
  }, [open]);

  return (
    <>
      {dialog}
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className={buttonClass("utama", "md", "justify-self-start")}>
          <Plus aria-hidden /> Tambah kelas
        </button>
      ) : (
        <section aria-labelledby="judul-tambah-kelas" className="rounded-md border border-garis bg-lembar p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div id="judul-tambah-kelas">
              <SectionTitle>Tambah kelas</SectionTitle>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Tutup formulir" className={buttonClass("polos", "sm", "px-2")}>
              <X aria-hidden />
            </button>
          </div>
          <form ref={formRef} onSubmit={onSubmit} className="grid gap-4">
            {state?.error ? <FormMessage state={state} /> : null}
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem_minmax(0,1.4fr)]">
              <Field label="Nama kelas" htmlFor="nama" hint="Contoh: VIII-A">
                <Input ref={nameRef} id="nama" name="nama" required maxLength={10} autoCapitalize="characters" autoComplete="off" />
              </Field>
              <Field label="Tingkat" htmlFor="tingkat">
                <Select id="tingkat" name="tingkat" defaultValue="7">
                  <option value="7">VII</option>
                  <option value="8">VIII</option>
                  <option value="9">IX</option>
                </Select>
              </Field>
              <Field label="Wali kelas" htmlFor="wali_kelas_id">
                <Select id="wali_kelas_id" name="wali_kelas_id" defaultValue="">
                  <option value="">Belum ditentukan</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <SubmitButton pending={pending} pendingText="Menyimpan...">
                Simpan kelas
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
