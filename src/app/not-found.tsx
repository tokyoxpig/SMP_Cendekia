import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Halaman tidak ditemukan" };

// Ditampilkan saat notFound() dipanggil, misalnya guru membuka ruang mapel yang
// bukan miliknya atau siswa membuka tugas kelas lain. Teks berbahasa Indonesia
// menggantikan halaman bawaan Next.js.
export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-[60dvh] max-w-md content-center gap-4 px-5 py-16 text-center">
      <p className="angka font-display text-5xl font-bold text-biru">404</p>
      <h1 className="font-display text-xl font-bold text-tinta">Halaman tidak ditemukan</h1>
      <p className="text-tinta-2">
        Halaman ini tidak ada atau kamu tidak memiliki akses ke dalamnya. Periksa kembali alamatnya, atau kembali ke beranda.
      </p>
      <div>
        <ButtonLink href="/">Kembali ke beranda</ButtonLink>
      </div>
    </main>
  );
}
