import type { CSSProperties, ReactNode } from "react";
import { SampulMotif, polaWarna } from "@/components/sampul";
import { FilePdf, FileDoc, LinkSimple, Timer, CheckCircle, ArrowBendUpLeft, UploadSimple } from "@phosphor-icons/react/dist/ssr";

// Cuplikan tampilan aplikasi untuk halaman awal. Semua nama dan angka adalah data contoh.

function Lembar({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <figure className={`min-w-0 ${className}`}>
      <div className="overflow-hidden rounded-panel border border-garis bg-lembar">{children}</div>
      {/* Cuplikan selalu duduk di atas panel warna mapel, jadi keterangannya putih */}
      <figcaption className="mt-3 text-[0.8125rem] font-medium text-white">Contoh tampilan, data ilustrasi</figcaption>
    </figure>
  );
}

function Kepala({ judul, sub }: { judul: string; sub: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-garis px-5 py-3.5">
      <span className="font-display font-bold">{judul}</span>
      <span className="text-sm text-tinta-2">{sub}</span>
    </div>
  );
}

export function CuplikanMateri() {
  const minggu = [
    { no: 2, judul: "Sel dan jaringan", isi: [{ ikon: FilePdf, nama: "sel-hewan-tumbuhan.pdf", ket: "1,4 MB" }] },
    {
      no: 3,
      judul: "Fotosintesis",
      baru: true,
      isi: [
        { ikon: FilePdf, nama: "fotosintesis.pdf", ket: "2,1 MB" },
        { ikon: FileDoc, nama: "lembar-kerja-3.docx", ket: "86 KB" },
        { ikon: LinkSimple, nama: "Video: reaksi terang dan gelap", ket: "Tautan" },
      ],
    },
  ];
  return (
    <Lembar>
      <Kepala judul="IPA · VIII-A" sub="Ustad Hendra Saputra" />
      <ol className="divide-y divide-garis">
        {minggu.map((m) => (
          <li key={m.no} className="px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="angka text-sm text-tinta-2">Minggu {m.no}</span>
              <span className="font-medium">{m.judul}</span>
              {m.baru ? <span className="stabilo text-[0.75rem] font-medium">Baru</span> : null}
            </div>
            <ul className="mt-2.5 grid gap-1.5">
              {m.isi.map((f) => (
                <li key={f.nama} className="flex items-center gap-3 rounded-kontrol bg-lembar-2 px-3 py-2 text-sm">
                  <f.ikon aria-hidden className="size-5 shrink-0 text-[var(--mapel-laut)]" />
                  <span className="min-w-0 flex-1 truncate">{f.nama}</span>
                  <span className="angka shrink-0 text-tinta-2">{f.ket}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </Lembar>
  );
}

export function CuplikanTugas() {
  const riwayat = [
    { ikon: UploadSimple, waktu: "Sen 19.42", teks: "Rizki mengirim laporan-praktikum.pdf" },
    { ikon: ArrowBendUpLeft, waktu: "Sel 08.10", teks: "Dikembalikan untuk revisi", catatan: "Laporan rapi, tambahkan gambar." },
    { ikon: UploadSimple, waktu: "Sel 20.05", teks: "Rizki mengirim ulang laporan-praktikum.pdf" },
    { ikon: CheckCircle, waktu: "Rab 09.30", teks: "Dinilai", nilai: "88" },
  ];
  return (
    <Lembar>
      <div className="border-b border-garis px-5 py-4">
        <p className="font-display text-lg font-bold">Laporan praktikum fotosintesis</p>
        <p className="mt-1 text-sm text-tinta-2">
          IPA · Tenggat <span className="stabilo font-medium">Rabu, 23.59</span>
        </p>
      </div>
      <ol className="px-5 py-2">
        {riwayat.map((r, i) => (
          <li key={i} className="grid grid-cols-[4.75rem_1.25rem_1fr] items-start gap-x-3 py-2.5 text-sm">
            <span className="angka pt-px text-tinta-2">{r.waktu}</span>
            <r.ikon aria-hidden className="size-5 text-[var(--mapel-senja)]" />
            <span>
              {r.teks}
              {r.nilai ? <span className="ml-2 font-display text-base font-bold">{r.nilai}</span> : null}
              {r.catatan ? <span className="mt-1 block rounded-kontrol bg-lembar-2 px-3 py-2 text-tinta-2">“{r.catatan}”</span> : null}
            </span>
          </li>
        ))}
      </ol>
    </Lembar>
  );
}

export function CuplikanKuis() {
  const opsi = ["Mitokondria", "Kloroplas", "Ribosom", "Nukleus"];
  return (
    <Lembar>
      <div className="flex items-center justify-between gap-4 border-b border-garis px-5 py-3.5 text-sm">
        <span className="text-tinta-2">Kuis Bab 3 · Soal 3 dari 10</span>
        <span className="angka inline-flex items-center gap-1.5 font-medium">
          <Timer aria-hidden className="size-[18px] text-[var(--mapel-ungu)]" /> sisa 12.40
        </span>
      </div>
      <div className="px-5 py-5">
        <p className="font-display text-xl font-bold">Organel tempat fotosintesis adalah ...</p>
        <ul className="mt-4 grid gap-2">
          {opsi.map((o, i) => {
            const pilih = i === 1;
            return (
              <li
                key={o}
                className={`flex min-h-11 items-center gap-3 rounded-kontrol border px-3.5 ${
                  pilih ? "border-[var(--mapel-ungu)] bg-[color-mix(in_oklab,var(--mapel-ungu)_8%,white)] font-medium" : "border-garis"
                }`}
              >
                <span
                  aria-hidden
                  className={`grid size-5 place-items-center rounded-full border-2 ${pilih ? "border-[var(--mapel-ungu)]" : "border-garis-kuat"}`}
                >
                  {pilih ? <span className="size-2.5 rounded-full bg-[var(--mapel-ungu)]" /> : null}
                </span>
                {String.fromCharCode(65 + i)}. {o}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="flex items-center gap-2 border-t border-garis bg-lembar-2 px-5 py-3 text-sm text-tinta-2">
        <CheckCircle aria-hidden className="size-[18px] text-sukses" />3 soal diimpor sebagai kuis draf dari bab3.docx
      </div>
    </Lembar>
  );
}

const STATUS = {
  H: { label: "Hadir", cls: "bg-sukses-muda text-sukses" },
  S: { label: "Sakit", cls: "bg-stabilo-muda text-stabilo-tinta" },
  I: { label: "Izin", cls: "bg-biru-muda text-biru" },
  A: { label: "Alpa", cls: "bg-merah-muda text-merah" },
} as const;

export function CuplikanPresensi() {
  const siswa: [string, keyof typeof STATUS][] = [
    ["Rizki Maulana", "H"],
    ["Cut Nyak Aisyah", "H"],
    ["Teuku Fadhil", "S"],
    ["Nurul Hidayah", "H"],
    ["Muhammad Iqbal", "I"],
  ];
  return (
    <Lembar>
      <Kepala judul="Pertemuan 6 · IPA VIII-A" sub="Senin, 07.30" />
      <ul className="divide-y divide-garis">
        {siswa.map(([nama, s]) => (
          <li key={nama} className="flex items-center justify-between gap-3 px-5 py-2.5">
            <span className="min-w-0 truncate">{nama}</span>
            <span className="flex shrink-0 gap-1" aria-label={`Status: ${STATUS[s].label}`}>
              {(Object.keys(STATUS) as (keyof typeof STATUS)[]).map((k) => (
                <span
                  key={k}
                  aria-hidden
                  className={`grid size-8 place-items-center rounded-kontrol text-[0.8125rem] font-medium ${
                    k === s ? STATUS[k].cls : "text-tinta-3"
                  }`}
                >
                  {k}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Lembar>
  );
}

export function CuplikanNilai() {
  const kolom = ["Tugas 1", "Tugas 2", "Kuis 1", "Kuis 2"];
  const baris: [string, (number | null)[]][] = [
    ["Rizki Maulana", [88, 92, 80, 90]],
    ["Cut Nyak Aisyah", [95, 90, 85, null]],
    ["Teuku Fadhil", [78, 84, 75, 82]],
    ["Nurul Hidayah", [90, 86, 95, 88]],
  ];
  const rata = (n: (number | null)[]) => {
    const v = n.filter((x): x is number => x !== null);
    return (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1).replace(".", ",");
  };
  return (
    <Lembar>
      <Kepala judul="Buku nilai · IPA VIII-A" sub="Semester ganjil" />
      {/* HP: daftar siswa dengan rata-rata, tanpa tabel yang harus digeser */}
      <ul className="angka divide-y divide-garis sm:hidden">
        {baris.map(([nama, n]) => (
          <li key={nama} className="flex items-center gap-3 px-4 py-3">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{nama}</span>
              <span className="block text-[0.8125rem] text-tinta-2">
                {n.map((x) => x ?? "–").join(" · ")}
              </span>
            </span>
            <span className="grid justify-items-end leading-tight">
              <span className="text-xl font-black">{rata(n)}</span>
              <span className="text-[0.75rem] text-tinta-2">rata-rata</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto sm:block">
        <table className="angka w-full min-w-[34rem] text-sm">
          <thead>
            <tr className="border-b border-garis text-tinta-2">
              <th scope="col" className="px-5 py-2.5 text-left font-medium">Siswa</th>
              {kolom.map((k) => (
                <th key={k} scope="col" className="px-3 py-2.5 text-right font-medium">{k}</th>
              ))}
              <th scope="col" className="px-5 py-2.5 text-right font-medium">Rata-rata</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-garis">
            {baris.map(([nama, n]) => (
              <tr key={nama}>
                <th scope="row" className="px-5 py-2.5 text-left font-normal">{nama}</th>
                {n.map((x, i) => (
                  <td key={i} className="px-3 py-2.5 text-right">
                    {x ?? <span className="text-tinta-2">Menunggu</span>}
                  </td>
                ))}
                <td className="px-5 py-2.5 text-right font-display font-bold">{rata(n)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Lembar>
  );
}

export function CuplikanTahfiz() {
  const setoran = [
    { tgl: "4 Nov", jenis: "Setoran baru", ayat: "Al-Mulk 1–15", predikat: "Jayyid Jiddan" },
    { tgl: "28 Okt", jenis: "Murajaah", ayat: "An-Naba' 1–40", predikat: "Mumtaz" },
    { tgl: "21 Okt", jenis: "Setoran baru", ayat: "Al-Qalam 1–20", predikat: "Jayyid" },
  ];
  return (
    <Lembar>
      <Kepala judul="Hafalan · Rizki Maulana" sub="VIII-A" />
      <table className="angka w-full text-sm">
        <thead>
          <tr className="border-b border-garis text-tinta-2">
            <th scope="col" className="px-3 py-2.5 text-left font-medium sm:px-5">Tanggal</th>
            <th scope="col" className="px-3 py-2.5 text-left font-medium">Surah dan ayat</th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium sm:px-5">Predikat</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-garis">
          {setoran.map((s) => (
            <tr key={s.tgl}>
              <td className="whitespace-nowrap px-3 py-3 text-tinta-2 sm:px-5">{s.tgl}</td>
              <td className="px-3 py-3">
                <span className="whitespace-nowrap font-medium">{s.ayat}</span>
                <span className="block text-[0.8125rem] text-tinta-2">{s.jenis}</span>
              </td>
              <td className="px-3 py-3 text-right font-medium sm:px-5 text-[color-mix(in_oklab,var(--mapel-daun)_75%,black)]">{s.predikat}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Lembar>
  );
}

// Halaman laporan PDF, mengikuti susunan PDF asli (kop, identitas, presensi, nilai, hafalan, catatan wali)
export function CuplikanLaporan({ logo }: { logo: ReactNode }) {
  return (
    <figure className="min-w-0">
      <div className="mx-auto aspect-[210/297] w-full max-w-[25rem] rounded-[4px] bg-white p-[7%] text-[0.6875rem] leading-snug text-tinta shadow-[0_2px_4px_rgb(16_24_40/0.06),0_18px_40px_-8px_rgb(16_24_40/0.22)]">
        <div className="flex items-center gap-3 border-b-2 border-biru pb-3">
          {logo}
          <div className="min-w-0">
            <p className="font-display text-[0.8125rem] font-bold">SMP Islam Cendekia Darussalam</p>
            <p className="text-tinta-2">Ringkasan Perkembangan Siswa · Semester Ganjil</p>
          </div>
        </div>
        <dl className="mt-3 grid grid-cols-[5.5rem_1fr] gap-y-0.5">
          <dt className="text-tinta-2">Nama siswa</dt><dd className="font-bold">Rizki Maulana</dd>
          <dt className="text-tinta-2">Kelas</dt><dd>VIII-A</dd>
          <dt className="text-tinta-2">Wali kelas</dt><dd>Ustad Hendra Saputra</dd>
        </dl>
        {[
          ["Presensi", [["IPA", "Hadir 15 · Sakit 1"], ["Matematika", "Hadir 16"]]],
          ["Tugas dan kuis", [["Laporan praktikum", "88"], ["Kuis Bab 3", "90"]]],
          ["Hafalan Al-Qur'an", [["Al-Mulk 1–15", "Jayyid Jiddan"], ["An-Naba' 1–40", "Mumtaz"]]],
        ].map(([judul, isi]) => (
          <div key={judul as string} className="mt-3.5">
            <p className="font-display font-bold text-biru">{judul as string}</p>
            <ul className="mt-1 divide-y divide-garis border-y border-garis">
              {(isi as string[][]).map(([a, b]) => (
                <li key={a} className="flex justify-between gap-2 py-1"><span>{a}</span><span className="angka">{b}</span></li>
              ))}
            </ul>
          </div>
        ))}
        <p className="mt-3.5 font-display font-bold text-biru">Catatan wali kelas</p>
        <p className="mt-1 text-tinta-2">Rizki rajin dan aktif bertanya. Pertahankan murajaah di rumah.</p>
      </div>
      <figcaption className="mt-4 text-center text-[0.8125rem] font-medium text-white">Contoh halaman laporan PDF, data ilustrasi</figcaption>
    </figure>
  );
}

// Tiga kartu mata pelajaran bertumpuk untuk sampul halaman awal di desktop.
// Bentuknya sama dengan kartu mapel di aplikasi (sampul warna bermotif, guru, kemajuan);
// isinya contoh. Saat disorot, tumpukan sedikit merenggang.
const KARTU: { kode: string; label: string; nama: string; guru: string; inisial: string; warna: string; selesai: number; total: number; posisi: string }[] = [
  {
    kode: "IPA",
    label: "IPA · VIII-A",
    nama: "Ilmu Pengetahuan Alam",
    guru: "Ustad Hendra Saputra",
    inisial: "HS",
    warna: "var(--mapel-daun)",
    selesai: 9,
    total: 13,
    posisi: "right-0 top-0 rotate-[7deg] group-hover:translate-x-3 group-hover:rotate-[9deg]",
  },
  {
    kode: "BARAB",
    label: "BARAB · VIII-A",
    nama: "Bahasa Arab",
    guru: "Ustazah Rahmi Fitria",
    inisial: "RF",
    warna: "var(--mapel-ungu)",
    selesai: 4,
    total: 6,
    posisi: "left-[24%] top-10 rotate-[1deg] group-hover:-translate-y-2",
  },
  {
    kode: "MTK",
    label: "MTK · VIII-A",
    nama: "Matematika",
    guru: "Ustazah Rahmi Fitria",
    inisial: "RF",
    warna: "var(--mapel-laut)",
    selesai: 7,
    total: 10,
    posisi: "left-0 top-28 -rotate-[6deg] group-hover:-translate-x-3 group-hover:-rotate-[8deg]",
  },
];

export function CuplikanKartuMapel() {
  return (
    <div role="img" aria-label="Contoh kartu mata pelajaran: Matematika, Bahasa Arab, dan Ilmu Pengetahuan Alam" className="group min-w-0">
      <div className="relative h-[31rem]">
        {KARTU.map((k) => {
          const persen = Math.round((k.selesai / k.total) * 100);
          return (
            <div
              key={k.kode}
              aria-hidden
              style={{ "--warna-mapel": k.warna } as CSSProperties}
              className={`absolute w-[19rem] overflow-hidden rounded-panel bg-lembar text-tinta shadow-[0_28px_56px_-24px_rgb(2_12_40/0.85)] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${k.posisi}`}
            >
              <div className="relative aspect-[16/8] bg-(--warna-mapel)">
                <SampulMotif kunci={`landing-${k.kode}`} pola={polaWarna(k.warna.match(/--mapel-(\w+)/)?.[1], k.kode)} />
                <span className="absolute bottom-3 left-3 rounded-[6px] bg-white px-2 py-0.5 text-[0.75rem] font-bold shadow-[0_1px_2px_rgb(0_0_0/0.15)]">
                  {k.label}
                </span>
              </div>
              <div className="grid gap-2 px-4 pb-4 pt-3.5">
                <span className="text-[1.0625rem] font-extrabold leading-snug">{k.nama}</span>
                <span className="flex items-center gap-2 text-[0.875rem] text-tinta-2">
                  <span className="grid size-6 place-items-center rounded-full bg-biru-muda text-[0.625rem] font-black text-biru">{k.inisial}</span>
                  {k.guru}
                </span>
                <span className="angka mt-2 text-[0.8125rem] text-tinta-2">
                  {k.selesai} dari {k.total} aktivitas selesai
                </span>
                <span className="h-1.5 overflow-hidden rounded-full bg-lembar-3">
                  <span className="block h-full rounded-full bg-sukses" style={{ width: `${persen}%` }} />
                </span>
                <span className="flex items-center justify-between">
                  <span className="angka text-[0.9375rem] font-bold">{persen}% selesai</span>
                  <span className="inline-flex min-h-9 items-center rounded-kontrol border border-biru px-3.5 text-[0.875rem] font-semibold text-biru">Buka mapel</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
