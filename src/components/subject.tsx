import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { CaretRight } from "@phosphor-icons/react/dist/ssr";
import type { SubjectColor } from "@/lib/types";
import { cn } from "@/lib/cn";

export function subjectStyle(color: SubjectColor | string | undefined): CSSProperties {
  return { "--warna-mapel": `var(--mapel-${color ?? "daun"})` } as CSSProperties;
}

// Kotak kecil warna mapel (untuk legenda/label)
export function SubjectSwatch({ color, className }: { color: SubjectColor | string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-2.5 shrink-0 rounded-[3px] bg-(--warna-mapel)", className)}
      style={subjectStyle(color)}
    />
  );
}

// Baris daftar dengan strip warna mapel di kiri, seperti pembatas buku.
// Di layar kecil, `aside` (chip status) turun ke bawah judul agar judul tidak terhimpit.
// Pakai `asideInline` untuk isi pendek seperti angka nilai yang tetap di kanan.
export function TabRow({
  color,
  href,
  children,
  aside,
  asideInline = false,
  className,
}: {
  color: SubjectColor | string;
  href?: string;
  children: ReactNode;
  aside?: ReactNode;
  asideInline?: boolean;
  className?: string;
}) {
  // Satu set kelas per kondisi agar tidak ada kelas grid yang saling bertabrakan
  const mode = !aside ? "polos" : asideInline ? "sebaris" : "turun";
  const layout = {
    polos: "grid-cols-[minmax(0,1fr)_auto]",
    sebaris: "grid-cols-[minmax(0,1fr)_auto_auto]",
    turun: "grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_auto_auto]",
  }[mode];
  const asidePlace = mode === "sebaris" ? "col-start-2 row-start-1" : "col-start-1 row-start-2 sm:col-start-2 sm:row-start-1";
  const caretPlace = {
    polos: "col-start-2 row-start-1",
    sebaris: "col-start-3 row-start-1",
    turun: "col-start-2 row-span-2 row-start-1 sm:col-start-3 sm:row-span-1",
  }[mode];

  const inner = (
    <>
      <div className="col-start-1 row-start-1 min-w-0">{children}</div>
      {aside ? <div className={cn("flex items-center gap-2", asidePlace)}>{aside}</div> : null}
      {href ? <CaretRight aria-hidden className={cn("size-4 self-center text-tinta-2", caretPlace)} /> : null}
    </>
  );
  const classes = cn(
    "tab-mapel grid items-center gap-x-3 gap-y-2 py-3.5 pl-5 pr-4",
    layout,
    href && "transition-colors duration-150 hover:bg-lembar-2",
    className,
  );
  return href ? (
    <Link href={href} className={classes} style={subjectStyle(color)}>
      {inner}
    </Link>
  ) : (
    <div className={classes} style={subjectStyle(color)}>
      {inner}
    </div>
  );
}

// Wadah daftar TabRow: satu lembar dengan pemisah tipis
export function TabList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "divide-y divide-garis overflow-hidden rounded-panel border border-garis bg-lembar",
        className,
      )}
    >
      {children}
    </div>
  );
}
