import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { TIME_ZONE, wibDay } from "@/lib/format";

// Komponen tanda tangan sistem "Kalender Sekolah":
// - KepalaTanggal: di HP blok navy dengan angka tanggal besar; di desktop lembar kalender sobek
//   (pita bulan, lubang gantungan, angka besar, tanggal Hijriah) di samping sapaan
// - StripHari: tujuh hari dengan titik tenggat berwarna mapel; hari ini ditandai kuning

const hari = new Intl.DateTimeFormat("id-ID", { weekday: "long", timeZone: TIME_ZONE });
const hariPendek = new Intl.DateTimeFormat("id-ID", { weekday: "short", timeZone: TIME_ZONE });
const angka = new Intl.DateTimeFormat("id-ID", { day: "numeric", timeZone: TIME_ZONE });
const hijriah = new Intl.DateTimeFormat("id-ID-u-ca-islamic-umalqura", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: TIME_ZONE,
});

export function formatHijriah(date: Date) {
  return hijriah.format(date);
}

// Tanggal (YYYY-MM-DD, WIB) untuk hari ini dan beberapa hari berikutnya
export function hariKeDepan(now: Date, jumlah = 7) {
  return Array.from({ length: jumlah }, (_, i) => {
    const d = new Date(now.getTime() + i * 24 * 3600_000);
    return { key: wibDay(d), date: d };
  });
}

const hariEn = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: TIME_ZONE });
const bulanTahun = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: TIME_ZONE });
const bulanSaja = new Intl.DateTimeFormat("id-ID", { month: "long", timeZone: TIME_ZONE });

// Warna angka seperti kalender dinding Indonesia: Minggu merah, Jumat hijau, hari lain navy
function warnaHari(date: Date) {
  const d = hariEn.format(date);
  return d === "Sun" ? "text-merah" : d === "Fri" ? "text-sukses" : "text-biru";
}

// Motif bintang delapan (khatam) dari dua persegi bersilang, tipis di latar navy
// Dipakai juga di halaman awal (id berbeda agar pola tidak bentrok bila tampil dua kali)
export function MotifBintang({ id = "motif-khatam", className }: { id?: string; className?: string }) {
  return (
    <svg
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 size-full text-white opacity-[0.08]",
        className ?? "[mask-image:linear-gradient(to_left,black_20%,transparent)]",
      )}
    >
      <defs>
        <pattern id={id} width="56" height="56" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="14" y="14" width="28" height="28" />
            <rect x="14" y="14" width="28" height="28" transform="rotate(45 28 28)" />
            <circle cx="28" cy="28" r="5" />
            <path d="M0 0 14 14M56 0 42 14M0 56 14 42M56 56 42 42" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

// Lembar kalender sobek: pita kuning berisi bulan, dua lubang gantungan, garis sobekan,
// angka tanggal besar, dan hari; dua lembar di belakangnya memberi kesan tumpukan.
// Ukuran mengikuti layar: kecil di HP, lebih besar di desktop, bentuknya sama.
export function LembarKalender({ now, tetapKecil = false }: { now: Date; tetapKecil?: boolean }) {
  // tetapKecil: ukuran HP dipakai juga di desktop (pita ringkas)
  const lg = (kelas: string) => (tetapKecil ? "" : kelas);
  return (
    <div className={cn("relative w-[6.75rem] shrink-0 -rotate-[3deg]", lg("lg:w-40"))}>
      <span aria-hidden className={cn("absolute inset-0 translate-x-1.5 translate-y-1 rotate-[4deg] rounded-[10px] bg-white/25", lg("lg:translate-x-2 lg:translate-y-1.5 lg:rounded-[12px]"))} />
      <span aria-hidden className={cn("absolute inset-0 translate-x-0.5 translate-y-0.5 rotate-[1.5deg] rounded-[10px] bg-white/55", lg("lg:translate-x-1 lg:translate-y-1 lg:rounded-[12px]"))} />
      <div className={cn("relative overflow-hidden rounded-[10px] bg-white text-center text-tinta shadow-[0_18px_40px_-16px_rgb(0_0_0/0.55)]", lg("lg:rounded-[12px]"))}>
        <div className={cn("relative bg-stabilo px-2 pb-1.5 pt-4", lg("lg:pb-2 lg:pt-5"))}>
          <span aria-hidden className={cn("absolute left-5 top-1.5 size-2 rounded-full bg-biru shadow-[inset_0_1px_2px_rgb(0_0_0/0.5)]", lg("lg:left-8 lg:size-2.5"))} />
          <span aria-hidden className={cn("absolute right-5 top-1.5 size-2 rounded-full bg-biru shadow-[inset_0_1px_2px_rgb(0_0_0/0.5)]", lg("lg:right-8 lg:size-2.5"))} />
          <span className={cn("text-[0.625rem] font-black uppercase tracking-[0.1em] text-stabilo-tinta", lg("lg:text-[0.75rem] lg:tracking-[0.12em]"))}>
            {bulanSaja.format(now)}
          </span>
        </div>
        <div aria-hidden className={cn("mx-2 border-t-2 border-dashed border-garis-kuat", lg("lg:mx-3"))} />
        <div className={cn("grid px-2 pb-2.5 pt-0.5", lg("lg:pb-3.5"))}>
          <span className={cn("angka text-[3.25rem] font-black leading-none tracking-[-0.05em]", lg("lg:text-[4.75rem]"), warnaHari(now))}>{angka.format(now)}</span>
          <span className={cn("text-[0.8125rem] font-extrabold leading-tight", lg("lg:text-base"))}>{hari.format(now)}</span>
        </div>
      </div>
    </div>
  );
}

// Blok tanggal beranda: satu susunan untuk HP dan desktop (desktop hanya lebih besar).
// Latar navy bermotif, lembar kalender di kiri, sapaan + bulan/Hijriah + keterangan di kanan.
export function KepalaTanggal({
  now,
  sapaan,
  keterangan,
  ringkas = false,
  children,
}: {
  now: Date;
  sapaan?: ReactNode;
  keterangan?: ReactNode;
  /** Pita pendek di desktop (beranda guru): lembar kecil dan sapaan lebih kecil agar pekerjaan langsung terlihat */
  ringkas?: boolean;
  children?: ReactNode;
}) {
  return (
    <section
      aria-label="Tanggal hari ini"
      className={cn(
        "relative -mx-4 -mt-5 overflow-hidden bg-biru px-4 pb-5 pt-5 text-white sm:-mx-6 sm:px-6 lg:mx-0 lg:mt-0 lg:rounded-panel lg:px-10",
        ringkas ? "lg:py-5" : "lg:pb-8 lg:pt-8",
      )}
    >
      <MotifBintang />
      <div className={cn("relative flex items-center gap-5", ringkas ? "lg:gap-7" : "lg:gap-10")}>
        <LembarKalender now={now} tetapKecil={ringkas} />
        <div className="grid min-w-0 gap-1.5 lg:gap-2">
          {sapaan ? (
            <p className={cn("text-[1.375rem] font-black leading-[1.1] tracking-[-0.02em]", ringkas ? "lg:text-[1.75rem]" : "lg:text-[2.25rem] xl:text-[2.5rem]")}>{sapaan}</p>
          ) : null}
          <p className="text-[0.875rem] text-(--emas-on-navy-2) lg:text-[1.0625rem]">
            <span className="hidden lg:inline">{bulanTahun.format(now)} · </span>
            <span className="whitespace-nowrap">{formatHijriah(now)}</span>
          </p>
          {keterangan ? <p className="text-[0.875rem] text-(--emas-on-navy-2) lg:text-[1.0625rem]">{keterangan}</p> : null}
        </div>
      </div>
      {children ? <div className="relative mt-5 lg:mt-7">{children}</div> : null}
    </section>
  );
}

export type HariStrip = {
  key: string; // YYYY-MM-DD
  date: Date;
  titik: string[]; // warna mapel tiap tenggat (maks. 3 ditampilkan)
  jumlah: number;
  href: string;
};

// Tujuh hari dalam satu baris. Hari ini bertanda kuning; hari terpilih berlatar kuning penuh.
export function StripHari({ days, todayKey, selectedKey }: { days: HariStrip[]; todayKey: string; selectedKey: string | null }) {
  return (
    <nav aria-label="Pilih hari">
      <ol className="grid grid-cols-7 gap-1 sm:gap-2">
        {days.map((d) => {
          const today = d.key === todayKey;
          const selected = d.key === selectedKey;
          const label = `${hari.format(d.date)} ${angka.format(d.date)}${today ? ", hari ini" : ""}: ${d.jumlah ? `${d.jumlah} tenggat` : "tidak ada tenggat"}`;
          return (
            <li key={d.key}>
              <Link
                href={d.href}
                scroll={false}
                aria-label={label}
                aria-current={selected ? "date" : undefined}
                className={cn(
                  "flex min-h-[4.5rem] flex-col items-center justify-center gap-1 rounded-kontrol py-2 transition-colors duration-150",
                  selected
                    ? "bg-stabilo text-stabilo-tinta"
                    : today
                      ? "bg-white/10 text-white ring-2 ring-inset ring-stabilo"
                      : "text-white hover:bg-white/10",
                )}
              >
                <span className={cn("text-[0.75rem] leading-none", selected ? "font-bold" : "text-(--emas-on-navy-2)")}>
                  {hariPendek.format(d.date).replace(".", "")}
                </span>
                <span className="angka text-xl font-black leading-none">{angka.format(d.date)}</span>
                <span aria-hidden className="flex h-1.5 gap-0.5">
                  {d.titik.slice(0, 3).map((c, i) => (
                    <span
                      key={i}
                      className={cn("size-1.5 rounded-full", selected && "ring-1 ring-stabilo-tinta/40")}
                      style={{ background: `var(--mapel-${c})` }}
                    />
                  ))}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

// Judul bagian kalimat biasa dengan tautan opsional di kanan
// Judul bagian bertingkat: 1 = fokus utama halaman, 2 = bagian biasa, 3 = kolom samping
export function JudulBagian({
  id,
  children,
  aksi,
  tingkat = 2,
}: {
  id?: string;
  children: ReactNode;
  aksi?: ReactNode;
  tingkat?: 1 | 2 | 3;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4", tingkat === 1 ? "mb-4" : "mb-3")}>
      <h2
        id={id}
        className={cn(
          "leading-snug text-tinta",
          tingkat === 1 && "text-[1.5rem] font-black tracking-[-0.02em] sm:text-[1.75rem]",
          tingkat === 2 && "text-[1.1875rem] font-extrabold tracking-[-0.01em]",
          tingkat === 3 && "text-[1.0625rem] font-extrabold",
        )}
      >
        {children}
      </h2>
      {aksi}
    </div>
  );
}

export function TautanSemua({ href, children = "Semua" }: { href: string; children?: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 shrink-0 items-center text-[0.9375rem] font-bold text-biru underline decoration-biru/30 underline-offset-4 hover:decoration-biru md:min-h-0">
      {children}
    </Link>
  );
}
