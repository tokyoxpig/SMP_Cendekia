import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/dal";
import { BackLink, PageHeader, Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Textarea } from "@/components/ui/field";
import { importStudents } from "@/app/admin/actions";
import { DownloadSimple, FileCsv } from "@phosphor-icons/react/dist/ssr";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Impor siswa" };

const EXAMPLE = `nama,username,nis,jenis_kelamin,kelas,kata_sandi
Rizki Maulana,rizki.maulana,0091234561,L,VIII-A,pena4821
Cut Nyak Aisyah,cut.aisyah,0091234562,P,VIII-A,buku7310`;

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
          <ActionForm action={importStudents} submitLabel="Impor siswa" pendingLabel="Membuat akun...">
            <Field label="Berkas CSV" htmlFor="file" hint="Maksimal 1 MB. Pemisah koma atau titik koma.">
              <input
                id="file"
                name="file"
                type="file"
                accept=".csv,text/csv"
                className="block w-full text-sm text-tinta-2 file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-kontrol file:border file:border-garis-kuat file:bg-lembar file:px-4 file:text-tinta hover:file:bg-lembar-2"
              />
            </Field>
            <Field label="Atau tempel isinya di sini" htmlFor="csv">
              <Textarea id="csv" name="csv" rows={7} className="font-mono text-sm" placeholder={EXAMPLE} spellCheck={false} />
            </Field>
          </ActionForm>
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
            <dt className="font-mono font-medium">kata_sandi</dt>
            <dd className="text-tinta-2">Bila kosong, dibuat otomatis: cendekia + 4 digit terakhir NIS.</dd>
          </dl>
          <pre className="mt-2 overflow-x-auto rounded-kontrol border border-garis bg-lembar p-3 text-[0.8125rem] leading-relaxed">{EXAMPLE}</pre>
        </div>
      </div>
    </>
  );
}
