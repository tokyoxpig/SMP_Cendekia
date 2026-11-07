"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { startTransition, useEffect, useRef } from "react";
import { CaretDown, SignOut, UserGear } from "@phosphor-icons/react";
import { signOut } from "@/lib/auth/actions";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/cn";

// Profil di kanan header: salam + tanggal/kelas, diklik membuka menu
// Ubah profil (bila ada) dan Keluar. Memakai <details> agar tetap jalan tanpa JS;
// JS hanya menambah tutup otomatis (klik di luar, Esc, pindah halaman).
export function AccountMenu({
  greeting,
  subtitle,
  initials,
  fullName,
  roleLabel,
  profileHref,
  onDark = false,
}: {
  onDark?: boolean; // di header gelap (tema EMAS guru)
  greeting: string;
  subtitle: string;
  initials: string;
  fullName: string;
  roleLabel: string;
  profileHref: string | null; // null = tanpa menu Ubah profil (Admin biasa)
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();
  const { confirm, dialog } = useConfirm();

  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);

  useEffect(() => {
    function onPointer(event: PointerEvent) {
      if (ref.current?.open && !ref.current.contains(event.target as Node)) ref.current.open = false;
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && ref.current?.open) {
        ref.current.open = false;
        ref.current.querySelector("summary")?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <>
      {/* Dialog di luar <details>: isi details yang tertutup tidak ditampilkan */}
      {dialog}
      <details ref={ref} className="group relative">
        <summary
          aria-label={`Menu akun ${fullName}`}
          className={cn(
            "flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-kontrol py-1 pl-2 pr-1.5 transition-colors duration-150 [&::-webkit-details-marker]:hidden",
            onDark ? "hover:bg-white/10" : "hover:bg-lembar-2",
          )}
        >
          <span className="hidden min-w-0 text-right leading-tight sm:grid">
            <span className={cn("truncate font-display text-[0.9375rem] font-bold", onDark ? "text-(--emas-on-navy)" : "text-tinta")}>{greeting}</span>
            <span className={cn("truncate text-[0.8125rem]", onDark ? "text-(--emas-on-navy-2)" : "text-tinta-2")}>{subtitle}</span>
          </span>
          <span
            aria-hidden
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold",
              onDark ? "bg-(--emas-kuning) text-(--emas-on-kuning)" : "bg-biru text-on-biru",
            )}
          >
            {initials}
          </span>
          <CaretDown aria-hidden className={cn("size-4 shrink-0 transition-transform duration-150 group-open:rotate-180", onDark ? "text-(--emas-on-navy-2)" : "text-tinta-2")} />
        </summary>

        <div className="absolute right-0 top-[calc(100%+6px)] z-40 w-64 rounded-panel border border-garis bg-lembar p-1.5 shadow-[0_12px_32px_-12px_rgb(15_26_51/0.35)]">
          <div className="grid gap-0.5 border-b border-garis px-3 pb-3 pt-2 leading-tight">
            <span className="truncate text-sm font-semibold text-tinta">{fullName}</span>
            <span className="truncate text-[0.8125rem] text-tinta-2">{roleLabel}</span>
            {/* Di layar kecil salam disembunyikan dari header, jadi tampil di sini */}
            <span className="mt-1 text-[0.8125rem] text-tinta-2 sm:hidden">{subtitle}</span>
          </div>
          <div className="grid gap-0.5 pt-1.5">
            {profileHref ? (
              <Link href={profileHref} className="flex min-h-11 items-center gap-3 rounded-kontrol px-3 text-[0.9375rem] text-tinta hover:bg-lembar-2">
                <UserGear aria-hidden className="size-5 text-tinta-2" />
                Ubah profil
              </Link>
            ) : null}
            <form
              action={signOut}
              onSubmit={async (event) => {
                // Tanpa JS formulir tetap langsung keluar; dengan JS minta konfirmasi dulu
                event.preventDefault();
                if (ref.current) ref.current.open = false;
                const ok = await confirm({
                  title: "Keluar dari akun?",
                  message: "Untuk membuka LMS lagi, kamu perlu masuk dengan username dan kata sandi.",
                  confirmLabel: "Keluar",
                  tone: "bahaya",
                });
                if (ok) startTransition(() => signOut());
              }}
            >
              <button
                type="submit"
                className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-kontrol px-3 text-[0.9375rem] text-merah hover:bg-merah-muda"
              >
                <SignOut aria-hidden className="size-5" />
                Keluar
              </button>
            </form>
          </div>
        </div>
      </details>
    </>
  );
}
