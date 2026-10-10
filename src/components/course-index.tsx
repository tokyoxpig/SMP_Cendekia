import Link from "next/link";
import { CaretDown, ListBullets } from "@phosphor-icons/react/dist/ssr";
import { FitViewport } from "@/components/fit-viewport";
import { ScrollSpy } from "@/components/scroll-spy";
import { EntryLink, groupEntries, KIND, type OutlineEntry } from "@/components/course-outline";
import type { CourseSection } from "@/lib/types";

// Menu mapel: daftar minggu beserta materi/tugas/kuisnya.
// Judul minggu melompat ke minggu itu di halaman; item langsung membuka halamannya.
// Desktop: kolom kiri yang menempel saat digulir. HP: panel lipat di atas isi.

function IndexList({ sections, entries, hrefBase }: { sections: CourseSection[]; entries: OutlineEntry[]; hrefBase: string }) {
  const bySection = groupEntries(sections, entries);
  const groups = [
    ...(bySection.get(null)?.length ? [{ id: "umum", title: "Umum", items: bySection.get(null)! }] : []),
    ...sections.map((s) => ({ id: s.id, title: s.title, items: bySection.get(s.id) ?? [] })),
  ];
  if (!groups.length) return <p className="px-3 py-2 text-sm text-tinta-2">Belum ada isi.</p>;

  return (
    <div className="grid gap-2">
      {groups.map((g) => (
        <details key={g.id} open data-spy={`minggu-${g.id}`} className="group/idx overflow-hidden rounded-kontrol border border-garis transition-colors duration-150 data-[aktif=true]:border-biru">
          <summary className="flex cursor-pointer list-none items-center gap-2 bg-lembar-2 pr-2 transition-colors duration-150 group-data-[aktif=true]/idx:bg-biru [&::-webkit-details-marker]:hidden">
            <Link
              href={`${hrefBase}#minggu-${g.id}`}
              title={g.title}
              className="min-w-0 flex-1 truncate py-2.5 pl-3 text-[0.8125rem] font-bold uppercase tracking-wide text-tinta hover:text-biru group-data-[aktif=true]/idx:text-on-biru group-data-[aktif=true]/idx:hover:text-on-biru"
            >
              {g.title}
            </Link>
            <CaretDown aria-hidden className="size-4 shrink-0 text-tinta-2 transition-transform duration-150 group-open/idx:rotate-180 group-data-[aktif=true]/idx:text-on-biru" />
          </summary>
          {g.items.length ? (
            <ul className="grid py-1">
              {g.items.map((e) => {
                const { Icon, label } = KIND[e.kind];
                return (
                  <li key={e.key}>
                    <EntryLink
                      entry={e}
                      title={`${label}: ${e.title}`}
                      className="flex min-h-9 items-center gap-2 px-3 text-sm text-tinta-2 hover:bg-lembar-2 hover:text-tinta"
                    >
                      <Icon aria-label={label} className="size-4 shrink-0" />
                      <span className="truncate">{e.title}</span>
                    </EntryLink>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-3 py-2 text-[0.8125rem] text-tinta-2">Belum ada aktivitas.</p>
          )}
        </details>
      ))}
    </div>
  );
}

export function CourseIndex(props: { sections: CourseSection[]; entries: OutlineEntry[]; hrefBase: string }) {
  return (
    <>
      {/* HP & tablet */}
      <details className="group/menu rounded-panel border border-garis bg-lembar lg:hidden">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 font-semibold [&::-webkit-details-marker]:hidden">
          <ListBullets aria-hidden className="size-5 text-tinta-2" />
          <span className="flex-1">Menu mata pelajaran</span>
          <CaretDown aria-hidden className="size-4 text-tinta-2 transition-transform duration-150 group-open/menu:rotate-180" />
        </summary>
        <div className="max-h-[60dvh] overflow-y-auto overscroll-contain border-t border-garis p-3">
          <IndexList {...props} />
        </div>
      </details>

      {/* Desktop */}
      {/* h-0 + min-h-full: menu tidak ikut menentukan tinggi baris, hanya mengikuti tinggi isi mapel */}
      <aside aria-label="Menu mata pelajaran" className="hidden lg:block lg:h-0 lg:min-h-full">
        {/* Panel menempel di bawah header, tingginya pas sampai bawah layar; judul diam, daftar digulir sendiri */}
        <FitViewport className="sticky top-32 flex h-[calc(100dvh-9rem)] flex-col overflow-hidden rounded-panel border border-garis bg-lembar">
          <h2 className="shrink-0 border-b border-garis px-4 py-3 font-display text-base font-bold text-tinta">Menu mata pelajaran</h2>
          <div data-spy-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 [scrollbar-gutter:stable] [scrollbar-width:thin]">
            <IndexList {...props} />
          </div>
        </FitViewport>
        <ScrollSpy />
      </aside>
    </>
  );
}
