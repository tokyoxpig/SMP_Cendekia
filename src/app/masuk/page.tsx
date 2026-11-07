import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { MotifBintang } from "@/components/kalender/kalender";
import { SEKOLAH } from "@/lib/sekolah";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk" };

// Halaman masuk dengan dunia yang sama seperti halaman awal dan beranda:
// blok navy bermotif bintang berisi identitas sekolah, lalu kartu putih berisi formulir.
// HP: blok navy selebar layar, kartu menumpang di tepi bawahnya. Desktop: satu kolom di tengah.
export default function MasukPage() {
  return (
    <main className="min-h-[100dvh] bg-kertas">
      <div className="relative overflow-hidden bg-biru pb-20 text-white sm:pb-24">
        <MotifBintang id="motif-masuk" className="[mask-image:linear-gradient(to_bottom,black,transparent_90%)]" />
        <div className="relative mx-auto w-full max-w-[440px] px-4 pt-6 sm:pt-10">
          <Link
            href="/"
            className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-kontrol px-2 text-[0.9375rem] font-semibold text-(--emas-on-navy-2) transition-colors duration-150 hover:text-white"
          >
            <ArrowLeft aria-hidden className="size-4" /> Halaman awal
          </Link>
          <div className="mt-6 flex items-center gap-4">
            <span className="grid size-[4.5rem] shrink-0 place-items-center rounded-[16px] bg-white p-2">
              <Image src="/brand/logo-full.png" alt="Logo SMP Islam Cendekia Darussalam" width={88} height={96} priority className="h-full w-auto" />
            </span>
            <div className="grid leading-tight">
              <span className="text-[1.375rem] font-black tracking-[-0.02em]">LMS Cendekia</span>
              <span className="mt-0.5 text-(--emas-on-navy-2)">{SEKOLAH.nama}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="relative mx-auto -mt-12 w-full max-w-[440px] px-4 pb-10 sm:-mt-14">
        <section
          aria-labelledby="judul-masuk"
          className="rounded-panel bg-lembar px-5 py-7 shadow-[0_24px_48px_-28px_rgb(2_12_40/0.55)] sm:px-8"
        >
          <h1 id="judul-masuk" className="text-[1.75rem] font-black tracking-[-0.02em] text-tinta">
            Masuk
          </h1>
          <p className="mt-1 text-tinta-2">Gunakan username dan kata sandi dari sekolah.</p>
          <LoginForm />
        </section>

        <p className="mt-6 text-[0.9375rem] leading-relaxed text-tinta-2">
          Lupa kata sandi atau belum punya akun? Hubungi Tata Usaha sekolah. Akun dibuat oleh admin, bukan daftar sendiri.
        </p>
      </div>
    </main>
  );
}
