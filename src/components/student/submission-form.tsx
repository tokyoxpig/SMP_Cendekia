"use client";

import { useState, type ReactNode } from "react";
import { FileArrowUp, Paperclip, X } from "@phosphor-icons/react";
import { useFormAction } from "@/lib/use-form-action";
import { checkFile } from "@/lib/files";
import { compressImage } from "@/lib/image-compress";
import { acceptFor, describeTypes, fileKind, fileTypesOf, type SubmissionType } from "@/lib/submission-types";
import { fail, type ActionState } from "@/lib/action-state";
import { FormMessage } from "@/components/ui/form-message";
import { Field, Input, Textarea } from "@/components/ui/field";
import { buttonClass } from "@/components/ui/button";
import { formatFileSize } from "@/lib/format";
import type { SubmissionFile } from "@/lib/types";
import { cn } from "@/lib/cn";

type ServerAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

// Formulir pengumpulan tugas (US-07): banyak berkas sesuai batas tugas, tautan,
// dan/atau jawaban teks sesuai jenis yang dipilih guru. Berkas baru dikirim satu
// per satu ke /api/unggah (yang memeriksa hak, ukuran, dan isinya); Server Action
// hanya menerima token bertanda tangan dari rute itu.
export function SubmissionForm({
  action,
  taskId,
  types,
  maxFiles,
  maxFileMb,
  existing,
  submitLabel,
  footer,
  children,
}: {
  action: ServerAction;
  taskId: string;
  types: SubmissionType[];
  maxFiles: number;
  maxFileMb: number;
  existing: { files: SubmissionFile[]; link: string | null; text: string | null; note: string | null } | null;
  submitLabel: string;
  footer?: ReactNode;
  children?: ReactNode;
}) {
  const fileTypes = fileTypesOf(types);
  const canFile = fileTypes.length > 0;
  const canLink = types.includes("tautan");
  const canText = types.includes("teks");
  const [kept, setKept] = useState<SubmissionFile[]>(existing?.files ?? []);
  const [picked, setPicked] = useState<File[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [stage, setStage] = useState<string | null>(null);
  const room = maxFiles - kept.length - picked.length;
  const tooBig = `melebihi batas ${maxFileMb} MB per berkas.${canLink ? " Simpan di Google Drive atau OneDrive, lalu kirim tautannya." : ""}`;

  const check = (file: File) => {
    const kind = fileKind(file.name);
    if (!kind || !types.includes(kind)) return `${file.name}: tugas ini hanya menerima ${describeTypes(types)}.`;
    const basic = checkFile(file);
    if (basic && !/melebihi batas/.test(basic)) return basic;
    return null;
  };

  const { state, pending, onSubmit } = useFormAction(async (prev, formData) => {
    // Berkas yang dipilih sebelum halaman selesai dimuat (HP lambat) tidak sempat
    // masuk daftar lewat onChange, jadi diambil juga langsung dari input
    const fromInput = formData.getAll("file").filter((f): f is File => f instanceof File && f.size > 0);
    formData.delete("file");
    const files = [...picked, ...fromInput];
    const bad = fromInput.map(check).find(Boolean);
    if (bad) return fail(bad);
    if (kept.length + files.length > maxFiles) return fail(`Tugas ini menerima paling banyak ${maxFiles} berkas.`);
    for (const f of kept) formData.append("keep", f.path);
    for (const [i, original] of files.entries()) {
      setStage(`Mengunggah berkas ${i + 1} dari ${files.length}...`);
      // Foto dari HP diperkecil dulu di browser (TR-14)
      const ready = await compressImage(original);
      if (ready.size > maxFileMb * 1024 * 1024) {
        setStage(null);
        return fail(`${ready.name} (${formatFileSize(ready.size)}) ${tooBig}`);
      }
      const query = new URLSearchParams({ tujuan: "tugas", id: taskId, nama: ready.name });
      let result: { token?: string; error?: string } = {};
      try {
        const res = await fetch(`/api/unggah?${query}`, { method: "POST", body: ready, headers: { "Content-Type": "application/octet-stream" } });
        result = await res.json();
      } catch {
        result = { error: "Berkas belum terunggah. Periksa koneksi internet lalu coba lagi." };
      }
      if (!result.token) {
        setStage(null);
        return fail(`${ready.name}: ${result.error ?? "belum terunggah. Coba lagi."}`);
      }
      formData.append("berkas_token", result.token);
    }
    setStage(null);
    return action(prev, formData);
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <FormMessage state={state} />

      {canFile ? (
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-medium">
            Berkas jawaban <span className="font-normal text-tinta-2">(maksimal {maxFiles} berkas, {maxFileMb} MB per berkas)</span>
          </legend>
          {kept.length || picked.length ? (
            <ul className="grid gap-2">
              {kept.map((f) => (
                <FileChip key={f.path} name={f.name} size={f.size} onRemove={() => setKept((list) => list.filter((x) => x.path !== f.path))} />
              ))}
              {picked.map((f, i) => (
                <FileChip key={`${f.name}-${i}`} name={f.name} size={f.size} fresh onRemove={() => setPicked((list) => list.filter((_, j) => j !== i))} />
              ))}
            </ul>
          ) : null}
          {room > 0 ? (
            <label
              className={cn(
                "flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-kontrol border border-dashed px-4 py-4 text-center transition-colors duration-150",
                problem ? "border-merah bg-merah-muda/40" : "border-garis-kuat bg-lembar hover:border-biru",
              )}
            >
              <input
                type="file"
                name="file"
                multiple={room > 1}
                accept={acceptFor(types)}
                className="sr-only"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  const bad = files.map(check).find(Boolean) ?? null;
                  // Foto besar masih boleh dipilih karena akan dikompres; berkas lain dicek ukurannya sekarang
                  const big = files.find((f) => fileKind(f.name) !== "gambar" && f.size > maxFileMb * 1024 * 1024);
                  if (bad) return setProblem(bad);
                  if (big) return setProblem(`${big.name} (${formatFileSize(big.size)}) ${tooBig}`);
                  if (files.length > room) return setProblem(`Tugas ini menerima paling banyak ${maxFiles} berkas.`);
                  setProblem(null);
                  setPicked((list) => [...list, ...files]);
                }}
              />
              <FileArrowUp aria-hidden className="size-6 text-tinta-2" />
              <span className="text-sm font-medium">Pilih berkas</span>
              <span className="text-[0.8125rem] text-tinta-2">{fileTypes.map((t) => `${t.label} (${t.hint})`).join(", ")}</span>
            </label>
          ) : (
            <p className="text-sm text-tinta-2">Batas {maxFiles} berkas sudah terpenuhi. Hapus salah satu untuk menggantinya.</p>
          )}
          {problem ? (
            <p role="alert" className="text-sm text-merah">
              {problem}
            </p>
          ) : null}
        </fieldset>
      ) : null}

      {canLink ? (
        <Field label="Tautan jawaban" htmlFor="link_url" hint="Misalnya tautan Google Drive yang bisa dibuka guru.">
          <Input id="link_url" name="link_url" type="url" inputMode="url" placeholder="https://" defaultValue={existing?.link ?? ""} maxLength={2000} />
        </Field>
      ) : null}

      {canText ? (
        <Field label="Jawaban teks" htmlFor="text_answer">
          <Textarea id="text_answer" name="text_answer" rows={8} defaultValue={existing?.text ?? ""} maxLength={20000} />
        </Field>
      ) : null}

      <Field label="Catatan untuk guru (opsional)" htmlFor="note">
        <Textarea id="note" name="note" rows={2} maxLength={500} defaultValue={existing?.note ?? ""} className="min-h-20" />
      </Field>

      {children}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} aria-busy={pending} className={buttonClass("utama")}>
          {pending ? (stage ?? "Mengirim...") : submitLabel}
        </button>
        {footer}
      </div>
    </form>
  );
}

function FileChip({ name, size, fresh, onRemove }: { name: string; size: number; fresh?: boolean; onRemove: () => void }) {
  return (
    <li className="flex items-center gap-3 rounded-kontrol border border-garis bg-lembar px-3 py-2">
      <Paperclip aria-hidden className="size-5 shrink-0 text-tinta-2" />
      <span className="min-w-0 flex-1 truncate text-sm">
        {name} <span className="text-tinta-2">({formatFileSize(size)}{fresh ? ", baru" : ""})</span>
      </span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Hapus ${name}`}
        className="-my-1 grid size-11 shrink-0 cursor-pointer place-items-center rounded-kontrol text-tinta-2 hover:text-merah"
      >
        <X aria-hidden className="size-4" weight="bold" />
      </button>
    </li>
  );
}
