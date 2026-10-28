import type { ReactNode } from "react";
import Link from "next/link";

// Judul halaman: breadcrumb di atas, lalu judul besar dengan ikon mutl, dan garis rambut di bawah.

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
                <Link href={c.href} className="inline-flex min-h-11 items-center truncate text-(--emas-tautan) hover:underline md:min-h-0">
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
    <header className="mb-6 grid gap-2.5 border-b border-garis pb-5">
      {crumbs?.length ? <Breadcrumb items={crumbs} /> : null}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="grid min-w-0 gap-1">
          <Tag className="flex min-w-0 items-center gap-2.5 font-display text-2xl font-bold leading-tight text-tinta sm:text-[1.75rem] [&_svg]:size-[1.15em] [&_svg]:shrink-0 [&_svg]:text-biru">
            {icon}
            <span className="min-w-0">{title}</span>
          </Tag>
          {description ? <div className="max-w-[68ch] text-tinta-2">{description}</div> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}
