import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/dal";
import { BackLink, PageHeader, Sheet } from "@/components/ui/misc";
import { DownloadSimple, FileCsv } from "@phosphor-icons/react/dist/ssr";
import { buttonClass } from "@/components/ui/button";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Impor siswa" };

const EXAMPLE = `nama,username,nis,jenis_kelamin,kelas
Rizki Maulana,rizki.maulana,0091234561,L,VIII-A
Cut Nyak Aisyah,cut.aisyah,0091234562,P,VIII-A`;

export default async function ImportPage() {
  await requireRole("admin");
  return (
    <>
      <PageHeader
        back={<BackLink href="/admin/pengguna">Pengguna</BackLink>}
        title="Impor siswa dari CSV"
        description="Buat banyak akun siswa sekaligus dari berkas Excel yang disimpan sebagai CSV."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Sheet className="p-5 sm:p-6">
          <ImportForm example={EXAMPLE} />
        </Sheet>
        <div className="grid content-start gap-3 text-sm">
          <div className="grid gap-3 rounded-md border border-garis bg-lembar p-4">
            <div className="flex items-start gap-3">
              <FileCsv aria-hidden className="size-9 shrink-0 text-sukses" weight="duotone" />
              <div className="grid gap-0.5">
                <p className="font-semibold text-tinta">Template CSV</p>
                <p className="text-tinta-2">Unduh, isi di Excel atau Google Sheets, lalu simpan sebagai CSV dan unggah di sini.</p>
              </div>
            </div>
            {/* Unduhan biasa, bukan navigasi */}
            <a href="/admin/pengguna/impor/template" download className={buttonClass("kedua", "sm", "justify-self-start")}>
              <DownloadSimple aria-hidden /> Unduh template
            </a>
            <p className="text-[0.8125rem] text-tinta-2">
              Tips: format kolom <span className="font-mono">nis</span> sebagai Teks di Excel agar angka 0 di depan tidak hilang.
            </p>
          </div>
          <h2 className="mt-2 font-display text-lg font-bold">Format kolom</h2>
          <p className="text-tinta-2">Baris pertama berisi judul kolom. Urutan kolom bebas. Pemisah koma atau titik koma.</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            <dt className="font-mono font-medium">nama</dt>
            <dd className="text-tinta-2">Wajib. Nama lengkap siswa.</dd>
            <dt className="font-mono font-medium">username</dt>
            <dd className="text-tinta-2">Wajib. Huruf kecil, angka, titik.</dd>
            <dt className="font-mono font-medium">nis</dt>
            <dd className="text-tinta-2">NIS atau NISN.</dd>
            <dt className="font-mono font-medium">jenis_kelamin</dt>
            <dd className="text-tinta-2">L atau P.</dd>
            <dt className="font-mono font-medium">kelas</dt>
            <dd className="text-tinta-2">Nama kelas di semester aktif, misalnya VIII-A.</dd>
          </dl>
          <p className="text-tinta-2">
            Kata sandi awal dibuat acak oleh sistem dan hanya tercetak di PDF daftar akun yang diunduh setelah impor. Kata sandi
            tidak disimpan, jadi unduh PDF sebelum meninggalkan halaman.
          </p>
          <pre className="mt-2 overflow-x-auto rounded-kontrol border border-garis bg-lembar p-3 text-[0.8125rem] leading-relaxed">{EXAMPLE}</pre>
        </div>
      </div>
    </>
  );
}
