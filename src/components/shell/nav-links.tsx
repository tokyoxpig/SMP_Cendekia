"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import type { Role } from "@/lib/roles";
import { cn } from "@/lib/cn";

type NavItem = { href: string; label: string };

const NAV: Record<Role, NavItem[]> = {
  siswa: [
    { href: "/siswa", label: "Beranda" },
    { href: "/siswa/mapel", label: "Mapel" },
    { href: "/siswa/nilai", label: "Nilai" },
    { href: "/siswa/presensi", label: "Presensi" },
  ],
  guru: [
    { href: "/guru", label: "Beranda" },
    { href: "/guru/kelas", label: "Kelas saya" },
    { href: "/guru/penilaian", label: "Perlu dinilai" },
  ],
  admin: [
    { href: "/admin", label: "Beranda" },
    { href: "/admin/pengguna", label: "Pengguna" },
    { href: "/admin/kelas", label: "Kelas" },
    { href: "/admin/pengampu", label: "Pengampu" },
    { href: "/admin/mapel", label: "Mata pelajaran" },
    { href: "/admin/semester", label: "Semester" },
    { href: "/admin/log", label: "Log perubahan" },
  ],
};

function isActive(pathname: string, href: string, role: Role) {
  if (href === `/${role}`) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

// Menu utama berupa tab di bawah header. Di layar kecil bisa digeser.
// usePathname() harus berada di dalam <Suspense> (Next.js 16 + cacheComponents):
// fallback menampilkan tab yang sama tanpa penanda aktif.
export function TopNav({ role }: { role: Role }) {
  return (
    <Suspense fallback={<TopNavView role={role} pathname="" />}>
      <TopNavLive role={role} />
    </Suspense>
  );
}

function TopNavLive({ role }: { role: Role }) {
  return <TopNavView role={role} pathname={usePathname()} />;
}

function TopNavView({ role, pathname }: { role: Role; pathname: string }) {
  const activeRef = useRef<HTMLAnchorElement>(null);

  // Di layar kecil, pastikan tab aktif terlihat saat halaman berganti
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pathname]);

  return (
    <nav aria-label="Menu utama" className="-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {NAV[role].map((item) => {
        const active = isActive(pathname, item.href, role);
        return (
          <Link
            key={item.href}
            ref={active ? activeRef : undefined}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-12 shrink-0 items-center border-b-[3px] px-3.5 text-[0.9375rem] transition-colors duration-150",
              active ? "border-biru font-semibold text-biru" : "border-transparent text-tinta-2 hover:border-garis-kuat hover:text-tinta",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
