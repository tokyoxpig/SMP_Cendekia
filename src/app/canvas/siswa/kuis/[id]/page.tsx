"use client";

import { useEffect, useState } from "react";
import { Exam, Timer, CheckCircle, CaretLeft, CaretRight, FloppyDisk } from "@phosphor-icons/react/dist/ssr";
import { Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/status-chip";
import { cn } from "@/lib/cn";

type Soal = {
  tipe: "pg" | "esai";
  pertanyaan: string;
  opsi?: string[];
};

const SOAL: Soal[] = [
  {
    tipe: "pg",
    pertanyaan: "Berikut ini yang merupakan contoh perubahan fisika adalah...",
    opsi: [
      "Kayu dibakar menjadi arang",
      "Es batu mencair menjadi air",
      "Beras difermentasi menjadi tape",
      "Besi berkarat",
    ],
  },
  {
    tipe: "pg",
    pertanyaan: "Satuan SI untuk besaran panjang adalah...",
    opsi: ["Sentimeter", "Meter", "Kilometer", "Milimeter"],
  },
  {
    tipe: "esai",
    pertanyaan: "Jelaskan perbedaan antara perubahan fisika dan perubahan kimia, lalu berikan masing-masing satu contoh.",
  },
  {
    tipe: "pg",
    pertanyaan: "Alat yang digunakan untuk mengukur massa suatu benda adalah...",
    opsi: ["Termometer", "Neraca", "Stopwatch", "Amperemeter"],
  },
  {
    tipe: "esai",
    pertanyaan: "Mengapa es batu yang mencair disebut perubahan fisika? Jelaskan.",
  },
];

function format(s: number) {
  const m = Math.floor(s / 60);
  const d = s % 60;
  return `${String(m).padStart(2, "0")}:${String(d).padStart(2, "0")}`;
}

export default function CanvasKuis() {
  const [idx, setIdx] = useState(0);
  const [jawaban, setJawaban] = useState<Record<number, string>>({});
  const [sisa, setSisa] = useState(30 * 60);

  useEffect(() => {
    const t = setInterval(() => setSisa((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);

  const soal = SOAL[idx];
  const terjawab = Object.keys(jawaban).length;

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <Sheet className="grid gap-3 p-4 sm:flex sm:items-center sm:justify-between">
        <div className="grid gap-0.5">
          <h1 className="flex items-center gap-2 font-display text-lg font-bold text-tinta">
            <Exam weight="fill" aria-hidden className="size-5 text-biru" /> Kuis Bab 1: Klasifikasi Makhluk Hidup
          </h1>
          <p className="text-sm text-tinta-2">IPA · Pak Hendra · 5 soal</p>
        </div>
        <div className="flex items-center gap-3">
          <StatusChip tone={sisa < 300 ? "merah" : "stabilo"}>
            <Timer aria-hidden className="mr-1 inline size-3.5" />
            <span className="angka">{format(sisa)}</span>
          </StatusChip>
          <StatusChip tone="netral">
            Soal {idx + 1} / {SOAL.length}
          </StatusChip>
        </div>
      </Sheet>

      <Panel title={soal.tipe === "pg" ? "Pilihan ganda" : "Esai"}>
        <p className="mb-4 text-[1.0625rem] font-medium text-tinta">{soal.pertanyaan}</p>

        {soal.tipe === "pg" ? (
          <fieldset className="grid gap-2">
            <legend className="sr-only">Pilih satu jawaban</legend>
            {soal.opsi!.map((o, i) => {
              const val = String(i);
              const dipilih = jawaban[idx] === val;
              return (
                <label
                  key={i}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center gap-3 rounded-kontrol border px-4 py-3 transition-colors",
                    dipilih ? "border-biru bg-biru-muda" : "border-garis bg-lembar hover:border-garis-kuat hover:bg-lembar-2",
                  )}
                >
                  <input
                    type="radio"
                    name={`soal-${idx}`}
                    value={val}
                    checked={dipilih}
                    onChange={() => setJawaban((j) => ({ ...j, [idx]: val }))}
                    className="size-4 accent-(--biru)"
                  />
                  <span className="text-[0.9375rem] text-tinta">{o}</span>
                </label>
              );
            })}
          </fieldset>
        ) : (
          <textarea
            value={jawaban[idx] ?? ""}
            onChange={(e) => setJawaban((j) => ({ ...j, [idx]: e.target.value }))}
            placeholder="Tulis jawabanmu..."
            className="min-h-40 w-full rounded-kontrol border border-garis-kuat bg-lembar px-3 py-2 text-[0.9375rem] text-tinta placeholder:text-tinta-2 focus:border-biru focus:outline-none"
          />
        )}

        <p className="mt-3 flex items-center gap-1.5 text-xs text-tinta-2">
          <FloppyDisk aria-hidden className="size-3.5" /> Jawaban tersimpan otomatis
        </p>
      </Panel>

      <div className="flex items-center justify-between gap-3">
        <Button variant="kedua" disabled={idx === 0} onClick={() => setIdx((i) => Math.max(0, i - 1))}>
          <CaretLeft aria-hidden className="size-4" /> Sebelumnya
        </Button>

        <div className="flex items-center gap-1.5" aria-label="Navigasi soal">
          {SOAL.map((_, i) => (
            <button
              key={i}
              onClick={() => setIdx(i)}
              aria-label={`Soal ${i + 1}`}
              className={cn(
                "size-2.5 rounded-full transition-colors",
                i === idx ? "bg-biru" : jawaban[i] !== undefined ? "bg-sukses" : "bg-garis-kuat",
              )}
            />
          ))}
        </div>

        {idx < SOAL.length - 1 ? (
          <Button onClick={() => setIdx((i) => Math.min(SOAL.length - 1, i + 1))}>
            Lanjut <CaretRight aria-hidden className="size-4" />
          </Button>
        ) : (
          <Button>
            <CheckCircle aria-hidden weight="fill" className="size-4" /> Selesai ({terjawab}/{SOAL.length})
          </Button>
        )}
      </div>
    </div>
  );
}
