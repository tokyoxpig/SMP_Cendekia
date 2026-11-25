"use client";

import { useState } from "react";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react";
import { useFormAction } from "@/lib/use-form-action";
import { confirmImport, previewImport, type ImportPreviewState } from "@/app/admin/actions";
import { Field, Textarea } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button } from "@/components/ui/button";
import { AccountListResult } from "@/components/account-list-result";
import { formatWa } from "@/lib/phone";
import type { ImportKind } from "@/lib/import/rows";

// Impor CSV (US-03): unggah -> pratinjau per baris -> Konfirmasi.
// Setiap "Unggah berkas lain" memasang ulang formulir sehingga hasil sebelumnya
// (berisi kata sandi awal) ikut hilang dari layar (R-03).
export function ImportForm({ kind, example }: { kind: ImportKind; example: string }) {
  const [round, setRound] = useState(0);
  return <ImportSteps key={`${kind}-${round}`} kind={kind} example={example} onAgain={() => setRound((n) => n + 1)} />;
}

function ImportSteps({ kind, example, onAgain }: { kind: ImportKind; example: string; onAgain: () => void }) {
  const preview = useFormAction(previewImport);
  const confirm = useFormAction(confirmImport);
  const data = preview.state?.data;

  if (confirm.state?.data) {
    return (
      <div className="grid gap-5">
        <FormMessage state={confirm.state} />
        <AccountListResult list={confirm.state.data} />
        <Button variant="polos" className="justify-self-start" onClick={onAgain}>
          Impor berkas lain
        </Button>
      </div>
    );
  }

  if (data) {
    return (
      <div className="grid gap-5">
        <FormMessage state={confirm.state ?? preview.state} />
        <PreviewTable preview={data} />
        <form onSubmit={confirm.onSubmit} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="kind" value={data.kind} />
          <input type="hidden" name="source" value={data.source} />
          {data.valid ? (
            <SubmitButton pending={confirm.pending} pendingText="Membuat akun...">
              Konfirmasi, buat {data.valid} akun
            </SubmitButton>
          ) : null}
          <Button variant="polos" onClick={onAgain} disabled={confirm.pending}>
            {data.valid ? "Batal" : "Unggah berkas lain"}
          </Button>
        </form>
      </div>
    );
  }

  return (
    <form onSubmit={preview.onSubmit} className="grid gap-4">
      <FormMessage state={preview.state} />
      <input type="hidden" name="kind" value={kind} />
      <Field label="Berkas CSV" htmlFor="file" hint="Hanya .csv UTF-8, maksimal 1 MB.">
        <input
          id="file"
          name="file"
          type="file"
          accept=".csv,text/csv"
          className="block w-full text-sm text-tinta-2 file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-kontrol file:border file:border-garis-kuat file:bg-lembar file:px-4 file:text-tinta hover:file:bg-lembar-2"
        />
      </Field>
      <Field label="Atau tempel isinya di sini" htmlFor="source">
        <Textarea id="source" name="source" rows={6} className="font-mono text-sm" placeholder={example} spellCheck={false} />
      </Field>
      <div>
        <SubmitButton pending={preview.pending} pendingText="Memeriksa...">
          Periksa berkas
        </SubmitButton>
      </div>
    </form>
  );
}

function PreviewTable({ preview }: { preview: ImportPreviewState }) {
  const siswa = preview.kind === "siswa";
  return (
    <div className="grid gap-3">
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-1.5 text-sukses">
          <CheckCircle aria-hidden className="size-4" weight="bold" /> {preview.valid} baris valid
        </span>
        {preview.invalid ? (
          <span className="inline-flex items-center gap-1.5 text-merah">
            <WarningCircle aria-hidden className="size-4" weight="bold" /> {preview.invalid} baris bermasalah
          </span>
        ) : null}
      </p>
      {preview.notes.length ? <p className="text-sm text-tinta-2">{preview.notes.join(" ")}</p> : null}
      {/* HP: kartu per baris (T-08) */}
      <ul className="max-h-[32rem] divide-y divide-garis overflow-auto rounded-md border border-garis md:hidden">
        {preview.rows.map((r) => (
          <li key={r.line} className={r.errors.length ? "grid gap-0.5 bg-merah-muda/40 px-3 py-2.5 text-sm" : "grid gap-0.5 px-3 py-2.5 text-sm"}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-medium">{r.nama || "-"}</span>
              <span className="angka shrink-0 text-tinta-2">Baris {r.line}</span>
            </div>
            <span className="text-tinta-2">
              {siswa ? `NISN ${r.nomor ?? "-"} · ${r.kelas ?? "tanpa kelas"}` : `NIP/NIY/NIK ${r.nomor ?? "-"}`}
              {r.username ? <> · <span className="font-mono">{r.username}</span></> : null}
            </span>
            {r.errors.length ? <span className="text-merah">{r.errors.join("; ")}</span> : <span className="text-sukses">Siap</span>}
          </li>
        ))}
      </ul>
      <div className="hidden max-h-[32rem] overflow-auto rounded-md border border-garis md:block">
        <table className="w-full min-w-max border-collapse text-left text-sm">
          <caption className="sr-only">Pratinjau impor</caption>
          <thead className="sticky top-0 bg-lembar-2">
            <tr className="border-b border-garis text-tinta-2">
              <th scope="col" className="px-3 py-2 font-medium">Baris</th>
              <th scope="col" className="px-3 py-2 font-medium">Nama</th>
              <th scope="col" className="px-3 py-2 font-medium">{siswa ? "NISN" : "NIP/NIY/NIK"}</th>
              {siswa ? (
                <>
                  <th scope="col" className="px-3 py-2 font-medium">Kelas</th>
                  <th scope="col" className="px-3 py-2 font-medium">Wali</th>
                </>
              ) : null}
              <th scope="col" className="px-3 py-2 font-medium">Username</th>
              <th scope="col" className="px-3 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-garis">
            {preview.rows.map((r) => (
              <tr key={r.line} className={r.errors.length ? "bg-merah-muda/40" : undefined}>
                <td className="angka px-3 py-2 text-tinta-2">{r.line}</td>
                <td className="px-3 py-2">{r.nama || "-"}</td>
                <td className="angka px-3 py-2 font-mono">{r.nomor ?? "-"}</td>
                {siswa ? (
                  <>
                    <td className="px-3 py-2">{r.kelas ?? "-"}</td>
                    <td className="px-3 py-2 text-tinta-2">
                      {r.namaWali ?? "-"}
                      {r.waWali ? <span className="angka block">{formatWa(r.waWali)}</span> : null}
                    </td>
                  </>
                ) : null}
                <td className="px-3 py-2 font-mono">{r.username ?? "-"}</td>
                <td className="px-3 py-2">
                  {r.errors.length ? <span className="text-merah">{r.errors.join("; ")}</span> : <span className="text-sukses">Siap</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
