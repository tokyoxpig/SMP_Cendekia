"use client";

import { useEffect, useRef } from "react";

// Menandai minggu yang sedang dibaca di menu mapel.
// Bagian isi: <details id="minggu-..."> di outline.
// Penanda menu: elemen ber-[data-spy="minggu-..."], diberi data-aktif="true" saat cocok.
// Daftar menu yang bisa digulir: [data-spy-scroll]; ikut digeser agar minggu aktif terlihat.
// Semua pencarian dibatasi ke [data-spy-root] milik halaman ini, karena Next.js menyimpan
// halaman mapel yang pernah dibuka secara tersembunyi di dokumen yang sama.
// Garis baca di 40% tinggi layar: minggu yang judulnya sudah melewati garis ini
// dianggap sedang dibaca. Mendekati akhir halaman, garis ikut turun sampai 95%,
// supaya minggu-minggu pendek di bagian bawah tetap kebagian tersorot satu per satu
// (judulnya tidak akan pernah bisa naik sampai 40% karena halaman sudah mentok).
const READ_RATIO = 0.4;
const END_RATIO = 0.95;
const END_ZONE = 0.6; // garis mulai turun saat sisa gulir kurang dari 60% tinggi layar

export function ScrollSpy() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root: ParentNode = marker.current?.closest("[data-spy-root]") ?? document;
    let frame = 0;
    let current = "";

    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const sections = Array.from(root.querySelectorAll<HTMLElement>('details[id^="minggu-"]'));
        if (!sections.length) return;
        const vh = window.innerHeight;
        const maxScroll = document.documentElement.scrollHeight - vh;
        const remaining = maxScroll - window.scrollY;
        // Zona akhir tidak boleh lebih panjang dari total gulir, agar di posisi paling atas garis tetap 40%
        const zone = Math.min(vh * END_ZONE, maxScroll);
        const t = zone > 0 ? Math.min(Math.max(1 - remaining / zone, 0), 1) : 0;
        const line = vh * (READ_RATIO + (END_RATIO - READ_RATIO) * t);
        let active = sections[0];
        for (const s of sections) if (s.getBoundingClientRect().top <= line) active = s;
        if (active.id === current) return;
        current = active.id;

        for (const el of root.querySelectorAll<HTMLElement>("[data-spy]")) {
          el.dataset.aktif = String(el.dataset.spy === current);
        }
        for (const box of root.querySelectorAll<HTMLElement>("[data-spy-scroll]")) {
          const item = box.querySelector<HTMLElement>(`[data-spy="${current}"]`);
          if (!item) continue;
          const top = item.offsetTop - box.offsetTop;
          if (top < box.scrollTop || top + 48 > box.scrollTop + box.clientHeight) {
            box.scrollTo({ top: Math.max(top - 8, 0), behavior: "smooth" });
          }
        }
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
  }, []);

  return <span ref={marker} hidden />;
}
