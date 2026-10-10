import { ATTENDANCE_LABEL, type AttendanceStatus } from "@/lib/types";

// Ringkasan kehadiran untuk beranda: diagram donat + legenda berlabel.
// Warna tidak berdiri sendiri: setiap irisan punya nama dan angka di legenda.

const ORDER: AttendanceStatus[] = ["hadir", "sakit", "izin", "alpa"];
const R = 40;
const C = 2 * Math.PI * R;
const GAP = 1.6; // celah tipis berwarna permukaan antar irisan

// layout "samping": donat di kiri, legenda di kanan (beranda).
// layout "tumpuk": donat di atas, legenda di bawah (kolom sempit di halaman Presensi).
export function AttendanceDonut({ statuses, layout = "samping" }: { statuses: AttendanceStatus[]; layout?: "samping" | "tumpuk" }) {
  const counts = Object.fromEntries(ORDER.map((k) => [k, 0])) as Record<AttendanceStatus, number>;
  for (const s of statuses) counts[s]++;
  const total = statuses.length;
  if (!total) return <p className="text-tinta-2">Belum ada catatan presensi.</p>;

  const pct = (n: number) => Math.round((n / total) * 100);
  const parts = ORDER.filter((k) => counts[k] > 0);
  const single = parts.length === 1;
  // Titik awal tiap irisan = jumlah panjang irisan sebelumnya
  const segments = parts.map((k, i) => ({
    k,
    len: (counts[k] / total) * C,
    start: parts.slice(0, i).reduce((sum, p) => sum + (counts[p] / total) * C, 0),
  }));

  return (
    <div className={layout === "tumpuk" ? "grid justify-items-center gap-5" : "flex flex-wrap items-center justify-center gap-x-12 gap-y-5 py-2"}>
      <figure className="relative size-40 shrink-0">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img" aria-label={`Hadir ${pct(counts.hadir)} persen dari ${total} pertemuan`}>
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--lembar-2)" strokeWidth="14" />
          {segments.map(({ k, len, start }) => {
            const dash = single ? len : Math.max(len - GAP, 0.5);
            return (
              <circle
                key={k}
                cx="50"
                cy="50"
                r={R}
                fill="none"
                stroke={`var(--grafik-${k})`}
                strokeWidth="14"
                strokeDasharray={`${dash} ${C - dash}`}
                strokeDashoffset={-start}
                className="transition-opacity duration-150 hover:opacity-80"
              >
                <title>{`${ATTENDANCE_LABEL[k]}: ${counts[k]} pertemuan (${pct(counts[k])}%)`}</title>
              </circle>
            );
          })}
        </svg>
        <figcaption className="absolute inset-0 grid place-content-center text-center leading-tight">
          <span className="angka font-display text-3xl font-extrabold text-tinta">{pct(counts.hadir)}%</span>
          <span className="text-xs text-tinta-2">hadir</span>
        </figcaption>
      </figure>

      <div className="grid w-fit gap-2">
        <p className="text-sm text-tinta-2">
          Dari <span className="angka font-semibold text-tinta">{total}</span> pertemuan
        </p>
        {/* Legenda selebar isinya saja, agar angka tetap dekat dengan labelnya */}
        <ul className="grid grid-cols-[auto_minmax(3.5rem,auto)_auto_auto] items-center gap-x-3 gap-y-1.5 text-sm">
          {ORDER.map((k) => (
            <li key={k} className="contents">
              <span aria-hidden className="size-3 rounded-[3px]" style={{ background: `var(--grafik-${k})` }} />
              <span className="text-tinta">{ATTENDANCE_LABEL[k]}</span>
              <span className="angka text-right font-semibold text-tinta">{counts[k]}</span>
              <span className="angka text-right text-tinta-2">{pct(counts[k])}%</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
