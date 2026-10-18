import type { Metadata } from "next";
import Link from "next/link";
import { Notepad, Student, ChalkboardTeacher, ShieldCheck, SignIn } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: "Canvas Preview",
  description: "Pratinjau tampilan frontend (data mock, tanpa backend)",
};

const TABS = [
  { href: "/canvas/siswa", label: "Siswa", Icon: Student },
  { href: "/canvas/guru", label: "Guru", Icon: ChalkboardTeacher },
  { href: "/canvas/admin", label: "Admin", Icon: ShieldCheck },
  { href: "/canvas/masuk", label: "Masuk", Icon: SignIn },
];

export default function CanvasLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh] bg-kertas">
      <header className="sticky top-0 z-50 border-b border-garis bg-lembar/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-kontrol bg-biru text-on-biru" aria-hidden>
              <Notepad weight="fill" className="size-[1.05rem]" />
            </span>
            <span className="truncate font-display text-sm font-bold tracking-tight text-tinta">
              LMS Cendekia
            </span>
            <span className="hidden text-tinta-3 sm:inline" aria-hidden>
              /
            </span>
            <span className="hidden text-sm text-tinta-2 sm:inline">Canvas</span>
          </div>
          <nav aria-label="Pratinjau peran" className="flex items-center gap-0.5">
            {TABS.map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-kontrol px-2.5 text-[0.8125rem] font-medium text-tinta-2 transition-colors hover:bg-lembar-2 hover:text-tinta",
                )}
              >
                <Icon aria-hidden className="size-4" />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-7 sm:py-9">{children}</main>
      <footer className="mx-auto max-w-6xl px-5 pb-12 pt-2 text-center text-[0.8125rem] text-tinta-3">
        Pratinjau antarmuka saja. Data hanya di memori dan hilang saat halaman dimuat ulang.
      </footer>
    </div>
  );
}
