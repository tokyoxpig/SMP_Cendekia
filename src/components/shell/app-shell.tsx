import Image from "next/image";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { TopNav } from "@/components/shell/nav-links";
import { AccountMenu } from "@/components/shell/account-menu";
import { Skeleton } from "@/components/ui/misc";
import { getViewer } from "@/lib/auth/dal";
import { getStudentClass } from "@/lib/data/queries";
import { firstName, formatLongDate } from "@/lib/format";
import { ROLE_LABEL, type Role } from "@/lib/roles";

// Lebar isi yang sama untuk header, tab, dan halaman agar semuanya sejajar
export const CONTAINER = "mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex shrink-0 items-center gap-2.5 rounded-kontrol">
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

async function Account({ role }: { role: Role }) {
  const viewer = await getViewer();
  if (!viewer) return null;
  // Siswa: tanggal · kelas. Peran lain: tanggal · nama peran.
  const kelas = viewer.role === "siswa" ? await getStudentClass(viewer.id) : null;
  const context = kelas ? `Kelas ${kelas.nama}` : ROLE_LABEL[viewer.role];
  return (
    <AccountMenu
      greeting={`Assalamu'alaikum, ${firstName(viewer.fullName)}`}
      subtitle={`${formatLongDate(new Date())} · ${context}`}
      initials={initials(viewer.fullName)}
      fullName={viewer.fullName}
      roleLabel={ROLE_LABEL[viewer.role]}
      profileHref={`/${role}/akun`}
    />
  );
}

export function AppShell({ role, children }: { role: Role; children: ReactNode }) {
  return (
    <div className="min-h-[100dvh]">
      <a
        href="#isi"
        className="sr-only z-50 rounded bg-biru px-3 py-2 text-on-biru focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Lewati ke isi
      </a>

      <header className="sticky top-0 z-30 border-b border-garis bg-lembar">
        <div className={`${CONTAINER} flex h-16 items-center justify-between gap-4`}>
          <Brand href={`/${role}`} />
          <Suspense fallback={<Skeleton className="h-10 w-48 max-w-[50vw]" />}>
            <Account role={role} />
          </Suspense>
        </div>
        <div className="border-t border-garis">
          <div className={CONTAINER}>
            <TopNav role={role} />
          </div>
        </div>
      </header>

      <main id="isi" className={`${CONTAINER} pb-16 pt-6 lg:pt-8`}>
        {children}
      </main>
    </div>
  );
}
