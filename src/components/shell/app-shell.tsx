import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { TopNav, type NavItem } from "@/components/shell/nav-links";
import { AccountMenu } from "@/components/shell/account-menu";
import { PasswordReminder } from "@/components/shell/password-reminder";
import { Skeleton } from "@/components/ui/misc";
import { getViewer, type Viewer } from "@/lib/auth/dal";
import { getActiveSemester, getStudentClass } from "@/lib/data/queries";
import { getWaliClasses } from "@/lib/data/homeroom";
import { getUstadzClasses } from "@/lib/data/tahfiz";
import { firstName, formatLongDate } from "@/lib/format";
import { roleLabel, type Role } from "@/lib/roles";

// Lebar isi yang sama untuk header, tab, dan halaman agar semuanya sejajar
// Lebar seperti EMAS3: hampir selebar layar, dengan batas agar tidak terlalu melar di monitor sangat lebar
export const CONTAINER = "mx-auto w-full max-w-[120rem] px-4 sm:px-6 lg:px-10 xl:px-14";

export function Brand({ href = "/", onDark = false }: { href?: string; onDark?: boolean }) {
  return (
    <Link href={href} className="flex shrink-0 items-center gap-2.5 rounded-kontrol">
      <Image src="/brand/emblem.png" alt="Logo SMP Islam Cendekia Darussalam" width={onDark ? 44 : 36} height={onDark ? 44 : 36} priority />
      <span className="grid leading-tight">
        <span className={onDark ? "font-display text-lg font-extrabold text-(--emas-kuning)" : "font-display text-[0.9375rem] font-extrabold text-tinta"}>
          Cendekia
        </span>
        <span className={onDark ? "text-[0.75rem] text-(--emas-on-navy-2)" : "text-[0.75rem] text-tinta-2"}>SMP Darussalam Aceh</span>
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
  // Salam memakai tanggal hari ini (new Date()), jadi harus dirender saat permintaan
  await connection();
  const viewer = await getViewer();
  if (!viewer) return null;
  // Siswa: tanggal · kelas. Peran lain: tanggal · nama peran.
  const kelas = viewer.role === "siswa" ? await getStudentClass(viewer.id) : null;
  const label = roleLabel(viewer.role, viewer.isSuperAdmin);
  const context = kelas ? `Kelas ${kelas.nama}` : label;
  return (
    <AccountMenu
      greeting={`Assalamu'alaikum, ${firstName(viewer.fullName)}`}
      subtitle={`${formatLongDate(new Date())} · ${context}`}
      initials={initials(viewer.fullName)}
      fullName={viewer.fullName}
      roleLabel={label}
      profileHref={`/${role}/akun`}
      onDark={onDark}
    />
  );
}

// Menu yang hanya muncul untuk sebagian pengguna: wali kelas, ustadz tahfiz, Super Admin
async function extraNav(viewer: Viewer): Promise<NavItem[]> {
  if (viewer.role === "admin") return viewer.isSuperAdmin ? [{ href: "/admin/akun-admin", label: "Akun Admin" }] : [];
  if (viewer.role !== "guru") return [];
  const [wali, tahfiz] = await Promise.all([getWaliClasses(viewer.id), getUstadzClasses(viewer.id)]);
  return [
    ...(wali.length ? [{ href: "/guru/wali", label: "Perwalian" }] : []),
    ...(tahfiz.length ? [{ href: "/guru/tahfiz", label: "Tahfiz" }] : []),
  ];
}

async function Nav({ role }: { role: Role }) {
  await connection();
  const viewer = await getViewer();
  return <TopNav role={role} onDark extra={viewer ? await extraNav(viewer) : []} />;
}

// Pengguna yang belum pernah mengganti kata sandi awal (US-15)
async function Reminder({ role }: { role: Role }) {
  await connection();
  const viewer = await getViewer();
  return viewer?.mustChangePassword ? <PasswordReminder href={`/${role}/akun`} /> : null;
}

// Tahun ajaran aktif di kaki halaman
async function ActiveSemester() {
  // Tandai sebagai data saat permintaan; tanpa ini Next.js mengeluh soal Date.now() saat prerender
  await connection();
  const semester = await getActiveSemester();
  return <span>{semester ? `Tahun ajaran ${semester.tahun_ajaran} · Semester ${semester.periode}` : "Belum ada semester aktif"}</span>;
}

// Semua peran memakai susunan ala EMAS3 UI: header navy dua lapis dengan garis
// kuning di atas, isi di latar abu muda, dan footer navy.
function EmasShell({ role, children }: { role: Role; children: ReactNode }) {
  return (
    <div data-tema="emas" className="flex min-h-[100dvh] flex-col">
      <a
        href="#isi"
        className="sr-only z-50 rounded bg-(--emas-kuning) px-3 py-2 text-(--emas-on-kuning) focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Lewati ke isi
      </a>

      <header className="sticky top-0 z-30 border-t-[3px] border-(--emas-kuning) shadow-[0_2px_10px_-4px_rgb(4_20_60/0.4)]">
        <div className="bg-(--emas-navy)">
          <div className={`${CONTAINER} flex h-[4.5rem] items-center justify-between gap-4`}>
            <Brand href={`/${role}`} onDark />
            <Suspense fallback={<Skeleton className="h-10 w-48 max-w-[50vw] opacity-30" />}>
              <Account role={role} onDark />
            </Suspense>
          </div>
        </div>
        <div className="bg-(--emas-navy-2)">
          <div className={CONTAINER}>
            <Suspense fallback={<TopNav role={role} onDark />}>
              <Nav role={role} />
            </Suspense>
          </div>
        </div>
      </header>

      <main id="isi" className={`${CONTAINER} flex-1 pb-16 pt-5 lg:pt-6`}>
        <Suspense fallback={null}>
          <Reminder role={role} />
        </Suspense>
        {children}
      </main>

      <footer className="border-t-[3px] border-(--emas-kuning) bg-(--emas-navy) text-sm text-(--emas-on-navy-2)">
        <div className={`${CONTAINER} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-5`}>
          <span>SMP Islam Cendekia Darussalam Aceh</span>
          <Suspense fallback={null}>
            <ActiveSemester />
          </Suspense>
        </div>
      </footer>
    </div>
  );
}

export function AppShell({ role, children }: { role: Role; children: ReactNode }) {
  return <EmasShell role={role}>{children}</EmasShell>;
}
