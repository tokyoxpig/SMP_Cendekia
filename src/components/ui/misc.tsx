import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-tinta-2 hover:text-tinta md:min-h-8">
      <ArrowLeft aria-hidden className="size-4" /> {children}
    </Link>
  );
}

// Sapuan stabilo: hanya untuk hal yang mendesak (tenggat < 48 jam)
export function Stabilo({ children }: { children: ReactNode }) {
  return <mark className="stabilo whitespace-nowrap bg-transparent">{children}</mark>;
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-panel border border-dashed border-garis-kuat px-5 py-8 sm:items-center sm:text-center">
      {icon ? <div className="text-tinta-2 [&_svg]:size-8">{icon}</div> : null}
      <div className="grid gap-1">
        <p className="font-display text-base font-bold text-tinta">{title}</p>
        {children ? <div className="max-w-[52ch] text-sm text-tinta-2">{children}</div> : null}
      </div>
      {action}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-kontrol bg-lembar-2", className)} />;
}

// Kerangka halaman standar: judul + beberapa baris
export function PageSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="grid gap-6" role="status" aria-label="Memuat halaman">
      <div className="grid gap-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="grid gap-3">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: ReactNode;
}) {
  return (
    <header className="mb-6 grid gap-3 sm:mb-8">
      {back}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="grid min-w-0 gap-1">
          {/* Judul dalam blok kuning seperti EMAS3 */}
          <h1 className="justify-self-start rounded-md bg-(--emas-kuning) px-4 py-2 font-display text-xl font-extrabold leading-tight text-(--emas-on-kuning) shadow-[0_2px_0_rgb(0_0_0/0.08)] sm:text-2xl">
            {title}
          </h1>
          {description ? <div className="mt-1 max-w-[65ch] text-tinta-2">{description}</div> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

// Judul bagian di dalam halaman
export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 className="judul-bagian font-display text-lg font-bold text-tinta">{children}</h2>
      {action}
    </div>
  );
}

// Permukaan "lembar": dipakai hanya bila elevasi memberi arti (daftar, formulir)
export function Sheet({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-panel border border-garis bg-lembar", className)}>{children}</div>
  );
}
