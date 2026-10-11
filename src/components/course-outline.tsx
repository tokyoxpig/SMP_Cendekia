import type { ReactNode } from "react";
import Link from "next/link";
import { BookOpenText, CaretDown, ClipboardText, Exam } from "@phosphor-icons/react/dist/ssr";
import { StatusChip } from "@/components/ui/status-chip";
import { cn } from "@/lib/cn";
import type { CourseSection } from "@/lib/types";

// Outline mapel per minggu: judul minggu, tujuan pembelajaran,
// lalu kartu materi/tugas/kuis. Dipakai siswa (baca) dan guru (kelola).

export type OutlineKind = "materi" | "tugas" | "kuis";

export type OutlineEntry = {
  key: string;
  id?: string; // id baris materi/tugas/kuis (dipakai menu kelola guru)
  kind: OutlineKind;
  sectionId: string | null;
  title: string;
  href: string;
  meta?: ReactNode;
  note?: string | null; // penjelasan singkat yang ditampilkan di kartu (mis. isi materi)
  chip?: ReactNode;
  draft?: boolean;
  newTab?: boolean; // buka langsung di tab baru (berkas/tautan materi)
};

// <a> biasa untuk tab baru: href-nya route handler yang mengalihkan ke berkas,
// jadi tidak boleh di-prefetch atau dinavigasi oleh router Next.js
export function EntryLink({ entry, className, title, children }: { entry: OutlineEntry; className: string; title?: string; children: ReactNode }) {
  return entry.newTab ? (
    <a href={entry.href} target="_blank" rel="noopener" className={className} title={title}>
      {children}
    </a>
  ) : (
    <Link href={entry.href} className={className} title={title}>
      {children}
    </Link>
  );
}

export const KIND = {
  materi: { label: "Materi", Icon: BookOpenText },
  tugas: { label: "Tugas", Icon: ClipboardText },
  kuis: { label: "Kuis", Icon: Exam },
} as const;

const ORDER: Record<OutlineKind, number> = { materi: 0, tugas: 1, kuis: 2 };

// Kelompokkan item per minggu; item tanpa minggu (atau minggunya tak terlihat) masuk "Umum" (kunci null)
export function groupEntries(sections: CourseSection[], entries: OutlineEntry[]) {
  const known = new Set(sections.map((s) => s.id));
  const bySection = new Map<string | null, OutlineEntry[]>();
  for (const e of entries) {
    const key = e.sectionId && known.has(e.sectionId) ? e.sectionId : null;
    bySection.set(key, [...(bySection.get(key) ?? []), e]);
  }
  for (const list of bySection.values()) list.sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);
  return bySection;
}

export function CourseOutline({
  sections,
  entries,
  sectionActions,
  entryActions,
  emptySectionText = "Belum ada aktivitas di minggu ini.",
}: {
  sections: CourseSection[];
  entries: OutlineEntry[];
  sectionActions?: (section: CourseSection, index: number) => ReactNode;
  entryActions?: (entry: OutlineEntry) => ReactNode; // kontrol tambahan di samping kartu (mode ubah guru)
  emptySectionText?: string;
}) {
  const bySection = groupEntries(sections, entries);
  const general = bySection.get(null) ?? [];

  return (
    <div className="grid content-start gap-4">
      {general.length ? (
        <SectionShell id="minggu-umum" title="Umum" subtitle="Belum dimasukkan ke minggu tertentu">
          <EntryList entries={general} actions={entryActions} />
        </SectionShell>
      ) : null}
      {sections.map((s, i) => {
        const list = bySection.get(s.id) ?? [];
        return (
          <SectionShell
            key={s.id}
            id={`minggu-${s.id}`}
            title={s.title}
            draft={!s.is_published}
            actions={sectionActions?.(s, i)}
          >
            {s.description ? (
              <div className="max-w-[75ch] whitespace-pre-line text-[0.9375rem] leading-relaxed text-tinta-2">{s.description}</div>
            ) : null}
            {list.length ? <EntryList entries={list} actions={entryActions} /> : <p className="text-sm text-tinta-2">{emptySectionText}</p>}
          </SectionShell>
        );
      })}
    </div>
  );
}

function SectionShell({
  id,
  title,
  subtitle,
  draft,
  actions,
  children,
}: {
  id?: string;
  title: string;
  subtitle?: string;
  draft?: boolean;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <details id={id} open className="group/minggu scroll-mt-32 rounded-panel border border-garis bg-lembar">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="font-display text-base font-bold uppercase leading-snug tracking-wide text-tinta sm:text-[1.0625rem]">
            {title}
          </span>
          {subtitle ? <span className="text-sm text-tinta-2">{subtitle}</span> : null}
        </span>
        {draft ? <StatusChip>Draf</StatusChip> : null}
        <CaretDown aria-hidden className="size-4 shrink-0 text-tinta-2 transition-transform duration-150 group-open/minggu:rotate-180" />
      </summary>
      <div className="grid gap-4 border-t border-garis px-4 pb-4 pt-4 sm:px-5 sm:pb-5">
        {children}
        {actions ? <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-garis pt-3">{actions}</div> : null}
      </div>
    </details>
  );
}

function EntryList({ entries, actions }: { entries: OutlineEntry[]; actions?: (entry: OutlineEntry) => ReactNode }) {
  return (
    <ul className="grid gap-2.5">
      {entries.map((e) => {
        const { label, Icon } = KIND[e.kind];
        const chips =
          e.draft || e.chip ? (
            <>
              {e.draft ? <StatusChip>Draf</StatusChip> : null}
              {e.chip}
            </>
          ) : null;
        const extra = actions?.(e);
        return (
          <li key={e.key} className={extra ? "flex items-stretch gap-2" : undefined}>
            <EntryLink
              entry={e}
              className={cn(
                "flex items-start gap-3 rounded-panel border border-garis px-4 py-3.5 transition-colors duration-150 hover:border-garis-kuat hover:bg-lembar-2",
                extra ? "min-w-0 flex-1" : null,
                e.draft && "border-dashed",
              )}
            >
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-kontrol bg-biru-muda text-biru">
                <Icon aria-hidden className="size-5" />
              </span>
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="text-xs font-medium text-tinta-2">{label}</span>
                <span className="font-semibold leading-snug text-biru">{e.title}</span>
                {e.meta ? <span className="angka text-sm text-tinta-2">{e.meta}</span> : null}
                {e.note ? <span className="mt-1 line-clamp-4 whitespace-pre-line text-sm text-tinta">{e.note}</span> : null}
                {/* Layar kecil: chip turun ke bawah agar judul tidak terhimpit */}
                {chips ? <span className="mt-1 flex flex-wrap gap-1.5 sm:hidden">{chips}</span> : null}
              </span>
              {chips ? <span className="hidden shrink-0 flex-col items-end gap-1.5 self-center sm:flex">{chips}</span> : null}
            </EntryLink>
            {extra}
          </li>
        );
      })}
    </ul>
  );
}
