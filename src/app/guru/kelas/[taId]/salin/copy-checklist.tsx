"use client";

import type { MouseEvent } from "react";
import { BookOpenText, ClipboardText, Exam, Paperclip } from "@phosphor-icons/react";
import type { ActionState } from "@/lib/action-state";
import { ActionForm } from "@/components/ui/action-form";

export type CopySource = {
  sections: { id: string; title: string }[];
  materials: { id: string; title: string; section_id: string | null; has_file: boolean }[];
  tasks: { id: string; title: string; section_id: string | null; due_at: string }[];
  quizzes: { id: string; title: string; section_id: string | null; question_count: number }[];
};

type Item = { name: "m" | "t" | "k"; id: string; title: string; meta: string | null; Icon: typeof BookOpenText; file?: boolean };

// Centang semua kotak di dalam kelompok yang sama (atau kosongkan bila sudah tercentang semua)
function toggleGroup(event: MouseEvent<HTMLButtonElement>) {
  const boxes = [...(event.currentTarget.closest("fieldset")?.querySelectorAll<HTMLInputElement>("input[type=checkbox]") ?? [])];
  const allOn = boxes.every((b) => b.checked);
  boxes.forEach((b) => (b.checked = !allOn));
}

export function CopyChecklist({
  source,
  action,
  dueLabels,
}: {
  source: CopySource;
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  dueLabels: Record<string, string>;
}) {
  const items: (Item & { section: string | null })[] = [
    ...source.materials.map((m) => ({ name: "m" as const, id: m.id, title: m.title, meta: null, Icon: BookOpenText, file: m.has_file, section: m.section_id })),
    ...source.tasks.map((t) => ({ name: "t" as const, id: t.id, title: t.title, meta: `Tenggat ${dueLabels[t.id]}`, Icon: ClipboardText, section: t.section_id })),
    ...source.quizzes.map((q) => ({ name: "k" as const, id: q.id, title: q.title, meta: `${q.question_count} soal`, Icon: Exam, section: q.section_id })),
  ];
  const known = new Set(source.sections.map((s) => s.id));
  const groups = [
    { id: null as string | null, title: "Umum", items: items.filter((i) => !i.section || !known.has(i.section)) },
    ...source.sections.map((s) => ({ id: s.id as string | null, title: s.title, items: items.filter((i) => i.section === s.id) })),
  ].filter((g) => g.id !== null || g.items.length);

  return (
    <ActionForm toast action={action} submitLabel="Salin ke kelas ini" pendingLabel="Menyalin..." confirmText="Isi yang dicentang akan disalin sebagai draf. Lanjutkan?" confirmLabel="Salin">
      <div className="grid gap-3">
        {groups.map((g) => (
          <fieldset key={g.id ?? "umum"} className="rounded-panel border border-garis bg-lembar">
            <legend className="sr-only">{g.title}</legend>
            <div className="flex flex-wrap items-center gap-3 border-b border-garis px-4 py-3">
              {g.id ? (
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input type="checkbox" name="s" value={g.id} defaultChecked className="size-5 shrink-0 accent-biru" />
                  <span className="truncate font-display font-bold uppercase tracking-wide">{g.title}</span>
                </label>
              ) : (
                <span className="flex-1 font-display font-bold uppercase tracking-wide">Umum</span>
              )}
              <button type="button" onClick={toggleGroup} className="text-sm font-medium text-biru hover:underline">
                Centang / kosongkan
              </button>
            </div>
            {g.items.length ? (
              <ul className="grid gap-0.5 p-2">
                {g.items.map((i) => (
                  <li key={i.id}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-kontrol px-2 py-1.5 hover:bg-lembar-2">
                      <input type="checkbox" name={i.name} value={i.id} defaultChecked className="size-5 shrink-0 accent-biru" />
                      <i.Icon aria-hidden className="size-5 shrink-0 text-biru" />
                      <span className="grid min-w-0 flex-1">
                        <span className="truncate">{i.title}</span>
                        {i.meta ? <span className="angka text-sm text-tinta-2">{i.meta}</span> : null}
                      </span>
                      {i.file ? <Paperclip aria-label="Ada berkas" className="size-4 shrink-0 text-tinta-2" /> : null}
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-3 text-sm text-tinta-2">Minggu ini kosong. Bila dicentang, hanya judul dan tujuannya yang disalin.</p>
            )}
          </fieldset>
        ))}
      </div>
    </ActionForm>
  );
}
