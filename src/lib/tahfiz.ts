// Konstanta dan tipe hafalan tahfiz (R-27), aman dipakai di server maupun klien

export const JENIS_HAFALAN = { setoran: "Setoran baru", murajaah: "Murajaah" } as const;
export type JenisHafalan = keyof typeof JENIS_HAFALAN;

// Usulan tim (R-27 berstatus Default), sama dengan constraint di database
export const PREDIKAT = ["Mumtaz", "Jayyid Jiddan", "Jayyid", "Maqbul"] as const;
export type Predikat = (typeof PREDIKAT)[number];

export type Surah = { nomor: number; nama_latin: string; jumlah_ayat: number };

export type HafalanEntry = {
  id: string;
  class_id: string;
  student_id: string;
  ustadz_id: string;
  tanggal: string;
  jenis: JenisHafalan;
  surah: number;
  ayat_mulai: number;
  ayat_selesai: number;
  predikat: Predikat;
  catatan: string | null;
  studentName?: string;
  ustadzName?: string;
  surahName?: string;
};

// "Al-Fatihah 1-7"
export function describeAyat(e: Pick<HafalanEntry, "surahName" | "ayat_mulai" | "ayat_selesai">) {
  const ayat = e.ayat_mulai === e.ayat_selesai ? `${e.ayat_mulai}` : `${e.ayat_mulai}-${e.ayat_selesai}`;
  return `${e.surahName ?? "Surah"} ${ayat}`;
}
