"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { BookOpenText, CaretDown, ClipboardText, Copy, Exam, ListBullets } from "@phosphor-icons/react";
import { FitViewport } from "@/components/fit-viewport";
import { ScrollSpy } from "@/components/scroll-spy";
import { cn } from "@/lib/cn";

// Indeks kelas di kiri seperti EMAS3: minggu (tebal, bisa dilipat) lalu
// aktivitas di dalamnya. Aktivitas yang sedang dibuka ditandai blok kuning.
// Di Beranda kelas, minggu yang sedang dibaca ikut ditandai saat halaman digulir
// (ScrollSpy mencari [data-spy-root] yang membungkus menu dan isi kelas).

export type DrawerItem = { key: string; kind: "materi" | "tugas" | "kuis"; title: string; href: string; draft: boolean };
export type DrawerGroup = { id: string; title: string; href: string; draft: boolean; items: DrawerItem[] };

const ICON = { materi: BookOpenText, tugas: ClipboardText, kuis: Exam } as const;
const LABEL = { materi: "Materi", tugas: "Tugas", kuis: "Kuis" } as const;

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function Groups({ groups, pathname }: { groups: DrawerGroup[]; pathname: string }) {
  if (!groups.length) return <p className="px-3 py-2 text-sm text-tinta-2">Belum ada isi. Tambahkan minggu di Beranda kelas.</p>;
  return (
    // minmax(0,1fr): kolom tidak melebar mengikuti judul panjang, jadi judul terpotong dengan "…"
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1">
      {groups.map((g) => (
        <details key={g.id} open data-spy={`minggu-${g.id}`} className="group/minggu">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-kontrol pr-2 md:min-h-10 transition-colors duration-150 hover:bg-lembar-2 group-data-[aktif=true]/minggu:bg-(--emas-kuning-muda) [&::-webkit-details-marker]:hidden">
            <CaretDown aria-hidden className="ml-1.5 size-3.5 shrink-0 -rotate-90 text-tinta-2 transition-transform duration-150 group-open/minggu:rotate-0" />
            <Link href={g.href} title={g.title} className={cn("min-w-0 flex-1 truncate py-3 text-sm font-bold text-tinta hover:underline md:py-2", g.draft && "text-tinta-2")}>
              {g.title}
            </Link>
          </summary>
          {g.items.length ? (
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-0.5 pb-1 pl-3">
              {g.items.map((e) => {
                const Icon = ICON[e.kind];
                const active = isActive(pathname, e.href);
                return (
                  <li key={e.key}>
                    <Link
                      href={e.href}
                      aria-current={active ? "page" : undefined}
                      title={`${LABEL[e.kind]}: ${e.title}${e.draft ? " (draf)" : ""}`}
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-kontrol px-2.5 text-[0.8125rem] transition-colors duration-150 md:min-h-9",
                        active
                          ? "bg-(--emas-kuning) font-semibold text-(--emas-on-kuning)"
                          : "text-tinta-2 hover:bg-lembar-2 hover:text-tinta",
                      )}
                    >
                      <Icon aria-label={LABEL[e.kind]} className="size-4 shrink-0" />
                      <span className={cn("truncate", e.draft && !active && "italic")}>{e.title}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="pb-1 pl-9 text-[0.8125rem] text-tinta-2">Belum ada aktivitas.</p>
          )}
        </details>
      ))}
    </div>
  );
}

function Live({ groups }: { groups: DrawerGroup[] }) {
  return <Groups groups={groups} pathname={usePathname()} />;
}

export function CourseDrawer({ groups, copyHref }: { groups: DrawerGroup[]; copyHref?: string }) {
  const list = (
    <Suspense fallback={<Groups groups={groups} pathname="" />}>
      <Live groups={groups} />
    </Suspense>
  );
  return (
    <>
      {/* HP & tablet: panel lipat di atas isi */}
      <details className="group/menu rounded-panel border border-garis bg-lembar lg:hidden">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 font-semibold [&::-webkit-details-marker]:hidden">
          <ListBullets aria-hidden className="size-5 text-tinta-2" />
          <span className="flex-1">Isi kelas</span>
          <CaretDown aria-hidden className="size-4 text-tinta-2 transition-transform duration-150 group-open/menu:rotate-180" />
        </summary>
        <div className="max-h-[60dvh] overflow-y-auto overflow-x-hidden overscroll-contain border-t border-garis p-2">{list}</div>
        {copyHref ? (
          <Link href={copyHref} className="flex min-h-11 items-center gap-2 border-t border-garis px-4 text-sm font-medium text-(--emas-tautan)">
            <Copy aria-hidden className="size-4" /> Salin konten dari kelas lain
          </Link>
        ) : null}
      </details>

      {/* Desktop: kolom kiri yang menempel di bawah header */}
      {/* h-0 + min-h-full: menu tidak ikut menentukan tinggi baris, hanya mengikuti tinggi isi kelas */}
      <aside aria-label="Isi kelas" className="hidden lg:block lg:h-0 lg:min-h-full">
        {/* Menempel di bawah header, tingginya pas sampai bawah layar; daftar digulir sendiri */}
        <FitViewport className="sticky top-36 flex flex-col overflow-hidden rounded-md border border-garis bg-lembar">
          <h2 className="shrink-0 border-b border-garis px-4 py-3 font-display text-base font-bold text-tinta">Isi kelas</h2>
          <div data-spy-scroll className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain p-2 [scrollbar-gutter:stable] [scrollbar-width:thin]">
            {list}
          </div>
          {copyHref ? (
            <Link
              href={copyHref}
              className="flex min-h-11 shrink-0 items-center gap-2 border-t border-garis px-4 text-sm font-medium text-(--emas-tautan) hover:bg-lembar-2"
            >
              <Copy aria-hidden className="size-4" /> Salin konten dari kelas lain
            </Link>
          ) : null}
        </FitViewport>
        <ScrollSpy />
      </aside>
    </>
  );
}
