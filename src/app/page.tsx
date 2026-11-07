import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUpRight,
  BookBookmark,
  BookOpenText,
  CalendarCheck,
  ChartBar,
  ClipboardText,
  EnvelopeSimple,
  Exam,
  FilePdf,
  Globe,
  InstagramLogo,
  MapPin,
  Phone,
  WhatsappLogo,
  YoutubeLogo,
} from "@phosphor-icons/react/dist/ssr";
import type { Icon } from "@phosphor-icons/react";
import { SEKOLAH } from "@/lib/sekolah";
import { Brand } from "@/components/shell/app-shell";
import { Motif } from "@/components/course-card";
import { MotifBintang } from "@/components/kalender/kalender";
import { KepalaLanding, type TabBagian } from "@/components/landing/kepala-landing";
import {
  CuplikanKartuMapel,
  CuplikanKuis,
  CuplikanLaporan,
  CuplikanMateri,
  CuplikanNilai,
  CuplikanPresensi,
  CuplikanTahfiz,
  CuplikanTugas,
} from "@/components/landing/cuplikan";

export const metadata: Metadata = {
  title: { absolute: "LMS Cendekia · SMP Islam Cendekia Darussalam" },
  description:
    "Ruang belajar daring SMP Islam Cendekia Darussalam, Aceh: materi, tugas, kuis, presensi, nilai, hafalan Al-Qur'an, dan laporan perkembangan untuk orang tua.",
};

type Pola = "segitiga" | "lingkaran" | "garis" | "kotak";

// Tiap bagian memakai warna dan motif seperti sampul kartu mapel di dalam aplikasi
const TAB: (TabBagian & { ringkas: string; ikon: Icon; pola: Pola })[] = [
  { id: "materi", label: "Materi", warna: "var(--mapel-laut)", ringkas: "Berkas dan tautan dari guru, per minggu", ikon: BookOpenText, pola: "segitiga" },
  { id: "tugas", label: "Tugas", warna: "var(--mapel-senja)", ringkas: "Tenggat, revisi, dan penilaian", ikon: ClipboardText, pola: "lingkaran" },
  { id: "kuis", label: "Kuis", warna: "var(--mapel-ungu)", ringkas: "Waktu dijaga server, soal bisa diimpor", ikon: Exam, pola: "kotak" },
  { id: "presensi", label: "Presensi", warna: "var(--mapel-langit)", ringkas: "Dicatat guru setiap pertemuan", ikon: CalendarCheck, pola: "garis" },
  { id: "nilai", label: "Nilai", warna: "var(--mapel-bata)", ringkas: "Rekap nilai tugas dan kuis", ikon: ChartBar, pola: "segitiga" },
  { id: "tahfiz", label: "Tahfiz", warna: "var(--mapel-daun)", ringkas: "Setoran dan murajaah hafalan", ikon: BookBookmark, pola: "kotak" },
  { id: "laporan", label: "Laporan", warna: "var(--biru)", ringkas: "Ringkasan PDF untuk orang tua", ikon: FilePdf, pola: "garis" },
];

const CONTAINER = "mx-auto w-full max-w-[90rem] px-4 sm:px-6 lg:px-10";

// Satu bagian fitur.
// HP: judul dan teks, lalu cuplikan di atas pita warna mapel selebar layar.
// Desktop: teks selalu di kiri dan menempel saat digulir, cuplikan selalu di kanan pada panel
// warna bermotif; urutan yang tetap membuat mata cukup menyusuri satu garis kiri.
function Bagian({
  id,
  judul,
  children,
  cuplikan,
  urutan,
}: {
  id: string;
  judul: ReactNode;
  children: ReactNode;
  cuplikan: ReactNode;
  urutan: number;
}) {
  const tab = TAB.find((t) => t.id === id)!;
  const Ikon = tab.ikon;
  return (
    <section
      id={id}
      aria-labelledby={`judul-${id}`}
      className={`scroll-mt-28 lg:scroll-mt-16 ${urutan % 2 === 1 ? "bg-lembar" : "bg-kertas"}`}
      style={{ "--warna-mapel": tab.warna } as CSSProperties}
    >
      <div className={`${CONTAINER} grid grid-cols-1 gap-7 pt-12 sm:pt-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-16 lg:py-20`}>
        <div className="min-w-0 lg:sticky lg:top-28 lg:pt-6">
          <h2
            id={`judul-${id}`}
            className="flex items-start gap-3 text-[clamp(1.625rem,1.15rem+1.9vw,2.75rem)] font-black leading-[1.08] tracking-[-0.025em] text-tinta lg:gap-4"
          >
            <span aria-hidden className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-kontrol bg-(--warna-mapel) text-white lg:mt-1 lg:size-12">
              <Ikon weight="fill" className="size-5 lg:size-6" />
            </span>
            <span className="min-w-0 text-balance">{judul}</span>
          </h2>
          <div className="mt-4 grid max-w-[36rem] gap-3 text-[1.0625rem] leading-[1.7] text-tinta-2 lg:mt-5 lg:pl-16 lg:text-[1.125rem]">{children}</div>
        </div>
        <div className="relative -mx-4 overflow-hidden bg-(--warna-mapel) px-4 pb-4 pt-5 sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-panel lg:p-12">
          <Motif id={`motif-landing-${id}`} kind={tab.pola} />
          <div className="relative">{cuplikan}</div>
        </div>
      </div>
    </section>
  );
}

function Logo({ className }: { className: string }) {
  return <Image src="/brand/logo-full.png" alt="Logo SMP Islam Cendekia Darussalam" width={88} height={96} className={className} />;
}

export default function Home() {
  const k = SEKOLAH.kontak;
  // Data dari situs resmi sekolah (src/lib/sekolah.ts); kolom kosong tidak ditampilkan
  const kontak: { ikon: Icon; label: string; teks: string; href?: string; luar?: boolean }[] = [
    k.alamat ? { ikon: MapPin, label: "Alamat", teks: k.alamat } : null,
    k.telepon
      ? k.whatsapp
        ? { ikon: WhatsappLogo, label: "Telepon dan WhatsApp", teks: k.telepon, href: `https://wa.me/${k.whatsapp}`, luar: true }
        : { ikon: Phone, label: "Telepon", teks: k.telepon, href: `tel:${k.telepon.replace(/[^\d+]/g, "")}` }
      : null,
    k.email ? { ikon: EnvelopeSimple, label: "Email", teks: k.email, href: `mailto:${k.email}` } : null,
    { ikon: Globe, label: "Situs sekolah", teks: SEKOLAH.situs.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, ""), href: SEKOLAH.situs, luar: true },
  ].filter((x) => x !== null);

  return (
    <div className="min-h-[100dvh] bg-kertas">
      <KepalaLanding items={TAB.map(({ id, label, warna }) => ({ id, label, warna }))} brand={<Brand onDark />} />

      <main>
        {/* Sampul: menyambung dengan kepala navy, bermotif bintang seperti kepala tanggal di beranda */}
        <section aria-labelledby="judul-sampul" className="relative overflow-hidden bg-biru text-white">
          <MotifBintang id="motif-landing-sampul" className="[mask-image:linear-gradient(to_bottom,black,transparent_85%)] lg:[mask-image:linear-gradient(to_left,black_25%,transparent_80%)]" />
          <div className={`${CONTAINER} relative grid grid-cols-1 gap-12 pb-12 pt-8 sm:pb-16 sm:pt-12 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:items-center lg:gap-16 lg:pb-24 lg:pt-20`}>
            <div className="min-w-0">
              <div className="flex items-center gap-3 lg:hidden">
                <span className="grid size-14 shrink-0 place-items-center rounded-[14px] bg-white p-1.5 lg:size-16">
                  <Logo className="h-full w-auto" />
                </span>
                <p className="text-[0.9375rem] font-semibold leading-snug text-(--emas-on-navy-2)">
                  {SEKOLAH.nama}
                  <span className="block font-normal">{SEKOLAH.wilayah}</span>
                </p>
              </div>
              <h1
                id="judul-sampul"
                className="mt-7 text-balance text-[clamp(2.25rem,1.35rem+3.8vw,4.75rem)] font-black leading-[1.02] tracking-[-0.03em] lg:mt-0"
              >
                Belajar, setoran hafalan, dan laporan ke orang tua dalam <span className="stabilo stabilo-sapu">satu tempat</span>.
              </h1>
              <p className="mt-5 max-w-[34rem] text-[1.0625rem] leading-[1.7] text-(--emas-on-navy-2) sm:text-[1.125rem]">
                LMS Cendekia adalah ruang belajar daring {SEKOLAH.nama}. Guru membagikan materi, tugas, dan kuis. Siswa mengerjakannya dari HP.
                Orang tua menerima laporan perkembangan anaknya.
              </p>
              <div className="mt-8 grid gap-3 sm:flex sm:flex-wrap">
                <Link
                  href="/masuk"
                  className="inline-flex min-h-12 items-center justify-center rounded-kontrol bg-stabilo px-6 text-base font-bold text-stabilo-tinta transition-colors duration-150 hover:bg-(--emas-kuning-tekan)"
                >
                  Masuk ke LMS
                </Link>
                <a
                  href="#materi"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-kontrol border border-white/35 px-6 text-base font-semibold text-white transition-colors duration-150 hover:bg-white/10"
                >
                  Lihat isinya <ArrowDown aria-hidden className="size-4" />
                </a>
              </div>
              <p className="mt-4 text-[0.875rem] text-(--emas-on-navy-2)">Akun dibuat oleh admin sekolah. Belum punya akun? Hubungi Tata Usaha.</p>
            </div>

            {/* Desktop: kartu mapel bertumpuk di samping judul; menu bagian sudah ada di kepala halaman */}
            <div className="hidden lg:block">
              <CuplikanKartuMapel />
            </div>
          </div>
        </section>

        <Bagian id="materi" urutan={0} judul="Materi tersusun per minggu." cuplikan={<CuplikanMateri />}>
          <p>Guru mengunggah berkas PDF, Word, PowerPoint, atau gambar, juga tautan video, ke minggu pelajaran yang sesuai.</p>
          <p>Siswa membukanya kapan saja, dari HP maupun laptop, tanpa menunggu dibagikan lewat grup.</p>
        </Bagian>

        <Bagian id="tugas" urutan={1} judul="Tugas dengan tenggat, revisi, dan nilai." cuplikan={<CuplikanTugas />}>
          <p>Siswa mengumpulkan berkas, tautan, atau teks, dan boleh mengganti jawaban selama tugas masih terbuka dan belum dinilai.</p>
          <p>Guru bisa mengembalikan tugas untuk revisi dengan catatan. Bila guru mengizinkan, kiriman setelah tenggat tetap diterima dengan label Terlambat.</p>
        </Bagian>

        <Bagian id="kuis" urutan={2} judul="Kuis yang waktunya dijaga server." cuplikan={<CuplikanKuis />}>
          <p>Sisa waktu dihitung di server, jadi tidak bertambah walau halaman dimuat ulang.</p>
          <p>Guru boleh mengetik soal satu per satu atau mengimpornya dari berkas, lalu memeriksa hasilnya sebelum kuis diterbitkan.</p>
        </Bagian>

        <Bagian id="presensi" urutan={3} judul="Kehadiran dicatat guru di kelas." cuplikan={<CuplikanPresensi />}>
          <p>Setiap pertemuan, guru menandai siswa Hadir, Sakit, Izin, atau Alpa. Siswa tidak mengisi presensinya sendiri.</p>
          <p>Rekapnya ikut masuk ke laporan untuk orang tua.</p>
        </Bagian>

        <Bagian id="nilai" urutan={4} judul="Rekap nilai tugas dan kuis." cuplikan={<CuplikanNilai />}>
          <p>
            Nilai tugas dan kuis terkumpul sendiri di buku nilai tiap mata pelajaran, lengkap dengan rata-ratanya. Guru memilih kapan nilai
            ditampilkan ke siswa.
          </p>
        </Bagian>

        <Bagian id="tahfiz" urutan={5} judul="Hafalan Al-Qur'an ikut tercatat." cuplikan={<CuplikanTahfiz />}>
          <p>Ustadz tahfiz mencatat setiap setoran baru dan murajaah: surah, ayat, tanggal, dan predikat Mumtaz, Jayyid Jiddan, Jayyid, atau Maqbul.</p>
          <p>Catatan hafalan disimpan bersama nilai dan kehadiran, sehingga perkembangan akademik dan tahfiz terlihat berdampingan.</p>
        </Bagian>

        <Bagian
          id="laporan"
          urutan={6}
          judul={
            <>
              Orang tua menerima laporan, <span className="stabilo">tanpa perlu akun</span>.
            </>
          }
          cuplikan={<CuplikanLaporan logo={<Logo className="h-10 w-auto" />} />}
        >
          <p>Wali kelas atau admin membuat ringkasan perkembangan dalam bentuk PDF, untuk satu siswa atau satu kelas sekaligus.</p>
          <p>Isinya presensi, nilai tugas dan kuis, hafalan Al-Qur&apos;an, serta catatan wali kelas, lalu dikirim ke orang tua.</p>
        </Bagian>

        {/* Penutup: panel navy yang sama dengan sampul, selebar layar di HP.
            Kiri: ajakan dan tombol; kanan: kontak resmi sekolah. */}
        <section id="kontak" aria-labelledby="judul-kontak" className="scroll-mt-28 bg-kertas lg:scroll-mt-16 lg:py-20">
          <div className="mx-auto w-full max-w-[90rem] lg:px-10">
            <div className="relative overflow-hidden bg-biru px-4 py-12 text-white sm:px-6 sm:py-16 lg:rounded-panel lg:px-14 lg:py-16">
              <MotifBintang id="motif-landing-penutup" />
              <div className="relative grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16">
                <div className="min-w-0">
                  <h2 id="judul-kontak" className="max-w-[40rem] text-balance text-[clamp(1.625rem,1.15rem+1.9vw,2.625rem)] font-black leading-[1.1] tracking-[-0.025em]">
                    Ingin mengenal {SEKOLAH.nama} lebih dekat?
                  </h2>
                  <p className="mt-4 max-w-[36rem] text-[1.0625rem] leading-[1.7] text-(--emas-on-navy-2)">
                    Untuk informasi sekolah, pendaftaran, dan kunjungan, hubungi Tata Usaha. Info penerimaan siswa baru ada di situs sekolah.
                  </p>
                  <div className="mt-8 grid gap-3 sm:flex sm:flex-wrap">
                    <a
                      href={SEKOLAH.ppdb}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-kontrol bg-stabilo px-6 text-base font-bold text-stabilo-tinta transition-colors duration-150 hover:bg-(--emas-kuning-tekan)"
                    >
                      Info pendaftaran (PPDB) <ArrowUpRight aria-hidden className="size-4" />
                    </a>
                    <Link
                      href="/masuk"
                      className="inline-flex min-h-12 items-center justify-center rounded-kontrol border border-white/35 px-6 text-base font-semibold text-white transition-colors duration-150 hover:bg-white/10"
                    >
                      Sudah punya akun? Masuk
                    </Link>
                  </div>
                </div>

                <div className="min-w-0">
                  <h3 className="text-[1.0625rem] font-extrabold">Kontak sekolah</h3>
                  <dl className="mt-3 divide-y divide-white/15 border-y border-white/15">
                    {kontak.map((c) => (
                      <div key={c.label} className="flex items-start gap-3.5 py-3.5">
                        <c.ikon aria-hidden weight="fill" className="mt-0.5 size-5 shrink-0 text-stabilo" />
                        <div className="min-w-0">
                          <dt className="text-[0.8125rem] text-(--emas-on-navy-2)">{c.label}</dt>
                          <dd className="font-semibold leading-snug [overflow-wrap:anywhere]">
                            {c.href ? (
                              <a
                                href={c.href}
                                {...(c.luar ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                                className="underline decoration-white/35 underline-offset-4 hover:decoration-white"
                              >
                                {/* Alamat email boleh patah sebelum "@" agar tidak terpotong di tengah kata pada HP */}
                                {c.teks.includes("@") ? (
                                  <>
                                    {c.teks.split("@")[0]}
                                    <wbr />@{c.teks.split("@")[1]}
                                  </>
                                ) : (
                                  c.teks
                                )}
                              </a>
                            ) : (
                              c.teks
                            )}
                          </dd>
                        </div>
                      </div>
                    ))}
                  </dl>
                  {SEKOLAH.sosial.length ? (
                    <ul className="mt-4 flex flex-wrap gap-2" aria-label="Media sosial sekolah">
                      {SEKOLAH.sosial.map((m) => {
                        const Ikon = m.nama === "Instagram" ? InstagramLogo : YoutubeLogo;
                        return (
                          <li key={m.nama}>
                            <a
                              href={m.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/10 px-4 text-[0.875rem] font-semibold text-white transition-colors duration-150 hover:bg-white/20"
                            >
                              <Ikon aria-hidden weight="fill" className="size-[1.125rem]" /> {m.nama}
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className={`${CONTAINER} flex flex-wrap justify-between gap-x-6 gap-y-1 py-6 text-[0.875rem] text-tinta-2`}>
        <span>LMS Cendekia · {SEKOLAH.nama}</span>
        <span>{SEKOLAH.slogan}</span>
      </footer>
    </div>
  );
}
