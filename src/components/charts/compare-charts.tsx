"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { DataTable, fmt, Swatch, Tooltip, useWidth } from "@/components/charts/grade-charts";

// Grafik halaman Nilai guru: membandingkan kelas-kelas yang diampu.
// SVG murni seperti grafik lain; tiap grafik punya tooltip dan tabel angka.

export type ClassMetrics = { tugas: number | null; kuis: number | null; rata: number | null; hadir: number | null; tepat: number | null };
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
  { key: "rata", label: "Rata-rata" },
  { key: "hadir", label: "Kehadiran" },
  { key: "tepat", label: "Tepat waktu" },
];

// Legenda yang bisa diklik untuk menyembunyikan / menampilkan kelas
function useToggle() {
  const [hidden, setHidden] = useState<string[]>([]);
  const toggle = (id: string) => setHidden((h) => (h.includes(id) ? h.filter((x) => x !== id) : [...h, id]));
  return { hidden, toggle };
}

function Legend({ series, hidden, toggle }: { series: (ClassSeries & { color: string })[]; hidden: string[]; toggle: (id: string) => void }) {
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
              "inline-flex min-h-11 items-center gap-2 rounded-md px-2 transition-colors duration-150 hover:bg-lembar-2 md:min-h-8",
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
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. Garis: rata-rata nilai tiap kelas per minggu semester
// ---------------------------------------------------------------------------
export function ClassTrend({ weeks, classes }: { weeks: number[]; classes: ClassSeries[] }) {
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
      <Legend series={all} hidden={hidden} toggle={toggle} />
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
// 2. Batang tegak: sebaran rata-rata siswa per rentang nilai (tanpa KKM)
// ---------------------------------------------------------------------------
const BIRU = "var(--grafik-tugas, #1f4fa8)";

// Rentang urut dari rendah ke tinggi; batas bawah ikut, batas atas tidak (69,9 masuk 60–69)
const SCORE_BINS = [
  { label: "< 60", min: 0, max: 60 },
  { label: "60–69", min: 60, max: 70 },
  { label: "70–79", min: 70, max: 80 },
  { label: "80–89", min: 80, max: 90 },
  { label: "90–100", min: 90, max: Infinity },
];

export function ScoreDistribution({ values }: { values: (number | null)[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const scored = values.filter((v): v is number => v !== null);
  const bars = SCORE_BINS.map((b) => ({ label: b.label, value: scored.filter((v) => v >= b.min && v < b.max).length }));
  const H = 280;
  const m = { top: 24, right: 16, bottom: 48, left: 48 };
  const w = Math.max(width - m.left - m.right, 10);
  const h = H - m.top - m.bottom;
  // Sumbu Y: bilangan bulat siswa, minimal 0-4 agar kelas kecil tidak tampak penuh
  const top = Math.max(4, Math.ceil(Math.max(...bars.map((b) => b.value)) / 4) * 4);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(top * f));
  const slot = w / bars.length;
  const bw = Math.min(slot - 2, 72);
  const y = (v: number) => m.top + h - (v / top) * h;

  if (!scored.length) return <p className="text-sm text-tinta-2">Belum ada siswa yang punya nilai.</p>;

  return (
    <div>
      <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
        {width > 0 ? (
          <svg width={width} height={H} role="img" aria-label="Grafik batang jumlah siswa per rentang rata-rata nilai">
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
              const bh = Math.max(m.top + h - y(b.value), 0);
              return (
                <g key={b.label} onMouseEnter={() => setHover(i)}>
                  <rect x={m.left + slot * i} y={m.top} width={slot} height={h} fill="transparent" />
                  {bh > 0 ? (
                    // Ujung atas membulat 4px, alas tetap rata di garis nol
                    <path
                      d={`M${cx - bw / 2},${m.top + h} V${y(b.value) + Math.min(4, bh)} Q${cx - bw / 2},${y(b.value)} ${cx - bw / 2 + Math.min(4, bh)},${y(b.value)} H${cx + bw / 2 - Math.min(4, bh)} Q${cx + bw / 2},${y(b.value)} ${cx + bw / 2},${y(b.value) + Math.min(4, bh)} V${m.top + h} Z`}
                      fill={BIRU}
                      fillOpacity={hover === null || hover === i ? 1 : 0.55}
                    />
                  ) : null}
                  <text x={cx} y={y(b.value) - 8} textAnchor="middle" className="angka fill-tinta text-[13px] font-bold">
                    {b.value}
                  </text>
                  <text x={cx} y={m.top + h + 20} textAnchor="middle" className="angka fill-tinta-2 text-[12px]">
                    {b.label}
                  </text>
                </g>
              );
            })}
            <text x={m.left + w / 2} y={H - 4} textAnchor="middle" className="fill-tinta text-[12px] font-semibold">
              Rata-rata nilai
            </text>
          </svg>
        ) : (
          <div style={{ height: H }} />
        )}
        {hover !== null && width > 0 ? (
          <Tooltip x={m.left + slot * hover + slot / 2} y={y(bars[hover].value)}>
            <p className="font-semibold">Rata-rata {bars[hover].label}</p>
            <p className="angka">{bars[hover].value} siswa</p>
          </Tooltip>
        ) : null}
      </div>
      <DataTable caption="Jumlah siswa per rentang rata-rata" head={["Rentang", "Siswa"]} rows={bars.map((b) => [b.label, b.value])} />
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
