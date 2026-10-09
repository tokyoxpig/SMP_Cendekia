import Image from "next/image";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { SignOut, UserCircle } from "@phosphor-icons/react/dist/ssr";
import { BottomNav, SideNav } from "@/components/shell/nav-links";
import { Skeleton } from "@/components/ui/misc";
import { getViewer } from "@/lib/auth/dal";
import { signOut } from "@/lib/auth/actions";
import { ROLE_LABEL, type Role } from "@/lib/roles";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 rounded-kontrol">
      <Image src="/brand/emblem.png" alt="Logo SMP Islam Cendekia Darussalam" width={36} height={36} priority />
      <span className="grid leading-tight">
        <span className="font-display text-[0.9375rem] font-extrabold text-tinta">Cendekia</span>
        <span className="text-[0.75rem] text-tinta-2">SMP Darussalam Aceh</span>
      </span>
    </Link>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

async function UserBlock({ role }: { role: Role }) {
  const viewer = await getViewer();
  if (!viewer) return null;
  return (
    <div className="grid gap-1 border-t border-garis pt-4">
      <Link
        href={`/${role}/akun`}
        className="flex min-h-11 items-center gap-3 rounded-kontrol px-2 hover:bg-lembar-2"
      >
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-full bg-lembar-2 text-sm font-semibold text-tinta-2"
        >
          {initials(viewer.fullName)}
        </span>
        <span className="grid min-w-0 leading-tight">
          <span className="truncate text-sm font-semibold text-tinta">{viewer.fullName}</span>
          <span className="truncate text-[0.8125rem] text-tinta-2">{ROLE_LABEL[viewer.role]}</span>
        </span>
      </Link>
      <form action={signOut}>
        <button
          type="submit"
          className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-kontrol px-3 text-sm text-tinta-2 hover:bg-lembar-2 hover:text-tinta"
        >
          <SignOut aria-hidden className="size-5" />
          Keluar
        </button>
      </form>
    </div>
  );
}

async function MobileAccount({ role }: { role: Role }) {
  const viewer = await getViewer();
  if (!viewer) return null;
  return (
    <Link
      href={`/${role}/akun`}
      aria-label={`Akun ${viewer.fullName}`}
      className="grid size-11 place-items-center rounded-full"
    >
      <span
        aria-hidden
        className="grid size-9 place-items-center rounded-full bg-lembar-2 text-sm font-semibold text-tinta-2"
      >
        {initials(viewer.fullName)}
      </span>
    </Link>
  );
}

export function AppShell({ role, children }: { role: Role; children: ReactNode }) {
  return (
    <div className="min-h-[100dvh] lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <a
        href="#isi"
        className="sr-only z-50 rounded bg-biru px-3 py-2 text-on-biru focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Lewati ke isi
      </a>

      <aside className="sticky top-0 hidden h-[100dvh] flex-col gap-6 border-r border-garis bg-lembar px-3 py-5 lg:flex">
        <div className="px-2">
          <Brand href={`/${role}`} />
        </div>
        <div className="flex-1 overflow-y-auto">
          <SideNav role={role} />
        </div>
        <Suspense fallback={<Skeleton className="h-24 w-full" />}>
          <UserBlock role={role} />
        </Suspense>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-garis bg-kertas/95 px-4 backdrop-blur-sm lg:hidden">
          <Brand href={`/${role}`} />
          <Suspense
            fallback={
              <span className="grid size-11 place-items-center text-tinta-2">
                <UserCircle aria-hidden className="size-8" />
              </span>
            }
          >
            <MobileAccount role={role} />
          </Suspense>
        </header>

        <main id="isi" className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-14 lg:pt-10">
          {children}
        </main>
      </div>

      <BottomNav role={role} />
    </div>
  );
}
