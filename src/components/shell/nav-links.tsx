"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import {
  BookBookmark,
  Books,
  CalendarCheck,
  CalendarDots,
  ChalkboardTeacher,
  ChartBar,
  ClockCounterClockwise,
  FilePdf,
  House,
  ShieldCheck,
  SquaresFour,
  UserSwitch,
  Users,
  UsersThree,
  type Icon,
} from "@phosphor-icons/react";
import type { Role } from "@/lib/roles";
import { cn } from "@/lib/cn";

export type NavItem = { href: string; label: string; icon?: IconKey };

// Ikon dipetakan lewat kunci string agar daftar menu bisa dikirim dari komponen server
const ICONS = {
  beranda: House,
  mapel: Books,
  nilai: ChartBar,
  presensi: CalendarCheck,
  kelas: ChalkboardTeacher,
  wali: UsersThree,
  tahfiz: BookBookmark,
  pengguna: Users,
  ruang: SquaresFour,
  pengampu: UserSwitch,
  semester: CalendarDots,
  laporan: FilePdf,
  log: ClockCounterClockwise,
  admin: ShieldCheck,
} satisfies Record<string, Icon>;
export type IconKey = keyof typeof ICONS;

const NAV: Record<Role, NavItem[]> = {
  siswa: [
    { href: "/siswa", label: "Beranda", icon: "beranda" },
    { href: "/siswa/mapel", label: "Mapel", icon: "mapel" },
    { href: "/siswa/nilai", label: "Nilai", icon: "nilai" },
    { href: "/siswa/presensi", label: "Presensi", icon: "presensi" },
  ],
  guru: [
    { href: "/guru", label: "Beranda", icon: "beranda" },
    { href: "/guru/kelas", label: "Kelas saya", icon: "kelas" },
    { href: "/guru/nilai", label: "Nilai", icon: "nilai" },
  ],
  admin: [
    { href: "/admin", label: "Beranda", icon: "beranda" },
    { href: "/admin/pengguna", label: "Pengguna", icon: "pengguna" },
    { href: "/admin/kelas", label: "Kelas", icon: "ruang" },
    { href: "/admin/pengampu", label: "Pengampu", icon: "pengampu" },
    { href: "/admin/mapel", label: "Mata pelajaran", icon: "mapel" },
    { href: "/admin/semester", label: "Semester", icon: "semester" },
    { href: "/admin/tahfiz", label: "Tahfiz", icon: "tahfiz" },
    { href: "/admin/laporan", label: "Laporan", icon: "laporan" },
    { href: "/admin/log", label: "Log perubahan", icon: "log" },
  ],
};

function isActive(pathname: string, href: string, role: Role) {
  if (href === `/${role}`) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

type ViewProps = { role: Role; pathname: string; extra: NavItem[] };

// usePathname() harus berada di dalam <Suspense> (Next.js 16 + cacheComponents):
// fallback menampilkan menu yang sama tanpa penanda aktif.
function withPath(View: (p: ViewProps) => React.ReactNode) {
  function Live(props: { role: Role; extra: NavItem[] }) {
    return <View {...props} pathname={usePathname()} />;
  }
  return function Nav({ role, extra = [] }: { role: Role; extra?: NavItem[] }) {
    return (
      <Suspense fallback={<View role={role} extra={extra} pathname="" />}>
        <Live role={role} extra={extra} />
      </Suspense>
    );
  };
}

// Menu sejajar di bilah atas navy (desktop siswa dan guru; baris kedua untuk admin di semua layar).
// Menu aktif ditandai garis bawah kuning, seperti tab LMS pada umumnya.
function HeaderNavView({ role, pathname, extra }: ViewProps) {
  const activeRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pathname]);
  return (
    <nav aria-label="Menu utama" className="flex h-full items-stretch gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {[...NAV[role], ...extra].map((item) => {
        const active = isActive(pathname, item.href, role);
        return (
          <Link
            key={item.href}
            ref={active ? activeRef : undefined}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-12 shrink-0 items-center whitespace-nowrap border-b-[3px] border-t-[3px] border-t-transparent px-3.5 text-[0.9375rem] transition-colors duration-150",
              active ? "border-b-stabilo font-bold text-white" : "border-b-transparent text-(--emas-on-navy-2) hover:border-b-white/30 hover:text-white",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
export const HeaderNav = withPath(HeaderNavView);

// Navigasi bawah di HP untuk siswa dan guru
function BottomNavView({ role, pathname, extra }: ViewProps) {
  const items = [...NAV[role], ...extra];
  return (
    <nav
      aria-label="Menu utama"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-garis bg-lembar pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const active = isActive(pathname, item.href, role);
          const Ico = item.icon ? ICONS[item.icon] : null;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[0.75rem] leading-none transition-colors duration-150",
                  active ? "font-bold text-biru" : "text-tinta-2 hover:text-tinta",
                )}
              >
                {Ico ? (
                  <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors duration-200", active && "bg-stabilo")}>
                    <Ico aria-hidden weight={active ? "fill" : "regular"} className="size-[1.375rem]" />
                  </span>
                ) : null}
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
export const BottomNav = withPath(BottomNavView);
