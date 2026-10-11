"use client";

import { useState } from "react";
import { DataTable, Swatch, Tooltip, useWidth } from "@/components/charts/grade-charts";

// Grafik beranda admin: SVG murni seperti grafik lain, dengan tooltip dan tabel angka.

const BIRU = "var(--grafik-tugas, #1f4fa8)";

// Batas atas sumbu Y yang "bulat" (mis. 47 -> 50, 180 -> 200)
function niceMax(v: number) {
  if (v <= 5) return 5;
  const pow = 10 ** Math.floor(Math.log10(v));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * pow >= v / 4)! * pow;
  return Math.ceil(v / step) * step;
}

// ---------------------------------------------------------------------------
// 1. Garis: jumlah siswa per tahun ajaran
// ---------------------------------------------------------------------------
export function StudentsPerYear({ points }: { points: { label: string; value: number }[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 300;
  const m = { top: 20, right: 40, bottom: 48, left: 64 };
  const w = Math.max(width - m.left - m.right, 10);
  const h = H - m.top - m.bottom;
  const n = points.length;
  const top = niceMax(Math.max(...points.map((p) => p.value), 1));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(top * f));
  const x = (i: number) => m.left + (n <= 1 ? w / 2 : (i / (n - 1)) * w);
  const y = (v: number) => m.top + h - (v / top) * h;
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.value)}`).join(" ");
  const area = n > 1 ? `${d} L${x(n - 1)},${m.top + h} L${x(0)},${m.top + h} Z` : "";

  if (!n) return <p className="text-sm text-tinta-2">Belum ada data siswa per tahun ajaran.</p>;

  return (
    <div>
      <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
        {width > 0 ? (
          <svg width={width} height={H} role="img" aria-label="Grafik garis jumlah siswa tiap tahun ajaran">
            {ticks.map((v) => (
              <g key={v}>
                <line x1={m.left} x2={m.left + w} y1={y(v)} y2={y(v)} stroke="var(--garis)" />
                <text x={m.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="angka fill-tinta-2 text-[11px]">
                  {v}
                </text>
              </g>
            ))}
            <text x={2} y={m.top + h / 2} dy="0.32em" className="fill-tinta text-[12px] font-semibold">
              Siswa
            </text>
            {points.map((p, i) => (
              <text key={p.label} x={x(i)} y={m.top + h + 18} textAnchor="middle" className="angka fill-tinta-2 text-[11px]">
                {p.label}
              </text>
            ))}
            <text x={m.left + w / 2} y={H - 4} textAnchor="middle" className="fill-tinta text-[12px] font-semibold">
              Tahun ajaran
            </text>
            {area ? <path d={area} fill={BIRU} fillOpacity={0.08} /> : null}
            {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={m.top} y2={m.top + h} stroke="var(--garis-kuat)" /> : null}
            <path d={d} fill="none" stroke={BIRU} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
            {points.map((p, i) => (
              <g key={p.label}>
                <circle cx={x(i)} cy={y(p.value)} r={hover === i ? 6 : 4.5} fill={BIRU} stroke="var(--lembar)" strokeWidth={2} />
                <text x={x(i)} y={y(p.value) - 12} textAnchor="middle" className="angka fill-tinta text-[12px] font-semibold">
                  {p.value}
                </text>
              </g>
            ))}
            {points.map((p, i) => (
              <rect
                key={`area-${p.label}`}
                x={x(i) - (n <= 1 ? w / 2 : w / (n - 1) / 2)}
                y={m.top}
                width={n <= 1 ? w : w / (n - 1)}
                height={h}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
              />
            ))}
          </svg>
        ) : (
          <div style={{ height: H }} />
        )}
        {hover !== null && width > 0 ? (
          <Tooltip x={x(hover)} y={y(points[hover].value)}>
            <p className="font-semibold">Tahun ajaran {points[hover].label}</p>
            <p className="angka">{points[hover].value} siswa</p>
          </Tooltip>
        ) : null}
      </div>
      {n === 1 ? <p className="mt-1 text-xs text-tinta-2">Garis akan terbentuk setelah ada data tahun ajaran berikutnya.</p> : null}
      <DataTable caption="Jumlah siswa tiap tahun ajaran" head={["Tahun ajaran", "Siswa"]} rows={points.map((p) => [p.label, p.value])} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Donat: komposisi pengguna
// ---------------------------------------------------------------------------
const R = 40;
const C = 2 * Math.PI * R;

export function CompositionDonut({ parts, centerLabel }: { parts: { key: string; label: string; count: number; color: string }[]; centerLabel: string }) {
  const total = parts.reduce((sum, p) => sum + p.count, 0);
  if (!total) return <p className="text-sm text-tinta-2">Belum ada pengguna.</p>;
  const pct = (n: number) => Math.round((n / total) * 100);
  const shown = parts.filter((p) => p.count > 0);
  const starts = shown.map((_, i) => shown.slice(0, i).reduce((sum, p) => sum + (p.count / total) * C, 0));

  return (
    <div className="flex h-full flex-wrap items-center justify-center gap-x-12 gap-y-6 py-2">
      <figure className="relative size-56 shrink-0">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img" aria-label={`Komposisi ${total} pengguna`}>
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--lembar-2)" strokeWidth="16" />
          {shown.map((p, i) => {
            const len = (p.count / total) * C;
            const dash = shown.length === 1 ? len : Math.max(len - 1.6, 0.5);
            return (
              <circle key={p.key} cx="50" cy="50" r={R} fill="none" stroke={p.color} strokeWidth="16" strokeDasharray={`${dash} ${C - dash}`} strokeDashoffset={-starts[i]} className="transition-opacity duration-150 hover:opacity-80">
                <title>{`${p.label}: ${p.count} (${pct(p.count)}%)`}</title>
              </circle>
            );
          })}
        </svg>
        <figcaption className="absolute inset-0 grid place-content-center text-center leading-tight">
          <span className="angka font-display text-3xl font-extrabold text-tinta">{total}</span>
          <span className="text-xs text-tinta-2">{centerLabel}</span>
        </figcaption>
      </figure>
      <ul className="grid w-fit grid-cols-[auto_auto_auto_auto] items-center gap-x-3 gap-y-2 text-sm">
        {parts.map((p) => (
          <li key={p.key} className="contents">
            <span aria-hidden className="size-3 rounded-[3px]" style={{ background: p.color }} />
            <span className="text-tinta">{p.label}</span>
            <span className="angka text-right font-semibold text-tinta">{p.count}</span>
            <span className="angka text-right text-tinta-2">{pct(p.count)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Batang tegak: jumlah siswa per jenjang
// ---------------------------------------------------------------------------
export function LevelBars({ bars }: { bars: { label: string; value: number }[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 280;
  const m = { top: 24, right: 16, bottom: 40, left: 48 };
  const w = Math.max(width - m.left - m.right, 10);
  const h = H - m.top - m.bottom;
  const top = niceMax(Math.max(...bars.map((b) => b.value), 1));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(top * f));
  const slot = w / Math.max(bars.length, 1);
  const bw = Math.min(slot * 0.55, 96);
  const y = (v: number) => m.top + h - (v / top) * h;

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-tinta">
        <span className="inline-flex items-center gap-2">
          <Swatch color={BIRU} /> Siswa semester aktif
        </span>
      </div>
      <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
        {width > 0 ? (
          <svg width={width} height={H} role="img" aria-label="Grafik batang jumlah siswa per jenjang kelas">
            {ticks.map((v) => (
              <g key={v}>
                <line x1={m.left} x2={m.left + w} y1={y(v)} y2={y(v)} stroke="var(--garis)" />
                <text x={m.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="angka fill-tinta-2 text-[11px]">
                  {v}
                </text>
              </g>
            ))}
            {bars.map((b, i) => {
              const cx = m.left + slot * i + slot / 2;
              return (
                <g key={b.label} onMouseEnter={() => setHover(i)}>
                  <rect x={m.left + slot * i} y={m.top} width={slot} height={h} fill="transparent" />
                  <rect
                    x={cx - bw / 2}
                    y={y(b.value)}
                    width={bw}
                    height={Math.max(m.top + h - y(b.value), 0)}
                    rx={4}
                    fill={BIRU}
                    fillOpacity={hover === null || hover === i ? 1 : 0.55}
                  />
                  <text x={cx} y={y(b.value) - 8} textAnchor="middle" className="angka fill-tinta text-[13px] font-bold">
                    {b.value}
                  </text>
                  <text x={cx} y={m.top + h + 22} textAnchor="middle" className="fill-tinta text-[12px] font-semibold">
                    {b.label}
                  </text>
                </g>
              );
            })}
          </svg>
        ) : (
          <div style={{ height: H }} />
        )}
        {hover !== null && width > 0 ? (
          <Tooltip x={m.left + slot * hover + slot / 2} y={y(bars[hover].value)}>
            <p className="font-semibold">{bars[hover].label}</p>
            <p className="angka">{bars[hover].value} siswa</p>
          </Tooltip>
        ) : null}
      </div>
      <DataTable caption="Jumlah siswa per jenjang" head={["Jenjang", "Siswa"]} rows={bars.map((b) => [b.label, b.value])} />
    </div>
  );
}
