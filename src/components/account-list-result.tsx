"use client";

import { DownloadSimple, WarningCircle } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import type { AccountList } from "@/lib/account-list";

// Hasil pembuatan akun (R-03): kata sandi awal tampil sekali di layar dan di PDF.
// Keduanya hanya ada di memori halaman ini; memuat ulang halaman menghapusnya.
function downloadPdf(base64: string, name: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export function AccountListResult({ list }: { list: AccountList }) {
  return (
    <div className="grid gap-4">
      {list.accounts.length ? (
        <>
          <div className="flex flex-wrap items-start gap-3 rounded-md border border-(--emas-kuning-tekan)/40 bg-(--emas-kuning-muda) px-4 py-3">
            <WarningCircle aria-hidden className="mt-0.5 size-5 shrink-0 text-merah" weight="bold" />
            <p className="min-w-0 flex-1 text-sm">
              Kata sandi awal hanya tampil sekali di sini dan di PDF daftar akun. Sistem tidak menyimpannya, jadi unduh PDF sebelum
              meninggalkan halaman. Bila hilang, buat kata sandi baru dari halaman data pengguna.
            </p>
          </div>
          {list.pdf ? (
            <Button type="button" variant="utama" className="justify-self-start" onClick={() => downloadPdf(list.pdf!, list.pdfName)}>
              <DownloadSimple aria-hidden /> Unduh PDF daftar akun
            </Button>
          ) : (
            <p className="text-sm text-merah">PDF belum bisa dibuat. Catat kata sandi dari tabel di bawah.</p>
          )}
          {/* HP: kartu per akun (T-08) */}
          <ul className="divide-y divide-garis rounded-md border border-garis md:hidden">
            {list.accounts.map((a) => (
              <li key={a.id} className="grid gap-0.5 px-3 py-2.5 text-sm">
                <span className="font-medium">{a.nama}</span>
                <span className="text-tinta-2">{a.keterangan}</span>
                <span>
                  Username <span className="font-mono">{a.username}</span> · Sandi <span className="font-mono font-semibold">{a.kataSandi}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-md border border-garis md:block">
            <table className="w-full min-w-max border-collapse text-left text-sm">
              <caption className="sr-only">Akun baru dan kata sandi awalnya</caption>
              <thead>
                <tr className="border-b border-garis bg-lembar-2 text-tinta-2">
                  <th scope="col" className="px-3 py-2 font-medium">Nama</th>
                  <th scope="col" className="px-3 py-2 font-medium">Username</th>
                  <th scope="col" className="px-3 py-2 font-medium">Kata sandi awal</th>
                  <th scope="col" className="px-3 py-2 font-medium">Kelas/peran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-garis">
                {list.accounts.map((a) => (
                  <tr key={a.id}>
                    <td className="px-3 py-2">{a.nama}</td>
                    <td className="px-3 py-2 font-mono">{a.username}</td>
                    <td className="px-3 py-2 font-mono font-semibold">{a.kataSandi}</td>
                    <td className="px-3 py-2 text-tinta-2">{a.keterangan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
      {list.catatan.length ? (
        <div className="grid gap-1 text-sm">
          <p className="font-semibold text-tinta">Perlu dilengkapi</p>
          <ul className="list-disc pl-5 text-tinta-2">
            {list.catatan.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {list.gagal.length ? (
        <div className="grid gap-1 text-sm">
          <p className="font-semibold text-merah">Baris yang gagal ({list.gagal.length})</p>
          <ul className="list-disc pl-5 text-merah">
            {list.gagal.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
