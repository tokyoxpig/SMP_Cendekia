"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import {
  BookOpenText,
  CalendarCheck,
  ChalkboardTeacher,
  ChartBar,
  ClipboardText,
  DotsThreeOutline,
  House,
  ListChecks,
  Student,
  UsersThree,
  CalendarBlank,
  BookBookmark,
  ClockCounterClockwise,
  type Icon,
} from "@phosphor-icons/react";
import type { Role } from "@/lib/roles";
import { cn } from "@/lib/cn";

type NavItem = { href: string; label: string; icon: Icon };

const NAV: Record<Role, NavItem[]> = {
  siswa: [
    { href: "/siswa", label: "Beranda", icon: House },
    { href: "/siswa/mapel", label: "Mapel", icon: BookOpenText },
    { href: "/siswa/tugas", label: "Tugas", icon: ClipboardText },
    { href: "/siswa/nilai", label: "Nilai", icon: ChartBar },
    { href: "/siswa/presensi", label: "Presensi", icon: CalendarCheck },
  ],
  guru: [
    { href: "/guru", label: "Beranda", icon: House },
    { href: "/guru/kelas", label: "Kelas saya", icon: ChalkboardTeacher },
    { href: "/guru/penilaian", label: "Perlu dinilai", icon: ListChecks },
  ],
  ortu: [
    { href: "/ortu", label: "Beranda", icon: House },
    { href: "/ortu/nilai", label: "Nilai", icon: ChartBar },
    { href: "/ortu/presensi", label: "Presensi", icon: CalendarCheck },
    { href: "/ortu/tugas", label: "Tugas", icon: ClipboardText },
  ],
  admin: [
    { href: "/admin", label: "Beranda", icon: House },
    { href: "/admin/pengguna", label: "Pengguna", icon: UsersThree },
    { href: "/admin/kelas", label: "Kelas", icon: Student },
    { href: "/admin/pengampu", label: "Pengampu", icon: ChalkboardTeacher },
    { href: "/admin/mapel", label: "Mata pelajaran", icon: BookBookmark },
    { href: "/admin/semester", label: "Semester", icon: CalendarBlank },
    { href: "/admin/log", label: "Log perubahan", icon: ClockCounterClockwise },
  ],
};

function isActive(pathname: string, href: string, role: Role) {
  if (href === `/${role}`) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

// usePathname() harus berada di dalam <Suspense> agar kerangka halaman tetap
// bisa dirender lebih dulu (Next.js 16 + cacheComponents). Fallback-nya menampilkan
// menu yang sama tanpa penanda aktif, lalu penanda menyusul.
export function SideNav({ role }: { role: Role }) {
  return (
    <Suspense fallback={<SideNavView role={role} pathname="" />}>
      <SideNavLive role={role} />
    </Suspense>
  );
}

function SideNavLive({ role }: { role: Role }) {
  return <SideNavView role={role} pathname={usePathname()} />;
}

function SideNavView({ role, pathname }: { role: Role; pathname: string }) {
  return (
    <nav aria-label="Menu utama" className="grid gap-0.5">
      {NAV[role].map((item) => {
        const active = isActive(pathname, item.href, role);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-kontrol px-3 text-[0.9375rem] transition-colors duration-150",
              active
                ? "bg-biru-muda font-semibold text-biru"
                : "text-tinta-2 hover:bg-lembar-2 hover:text-tinta",
            )}
          >
            <Icon aria-hidden className="size-5 shrink-0" weight={active ? "fill" : "regular"} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

// Navigasi bawah untuk layar kecil: maksimal 5 tujuan.
// Jika menu lebih dari 5, 4 pertama tampil dan sisanya di "Lainnya".
export function BottomNav({ role }: { role: Role }) {
  return (
    <Suspense fallback={<BottomNavView role={role} pathname="" />}>
      <BottomNavLive role={role} />
    </Suspense>
  );
}

function BottomNavLive({ role }: { role: Role }) {
  return <BottomNavView role={role} pathname={usePathname()} />;
}

function BottomNavView({ role, pathname }: { role: Role; pathname: string }) {
  const items = NAV[role];
  const overflow = items.length > 5;
  const primary = overflow ? items.slice(0, 4) : items;
  const rest = overflow ? items.slice(4) : [];
  const restActive = rest.some((item) => isActive(pathname, item.href, role));
  const detailsRef = useRef<HTMLDetailsElement>(null);

  // Tutup lembar "Lainnya" setiap pindah halaman
  useEffect(() => {
    if (detailsRef.current) detailsRef.current.open = false;
  }, [pathname]);

  const linkClass = (active: boolean) =>
    cn(
      "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[0.75rem] transition-colors duration-150",
      active ? "font-semibold text-biru" : "text-tinta-2 hover:text-tinta",
    );

  return (
    <nav
      aria-label="Menu utama"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-garis bg-lembar pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="mx-auto flex max-w-lg">
        {primary.map((item) => {
          const active = isActive(pathname, item.href, role);
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={linkClass(active)}>
              <Icon aria-hidden className="size-6" weight={active ? "fill" : "regular"} />
              {item.label}
            </Link>
          );
        })}
        {overflow ? (
          <details ref={detailsRef} className="group relative flex flex-1">
            <summary className={cn(linkClass(restActive), "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
              <DotsThreeOutline aria-hidden className="size-6" weight={restActive ? "fill" : "regular"} />
              Lainnya
            </summary>
            <div className="absolute bottom-[calc(100%+8px)] right-2 grid w-56 gap-0.5 rounded-panel border border-garis bg-lembar p-1.5 shadow-[0_8px_24px_-12px_rgb(15_26_51/0.35)]">
              {rest.map((item) => {
                const active = isActive(pathname, item.href, role);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-kontrol px-3 text-[0.9375rem]",
                      active ? "bg-biru-muda font-semibold text-biru" : "text-tinta hover:bg-lembar-2",
                    )}
                  >
                    <Icon aria-hidden className="size-5" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </details>
        ) : null}
      </div>
    </nav>
  );
}
