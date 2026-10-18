import type { ReactNode } from "react";
import Link from "next/link";
import { UserCircle } from "@phosphor-icons/react/dist/ssr";

// Warna pembatas buku per mata pelajaran (dari globals.css)
const TONES = [
  "var(--mapel-daun)",
  "var(--mapel-laut)",
  "var(--mapel-senja)",
  "var(--mapel-bata)",
  "var(--mapel-ungu)",
  "var(--mapel-zaitun)",
  "var(--mapel-langit)",
  "var(--mapel-tanah)",
];

export function CourseTile({
  nama,
  kode,
  guru,
  href = "#",
  meta,
  aside,
  index = 0,
}: {
  nama: string;
  kode: string;
  guru?: string;
  href?: string;
  meta?: ReactNode;
  aside?: ReactNode;
  index?: number;
}) {
  const warna = TONES[index % TONES.length];
  return (
    <Link
      href={href}
      className="group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 overflow-hidden rounded-panel border border-garis bg-lembar py-3.5 pl-5 pr-4 shadow-bayang transition-colors hover:border-garis-kuat hover:bg-lembar-2"
    >
      {/* Pemisah buku: garis warna mata pelajaran di tepi kiri */}
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 w-1"
        style={{ backgroundColor: warna }}
      />
      <span className="grid min-w-0 gap-0.5 leading-snug">
        <span className="flex items-baseline gap-2">
          <span className="truncate font-display text-[0.9375rem] font-bold text-tinta group-hover:underline">
            {nama}
          </span>
          <span
            aria-hidden
            className="shrink-0 text-[0.6875rem] font-bold tracking-[0.06em] uppercase"
            style={{ color: warna }}
          >
            {kode}
          </span>
        </span>
        {guru ? (
          <span className="flex items-center gap-1.5 truncate text-sm text-tinta-2">
            <UserCircle aria-hidden className="size-4 shrink-0" />
            <span className="truncate">{guru}</span>
          </span>
        ) : null}
        {meta ? <span className="text-sm text-tinta-2">{meta}</span> : null}
      </span>
      {aside ? <span className="shrink-0">{aside}</span> : null}
    </Link>
  );
}
