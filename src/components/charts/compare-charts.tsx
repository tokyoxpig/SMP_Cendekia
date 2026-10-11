"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { DataTable, fmt, Swatch, Tooltip, useWidth } from "@/components/charts/grade-charts";

// Grafik halaman Nilai guru: membandingkan kelas-kelas yang diampu.
// SVG murni seperti grafik lain; tiap grafik punya tooltip dan tabel angka.

export type ClassMetrics = { tugas: number | null; kuis: number | null; akhir: number | null; hadir: number | null; tepat: number | null };
export type ClassSeries = { id: string; name: string; weekly: (number | null)[]; metrics: ClassMetrics };

// Warna seri kelas: biru & emas logo, lalu warna pembatas mapel yang kontras
const PALETTE = [
  "var(--grafik-tugas, #1f4fa8)",
  "var(--grafik-kuis, #b8901a)",
  "var(--mapel-bata, #b4443a)",
  "var(--mapel-daun, #2f8f5b)",
  "var(--mapel-ungu, #6e5baa)",
  "var(--mapel-langit, #2a8fa3)",
];
export const classColor = (i: number) => PALETTE[i % PALETTE.length];

const AXES: { key: keyof ClassMetrics; label: string }[] = [
  { key: "tugas", label: "Nilai tugas" },
  { key: "kuis", label: "Nilai kuis" },
  { key: "akhir", label: "Nilai akhir" },
  { key: "hadir", label: "Kehadiran" },
  { key: "tepat", label: "Tepat waktu" },
];

// Legenda yang bisa diklik untuk menyembunyikan / menampilkan kelas
function useToggle() {
  const [hidden, setHidden] = useState<string[]>([]);
  const toggle = (id: string) => setHidden((h) => (h.includes(id) ? h.filter((x) => x !== id) : [...h, id]));
  return { hidden, toggle };
}

function Legend({ series, hidden, toggle, kkm }: { series: (ClassSeries & { color: string })[]; hidden: string[]; toggle: (id: string) => void; kkm?: number }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-tinta">
      {series.map((s) => {
        const shown = !hidden.includes(s.id);
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => toggle(s.id)}
            aria-pressed={shown}
            title={shown ? `Sembunyikan ${s.name}` : `Tampilkan ${s.name}`}
            className={cn(
              "inline-flex min-h-8 items-center gap-2 rounded-md px-2 transition-colors duration-150 hover:bg-lembar-2",
              !shown && "text-tinta-2 line-through decoration-tinta-2/60",
            )}
          >
            <span className={cn(!shown && "opacity-30")}>
              <Swatch color={s.color} line />
            </span>
            {s.name}
          </button>
        );
      })}
      {kkm ? (
        <span className="ml-2 inline-flex items-center gap-2 text-tinta-2">
          <span aria-hidden className="inline-block w-4 border-t border-dashed border-tinta-2" /> KKM {kkm}
        </span>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. Garis: rata-rata nilai tiap kelas per minggu semester
// ---------------------------------------------------------------------------
export function ClassTrend({ weeks, classes, kkm }: { weeks: number[]; classes: ClassSeries[]; kkm: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const { hidden, toggle } = useToggle();
  const all = classes.map((c, i) => ({ ...c, color: classColor(i) }));
  const series = all.filter((s) => !hidden.includes(s.id));
  const H = 300;
  const m = { top: 16, right: 48, bottom: 48, left: 64 };
  const w = Math.max(width - m.left - m.right, 10);
  const h = H - m.top - m.bottom;
  const n = weeks.length;
  const x = (i: number) => m.left + (n <= 1 ? w / 2 : (i / (n - 1)) * w);
  const y = (v: number) => m.top + h - (v / 100) * h;
  const path = (s: ClassSeries) =>
    s.weekly
      .map((v, i) => (v === null ? null : `${x(i)},${y(v)}`))
      .filter(Boolean)
      .map((pos, i) => `${i ? "L" : "M"}${pos}`)
      .join(" ");
  const lastIndex = (s: ClassSeries) => s.weekly.findLastIndex((v) => v !== null);
  const step = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(w / 28))));

  if (!n) return <p className="text-sm text-tinta-2">Belum ada tugas atau kuis yang lewat tenggat.</p>;

  return (
    <div>
      <Legend series={all} hidden={hidden} toggle={toggle} kkm={kkm} />
      <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
        {width > 0 ? (
          <svg width={width} height={H} role="img" aria-label="Grafik garis rata-rata nilai tiap kelas per minggu">
            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1={m.left} x2={m.left + w} y1={y(v)} y2={y(v)} stroke="var(--garis)" />
                <text x={m.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-tinta-2 text-[11px]">
                  {v}
                </text>
              </g>
            ))}
            <line x1={m.left} x2={m.left + w} y1={y(kkm)} y2={y(kkm)} stroke="var(--tinta-2)" strokeDasharray="4 4" />
            {weeks.map((wk, i) =>
              i % step === 0 || i === n - 1 ? (
                <text key={wk} x={x(i)} y={m.top + h + 18} textAnchor="middle" className="angka fill-tinta-2 text-[11px]">
                  {wk}
                </text>
              ) : null,
            )}
            <text x={2} y={m.top + h / 2} dy="0.32em" className="fill-tinta text-[12px] font-semibold">
              Nilai
            </text>
            <text x={m.left + w / 2} y={H - 4} textAnchor="middle" className="fill-tinta text-[12px] font-semibold">
              Minggu
            </text>
            {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={m.top} y2={m.top + h} stroke="var(--garis-kuat)" /> : null}
            {series.map((s) => (
              <g key={s.id}>
                <path d={path(s)} fill="none" stroke={s.color} strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />
                {s.weekly.map((v, i) => (v === null ? null : <circle key={i} cx={x(i)} cy={y(v)} r={hover === i ? 5.5 : 3.5} fill={s.color} stroke="var(--lembar)" strokeWidth={2} />))}
                {lastIndex(s) >= 0 ? (
                  <text x={x(lastIndex(s)) + 9} y={y(s.weekly[lastIndex(s)]!)} dy="0.32em" className="angka fill-tinta text-[11px] font-semibold">
                    {fmt(s.weekly[lastIndex(s)])}
                  </text>
                ) : null}
              </g>
            ))}
            {weeks.map((wk, i) => (
              <rect
                key={wk}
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
        {hover !== null && width > 0 && series.length ? (
          <Tooltip x={x(hover)} y={m.top + 8}>
            <p className="mb-1 font-semibold">Minggu {weeks[hover]}</p>
            {series.map((s) => (
              <p key={s.id} className="flex items-center gap-2">
                <Swatch color={s.color} />
                <span className="flex-1 truncate">{s.name}</span>
                <span className="angka font-semibold">{fmt(s.weekly[hover])}</span>
              </p>
            ))}
          </Tooltip>
        ) : null}
      </div>
      <DataTable
        caption="Rata-rata nilai tiap kelas per minggu"
        head={["Minggu", ...all.map((s) => s.name)]}
        rows={weeks.map((wk, i) => [`Minggu ${wk}`, ...all.map((s) => fmt(s.weekly[i]))])}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Donat: siswa yang sudah / belum mencapai KKM
// ---------------------------------------------------------------------------
const R = 40;
const C = 2 * Math.PI * R;

export function PassDonut({ passed, failed, pending, kkm }: { passed: number; failed: number; pending: number; kkm: number }) {
  const parts = [
    { key: "lulus", label: `Tuntas (≥ ${kkm})`, count: passed, color: "var(--sukses)" },
    { key: "belum", label: "Belum tuntas", count: failed, color: "var(--merah)" },
    { key: "kosong", label: "Belum ada nilai", count: pending, color: "var(--garis-kuat)" },
  ];
  const total = passed + failed + pending;
  if (!total) return <p className="text-sm text-tinta-2">Belum ada siswa di kelas ini.</p>;
  const pct = (n: number) => Math.round((n / total) * 100);
  const shown = parts.filter((p) => p.count > 0);
  // Titik awal tiap irisan = jumlah panjang irisan sebelumnya
  const starts = shown.map((_, i) => shown.slice(0, i).reduce((sum, p) => sum + (p.count / total) * C, 0));

  return (
    <div className="flex h-full flex-wrap items-center justify-center gap-x-12 gap-y-6 py-2">
      <figure className="relative size-56 shrink-0">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img" aria-label={`${pct(passed)} persen siswa tuntas KKM`}>
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--lembar-2)" strokeWidth="16" />
          {shown.map((p, i) => {
            const len = (p.count / total) * C;
            const dash = shown.length === 1 ? len : Math.max(len - 1.6, 0.5);
            return (
              <circle key={p.key} cx="50" cy="50" r={R} fill="none" stroke={p.color} strokeWidth="16" strokeDasharray={`${dash} ${C - dash}`} strokeDashoffset={-starts[i]} className="transition-opacity duration-150 hover:opacity-80">
                <title>{`${p.label}: ${p.count} siswa (${pct(p.count)}%)`}</title>
              </circle>
            );
          })}
        </svg>
        <figcaption className="absolute inset-0 grid place-content-center text-center leading-tight">
          <span className="angka font-display text-3xl font-extrabold text-tinta">{pct(passed)}%</span>
          <span className="text-xs text-tinta-2">tuntas</span>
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
// 3. Radar: statistik utama tiap kelas
// ---------------------------------------------------------------------------
export function ClassRadar({ classes }: { classes: ClassSeries[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const { hidden, toggle } = useToggle();
  const all = classes.map((c, i) => ({ ...c, color: classColor(i) }));
  // Kelas yang belum punya data sama sekali tidak digambar (hanya muncul di legenda & tabel)
  const hasData = (s: ClassSeries) => AXES.some((a) => s.metrics[a.key] !== null);
  const series = all.filter((s) => !hidden.includes(s.id) && hasData(s));
  const size = Math.min(width, 380);
  const cx = width / 2;
  const cy = size / 2;
  const r = Math.max(size / 2 - 56, 20);
  const n = AXES.length;
  const angle = (i: number) => -Math.PI / 2 + (i / n) * Math.PI * 2;
  const pt = (i: number, v: number) => [cx + Math.cos(angle(i)) * (v / 100) * r, cy + Math.sin(angle(i)) * (v / 100) * r] as const;
  const ring = (v: number) => AXES.map((_, i) => pt(i, v).join(",")).join(" ");
  const shape = (s: ClassSeries) => AXES.map((a, i) => pt(i, s.metrics[a.key] ?? 0).join(",")).join(" ");

  return (
    <div>
      <Legend series={all} hidden={hidden} toggle={toggle} />
      <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
        {width > 0 ? (
          <svg width={width} height={size} role="img" aria-label="Grafik radar statistik utama tiap kelas">
            {[25, 50, 75, 100].map((v) => (
              <polygon key={v} points={ring(v)} fill="none" stroke="var(--garis)" />
            ))}
            {AXES.map((a, i) => {
              const [ex, ey] = pt(i, 100);
              const [lx, ly] = pt(i, 116);
              const anchor = Math.abs(lx - cx) < 4 ? "middle" : lx > cx ? "start" : "end";
              return (
                <g key={a.key} onMouseEnter={() => setHover(i)}>
                  <line x1={cx} y1={cy} x2={ex} y2={ey} stroke="var(--garis)" />
                  <text x={lx} y={ly} dy="0.32em" textAnchor={anchor} className={cn("text-[11px]", hover === i ? "fill-tinta font-semibold" : "fill-tinta-2")}>
                    {a.label}
                  </text>
                  <circle cx={ex} cy={ey} r={16} fill="transparent" />
                </g>
              );
            })}
            {series.map((s) => (
              <polygon key={s.id} points={shape(s)} fill={s.color} fillOpacity={0.1} stroke={s.color} strokeWidth={2.25} strokeLinejoin="round" />
            ))}
            {series.map((s) =>
              AXES.map((a, i) => {
                if (s.metrics[a.key] === null) return null;
                const [px, py] = pt(i, s.metrics[a.key] ?? 0);
                return <circle key={`${s.id}-${a.key}`} cx={px} cy={py} r={hover === i ? 5 : 3.5} fill={s.color} stroke="var(--lembar)" strokeWidth={1.5} onMouseEnter={() => setHover(i)} />;
              }),
            )}
          </svg>
        ) : (
          <div style={{ height: 320 }} />
        )}
        {hover !== null && width > 0 && series.length ? (
          <Tooltip x={pt(hover, 100)[0]} y={Math.max(pt(hover, 100)[1], 40)}>
            <p className="mb-1 font-semibold">{AXES[hover].label}</p>
            {series.map((s) => (
              <p key={s.id} className="flex items-center gap-2">
                <Swatch color={s.color} />
                <span className="flex-1 truncate">{s.name}</span>
                <span className="angka font-semibold">{fmt(s.metrics[AXES[hover].key])}</span>
              </p>
            ))}
          </Tooltip>
        ) : null}
      </div>
      <p className="mt-2 text-xs text-tinta-2">Nilai = rata-rata siswa. Kehadiran dan tepat waktu dalam persen (tugas lewat tenggat yang dikumpulkan sebelum tenggat).</p>
      <DataTable
        caption="Statistik utama tiap kelas"
        head={["Aspek", ...all.map((s) => s.name)]}
        rows={AXES.map((a) => [a.label, ...all.map((s) => fmt(s.metrics[a.key]))])}
      />
    </div>
  );
}
