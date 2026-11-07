import type { ReactElement } from "react";

// Motif sampul kelas: pola geometris yang dibangkitkan dari satu kunci (mis. id kelas-mapel).
// Tiap sel pola diberi terang/gelap acak-tetap di atas warna mapel, sehingga sampul bertekstur
// seperti sampul kursus LMS pada umumnya, tetapi selalu sama untuk kelas yang sama.
// Murni SVG tanpa state, aman dipakai di komponen server.

export const JENIS_POLA = ["oktagon", "mosaik", "bersarang", "segitiga", "heksagon", "ketupat", "ombak", "cincin"] as const;
export type JenisPola = (typeof JENIS_POLA)[number];

function hash(teks: string) {
  let h = 2166136261;
  for (const ch of teks) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h >>> 0;
}

// PRNG kecil (mulberry32): urutan angka yang sama untuk kunci yang sama
function acak(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function polaDari(kunci: string): JenisPola {
  return JENIS_POLA[hash(kunci) % JENIS_POLA.length];
}

// Satu warna mapel satu jenis pola, agar mapel berbeda di satu halaman tidak berpola sama.
// Kelas berbeda dari mapel yang sama tetap beda sebaran terang-gelapnya (dari kunci).
const POLA_WARNA: Record<string, JenisPola> = {
  daun: "ketupat",
  laut: "heksagon",
  senja: "bersarang",
  bata: "segitiga",
  ungu: "oktagon",
  zaitun: "mosaik",
  langit: "ombak",
  tanah: "cincin",
};
export function polaWarna(warna: string | undefined, cadangan: string): JenisPola {
  return (warna && POLA_WARNA[warna]) || polaDari(cadangan);
}

type Isi = { fill: string; fillOpacity: number };

export function SampulMotif({
  kunci,
  pola,
  lebar = 480,
  tinggi = 320,
  kuat = 1,
  className = "absolute inset-0 size-full",
}: {
  /** Penentu pola dan sebaran terang-gelap; kunci sama = sampul sama */
  kunci: string;
  pola?: JenisPola;
  /** Ukuran bidang gambar (satuan SVG); ukuran sel tetap, jadi bidang lebar berisi lebih banyak sel */
  lebar?: number;
  tinggi?: number;
  /** Pengali kekuatan motif (mis. 0.7 di kepala halaman agar teks putih tetap terbaca) */
  kuat?: number;
  className?: string;
}) {
  const jenis = pola ?? polaDari(kunci);
  const r = acak(hash(`${kunci}:${jenis}`));
  // Sel terang (putih) atau gelap (hitam) dengan opasitas 0,03-0,20
  const isi = (): Isi => {
    const terang = r() > 0.45;
    return { fill: terang ? "#fff" : "#000", fillOpacity: (0.03 + r() * (terang ? 0.17 : 0.13)) * kuat };
  };
  const el: ReactElement[] = [];
  const W = lebar;
  const H = tinggi;

  if (jenis === "oktagon") {
    const s = 64;
    const c = s * 0.29;
    const d = `M${c},0 L${s - c},0 L${s},${c} L${s},${s - c} L${s - c},${s} L${c},${s} L0,${s - c} L0,${c} Z`;
    for (let y = 0; y < H; y += s)
      for (let x = 0; x < W; x += s) {
        const f = isi();
        el.push(<path key={`${x}-${y}`} d={d} transform={`translate(${x} ${y})`} {...f} stroke="#000" strokeOpacity={0.05 * kuat} />);
      }
  } else if (jenis === "mosaik") {
    const s = 56;
    for (let y = 0; y < H; y += s)
      for (let x = 0; x < W; x += s) el.push(<rect key={`${x}-${y}`} x={x} y={y} width={s} height={s} {...isi()} />);
  } else if (jenis === "bersarang") {
    const s = 60;
    for (let y = 0; y < H; y += s)
      for (let x = 0; x < W; x += s) {
        const a = isi();
        const b = isi();
        el.push(
          <g key={`${x}-${y}`}>
            <rect x={x + 6} y={y + 6} width={s - 12} height={s - 12} fill="none" stroke={a.fill} strokeOpacity={a.fillOpacity * 1.4} strokeWidth={7} />
            <rect x={x + 21} y={y + 21} width={s - 42} height={s - 42} {...b} />
          </g>,
        );
      }
  } else if (jenis === "segitiga") {
    const s = 72;
    const h = s * 0.866;
    for (let row = 0, y = 0; y < H; row++, y += h)
      for (let col = -1, x = -s / 2; x < W + s; col++, x += s / 2) {
        const atas = (row + col) % 2 === 0;
        const d = atas ? `M${x},${y + h} L${x + s / 2},${y} L${x + s},${y + h} Z` : `M${x},${y} L${x + s},${y} L${x + s / 2},${y + h} Z`;
        el.push(<path key={`${row}-${col}`} d={d} {...isi()} stroke="#fff" strokeOpacity={0.04 * kuat} />);
      }
  } else if (jenis === "heksagon") {
    const s = 34; // jari-jari
    const w = Math.sqrt(3) * s;
    const titik = (cx: number, cy: number) =>
      Array.from({ length: 6 }, (_, i) => {
        const t = (Math.PI / 3) * i + Math.PI / 6;
        return `${(cx + s * Math.cos(t)).toFixed(1)},${(cy + s * Math.sin(t)).toFixed(1)}`;
      }).join(" ");
    for (let row = 0, cy = 0; cy < H + s; row++, cy += s * 1.5)
      for (let cx = row % 2 ? w / 2 : 0; cx < W + w; cx += w)
        el.push(<polygon key={`${row}-${cx}`} points={titik(cx, cy)} {...isi()} stroke="#000" strokeOpacity={0.06 * kuat} strokeWidth={2} />);
  } else if (jenis === "ketupat") {
    const w = 64;
    const h = 44;
    for (let row = 0, y = -h / 2; y < H + h; row++, y += h / 2)
      for (let x = row % 2 ? 0 : -w / 2; x < W + w; x += w)
        el.push(<path key={`${row}-${x}`} d={`M${x + w / 2},${y} L${x + w},${y + h / 2} L${x + w / 2},${y + h} L${x},${y + h / 2} Z`} {...isi()} />);
  } else if (jenis === "ombak") {
    const jarak = 26;
    for (let i = 0, y = -jarak; y < H + jarak * 2; i++, y += jarak) {
      const f = isi();
      const amp = 16;
      const p = 120;
      let d = `M-${p},${y}`;
      for (let x = -p; x < W + p; x += p) d += ` Q${x + p / 4},${y - amp} ${x + p / 2},${y} T${x + p},${y}`;
      el.push(<path key={i} d={d} fill="none" stroke={f.fill} strokeOpacity={f.fillOpacity * 1.6} strokeWidth={14} />);
    }
  } else {
    // cincin: lingkaran bertumpuk yang saling memotong
    const s = 52;
    for (let y = 0; y < H + s; y += s)
      for (let x = 0; x < W + s; x += s) {
        const f = isi();
        el.push(<circle key={`${x}-${y}`} cx={x} cy={y} r={s * 0.62} fill="none" stroke={f.fill} strokeOpacity={f.fillOpacity * 1.5} strokeWidth={8} />);
      }
  }

  return (
    <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className={className}>
      {el}
    </svg>
  );
}
