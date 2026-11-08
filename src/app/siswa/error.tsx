"use client";

import { GalatHalaman } from "@/components/galat-halaman";

// Halaman di area siswa gagal dimuat: navigasi tetap tampil, pengguna bisa coba lagi
export default function Galat({ error, retry }: { error: unknown; retry: () => void }) {
  return <GalatHalaman error={error} retry={retry} beranda="/siswa" />;
}
