// Salin semua berkas dari Supabase Storage ke folder lokal (T-09).
// Dipakai saat pindah dari pilot Supabase ke VPS (STORAGE_DRIVER=disk), atau
// untuk mencadangkan berkas selama pilot.
//
//   node --env-file=.env.local scripts/salin-storage.mjs
//
// Berkas disimpan di STORAGE_DIR/<bucket>/<kunci> (bawaan ./data/berkas), sama
// dengan susunan driver disk. Berkas yang sudah ada dengan ukuran sama dilewati,
// jadi skrip aman dijalankan ulang bila terputus.
import { createWriteStream, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createClient } from "@supabase/supabase-js";

const BUCKETS = ["materi", "tugas"];
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SECRET_KEY terlebih dahulu.");
  process.exit(1);
}
const root = resolve(process.env.STORAGE_DIR ?? "./data/berkas");
const storage = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).storage;

// Daftar semua berkas di bucket secara rekursif (folder punya id null)
async function listAll(bucket, prefix = "") {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await storage.from(bucket).list(prefix, { limit: 1000, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw new Error(`${bucket}/${prefix}: ${error.message}`);
    for (const item of data) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) out.push(...(await listAll(bucket, path)));
      else out.push({ path, size: item.metadata?.size ?? null });
    }
    if (data.length < 1000) break;
  }
  return out;
}

let copied = 0, skipped = 0, failed = 0, bytes = 0;
for (const bucket of BUCKETS) {
  const files = await listAll(bucket);
  console.log(`${bucket}: ${files.length} berkas`);
  for (const f of files) {
    const target = join(root, bucket, ...f.path.split("/"));
    if (!target.startsWith(join(root, bucket))) {
      failed++;
      continue;
    }
    if (existsSync(target) && f.size !== null && statSync(target).size === f.size) {
      skipped++;
      continue;
    }
    const { data, error } = await storage.from(bucket).download(f.path);
    if (error || !data) {
      failed++;
      console.log(`  GAGAL ${bucket}/${f.path}: ${error?.message ?? "kosong"}`);
      continue;
    }
    mkdirSync(dirname(target), { recursive: true });
    await pipeline(Readable.fromWeb(data.stream()), createWriteStream(target));
    copied++;
    bytes += data.size;
  }
}
console.log(`\nSelesai: ${copied} disalin (${(bytes / 1048576).toFixed(1)} MB), ${skipped} sudah ada, ${failed} gagal. Folder: ${root}`);
process.exit(failed ? 1 : 0);
