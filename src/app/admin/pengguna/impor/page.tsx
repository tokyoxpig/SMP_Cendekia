import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/dal";
import { BackLink, PageHeader, Sheet } from "@/components/ui/misc";
import { DownloadSimple, FileCsv } from "@phosphor-icons/react/dist/ssr";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { ImportKind } from "@/lib/import/rows";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Impor akun" };

const EXAMPLE: Record<ImportKind, string> = {
  siswa: `nama,nisn,kelas,nama_wali,wa_wali,jenis_kelamin
Rizki Maulana,0091234561,VIII-A,Teuku Maulana,081234567890,L
Cut Nyak Aisyah,,VIII-A,Cut Rahmah,6281298765432,P`,
  guru: `nama,nip,jenis_kelamin
Najwa Amalia,198701012010012001,P
Hendra Saputra,,L`,
};

const COLUMNS: Record<ImportKind, [string, string][]> = {
  siswa: [
    ["nama", "Wajib. Nama lengkap siswa."],
    ["nisn", "Boleh kosong. Hanya angka; nol di depan tetap tersimpan. Bila diisi, NISN menjadi username."],
    ["kelas", "Boleh kosong. Nama kelas di semester aktif, misalnya VIII-A."],
    ["nama_wali", "Boleh kosong. Nama orang tua/wali."],
    ["wa_wali", "Boleh kosong. Nomor WhatsApp wali: 0812..., +62812..., atau 62812...."],
    ["jenis_kelamin", "Opsional. L atau P."],
  ],
  guru: [
    ["nama", "Wajib. Nama lengkap guru; username dibuat dari nama depan dan belakang."],
    ["nip", "Boleh kosong. NIP, NIY, atau NIK."],
    ["jenis_kelamin", "Opsional. L atau P."],
  ],
};

export default async function ImportPage({ searchParams }: PageProps<"/admin/pengguna/impor">) {
  await requireRole("admin");
  const kind: ImportKind = (await searchParams).jenis === "guru" ? "guru" : "siswa";

  return (
    <>
      <PageHeader
        back={<BackLink href="/admin/pengguna">Pengguna</BackLink>}
        title="Impor akun dari CSV"
        description="Buat banyak akun sekaligus. Periksa pratinjau dulu; akun baru dibuat setelah kamu menekan Konfirmasi."
      />
      <nav aria-label="Jenis impor" className="mb-4 flex gap-1.5">
        {(["siswa", "guru"] as const).map((k) => (
          <Link
            key={k}
            href={k === "siswa" ? "/admin/pengguna/impor" : "/admin/pengguna/impor?jenis=guru"}
            aria-current={kind === k ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full md:min-h-9 border px-3.5 text-sm",
              kind === k ? "border-biru bg-biru text-on-biru" : "border-garis-kuat bg-lembar text-tinta-2 hover:text-tinta",
            )}
          >
            {k === "siswa" ? "Siswa" : "Guru"}
          </Link>
        ))}
      </nav>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Sheet className="min-w-0 p-5 sm:p-6">
          <ImportForm kind={kind} example={EXAMPLE[kind]} />
        </Sheet>
        <div className="grid content-start gap-3 text-sm">
          <div className="grid gap-3 rounded-md border border-garis bg-lembar p-4">
            <div className="flex items-start gap-3">
              <FileCsv aria-hidden className="size-9 shrink-0 text-sukses" weight="duotone" />
              <div className="grid gap-0.5">
                <p className="font-semibold text-tinta">Template CSV {kind}</p>
                <p className="text-tinta-2">Unduh, isi di Excel atau Google Sheets, lalu simpan sebagai CSV UTF-8 dan unggah di sini.</p>
              </div>
            </div>
            {/* Unduhan biasa, bukan navigasi */}
            <a href={`/admin/pengguna/impor/template?jenis=${kind}`} download className={buttonClass("kedua", "sm", "justify-self-start")}>
              <DownloadSimple aria-hidden /> Unduh template
            </a>
            {kind === "siswa" ? (
              <p className="text-[0.8125rem] text-tinta-2">
                Tips: format kolom <span className="font-mono">nisn</span> dan <span className="font-mono">wa_wali</span> sebagai Teks di
                Excel agar angka 0 di depan tidak hilang.
              </p>
            ) : null}
          </div>
          <h2 className="mt-2 font-display text-lg font-bold">Format kolom</h2>
          <p className="text-tinta-2">Baris pertama berisi judul kolom seperti di template. Pemisah koma atau titik koma.</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            {COLUMNS[kind].map(([name, info]) => (
              <div key={name} className="contents">
                <dt className="font-mono font-medium">{name}</dt>
                <dd className="text-tinta-2">{info}</dd>
              </div>
            ))}
          </dl>
          <p className="text-tinta-2">
            Username dibuat otomatis{kind === "siswa" ? " (NISN, atau nama.nama bila NISN kosong)" : " (nama.nama)"} dan diberi angka bila
            sudah dipakai. Kata sandi awal dibuat acak dan hanya tercetak di PDF daftar akun setelah Konfirmasi; unduh PDF sebelum
            meninggalkan halaman.
          </p>
          <pre className="mt-2 overflow-x-auto rounded-kontrol border border-garis bg-lembar p-3 text-[0.8125rem] leading-relaxed">{EXAMPLE[kind]}</pre>
        </div>
      </div>
    </>
  );
}
