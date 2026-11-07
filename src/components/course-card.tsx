import type { ReactNode } from "react";
import Link from "next/link";
import { subjectStyle } from "@/components/subject";
import { SampulMotif, polaWarna } from "@/components/sampul";
import type { Course } from "@/lib/types";

// Kartu mapel dengan sampul bermotif. Motif dipilih dari kode mapel sehingga
// setiap mapel punya sampul tetap tanpa perlu mengunggah gambar.

const PATTERNS = ["segitiga", "lingkaran", "garis", "kotak"] as const;

export function pickPattern(kode: string) {
  let h = 0;
  for (const ch of kode) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PATTERNS[h % PATTERNS.length];
}

export function Motif({ id, kind }: { id: string; kind: (typeof PATTERNS)[number] }) {
  const tile = {
    segitiga: (
      <pattern id={id} width="56" height="48" patternUnits="userSpaceOnUse">
        <path d="M0 48 28 0 56 48Z" fill="#fff" fillOpacity=".14" />
        <path d="M28 0 56 48 56 0Z" fill="#000" fillOpacity=".06" />
        <path d="M0 0 28 0 0 48Z" fill="#fff" fillOpacity=".06" />
      </pattern>
    ),
    lingkaran: (
      <pattern id={id} width="64" height="64" patternUnits="userSpaceOnUse">
        <circle cx="32" cy="32" r="24" fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="6" />
        <circle cx="0" cy="0" r="24" fill="none" stroke="#000" strokeOpacity=".07" strokeWidth="6" />
        <circle cx="64" cy="64" r="24" fill="none" stroke="#000" strokeOpacity=".07" strokeWidth="6" />
      </pattern>
    ),
    garis: (
      <pattern id={id} width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
        <rect width="9" height="22" fill="#fff" fillOpacity=".13" />
        <rect x="11" width="2" height="22" fill="#000" fillOpacity=".07" />
      </pattern>
    ),
    kotak: (
      <pattern id={id} width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect x="4" y="4" width="32" height="32" rx="4" fill="#fff" fillOpacity=".12" />
        <rect x="12" y="12" width="16" height="16" rx="2" fill="#000" fillOpacity=".07" />
      </pattern>
    ),
  }[kind];
  return (
    <svg aria-hidden className="absolute inset-0 size-full" preserveAspectRatio="none">
      <defs>{tile}</defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

// Kartu mapel ala LMS (seperti course card Moodle/CeLOE): sampul warna mapel bermotif dengan
// label kecil di kiri bawah, nama mapel, guru (avatar inisial), kemajuan aktivitas, dan tombol Buka.
// Seluruh kartu bisa diklik; tombol Buka hanya penanda visual.
export function CourseCard({
  course,
  href,
  tag,
  person,
  meta,
  progress,
  aside,
  actionLabel = "Buka mapel",
  sampul = "tinggi",
}: {
  course: Course;
  href: string;
  tag: string;
  person?: string | null;
  meta?: ReactNode;
  progress?: { done: number; total: number } | null;
  aside?: ReactNode;
  actionLabel?: string;
  /** "pendek" untuk beranda agar kartu tidak memakan banyak tempat */
  sampul?: "tinggi" | "pendek";
  /** Tidak dipakai lagi: motif sampul kini tanpa id pola sehingga aman dirender dua kali */
  kunci?: string;
  /** Diterima demi kompatibilitas; tidak dipakai lagi */
  variant?: "buku" | "emas";
  overlay?: ReactNode;
}) {
  const percent = progress ? (progress.total ? Math.round((progress.done / progress.total) * 100) : 0) : null;
  return (
    <article
      className="group relative flex flex-col overflow-hidden rounded-panel bg-lembar shadow-[0_1px_2px_rgb(15_26_51/0.06)] transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-14px_rgb(15_26_51/0.4)] has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-biru"
      style={subjectStyle(course.subject.color)}
    >
      <div className={`relative bg-(--warna-mapel) ${sampul === "pendek" ? "aspect-[16/7]" : "aspect-[16/7] sm:aspect-[3/2]"}`}>
        {/* Pola geometris tetap per kelas-mapel (sama dengan kepala halaman mapelnya) */}
        <SampulMotif kunci={course.id} pola={polaWarna(course.subject.color, course.subject.kode)} />
        <span className="absolute bottom-3 left-3 rounded-[6px] bg-white px-2 py-0.5 text-[0.75rem] font-bold text-tinta shadow-[0_1px_2px_rgb(0_0_0/0.15)]">
          {tag}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 px-4 pb-4 pt-3.5">
        <h2 className="text-[1.0625rem] font-extrabold leading-snug text-tinta">
          <Link href={href} className="outline-none after:absolute after:inset-0 after:content-[''] group-hover:text-biru">
            {course.subject.nama}
          </Link>
        </h2>
        {person ? (
          <p className="flex min-w-0 items-center gap-2 text-[0.875rem] text-tinta-2">
            <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-biru-muda text-[0.625rem] font-black text-biru">
              {initialsOf(person)}
            </span>
            <span className="truncate">{person}</span>
          </p>
        ) : null}
        {meta ? <div className="text-[0.875rem] text-tinta-2">{meta}</div> : null}
        {aside ? <div className="flex flex-wrap gap-2">{aside}</div> : null}

        <div className="mt-auto grid gap-3 pt-2">
          {progress && progress.total === 0 ? (
            <p className="text-[0.8125rem] text-tinta-2">Belum ada tugas atau kuis</p>
          ) : progress ? (
            <div className="grid gap-1.5">
              <p className="angka text-[0.8125rem] text-tinta-2">
                {progress.done} dari {progress.total} aktivitas selesai
              </p>
              <div
                role="progressbar"
                aria-label={`Kemajuan ${course.subject.nama}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent ?? 0}
                className="h-1.5 overflow-hidden rounded-full bg-lembar-3"
              >
                <div className="h-full rounded-full bg-sukses" style={{ width: `${percent}%` }} />
              </div>
              <p className="angka text-[0.9375rem] font-bold text-tinta">{percent}% selesai</p>
            </div>
          ) : null}
          <span
            aria-hidden
            className="inline-flex min-h-9 items-center justify-self-end rounded-kontrol border border-biru px-3.5 text-[0.875rem] font-semibold text-biru transition-colors duration-150 group-hover:bg-biru group-hover:text-white"
          >
            {actionLabel}
          </span>
        </div>
      </div>
    </article>
  );
}

function initialsOf(name: string) {
  return name
    .replace(/^(Ustad|Ustaz|Ustazah|Ustadzah|Bu|Pak)\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function CourseGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-4">{children}</div>;
}

// Deret kartu yang bisa digeser ke samping (beranda): kartu menempel ke tepi layar di HP
export function CourseStrip({ children }: { children: ReactNode }) {
  return (
    <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0 [scrollbar-width:thin]">
      {children}
    </ul>
  );
}

export function CourseStripItem({ children }: { children: ReactNode }) {
  return <li className="flex w-[min(72vw,15rem)] shrink-0 snap-start [&>article]:w-full">{children}</li>;
}
