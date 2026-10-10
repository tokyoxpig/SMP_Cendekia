"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Panel menempel yang tingginya selalu pas sampai tepi bawah layar.
// Sebelum menempel (masih di bawah sampul), tinggi dikurangi sejauh jaraknya
// dari atas layar, sehingga bagian bawah panel tidak pernah keluar layar dan
// isinya bisa digulir sendiri sejak halaman dibuka.
export function FitViewport({ children, className, gap = 16 }: { children: ReactNode; className?: string; gap?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const top = el.getBoundingClientRect().top;
        el.style.height = `${Math.max(240, window.innerHeight - Math.max(top, 0) - gap)}px`;
      });
    };
    fit();
    window.addEventListener("scroll", fit, { passive: true });
    window.addEventListener("resize", fit);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
    };
  }, [gap]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
