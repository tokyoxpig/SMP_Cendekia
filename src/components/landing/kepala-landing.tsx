"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";

export type TabBagian = { id: string; label: string; warna: string };

// Kepala halaman awal, menempel di atas layar.
// Desktop: menu bagian sebaris dengan logo, bagian yang sedang dibaca diberi garis kuning
// (sama seperti navigasi atas di dalam aplikasi).
// HP: menu menjadi deretan chip yang bisa digeser di bawah logo; chip aktif ikut digeser ke tengah.
export function KepalaLanding({ items, brand }: { items: TabBagian[]; brand: ReactNode }) {
  const [aktif, setAktif] = useState("");
  const strip = useRef<HTMLUListElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const garis = window.innerHeight * 0.35;
        let sekarang = "";
        for (const { id } of items) {
          const el = document.getElementById(id);
          if (el && el.getBoundingClientRect().top <= garis) sekarang = id;
        }
        setAktif(sekarang);
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [items]);

  useEffect(() => {
    const box = strip.current;
    if (!box || box.scrollWidth <= box.clientWidth) return;
    const el = box.querySelector<HTMLElement>(`[data-bagian="${aktif}"]`);
    if (!el) return;
    box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.offsetWidth / 2, behavior: "smooth" });
  }, [aktif]);

  return (
    <header className="sticky top-0 z-40 bg-biru text-white shadow-[0_6px_18px_-12px_rgb(4_20_60/0.6)]">
      <div className="mx-auto flex h-16 w-full max-w-[90rem] items-center gap-6 px-4 sm:px-6 lg:px-10">
        {brand}
        <nav aria-label="Bagian halaman" className="hidden h-full flex-1 lg:block">
          <ul className="flex h-full items-stretch gap-1">
            {items.map((t) => {
              const on = aktif === t.id;
              return (
                <li key={t.id} className="flex">
                  <a
                    href={`#${t.id}`}
                    aria-current={on ? "location" : undefined}
                    className={`relative flex items-center px-3 text-[0.9375rem] transition-colors duration-150 after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t-full after:transition-colors ${
                      on ? "font-bold text-white after:bg-stabilo" : "font-medium text-(--emas-on-navy-2) after:bg-transparent hover:text-white"
                    }`}
                  >
                    {t.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
        <Link
          href="/masuk"
          className="ml-auto inline-flex min-h-11 shrink-0 items-center rounded-kontrol bg-stabilo px-5 text-[0.9375rem] font-bold text-stabilo-tinta transition-colors duration-150 hover:bg-(--emas-kuning-tekan) lg:ml-0"
        >
          Masuk
        </Link>
      </div>

      {/* HP dan tablet: chip bagian yang bisa digeser */}
      <nav aria-label="Bagian halaman" className="lg:hidden">
        <ul ref={strip} className="flex gap-2 overflow-x-auto px-4 pb-3 [scrollbar-width:none] sm:px-6">
          {items.map((t) => {
            const on = aktif === t.id;
            return (
              <li key={t.id} className="shrink-0">
                <a
                  href={`#${t.id}`}
                  data-bagian={t.id}
                  aria-current={on ? "location" : undefined}
                  style={{ "--tab": t.warna } as CSSProperties}
                  className={`flex min-h-10 items-center gap-2 rounded-full px-3.5 text-[0.875rem] font-semibold transition-colors duration-150 ${
                    on ? "bg-white text-biru" : "bg-white/10 text-white hover:bg-white/15"
                  }`}
                >
                  <span aria-hidden className="size-2.5 rounded-full bg-[var(--tab)] ring-2 ring-white/70" />
                  {t.label}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
