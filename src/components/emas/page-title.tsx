import type { ReactNode } from "react";
import Link from "next/link";

// Judul halaman ala EMAS3: breadcrumb kuning tua di atas, lalu judul dalam blok kuning
// dengan ikon. Dipakai di halaman guru (tema EMAS).

export type Crumb = { href?: string; label: string };

export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Lokasi halaman">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
              {c.href && !last ? (
                <Link href={c.href} className="inline-flex min-h-11 items-center truncate text-(--emas-tautan) hover:underline md:min-h-0">
                  {c.label}
                </Link>
              ) : (
                <span aria-current={last ? "page" : undefined} className="truncate text-tinta-2">
                  {c.label}
                </span>
              )}
              {last ? null : (
                <span aria-hidden className="text-tinta-2">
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
  icon,
  crumbs,
  description,
  actions,
  as: Tag = "h1",
}: {
  title: ReactNode;
  icon?: ReactNode;
  crumbs?: Crumb[];
  description?: ReactNode;
  actions?: ReactNode;
  as?: "h1" | "h2";
}) {
  return (
    <header className="mb-5 grid gap-3">
      {crumbs?.length ? <Breadcrumb items={crumbs} /> : null}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <Tag className="inline-flex min-w-0 max-w-full items-center gap-2.5 rounded-md bg-(--emas-kuning) px-4 py-2 font-display text-xl font-extrabold leading-tight text-(--emas-on-kuning) shadow-[0_2px_0_rgb(0_0_0/0.08)] sm:text-2xl [&_svg]:size-6 [&_svg]:shrink-0">
          {icon}
          <span className="min-w-0">{title}</span>
        </Tag>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {description ? <div className="max-w-[70ch] text-tinta-2">{description}</div> : null}
    </header>
  );
}
