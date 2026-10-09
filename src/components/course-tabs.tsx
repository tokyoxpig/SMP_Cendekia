"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/cn";

// Tab di dalam satu kelas-mapel. Bisa digeser di layar kecil.
type Tab = { slug: string; label: string };

export function CourseTabs({ base, tabs }: { base: string; tabs: Tab[] }) {
  return (
    <Suspense fallback={<CourseTabsView base={base} tabs={tabs} pathname="" />}>
      <CourseTabsLive base={base} tabs={tabs} />
    </Suspense>
  );
}

function CourseTabsLive({ base, tabs }: { base: string; tabs: Tab[] }) {
  return <CourseTabsView base={base} tabs={tabs} pathname={usePathname()} />;
}

function CourseTabsView({ base, tabs, pathname }: { base: string; tabs: Tab[]; pathname: string }) {
  return (
    <nav aria-label="Bagian kelas" className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="flex min-w-max gap-1 border-b border-garis">
        {tabs.map((tab) => {
          const href = `${base}/${tab.slug}`;
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={tab.slug}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px inline-flex min-h-11 items-center border-b-2 px-3.5 text-[0.9375rem] transition-colors duration-150",
                active ? "border-biru font-semibold text-biru" : "border-transparent text-tinta-2 hover:text-tinta",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
