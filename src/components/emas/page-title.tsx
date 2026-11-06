import type { ReactNode } from "react";
import Link from "next/link";

// Judul halaman: breadcrumb di atas, lalu judul besar. Ikon tidak ditampilkan;
// judul cukup dibawa oleh ukuran dan tebal huruf.

export type Crumb = { href?: string; label: string };

export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Lokasi halaman">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[0.8125rem] text-tinta-2">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
              {c.href && !last ? (
                <Link href={c.href} className="inline-flex min-h-11 items-center truncate font-semibold text-biru hover:underline md:min-h-0">
                  {c.label}
                </Link>
              ) : (
                <span aria-current={last ? "page" : undefined} className="truncate text-tinta-2">
                  {c.label}
                </span>
              )}
              {last ? null : (
                <span aria-hidden className="text-tinta-3">
                  /
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function PageTitle({
  title,
  crumbs,
  description,
  actions,
  as: Tag = "h1",
}: {
  title: ReactNode;
  /** Diabaikan pada sistem baru; tetap diterima agar pemanggil lama tidak perlu diubah */
  icon?: ReactNode;
  crumbs?: Crumb[];
  description?: ReactNode;
  actions?: ReactNode;
  as?: "h1" | "h2";
}) {
  return (
    <header className="mb-6 grid gap-1.5 [.grid>&]:mb-0">
      {crumbs?.length ? <Breadcrumb items={crumbs} /> : null}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="grid min-w-0 grow basis-[min(100%,24rem)] gap-1">
          <Tag className="min-w-0 text-[1.75rem] font-black leading-[1.1] tracking-[-0.025em] text-tinta sm:text-[2rem]">
            <span className="min-w-0">{title}</span>
          </Tag>
          {description ? <div className="max-w-[68ch] text-tinta-2">{description}</div> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}
