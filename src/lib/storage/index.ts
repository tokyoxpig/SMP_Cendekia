import "server-only";
import { diskDriver } from "@/lib/storage/disk";
import { supabaseDriver } from "@/lib/storage/supabase";

// Satu antarmuka penyimpanan berkas (TR-07): fitur tidak tahu berkas disimpan
// di mana. Pilot memakai Supabase Storage; di VPS cukup STORAGE_DRIVER=disk
// (atau driver MinIO) tanpa mengubah kode fitur. Penyimpanan selalu privat:
// berkas dibuka lewat tautan sementara setelah hak akses diperiksa server.

export type Bucket = "materi" | "tugas";

export type UrlOptions = {
  expiresIn?: number; // detik, bawaan 30 menit
  downloadName?: string | null; // diisi = diunduh dengan nama ini; kosong = dibuka di browser
};

export interface StorageDriver {
  put(bucket: Bucket, key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  get(bucket: Bucket, key: string): Promise<Uint8Array | null>;
  remove(bucket: Bucket, keys: string[]): Promise<void>;
  copy(bucket: Bucket, from: string, to: string): Promise<void>;
  signedUrl(bucket: Bucket, key: string, opts: UrlOptions): Promise<string | null>;
}

function driver(): StorageDriver {
  return process.env.STORAGE_DRIVER === "disk" ? diskDriver : supabaseDriver;
}

export const putFile = (bucket: Bucket, key: string, bytes: Uint8Array, contentType: string) => driver().put(bucket, key, bytes, contentType);
export const getFile = (bucket: Bucket, key: string) => driver().get(bucket, key);
export const copyFile = (bucket: Bucket, from: string, to: string) => driver().copy(bucket, from, to);

// Gagal menghapus berkas lama tidak boleh menggagalkan aksi pengguna
export async function removeFiles(bucket: Bucket, keys: (string | null | undefined)[]) {
  const list = keys.filter((k): k is string => Boolean(k));
  if (!list.length) return;
  try {
    await driver().remove(bucket, list);
  } catch {
    // berkas yatim dibersihkan skrip pemeliharaan
  }
}

// Tautan sementara (bawaan 30 menit) untuk berkas privat
export async function fileUrl(bucket: Bucket, key: string | null | undefined, opts: UrlOptions = {}) {
  if (!key) return null;
  return driver().signedUrl(bucket, key, { expiresIn: 60 * 30, ...opts });
}
