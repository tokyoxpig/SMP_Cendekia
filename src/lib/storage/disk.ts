import "server-only";
import { copyFile, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { signFileLink } from "@/lib/storage/token";
import type { Bucket, StorageDriver } from "@/lib/storage";

// Driver folder lokal (VPS). Berkas disimpan di STORAGE_DIR/<bucket>/<key> dan
// dibuka lewat rute /berkas/<token> dengan token bertanda tangan yang kedaluwarsa.
// Folder berkas ada di luar kode aplikasi, jadi dikecualikan dari tracing build
function root() {
  return resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR ?? "./data/berkas");
}

// Kunci hanya boleh berisi huruf, angka, titik, garis, dan garis miring:
// mencegah keluar dari folder penyimpanan (../)
function pathOf(bucket: Bucket, key: string) {
  if (!/^[\w.\-/]+$/.test(key) || key.includes("..")) throw new Error("Kunci berkas tidak valid");
  const base = join(/*turbopackIgnore: true*/ root(), bucket);
  const full = resolve(/*turbopackIgnore: true*/ base, key);
  if (!full.startsWith(base + sep)) throw new Error("Kunci berkas tidak valid");
  return full;
}

export const diskDriver: StorageDriver = {
  async put(bucket, key, bytes) {
    const full = pathOf(bucket, key);
    await mkdir(dirname(full), { recursive: true });
    // Tulis ke berkas sementara lalu ganti nama agar tidak ada berkas setengah jadi
    const tmp = `${full}.${process.pid}.tmp`;
    await writeFile(tmp, bytes, { flag: "wx" });
    await rename(tmp, full);
  },
  async get(bucket, key) {
    try {
      return new Uint8Array(await readFile(pathOf(bucket, key)));
    } catch {
      return null;
    }
  },
  async remove(bucket, keys) {
    await Promise.all(keys.map((key) => rm(pathOf(bucket, key), { force: true })));
  },
  async copy(bucket, from, to) {
    const target = pathOf(bucket, to);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(pathOf(bucket, from), target);
  },
  async signedUrl(bucket, key, opts) {
    const token = await signFileLink({ bucket, key, downloadName: opts.downloadName ?? null }, opts.expiresIn ?? 1800);
    return `/berkas/${token}`;
  },
};
