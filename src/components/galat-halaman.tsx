"use client";

import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";

// Tampilan saat halaman gagal dimuat (mis. koneksi ke database terputus sesaat).
// Menggantikan halaman bawaan Next.js yang berbahasa Inggris dan hanya punya tombol Reload.
// Dipakai error.tsx per area (siswa, guru, admin) sehingga navigasi aplikasi tetap tampil
// dan pengguna tidak terjebak: bisa coba lagi, kembali ke beranda, atau pindah menu.
export function GalatHalaman({ error, retry, beranda = "/" }: { error: unknown; retry: () => void; beranda?: string }) {
  const [mencoba, setMencoba] = useState(false);
  const kode = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto grid min-h-[50dvh] max-w-md content-center gap-4 px-5 py-12 text-center">
      <h1 className="font-display text-xl font-bold text-tinta">Halaman belum bisa dimuat</h1>
      <p className="text-tinta-2">
        Koneksi ke server sedang terganggu atau terjadi kesalahan sesaat. Data yang sudah tersimpan tetap aman. Coba muat ulang
        halaman ini sebentar lagi.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button
          disabled={mencoba}
          onClick={() => {
            setMencoba(true);
            retry();
            setTimeout(() => setMencoba(false), 1500);
          }}
        >
          {mencoba ? "Memuat ulang..." : "Coba lagi"}
        </Button>
        <ButtonLink href={beranda} variant="kedua">
          Kembali ke beranda
        </ButtonLink>
      </div>
      {kode ? <p className="angka text-sm text-tinta-2">Kode kesalahan: {kode}</p> : null}
    </div>
  );
}
