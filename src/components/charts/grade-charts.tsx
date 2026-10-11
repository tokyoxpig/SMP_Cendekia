"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Select } from "@/components/ui/field";

// Grafik halaman Nilai, SVG murni tanpa pustaka.
// Warna: --grafik-tugas (biru logo) & --grafik-kuis (emas logo). Teks selalu
// memakai warna tinta, bukan warna seri. Setiap grafik punya tooltip saat
// kursor diarahkan dan tabel angka (untuk pembaca layar / cetak).

export type WeekPoint = { week: number; tugas: number | null; kuis: number | null; tugasN: number; kuisN: number };
export type TrendSeries = { key: string; label: string; weeks: WeekPoint[] };
export type SubjectScore = { name: string; kode: string; final: number | null; tugas: number | null; kuis: number | null };

// Warna cadangan = nilai mode terang di globals.css, dipakai bila token belum termuat
const TUGAS = "var(--grafik-tugas, #1f4fa8)";
const KUIS = "var(--grafik-kuis, #b8901a)";

export const fmt = (v: number | null | undefined) =>
  v === null || v === undefined ? "–" : Number.isInteger(v) ? String(v) : v.toFixed(1).replace(".", ",");

// Lebar wadah yang sebenarnya, agar teks SVG tidak ikut membesar/mengecil
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

export function Tooltip({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute z-10 min-w-36 -translate-x-1/2 -translate-y-full rounded-kontrol border border-garis bg-lembar px-3 py-2 text-[0.8125rem] shadow-[0_8px_24px_-12px_rgb(15_26_51/0.35)]"
      style={{ left: x, top: y - 10 }}
    >
      {children}
    </div>
  );
}

export function Swatch({ color, line = false }: { color: string; line?: boolean }) {
  return line ? (
    <span aria-hidden className="inline-block h-0.5 w-4 rounded-full" style={{ background: color }} />
  ) : (
    <span aria-hidden className="inline-block size-2.5 rounded-[3px]" style={{ background: color }} />
  );
}

export function DataTable({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="inline-flex cursor-pointer list-none text-tinta-2 hover:text-biru [&::-webkit-details-marker]:hidden">Lihat tabel angka</summary>
      <table className="mt-2 w-full text-left">
        <caption className="sr-only">{caption}</caption>
        <thead className="text-tinta-2">
          <tr>
            {head.map((h, i) => (
              <th key={h} scope="col" className={cn("border-b border-garis py-1.5 font-medium", i > 0 && "text-right")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri} className="border-b border-garis last:border-0">
              {r.map((c, ci) => (
                <td key={ci} className={cn("angka py-1.5", ci > 0 && "text-right")}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

// ---------------------------------------------------------------------------
// 1. Garis: rata-rata tugas & kuis per minggu
// ---------------------------------------------------------------------------
export function ScoreTrend({ trends, kkm, filterLabel = "Mata pelajaran" }: { trends: TrendSeries[]; kkm: number; filterLabel?: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [selected, setSelected] = useState(trends[0]?.key ?? "semua");
  const active = trends.find((t) => t.key === selected) ?? trends[0];
  const weeks = active?.weeks ?? [];
  const H = 260;
  const m = { top: 16, right: 44, bottom: 48, left: 70 };
  const w = Math.max(width - m.left - m.right, 10);
  const h = H - m.top - m.bottom;
  const n = weeks.length;
  const x = (i: number) => m.left + (n <= 1 ? w / 2 : (i / (n - 1)) * w);
  const y = (v: number) => m.top + h - (v / 100) * h;
  // Legenda bisa diklik untuk menyembunyikan / menampilkan garis tugas atau kuis
  const [hidden, setHidden] = useState<("tugas" | "kuis")[]>([]);
  const allSeries = [
    { key: "tugas" as const, label: "Tugas", color: TUGAS },
    { key: "kuis" as const, label: "Kuis", color: KUIS },
  ];
  const series = allSeries.filter((s) => !hidden.includes(s.key));
  const toggle = (key: "tugas" | "kuis") => setHidden((h) => (h.includes(key) ? h.filter((k) => k !== key) : [...h, key]));
  // Garis menyambung antartitik yang ada. Kuis tidak diadakan tiap minggu, jadi minggu
  // tanpa kuis bukan "data hilang"; titik tetap hanya digambar di minggu yang ada nilainya.
  const segments = (key: "tugas" | "kuis") => {
    const d = weeks
      .map((p, i) => (p[key] === null ? null : `${x(i)},${y(p[key]!)}`))
      .filter(Boolean)
      .map((pos, i) => `${i ? "L" : "M"}${pos}`)
      .join(" ");
    return d ? [d] : [];
  };
  const lastIndex = (key: "tugas" | "kuis") => weeks.findLastIndex((p) => p[key] !== null);
  // Label nilai terakhir: bila kedua label berdekatan, renggangkan agar tidak bertumpuk
  const endLabelY = (() => {
    const at = (key: "tugas" | "kuis") => (!hidden.includes(key) && lastIndex(key) >= 0 ? y(weeks[lastIndex(key)][key]!) : null);
    let t = at("tugas");
    let k = at("kuis");
    if (t !== null && k !== null && Math.abs(t - k) < 13) {
      const mid = (t + k) / 2;
      const up = t <= k ? "tugas" : "kuis";
      t = up === "tugas" ? mid - 7 : mid + 7;
      k = up === "kuis" ? mid - 7 : mid + 7;
    }
    return { tugas: t, kuis: k };
  })();
  const labelStep = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(w / 26))));

  return (
    <div>
      {/* Filter mata pelajaran: dropdown agar tetap rapi berapa pun jumlahnya */}
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <label htmlFor="filter-mata-pelajaran" className="text-sm font-medium text-tinta">
          {filterLabel}
        </label>
        <Select
          id="filter-mata-pelajaran"
          value={active?.key}
          onChange={(event) => {
            setSelected(event.target.value);
            setHover(null);
          }}
          className="w-full sm:w-72"
        >
          {trends.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </Select>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-tinta">
        {allSeries.map((s) => {
          const shown = !hidden.includes(s.key);
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => toggle(s.key)}
              aria-pressed={shown}
              title={shown ? `Sembunyikan garis ${s.label.toLowerCase()}` : `Tampilkan garis ${s.label.toLowerCase()}`}
              className={cn(
                "inline-flex min-h-8 items-center gap-2 rounded-kontrol px-2 transition-colors duration-150 hover:bg-lembar-2",
                !shown && "text-tinta-2 line-through decoration-tinta-2/60",
              )}
            >
              <span className={cn("transition-opacity duration-150", !shown && "opacity-30")}>
                <Swatch color={s.color} line />
              </span>
              {s.label}
            </button>
          );
        })}
        <span className="ml-2 inline-flex items-center gap-2 text-tinta-2">
          <span aria-hidden className="inline-block w-4 border-t border-dashed border-tinta-2" /> KKM {kkm}
        </span>
      </div>
      <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
        {width > 0 ? (
          <svg width={width} height={H} role="img" aria-label="Grafik garis rata-rata nilai tugas dan kuis per minggu">
            {[0, 25, 50, 75, 100].map((v) => (
              <g key={v}>
                <line x1={m.left} x2={m.left + w} y1={y(v)} y2={y(v)} stroke="var(--garis)" strokeDasharray={v === kkm ? "4 4" : undefined} />
                <text x={m.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-tinta-2 text-[11px]">
                  {v}
                </text>
              </g>
            ))}
            <line x1={m.left} x2={m.left + w} y1={y(kkm)} y2={y(kkm)} stroke="var(--tinta-2)" strokeDasharray="4 4" />
            {weeks.map((p, i) =>
              i % labelStep === 0 || i === n - 1 ? (
                <text key={p.week} x={x(i)} y={m.top + h + 18} textAnchor="middle" className="angka fill-tinta-2 text-[11px]">
                  {p.week}
                </text>
              ) : null,
            )}
            {/* Judul sumbu: "Nilai" di kiri, "Minggu" di bawah */}
            <text x={2} y={m.top + h / 2} dy="0.32em" className="fill-tinta text-[12px] font-semibold">
              Nilai
            </text>
            <text x={m.left + w / 2} y={H - 4} textAnchor="middle" className="fill-tinta text-[12px] font-semibold">
              Minggu
            </text>
            {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={m.top} y2={m.top + h} stroke="var(--garis-kuat)" /> : null}
            {series.map((s) => (
              <g key={s.key}>
                {segments(s.key).map((d) => (
                  <path key={d} d={d} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                ))}
                {weeks.map((p, i) =>
                  p[s.key] === null ? null : (
                    <circle key={i} cx={x(i)} cy={y(p[s.key]!)} r={hover === i ? 5.5 : 4} fill={s.color} stroke="var(--lembar)" strokeWidth={2} />
                  ),
                )}
                {/* Label langsung di titik terakhir tiap garis */}
                {lastIndex(s.key) >= 0 ? (
                  <text
                    x={x(lastIndex(s.key)) + 9}
                    y={endLabelY[s.key] ?? 0}
                    dy="0.32em"
                    className="fill-tinta text-[12px] font-semibold"
                  >
                    {fmt(weeks[lastIndex(s.key)][s.key])}
                  </text>
                ) : null}
              </g>
            ))}
            {/* Area sentuh per minggu, lebih lebar dari titiknya */}
            {weeks.map((p, i) => (
              <rect
                key={p.week}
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
          <Tooltip x={x(hover)} y={Math.min(...series.map((s) => (weeks[hover][s.key] === null ? m.top + h : y(weeks[hover][s.key]!))))}>
            <p className="mb-1 font-semibold">Minggu {weeks[hover].week}</p>
            {series.map((s) => (
              <p key={s.key} className="flex items-center gap-2">
                <Swatch color={s.color} />
                <span className="flex-1">{s.label}</span>
                <span className="angka font-semibold">{fmt(weeks[hover][s.key])}</span>
                <span className="angka text-tinta-2">({weeks[hover][s.key === "tugas" ? "tugasN" : "kuisN"]})</span>
              </p>
            ))}
          </Tooltip>
        ) : null}
      </div>
      <DataTable
        caption={`Rata-rata nilai per minggu, ${active?.label ?? ""}`}
        head={["Minggu", "Tugas", "Kuis"]}
        rows={weeks.map((p) => [`Minggu ${p.week}`, fmt(p.tugas), fmt(p.kuis)])}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Radar: nilai akhir per mata pelajaran (kekuatan siswa)
// ---------------------------------------------------------------------------
export function SubjectRadar({ subjects }: { subjects: SubjectScore[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const n = subjects.length;
  // Banyak mapel: grafik dibesarkan dan label memakai kode singkat agar tidak berdempetan
  // (nama lengkap tetap ada di tooltip dan tabel angka)
  const compact = n > 8;
  const size = Math.min(width, compact ? 440 : 360);
  const cx = width / 2;
  const cy = size / 2;
  const r = Math.max(size / 2 - (compact ? 44 : 62), 20);
  const angle = (i: number) => -Math.PI / 2 + (i / n) * Math.PI * 2;
  const pt = (i: number, v: number) => [cx + Math.cos(angle(i)) * (v / 100) * r, cy + Math.sin(angle(i)) * (v / 100) * r] as const;
  const ring = (v: number) => subjects.map((_, i) => pt(i, v).join(",")).join(" ");
  const shape = subjects.map((s, i) => pt(i, s.final ?? 0).join(",")).join(" ");

  if (n < 3) return <p className="text-sm text-tinta-2">Grafik radar butuh minimal 3 mata pelajaran.</p>;

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-tinta">
        <span className="inline-flex items-center gap-2">
          <Swatch color={TUGAS} /> Nilai akhir
        </span>
      </div>
      <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
        {width > 0 ? (
          <svg width={width} height={size} role="img" aria-label="Grafik radar nilai akhir per mata pelajaran">
            {[25, 50, 75, 100].map((v) => (
              <polygon key={v} points={ring(v)} fill="none" stroke="var(--garis)" />
            ))}
            {subjects.map((s, i) => {
              const [ex, ey] = pt(i, 100);
              const [lx, ly] = pt(i, 118);
              const anchor = Math.abs(lx - cx) < 4 ? "middle" : lx > cx ? "start" : "end";
              const words = s.name.split(" ");
              const lines = compact
                ? [s.kode]
                : s.name.length > 14 && words.length > 1
                  ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")]
                  : [s.name];
              return (
                <g key={s.kode}>
                  <line x1={cx} y1={cy} x2={ex} y2={ey} stroke="var(--garis)" />
                  <text x={lx} y={ly - (lines.length - 1) * 6} textAnchor={anchor} dy="0.32em" className={cn("text-[11px]", hover === i ? "fill-tinta font-semibold" : "fill-tinta-2")}>
                    {compact ? <title>{s.name}</title> : null}
                    {lines.map((l, li) => (
                      <tspan key={li} x={lx} dy={li === 0 ? "0.32em" : "1.15em"}>
                        {l}
                      </tspan>
                    ))}
                  </text>
                </g>
              );
            })}
            <polygon points={shape} fill={TUGAS} fillOpacity={0.14} stroke={TUGAS} strokeWidth={2} strokeLinejoin="round" />
            {subjects.map((s, i) => {
              const [px, py] = pt(i, s.final ?? 0);
              // Angka kecil nilai akhir, digeser ke arah luar dari titiknya
              const tx = px + Math.cos(angle(i)) * 15;
              const ty = py + Math.sin(angle(i)) * 15;
              return (
                <g key={s.kode} onMouseEnter={() => setHover(i)}>
                  <circle cx={px} cy={py} r={14} fill="transparent" />
                  <circle cx={px} cy={py} r={hover === i ? 5.5 : 4} fill={TUGAS} stroke="var(--lembar)" strokeWidth={2} />
                  <text
                    x={tx}
                    y={ty}
                    dy="0.32em"
                    textAnchor="middle"
                    paintOrder="stroke"
                    stroke="var(--lembar)"
                    strokeWidth={3}
                    className="angka fill-tinta text-[11px] font-semibold"
                  >
                    {fmt(s.final)}
                  </text>
                </g>
              );
            })}
          </svg>
        ) : (
          <div style={{ height: compact ? 400 : 320 }} />
        )}
        {hover !== null && width > 0 ? (
          <Tooltip x={pt(hover, subjects[hover].final ?? 0)[0]} y={pt(hover, subjects[hover].final ?? 0)[1]}>
            <p className="mb-1 font-semibold">{subjects[hover].name}</p>
            <p className="flex justify-between gap-4">
              <span>Nilai akhir</span>
              <span className="angka font-semibold">{fmt(subjects[hover].final)}</span>
            </p>
            <p className="flex justify-between gap-4 text-tinta-2">
              <span>Tugas · Kuis</span>
              <span className="angka">
                {fmt(subjects[hover].tugas)} · {fmt(subjects[hover].kuis)}
              </span>
            </p>
          </Tooltip>
        ) : null}
      </div>
      <DataTable
        caption="Nilai akhir per mata pelajaran"
        head={["Mata pelajaran", "Nilai akhir", "Tugas", "Kuis"]}
        rows={subjects.map((s) => [compact ? `${s.kode} · ${s.name}` : s.name, fmt(s.final), fmt(s.tugas), fmt(s.kuis)])}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Batang mendatar: nilai akhir per mapel dengan garis KKM
// ---------------------------------------------------------------------------
export function KkmBars({ subjects, kkm }: { subjects: SubjectScore[]; kkm: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const below = subjects.filter((s) => s.final !== null && s.final < kkm).length;
  // Batang merenggang mengisi tinggi panel; makin banyak mapel, makin rapat (jarak atas = bawah)
  return (
    <div className="flex h-full min-h-72 flex-col">
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-tinta">
        <span className="inline-flex items-center gap-2">
          <Swatch color={TUGAS} /> Tuntas (≥ {kkm})
        </span>
        <span className="inline-flex items-center gap-2">
          <Swatch color="var(--merah)" /> Di bawah KKM
        </span>
      </div>
      <div className="relative flex flex-1 flex-col">
        {/* Garis KKM vertikal di atas semua batang (kolom nama 10.5rem, angka 3rem) */}
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-[10.5rem] right-12">
          <div className="absolute inset-y-0 border-l-2 border-dashed border-tinta-2" style={{ left: `${kkm}%` }}>
            <span className="absolute -top-0.5 left-1.5 whitespace-nowrap text-[11px] font-semibold text-tinta-2">KKM {kkm}</span>
          </div>
        </div>
        <ul className="flex flex-1 flex-col justify-around pt-5">
          {subjects.map((s, i) => {
            const low = s.final !== null && s.final < kkm;
            return (
              <li
                key={s.kode}
                className={cn(
                  "grid max-h-16 min-h-8 flex-1 grid-cols-[10.5rem_minmax(0,1fr)_3rem] items-center gap-0 rounded-kontrol py-1",
                  hover === i && "bg-lembar-2",
                )}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                title={`${s.name}: ${fmt(s.final)}${low ? " (di bawah KKM)" : ""}`}
              >
                <span className="truncate pr-3 text-sm text-tinta">{s.name}</span>
                <span className="relative h-[70%] max-h-9 min-h-5 rounded-r bg-lembar-2">
                  {s.final !== null ? (
                    <span
                      className="absolute inset-y-0 left-0 rounded-r"
                      style={{ width: `${Math.max(Math.min(s.final, 100), 1)}%`, background: low ? "var(--merah)" : TUGAS }}
                    />
                  ) : null}
                </span>
                <span className={cn("angka pl-2 text-right text-sm font-semibold", low ? "text-merah" : "text-tinta")}>{fmt(s.final)}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="mt-3 text-sm text-tinta-2">
        {below ? `${below} mata pelajaran masih di bawah KKM ${kkm}.` : `Semua mata pelajaran sudah mencapai KKM ${kkm}.`}
      </p>
    </div>
  );
}
