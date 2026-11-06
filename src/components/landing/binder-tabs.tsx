"use client";

import { useEffect, useRef, useState } from "react";

export type TabBagian = { id: string; label: string; warna: string };

// Tab pembatas di tepi lembar. Klik tab menggulir ke bagiannya; saat menggulir,
// tab bagian yang sedang dibaca ditandai aktif (menjorok keluar dari tepi lembar).
// Di HP tab menjadi strip horizontal yang menempel di atas layar.
export function BinderTabs({ items }: { items: TabBagian[] }) {
  const [aktif, setAktif] = useState<string>("");
  const strip = useRef<HTMLOListElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const line = window.innerHeight * 0.35;
        let current = "";
        for (const { id } of items) {
          const el = document.getElementById(id);
          if (el && el.getBoundingClientRect().top <= line) current = id;
        }
        setAktif(current);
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

  // Di HP, geser strip agar tab aktif terlihat
  useEffect(() => {
    const box = strip.current;
    if (!box || box.scrollWidth <= box.clientWidth) return;
    const el = box.querySelector<HTMLElement>(`[data-tab="${aktif}"]`);
    if (!el) return;
    const left = el.offsetLeft - box.clientWidth / 2 + el.offsetWidth / 2;
    box.scrollTo({ left, behavior: "smooth" });
  }, [aktif]);

  return (
    <nav
      aria-label="Isi buku"
      className="sticky top-0 z-30 order-first border-b border-garis bg-lembar-3 lg:order-none lg:top-8 lg:z-0 lg:-ml-3 lg:self-start lg:border-0 lg:bg-transparent lg:pt-28"
    >
      <ol
        ref={strip}
        className="flex gap-1.5 overflow-x-auto px-3 pt-2 [scrollbar-width:none] lg:flex-col lg:gap-2 lg:overflow-visible lg:p-0"
      >
        {items.map((t) => {
          const on = aktif === t.id;
          return (
            <li key={t.id} className="shrink-0">
              <a
                href={`#${t.id}`}
                data-tab={t.id}
                aria-current={on ? "location" : undefined}
                style={{ "--tab": t.warna } as React.CSSProperties}
                className={`tab-pembatas flex min-h-11 items-center rounded-t-[8px] px-4 text-sm font-medium text-white lg:h-[68px] lg:w-[112px] lg:rounded-l-none lg:rounded-r-[10px] lg:pl-7 lg:pr-3 ${
                  on ? "is-aktif" : ""
                }`}
              >
                {t.label}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
