import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { subjectStyle } from "@/components/subject";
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

export function CourseCard({
  course,
  href,
  tag,
  meta,
  progress,
  aside,
  variant = "buku",
  overlay,
}: {
  course: Course;
  href: string;
  tag: string;
  meta: ReactNode;
  progress?: { done: number; total: number } | null;
  aside?: ReactNode;
  // "emas": kartu ala "Course overview" EMAS3 (judul di tengah, label di atas sampul)
  variant?: "buku" | "emas";
  overlay?: ReactNode;
}) {
  if (variant === "emas") {
    return (
      <article
        className="group relative flex flex-col overflow-hidden rounded-md border border-garis bg-lembar shadow-[0_1px_3px_rgb(15_26_51/0.12)] transition-[box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_-8px_rgb(15_26_51/0.35)] has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-(--emas-kuning-tekan)"
        style={subjectStyle(course.subject.color)}
      >
        {/* Sampul mengikuti lebar kartu (16:10) sehingga kartu kurang lebih persegi */}
        <div className="relative aspect-[16/10] bg-(--warna-mapel)">
          <Motif id={`motif-${course.id}`} kind={pickPattern(course.subject.kode)} />
          <span className="absolute left-3 top-3 rounded-md bg-white/90 px-2 py-0.5 text-xs font-bold text-tinta">{tag}</span>
          {overlay ? (
            <span className="angka absolute inset-x-0 bottom-0 bg-black/55 px-3 py-1 text-xs font-medium text-white">{overlay}</span>
          ) : null}
        </div>
        <div className="flex min-h-24 flex-1 flex-col items-center gap-1 px-4 pb-4 pt-3 text-center">
          <h2 className="font-display text-[0.9375rem] font-bold leading-snug text-tinta">
            <Link href={href} className="outline-none after:absolute after:inset-0 after:content-[''] group-hover:underline">
              {course.subject.nama}
            </Link>
          </h2>
          <div className="text-[0.8125rem] text-tinta-2">{meta}</div>
          {aside ? <div className="mt-2 flex flex-wrap justify-center gap-2">{aside}</div> : null}
        </div>
      </article>
    );
  }
  const percent = progress && progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  return (
    <article
      className="group relative flex flex-col overflow-hidden rounded-panel border border-garis bg-lembar transition-[border-color,transform] duration-150 hover:-translate-y-0.5 hover:border-garis-kuat has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-biru"
      style={subjectStyle(course.subject.color)}
    >
      <div className="relative h-28 bg-(--warna-mapel) sm:h-32">
        <Motif id={`motif-${course.id}`} kind={pickPattern(course.subject.kode)} />
        <span className="angka absolute bottom-0 left-4 translate-y-1/2 rounded-kontrol border border-garis bg-lembar px-2 py-0.5 text-xs font-semibold text-tinta">
          {tag}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 px-4 pb-4 pt-6">
        <div className="grid gap-1">
          <h2 className="font-display text-[0.9375rem] font-bold uppercase leading-snug tracking-wide text-tinta">
            <Link href={href} className="outline-none after:absolute after:inset-0 after:content-['']">
              {course.subject.nama}
            </Link>
          </h2>
          <div className="text-sm text-tinta-2">{meta}</div>
        </div>

        {aside ? <div className="flex flex-wrap gap-2">{aside}</div> : null}

        {progress ? (
          <div className="mt-auto grid gap-1.5 pt-1">
            <p className="angka text-xs text-tinta-2">
              {progress.total ? `${progress.done} dari ${progress.total} aktivitas selesai` : "Belum ada tugas atau kuis"}
            </p>
            <div
              role="progressbar"
              aria-label={`Kemajuan ${course.subject.nama}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="h-1.5 overflow-hidden rounded-full bg-lembar-2"
            >
              <div className="h-full rounded-full bg-sukses" style={{ width: `${percent}%` }} />
            </div>
            <p className="angka text-sm font-semibold text-tinta">{percent}% selesai</p>
          </div>
        ) : null}

        <span
          aria-hidden
          className="mt-auto inline-flex items-center gap-1.5 self-end text-sm font-semibold text-biru group-hover:underline"
        >
          Buka <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
        </span>
      </div>
    </article>
  );
}

export function CourseGrid({ children }: { children: ReactNode }) {
  // Kartu kurang lebih persegi: lebar minimal 15rem, kolom bertambah mengikuti layar
  return <div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-5">{children}</div>;
}
