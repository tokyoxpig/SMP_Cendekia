"use client";

import { useFormAction } from "@/lib/use-form-action";
import { importStudents } from "@/app/admin/actions";
import { Field, Textarea } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { AccountListResult } from "@/components/account-list-result";

// Impor CSV siswa. Hasilnya (akun baru + PDF daftar akun berisi kata sandi awal)
// hanya ada di memori halaman ini (R-03).
export function ImportForm({ example }: { example: string }) {
  const { state, pending, onSubmit } = useFormAction(importStudents);

  return (
    <div className="grid gap-5">
      <form onSubmit={onSubmit} className="grid gap-4">
        <FormMessage state={state} />
        <Field label="Berkas CSV" htmlFor="file" hint="Maksimal 1 MB. Pemisah koma atau titik koma.">
          <input
            id="file"
            name="file"
            type="file"
            accept=".csv,text/csv"
            className="block w-full text-sm text-tinta-2 file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-kontrol file:border file:border-garis-kuat file:bg-lembar file:px-4 file:text-tinta hover:file:bg-lembar-2"
          />
        </Field>
        <Field label="Atau tempel isinya di sini" htmlFor="csv">
          <Textarea id="csv" name="csv" rows={7} className="font-mono text-sm" placeholder={example} spellCheck={false} />
        </Field>
        <div>
          <SubmitButton pending={pending} pendingText="Membuat akun...">
            Impor siswa
          </SubmitButton>
        </div>
      </form>
      {state?.data ? <AccountListResult list={state.data} /> : null}
    </div>
  );
}
