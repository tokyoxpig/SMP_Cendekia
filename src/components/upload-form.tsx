"use client";

import { useState, type ReactNode } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { FileArrowUp, LinkSimple, Paperclip, X } from "@phosphor-icons/react";
import { ACCEPT_ATTR, checkFile } from "@/lib/files";
import { compressImage } from "@/lib/image-compress";
import { acceptFor, describeTypes, fileKind, fileTypesOf, type SubmissionType } from "@/lib/submission-types";
import { fail, type ActionState } from "@/lib/action-state";
import { FormMessage } from "@/components/ui/form-message";
import { Input } from "@/components/ui/field";
import { buttonClass, type ButtonVariant } from "@/components/ui/button";
import { formatFileSize } from "@/lib/format";
import { cn } from "@/lib/cn";

type ServerAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

export type ExistingFile = { name: string; size?: number | null } | null;

// Formulir yang bisa membawa berkas: berkas lebih dulu dikirim ke rute unggah
// server (/api/unggah) yang memeriksa hak akses dan isi berkas lalu menyimpannya.
// Server Action hanya menerima token bertanda tangan dari rute itu, sehingga
// berkas 10 MB tidak melewati batas body Server Action dan metadata tidak bisa dipalsukan.
export function UploadForm({
  action,
  bucket,
  targetId,
  children,
  submitLabel,
  submitVariant = "utama",
  pendingLabel = "Menyimpan...",
  className = "grid gap-5",
  disabled,
  footer,
}: {
  action: ServerAction;
  bucket: "materi" | "tugas";
  targetId: string; // materi: id ruang mapel; tugas: id tugas
  children: ReactNode;
  submitLabel: string;
  submitVariant?: ButtonVariant;
  pendingLabel?: string;
  className?: string;
  disabled?: boolean;
  footer?: ReactNode; // isi tambahan di sebelah tombol kirim, mis. tautan Batal
}) {
  const [stage, setStage] = useState<"idle" | "upload">("idle");
  const { state, pending, onSubmit } = useFormAction(async (prev, formData) => {
    const file = formData.get("file");
    formData.delete("file");
    const wantsFile = formData.get("mode") !== "tautan";
    if (wantsFile && file instanceof File && file.size > 0) {
      setStage("upload");
      // Foto besar dari HP diperkecil dulu di browser (TR-14)
      const ready = await compressImage(file);
      const problem = checkFile(ready);
      if (problem) {
        setStage("idle");
        return fail(problem);
      }
      const query = new URLSearchParams({ tujuan: bucket, id: targetId, nama: ready.name });
      let result: { token?: string; error?: string } = {};
      try {
        const res = await fetch(`/api/unggah?${query}`, { method: "POST", body: ready, headers: { "Content-Type": "application/octet-stream" } });
        result = await res.json();
      } catch {
        result = { error: "Berkas belum terunggah. Periksa koneksi internet lalu coba lagi." };
      }
      setStage("idle");
      if (!result.token) return fail(result.error ?? "Berkas belum terunggah. Coba lagi.");
      formData.set("berkas_token", result.token);
    }
    return action(prev, formData);
  });

  return (
    <form onSubmit={onSubmit} className={className}>
      <FormMessage state={state} />
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending || disabled} aria-busy={pending} className={buttonClass(submitVariant)}>
          {pending ? (stage === "upload" ? "Mengunggah berkas..." : pendingLabel) : submitLabel}
        </button>
        {footer}
      </div>
    </form>
  );
}

// Pilihan "unggah berkas" atau "kirim tautan" (R-11, R-13)
export function FileOrLinkField({
  existingFile,
  existingLink,
  required = false,
  legend = "Berkas atau tautan",
  allowBoth = false,
  types,
}: {
  existingFile?: ExistingFile;
  existingLink?: string | null;
  required?: boolean;
  legend?: string;
  allowBoth?: boolean; // guru boleh melampirkan berkas dan tautan sekaligus
  types?: SubmissionType[]; // format yang diterima tugas (pengumpulan siswa); kosong = semua
}) {
  const fileTypes = types ? fileTypesOf(types) : null;
  const canFile = !fileTypes || fileTypes.length > 0;
  const canLink = !types || types.includes("tautan");
  const [mode, setMode] = useState<"berkas" | "tautan">((existingLink && !existingFile) || !canFile ? "tautan" : "berkas");
  // Berkas yang formatnya tidak diterima tugas ini
  const check = (file: File) => {
    if (types && fileKind(file.name) && !types.includes(fileKind(file.name)!)) return `Tugas ini hanya menerima ${describeTypes(types)}.`;
    if (types && !fileKind(file.name)) return `Format berkas belum didukung. Tugas ini menerima ${describeTypes(types)}.`;
    return checkFile(file);
  };
  const [picked, setPicked] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [keepExisting, setKeepExisting] = useState(Boolean(existingFile));

  const tab = (value: "berkas" | "tautan", label: string, Icon: typeof FileArrowUp) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === value}
      onClick={() => setMode(value)}
      className={cn(
        "flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-md px-3 text-sm transition-colors duration-150",
        mode === value ? "bg-lembar font-semibold text-tinta shadow-[0_1px_2px_rgb(15_26_51/0.12)]" : "text-tinta-2 hover:text-tinta",
      )}
    >
      <Icon aria-hidden className="size-4" />
      {label}
    </button>
  );

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      {!allowBoth && canFile && canLink ? (
        <div role="tablist" aria-label="Cara melampirkan" className="flex gap-1 rounded-kontrol bg-lembar-2 p-1">
          {tab("berkas", "Unggah berkas", FileArrowUp)}
          {tab("tautan", "Kirim tautan", LinkSimple)}
        </div>
      ) : null}

      {/* Kedua input tetap ada di DOM agar nilai tidak hilang saat berganti tab */}
      <div className={cn("grid gap-2", !allowBoth && mode !== "berkas" && "hidden")}>
        {keepExisting && existingFile ? (
          <div className="flex items-center gap-3 rounded-kontrol border border-garis bg-lembar px-3 py-2.5">
            <Paperclip aria-hidden className="size-5 shrink-0 text-tinta-2" />
            <span className="min-w-0 flex-1 truncate text-sm">
              {existingFile.name}
              {existingFile.size ? <span className="text-tinta-2"> ({formatFileSize(existingFile.size)})</span> : null}
            </span>
            <button
              type="button"
              onClick={() => setKeepExisting(false)}
              className="cursor-pointer text-sm font-medium text-biru hover:underline"
            >
              Ganti
            </button>
            <input type="hidden" name="keep_file" value="1" />
          </div>
        ) : (
          <label
            className={cn(
              "flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-kontrol border border-dashed px-4 py-4 text-center transition-colors duration-150",
              problem ? "border-merah bg-merah-muda/40" : "border-garis-kuat bg-lembar hover:border-biru",
            )}
          >
            <input
              type="file"
              name="file"
              accept={types ? acceptFor(types) : ACCEPT_ATTR}
              required={required && mode === "berkas" && !allowBoth}
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setPicked(file);
                setProblem(file ? check(file) : null);
              }}
            />
            {picked ? (
              <span className="flex items-center gap-2 text-sm">
                <Paperclip aria-hidden className="size-4" />
                <span className="max-w-[28ch] truncate font-medium">{picked.name}</span>
                <span className="text-tinta-2">{formatFileSize(picked.size)}</span>
              </span>
            ) : (
              <>
                <FileArrowUp aria-hidden className="size-6 text-tinta-2" />
                <span className="text-sm font-medium">Pilih berkas</span>
              </>
            )}
            <span className="text-[0.8125rem] text-tinta-2">
              {fileTypes ? fileTypes.map((t) => `${t.label} (${t.hint})`).join(", ") : "PDF, DOCX, PPTX, JPG, atau PNG"}. Maksimal 10 MB.
            </span>
          </label>
        )}
        {problem ? (
          <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-merah">
            <X aria-hidden className="size-4" weight="bold" />
            <span className="flex-1">{problem}</span>
            {!allowBoth && canLink ? (
              <button type="button" onClick={() => setMode("tautan")} className={buttonClass("kedua", "sm")}>
                Kirim tautan saja
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className={cn("grid gap-1.5", !allowBoth && mode !== "tautan" && "hidden")}>
        {allowBoth ? (
          <label htmlFor="link_url" className="text-sm font-medium">
            Tautan (opsional)
          </label>
        ) : (
          <label htmlFor="link_url" className="sr-only">
            Tautan berkas
          </label>
        )}
        <Input
          id="link_url"
          name="link_url"
          type="url"
          inputMode="url"
          defaultValue={existingLink ?? ""}
          placeholder="https://drive.google.com/..."
          required={required && mode === "tautan" && !allowBoth}
        />
        <p className="text-sm text-tinta-2">Pastikan aksesnya dibuka untuk siapa saja yang memiliki tautan.</p>
      </div>
      <input type="hidden" name="mode" value={allowBoth ? "keduanya" : mode} />
    </fieldset>
  );
}
