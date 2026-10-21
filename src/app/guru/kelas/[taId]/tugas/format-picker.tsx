import { Check, FileDoc, FileImage, FilePdf, FilePpt, LinkSimple, TextAa } from "@phosphor-icons/react/dist/ssr";
import { ALL_SUBMISSION_TYPES, SUBMISSION_TYPES, type SubmissionType } from "@/lib/submission-types";

// Pilihan format pengumpulan berupa ubin berkas yang bisa dicentang (boleh lebih dari satu)
const ICON = { pdf: FilePdf, word: FileDoc, ppt: FilePpt, gambar: FileImage, tautan: LinkSimple, teks: TextAa } as const;

export function FormatPicker({ value }: { value?: SubmissionType[] }) {
  // Tugas baru: semua jenis berkas dan tautan; teks dicentang sendiri bila perlu
  const selected = value?.length ? value : ALL_SUBMISSION_TYPES.filter((t) => t !== "teks");
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm font-medium text-tinta">Jenis pengumpulan</legend>
      <p className="-mt-0.5 mb-1 text-[0.8125rem] text-tinta-2">Berkas, tautan, dan/atau teks. Siswa hanya bisa mengirim yang dicentang.</p>
      <div className="grid grid-cols-2 gap-2">
        {SUBMISSION_TYPES.map((t) => {
          const Icon = ICON[t.key];
          return (
            <label
              key={t.key}
              className="group relative flex cursor-pointer items-center gap-2.5 rounded-md border border-garis-kuat bg-lembar px-2.5 py-2 transition-colors duration-150 hover:border-tinta-2 has-checked:border-(--emas-kuning-tekan) has-checked:bg-(--emas-kuning-muda) has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--emas-kuning-tekan)"
            >
              <input type="checkbox" name="submission_types" value={t.key} defaultChecked={selected.includes(t.key)} className="peer sr-only" />
              <Icon aria-hidden className="size-6 shrink-0 text-tinta-2 group-has-checked:text-tinta" weight="duotone" />
              <span className="grid min-w-0 leading-tight">
                <span className="text-sm font-semibold text-tinta">{t.label}</span>
                <span className="truncate text-[0.6875rem] text-tinta-2">{t.hint}</span>
              </span>
              <Check aria-hidden weight="bold" className="absolute right-1.5 top-1.5 size-3.5 text-(--emas-on-kuning) opacity-0 group-has-checked:opacity-100" />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
