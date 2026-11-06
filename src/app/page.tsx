import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { ArrowDown, MapPin, Phone, EnvelopeSimple } from "@phosphor-icons/react/dist/ssr";
import { ButtonLink } from "@/components/ui/button";
import { SEKOLAH } from "@/lib/sekolah";
import { BinderTabs, type TabBagian } from "@/components/landing/binder-tabs";
import {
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

const TAB: (TabBagian & { ringkas: string })[] = [
  { id: "materi", label: "Materi", warna: "var(--mapel-laut)", ringkas: "Berkas dan tautan dari guru, per minggu" },
  { id: "tugas", label: "Tugas", warna: "var(--mapel-senja)", ringkas: "Tenggat, revisi, dan penilaian" },
  { id: "kuis", label: "Kuis", warna: "var(--mapel-ungu)", ringkas: "Waktu dijaga server, soal bisa diimpor" },
  { id: "presensi", label: "Presensi", warna: "var(--mapel-langit)", ringkas: "Dicatat guru setiap pertemuan" },
  { id: "nilai", label: "Nilai", warna: "var(--mapel-bata)", ringkas: "Rekap tugas dan kuis tanpa bobot" },
  { id: "tahfiz", label: "Tahfiz", warna: "var(--mapel-daun)", ringkas: "Setoran dan murajaah hafalan" },
  { id: "laporan", label: "Laporan", warna: "var(--biru)", ringkas: "Ringkasan PDF untuk orang tua" },
];

function Bagian({
  id,
  judul,
  children,
  cuplikan,
  lebar = false,
}: {
  id: string;
  judul: ReactNode;
  children: ReactNode;
  cuplikan: ReactNode;
  lebar?: boolean;
}) {
  const warna = TAB.find((t) => t.id === id)!.warna;
  return (
    <section
      id={id}
      aria-labelledby={`judul-${id}`}
      className="bagian-lembar scroll-mt-16 lg:scroll-mt-8"
      style={{ "--tab": warna } as CSSProperties}
    >
      <div
        className={`grid gap-8 py-16 sm:py-20 lg:gap-14 lg:py-24 ${
          lebar ? "" : "lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start"
        }`}
      >
        <div className={lebar ? "max-w-[44rem]" : "lg:pt-2"}>
          <h2 id={`judul-${id}`} className="font-display text-[clamp(1.75rem,1.2rem+1.9vw,2.625rem)] font-extrabold leading-[1.1]">
            {judul}
          </h2>
          <div className="mt-4 grid max-w-[36rem] gap-3 text-[1.0625rem] leading-[1.7] text-tinta-2">{children}</div>
        </div>
        {cuplikan}
      </div>
    </section>
  );
}

function Logo({ className }: { className: string }) {
  return (
    <span className="shrink-0 rounded-[12px] dark:bg-white dark:p-1">
      <Image src="/brand/logo-full.png" alt="Logo SMP Islam Cendekia Darussalam" width={88} height={96} priority className={className} />
    </span>
  );
}

export default function Home() {
  const k = SEKOLAH.kontak;
  const kontak = [
    k.alamat ? { ikon: MapPin, teks: k.alamat } : null,
    k.telepon ? { ikon: Phone, teks: k.telepon, href: `tel:${k.telepon.replace(/[^\d+]/g, "")}` } : null,
    k.email ? { ikon: EnvelopeSimple, teks: k.email, href: `mailto:${k.email}` } : null,
  ].filter((x) => x !== null);

  return (
    <>
      <main className="min-h-[100dvh] bg-lembar-3 lg:px-8 lg:py-8">
        <div className="mx-auto flex max-w-[1400px] flex-col lg:flex-row">
          <div className="binder relative z-10 min-w-0 flex-1 bg-lembar shadow-[0_1px_2px_rgb(16_24_40/0.05),0_16px_40px_-12px_rgb(16_24_40/0.16)] lg:rounded-panel">
            <span aria-hidden className="binder-ring" />
            <span aria-hidden className="binder-margin" />

            <div className="binder-isi">
              <header className="flex items-center gap-3 pt-5 sm:pt-7">
                <Logo className="h-12 w-auto sm:h-14" />
                <div className="grid min-w-0 leading-tight">
                  <span className="font-display text-lg font-extrabold">LMS Cendekia</span>
                  <span className="truncate text-sm text-tinta-2">
                    {SEKOLAH.nama} · {SEKOLAH.wilayah}
                  </span>
                </div>
                <a href="#kontak" className="ml-auto hidden min-h-11 items-center px-2 text-sm font-medium text-biru underline-offset-4 hover:underline sm:inline-flex">
                  Hubungi sekolah
                </a>
                <ButtonLink href="/masuk" size="sm" className="ml-auto sm:ml-2">
                  Masuk
                </ButtonLink>
              </header>

              {/* Sampul: lembar bergaris dengan judul dan daftar isi */}
              <section aria-labelledby="judul-sampul" className="sampul grid gap-10 pb-16 pt-12 sm:pt-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16 lg:pb-24 lg:pt-20">
                <div className="lg:pt-6">
                  <h1 id="judul-sampul" className="font-display text-[clamp(2.375rem,1.3rem+4.2vw,4.75rem)] font-extrabold leading-[1.04]">
                    Belajar, setoran hafalan, dan rapor dalam <span className="stabilo stabilo-sapu">satu buku</span>.
                  </h1>
                  <p className="mt-6 max-w-[34rem] text-[1.125rem] leading-8 text-tinta-2">
                    LMS Cendekia adalah ruang belajar daring {SEKOLAH.nama}, {SEKOLAH.wilayah}. Guru membagikan materi, tugas, dan kuis.
                    Siswa mengerjakannya dari HP. Orang tua menerima laporan perkembangan anaknya.
                  </p>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <ButtonLink href="#materi" variant="kedua">
                      Buka isi buku <ArrowDown aria-hidden />
                    </ButtonLink>
                    <ButtonLink href="#kontak" variant="polos">
                      Hubungi sekolah
                    </ButtonLink>
                  </div>
                </div>

                <nav aria-labelledby="judul-isi" className="self-start rounded-panel border border-garis bg-lembar shadow-bayang">
                  <h2 id="judul-isi" className="border-b border-garis px-6 py-4 font-display text-xl font-extrabold">
                    Daftar isi
                  </h2>
                  <ol className="divide-y divide-garis">
                    {TAB.map((t) => (
                      <li key={t.id}>
                        <a
                          href={`#${t.id}`}
                          style={{ "--tab": t.warna } as CSSProperties}
                          className="group flex min-h-14 items-center gap-4 px-6 py-3 transition-colors hover:bg-lembar-2"
                        >
                          <span aria-hidden className="h-8 w-1.5 shrink-0 rounded-full bg-[var(--tab)]" />
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium">{t.label}</span>
                            <span className="block text-sm text-tinta-2">{t.ringkas}</span>
                          </span>
                          <ArrowDown aria-hidden className="size-4 shrink-0 text-tinta-2 transition-transform group-hover:translate-y-0.5" />
                        </a>
                      </li>
                    ))}
                  </ol>
                </nav>
              </section>

              <Bagian id="materi" judul="Materi tersusun per minggu." cuplikan={<CuplikanMateri />}>
                <p>Guru mengunggah berkas PDF, Word, PowerPoint, atau gambar, juga tautan video, ke minggu pelajaran yang sesuai.</p>
                <p>Siswa membukanya kapan saja, dari HP maupun laptop, tanpa menunggu dibagikan lewat grup.</p>
              </Bagian>

              <Bagian id="tugas" judul="Tugas dengan tenggat, revisi, dan nilai." cuplikan={<CuplikanTugas />}>
                <p>Siswa mengumpulkan berkas, tautan, atau teks, dan boleh mengganti jawaban selama tugas masih terbuka dan belum dinilai.</p>
                <p>Guru bisa mengembalikan tugas untuk revisi dengan catatan. Bila guru mengizinkan, kiriman setelah tenggat tetap diterima dengan label Terlambat.</p>
              </Bagian>

              <Bagian id="kuis" judul="Kuis yang waktunya dijaga server." cuplikan={<CuplikanKuis />}>
                <p>Sisa waktu dihitung di server, jadi tidak bertambah walau halaman dimuat ulang.</p>
                <p>Guru boleh mengetik soal satu per satu atau mengimpornya dari berkas, lalu memeriksa hasilnya sebelum kuis diterbitkan.</p>
              </Bagian>

              <Bagian id="presensi" judul="Kehadiran dicatat guru di kelas." cuplikan={<CuplikanPresensi />}>
                <p>Setiap pertemuan, guru menandai siswa Hadir, Sakit, Izin, atau Alpa. Siswa tidak mengisi presensinya sendiri.</p>
                <p>Rekapnya ikut masuk ke laporan untuk orang tua.</p>
              </Bagian>

              <Bagian id="nilai" lebar judul="Rekap nilai tanpa rumus bobot." cuplikan={<CuplikanNilai />}>
                <p>
                  Nilai tugas dan kuis terkumpul sendiri di buku nilai tiap mata pelajaran. Rata-ratanya rata-rata biasa dari yang sudah dinilai,
                  dan guru memilih kapan nilai ditampilkan ke siswa.
                </p>
              </Bagian>

              <Bagian id="tahfiz" judul="Hafalan Al-Qur'an ikut tercatat." cuplikan={<CuplikanTahfiz />}>
                <p>Ustadz tahfiz mencatat setiap setoran baru dan murajaah: surah, ayat, tanggal, dan predikat Mumtaz, Jayyid Jiddan, Jayyid, atau Maqbul.</p>
                <p>Catatan hafalan disimpan bersama nilai dan kehadiran, sehingga perkembangan akademik dan tahfiz terlihat berdampingan.</p>
              </Bagian>

              <Bagian
                id="laporan"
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

              <section id="kontak" aria-labelledby="judul-kontak" className="penutup scroll-mt-16 py-16 sm:py-20 lg:py-24">
                <h2 id="judul-kontak" className="max-w-[40rem] font-display text-[clamp(1.75rem,1.2rem+1.9vw,2.625rem)] font-extrabold leading-[1.1]">
                  Ingin mengenal {SEKOLAH.nama} lebih dekat?
                </h2>
                <p className="mt-4 max-w-[36rem] text-[1.0625rem] leading-[1.7] text-tinta-2">
                  Untuk informasi sekolah, pendaftaran, dan kunjungan, hubungi Tata Usaha {SEKOLAH.nama}.
                </p>
                {kontak.length ? (
                  <ul className="mt-6 grid gap-3">
                    {kontak.map((c) => (
                      <li key={c.teks} className="flex items-start gap-3">
                        <c.ikon aria-hidden className="mt-0.5 size-5 shrink-0 text-biru" />
                        {"href" in c && c.href ? (
                          <a href={c.href} className="font-medium text-biru underline-offset-4 hover:underline">{c.teks}</a>
                        ) : (
                          <span>{c.teks}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <p className="mt-8 text-tinta-2">
                  Sudah punya akun?{" "}
                  <a href="/masuk" className="font-medium text-biru underline underline-offset-4">Masuk ke LMS</a>
                </p>
              </section>

              <footer className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-t border-garis py-6 text-sm text-tinta-2">
                <span>LMS Cendekia · {SEKOLAH.nama}</span>
                <span>{SEKOLAH.wilayah}</span>
              </footer>
            </div>
          </div>

          <BinderTabs items={TAB} />
        </div>
      </main>
    </>
  );
}
