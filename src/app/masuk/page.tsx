import type { Metadata } from "next";
import Image from "next/image";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk" };

export default function MasukPage() {
  return (
    <main className="grid min-h-[100dvh] place-items-center px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-8 flex items-center gap-4">
          {/* Di mode gelap logo diberi alas putih karena tulisan melingkarnya berwarna navy */}
          <span className="shrink-0 rounded-[14px] dark:bg-white dark:p-1.5">
            <Image
              src="/brand/logo-full.png"
              alt="Logo SMP Islam Cendekia Darussalam"
              width={88}
              height={96}
              priority
              className="h-24 w-auto"
            />
          </span>
          <div className="grid leading-tight">
            <span className="font-display text-xl font-extrabold">LMS Cendekia</span>
            <span className="text-tinta-2">SMP Islam Cendekia Darussalam</span>
            <span className="text-sm text-tinta-2">Aceh</span>
          </div>
        </div>

        {/* Lembar buku tulis: garis-garis halus dan margin merah di kiri */}
        <section
          aria-labelledby="judul-masuk"
          className="relative overflow-hidden rounded-panel border border-garis bg-lembar py-7 pl-9 pr-6 sm:pl-12 sm:pr-8"
          style={{
            backgroundImage:
              "linear-gradient(to right, transparent 22px, color-mix(in oklab, var(--merah) 28%, transparent) 22px 23.5px, transparent 23.5px), repeating-linear-gradient(to bottom, transparent 0 31px, color-mix(in oklab, var(--garis) 70%, transparent) 31px 32px)",
          }}
        >
          <h1 id="judul-masuk" className="font-display text-2xl font-extrabold">
            Masuk
          </h1>
          <p className="mt-1 text-tinta-2">Gunakan username dan kata sandi dari sekolah.</p>
          <LoginForm />
        </section>

        <p className="mt-6 text-sm text-tinta-2">
          Lupa kata sandi atau belum punya akun? Hubungi Tata Usaha sekolah. Akun dibuat oleh admin, bukan daftar sendiri.
        </p>
      </div>
    </main>
  );
}
