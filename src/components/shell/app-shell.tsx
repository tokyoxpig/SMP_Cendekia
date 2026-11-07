import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { BottomNav, HeaderNav, type NavItem } from "@/components/shell/nav-links";
import { AccountMenu } from "@/components/shell/account-menu";
import { PasswordReminder } from "@/components/shell/password-reminder";
import { Skeleton } from "@/components/ui/misc";
import { getViewer, type Viewer } from "@/lib/auth/dal";
import { getActiveSemester, getStudentClass } from "@/lib/data/queries";
import { getWaliClasses } from "@/lib/data/homeroom";
import { getUstadzClasses } from "@/lib/data/tahfiz";
import { canChangeOwnPassword, roleLabel, type Role } from "@/lib/roles";

// Lebar isi halaman: di HP rapat ke tepi, di layar lebar dibatasi agar baris tidak melar
export const CONTAINER = "mx-auto w-full max-w-[90rem] px-4 sm:px-6 lg:px-10";

export function Brand({ href = "/", onDark = false }: { href?: string; onDark?: boolean }) {
  return (
    <Link href={href} className="flex shrink-0 items-center gap-2.5 rounded-kontrol">
      <span className={onDark ? "grid size-9 place-items-center rounded-full bg-white" : ""}>
        <Image src="/brand/emblem.png" alt="Logo SMP Islam Cendekia Darussalam" width={32} height={32} priority />
      </span>
      <span className="grid leading-tight">
        <span className={onDark ? "text-[1.0625rem] font-black tracking-[-0.01em] text-white" : "text-[1.0625rem] font-black text-tinta"}>Cendekia</span>
        <span className={onDark ? "hidden text-[0.75rem] text-(--emas-on-navy-2) sm:block" : "hidden text-[0.75rem] text-tinta-2 sm:block"}>
          SMP Islam Cendekia Darussalam
        </span>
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

async function Account({ role, onDark = false }: { role: Role; onDark?: boolean }) {
  // Data akun dibaca saat permintaan
  await connection();
  const viewer = await getViewer();
  if (!viewer) return null;
  // Siswa: tanggal · kelas. Peran lain: tanggal · nama peran.
  const kelas = viewer.role === "siswa" ? await getStudentClass(viewer.id) : null;
  const label = roleLabel(viewer.role, viewer.isSuperAdmin);
  const context = kelas ? `Kelas ${kelas.nama}` : label;
  return (
    <AccountMenu
      greeting={viewer.fullName}
      subtitle={context}
      initials={initials(viewer.fullName)}
      fullName={viewer.fullName}
      roleLabel={label}
      // Admin biasa tidak punya yang bisa diubah sendiri; kata sandinya direset Super Admin
      profileHref={canChangeOwnPassword(viewer.role, viewer.isSuperAdmin) ? `/${role}/akun` : null}
      onDark={onDark}
    />
  );
}

// Menu yang hanya muncul untuk sebagian pengguna: wali kelas, ustadz tahfiz, Super Admin
async function extraNav(viewer: Viewer): Promise<NavItem[]> {
  if (viewer.role === "admin") return viewer.isSuperAdmin ? [{ href: "/admin/akun-admin", label: "Akun Admin", icon: "admin" }] : [];
  if (viewer.role !== "guru") return [];
  const [wali, tahfiz] = await Promise.all([getWaliClasses(viewer.id), getUstadzClasses(viewer.id)]);
  return [
    ...(wali.length ? [{ href: "/guru/wali", label: "Perwalian", icon: "wali" as const }] : []),
    ...(tahfiz.length ? [{ href: "/guru/tahfiz", label: "Tahfiz", icon: "tahfiz" as const }] : []),
  ];
}

// Menu tambahan dibaca saat permintaan; menu atas dan menu bawah sama-sama memakainya
async function Nav({ role, kind }: { role: Role; kind: "header" | "bottom" }) {
  await connection();
  const viewer = await getViewer();
  const extra = viewer ? await extraNav(viewer) : [];
  if (kind === "bottom") return <BottomNav role={role} extra={extra} />;
  return <HeaderNav role={role} extra={extra} />;
}

// Pengguna yang belum pernah mengganti kata sandi awal (US-15)
async function Reminder({ role }: { role: Role }) {
  await connection();
  const viewer = await getViewer();
  // Admin biasa tidak bisa mengganti sendiri, jadi pengingatnya tidak berguna
  const show = viewer?.mustChangePassword && canChangeOwnPassword(viewer.role, viewer.isSuperAdmin);
  return show ? <PasswordReminder href={`/${role}/akun`} /> : null;
}

// Tahun ajaran aktif di kaki halaman
async function ActiveSemester() {
  // Tandai sebagai data saat permintaan; tanpa ini Next.js mengeluh soal Date.now() saat prerender
  await connection();
  const semester = await getActiveSemester();
  return <span>{semester ? `Tahun ajaran ${semester.tahun_ajaran} · Semester ${semester.periode}` : "Belum ada semester aktif"}</span>;
}

// Satu kerangka untuk semua peran (sistem "Kalender Sekolah"). UI desktop dan HP sengaja berbeda:
// - desktop: bilah atas navy berisi lambang, menu sejajar (garis bawah kuning), dan akun
// - HP siswa dan guru: bilah atas ramping + navigasi bawah berikon
// - admin (desktop-first): menu di baris kedua bilah atas, bisa digeser di layar kecil
export function AppShell({ role, children }: { role: Role; children: ReactNode }) {
  const mobileFirst = role !== "admin";
  return (
    <div className="flex min-h-[100dvh] flex-col bg-kertas">
      <a
        href="#isi"
        className="sr-only z-50 rounded bg-stabilo px-3 py-2 text-stabilo-tinta focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Lewati ke isi
      </a>

      <header className="sticky top-0 z-30 bg-biru text-white shadow-[0_2px_10px_-4px_rgb(4_20_60/0.45)]">
        <div className={`${CONTAINER} flex h-16 items-center gap-6`}>
          <Brand href={`/${role}`} onDark />
          {mobileFirst ? (
            <div className="hidden h-full min-w-0 flex-1 lg:block">
              <Suspense fallback={<HeaderNav role={role} />}>
                <Nav role={role} kind="header" />
              </Suspense>
            </div>
          ) : null}
          <div className="ml-auto">
            <Suspense fallback={<Skeleton className="h-10 w-40 max-w-[50vw] opacity-30" />}>
              <Account role={role} onDark />
            </Suspense>
          </div>
        </div>
        {mobileFirst ? null : (
          <div className="border-t border-white/10">
            <div className={CONTAINER}>
              <Suspense fallback={<HeaderNav role={role} />}>
                <Nav role={role} kind="header" />
              </Suspense>
            </div>
          </div>
        )}
      </header>

      <main id="isi" className={`${CONTAINER} min-w-0 flex-1 pt-5 lg:pb-16 lg:pt-8 ${mobileFirst ? "pb-28" : "pb-16"}`}>
        <Suspense fallback={null}>
          <Reminder role={role} />
        </Suspense>
        {children}
      </main>

      <footer className={`border-t border-garis bg-lembar ${mobileFirst ? "hidden lg:block" : ""}`}>
        <div className={`${CONTAINER} flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-5 text-[0.875rem] text-tinta-2`}>
          <span>SMP Islam Cendekia Darussalam, Aceh</span>
          <Suspense fallback={null}>
            <ActiveSemester />
          </Suspense>
        </div>
      </footer>

      {mobileFirst ? (
        <Suspense fallback={<BottomNav role={role} />}>
          <Nav role={role} kind="bottom" />
        </Suspense>
      ) : null}
    </div>
  );
}
