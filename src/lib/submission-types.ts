// Format pengumpulan tugas yang bisa dipilih guru (kolom tasks.submission_types).
// Dipakai di formulir guru, formulir pengumpulan siswa, dan Server Action.
// Trigger submissions_guard di database memeriksa aturan yang sama.

export type SubmissionType = "pdf" | "word" | "ppt" | "gambar" | "tautan" | "teks";

export const SUBMISSION_TYPES: { key: SubmissionType; label: string; hint: string; exts: string[] }[] = [
  { key: "pdf", label: "PDF", hint: ".pdf", exts: [".pdf"] },
  { key: "word", label: "Word", hint: ".docx", exts: [".docx"] },
  { key: "ppt", label: "Presentasi", hint: ".pptx", exts: [".pptx"] },
  { key: "gambar", label: "Gambar", hint: ".jpg, .png", exts: [".jpg", ".jpeg", ".png"] },
  { key: "tautan", label: "Tautan", hint: "Google Drive, dll.", exts: [] },
  { key: "teks", label: "Teks", hint: "Diketik langsung", exts: [] },
];

export const ALL_SUBMISSION_TYPES = SUBMISSION_TYPES.map((t) => t.key);

export function isSubmissionType(v: unknown): v is SubmissionType {
  return typeof v === "string" && (ALL_SUBMISSION_TYPES as string[]).includes(v);
}

// Jenis format dari nama berkas, sama dengan public.file_kind()
export function fileKind(name: string): SubmissionType | null {
  const ext = name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? "";
  return SUBMISSION_TYPES.find((t) => t.exts.includes(ext))?.key ?? null;
}

export function fileTypesOf(types: SubmissionType[]) {
  return SUBMISSION_TYPES.filter((t) => t.exts.length > 0 && types.includes(t.key));
}

// Nilai atribut accept untuk <input type="file">
export function acceptFor(types: SubmissionType[]) {
  return fileTypesOf(types)
    .flatMap((t) => t.exts)
    .join(",");
}

// "PDF atau Gambar (.jpg, .png)" untuk teks bantuan
export function describeTypes(types: SubmissionType[]) {
  const list = SUBMISSION_TYPES.filter((t) => types.includes(t.key)).map((t) => (t.key === "tautan" ? "tautan" : t.key === "teks" ? "jawaban teks" : t.label));
  if (list.length <= 1) return list.join("");
  return `${list.slice(0, -1).join(", ")} atau ${list.at(-1)}`;
}
