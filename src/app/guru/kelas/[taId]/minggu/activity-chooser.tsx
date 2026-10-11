"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { BookOpenText, ClipboardText, Exam, Plus, X } from "@phosphor-icons/react";
import { buttonClass } from "@/components/ui/button";

// Pemilih aktivitas per minggu, seperti "Add an activity or resource" di EMAS
const CHOICES = [
  { kind: "materi", label: "Materi", Icon: BookOpenText, desc: "Bacaan, berkas (PDF, PPT, gambar), atau tautan video untuk dipelajari siswa." },
  { kind: "tugas", label: "Tugas", Icon: ClipboardText, desc: "Siswa mengumpulkan berkas atau tautan sebelum tenggat, lalu Anda menilai dan memberi umpan balik." },
  { kind: "kuis", label: "Kuis", Icon: Exam, desc: "Soal pilihan ganda (dinilai otomatis) dan esai, dengan batas waktu pengerjaan." },
] as const;

export function ActivityChooser({ base, sectionId, sectionTitle }: { base: string; sectionId: string; sectionTitle: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = `pilih-aktivitas-${sectionId}`;

  // Next.js menyimpan halaman sebelumnya secara tersembunyi. Dialog modal yang masih
  // terbuka di sana membuat seluruh halaman baru tidak bisa diklik (inert), jadi
  // dialog selalu ditutup saat komponen disembunyikan / dilepas.
  useEffect(() => {
    const dialog = ref.current;
    return () => dialog?.close();
  }, []);

  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className={buttonClass("kedua", "sm")}>
        <Plus aria-hidden /> Tambah aktivitas
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target === ref.current) ref.current?.close();
        }}
        className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-panel border border-garis bg-lembar p-0 text-tinta shadow-[0_24px_60px_-20px_rgb(15_26_51/0.45)] backdrop:bg-[rgb(10_17_34/0.45)]"
      >
        <div className="flex items-start justify-between gap-3 px-5 pb-1 pt-5">
          <div className="grid gap-0.5">
            <h2 id={titleId} className="font-display text-lg font-bold">
              Tambah aktivitas
            </h2>
            <p className="text-sm text-tinta-2">ke {sectionTitle}</p>
          </div>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Tutup" className={buttonClass("polos", "sm", "px-2")}>
            <X aria-hidden />
          </button>
        </div>
        <ul className="grid gap-2 p-5">
          {CHOICES.map(({ kind, label, Icon, desc }) => (
            <li key={kind}>
              <Link
                href={`${base}/${kind}/baru?minggu=${sectionId}`}
                onClick={() => ref.current?.close()}
                className="flex items-start gap-3 rounded-panel border border-garis px-4 py-3.5 transition-colors duration-150 hover:border-biru hover:bg-biru-muda/40"
              >
                <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-kontrol bg-biru-muda text-biru">
                  <Icon aria-hidden className="size-5" />
                </span>
                <span className="grid gap-0.5">
                  <span className="font-semibold text-biru">{label}</span>
                  <span className="text-sm text-tinta-2">{desc}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}
