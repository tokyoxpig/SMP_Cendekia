import Link from "next/link";
import { WarningCircle } from "@phosphor-icons/react/dist/ssr";
import type { DataWarning } from "@/lib/data/admin";

// Peringatan data sekolah yang perlu ditindak Admin (US-04): ruang mapel tanpa
// guru aktif, kelas tanpa wali kelas, siswa tanpa kelas, dan sebagainya.
export function DataWarnings({ warnings, className }: { warnings: DataWarning[]; className?: string }) {
  if (!warnings.length) return null;
  return (
    <section aria-label="Peringatan data" className={className ?? "grid gap-2"}>
      {warnings.map((w) => (
        <div key={w.key} className="flex flex-wrap items-center gap-3 rounded-md border border-(--emas-kuning-tekan)/40 bg-(--emas-kuning-muda) px-4 py-3">
          <WarningCircle aria-hidden className="size-5 shrink-0 text-merah" weight="bold" />
          <p className="min-w-0 flex-1">{w.text}</p>
          <Link href={w.href} className="inline-flex min-h-11 items-center text-sm font-semibold text-(--emas-tautan) hover:underline md:min-h-0">
            {w.cta}
          </Link>
        </div>
      ))}
    </section>
  );
}
