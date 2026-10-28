// Cadangan database dan berkas (T-09, TR-16).
//
//   node --env-file=.env.local scripts/backup.mjs
//
// - Database: pg_dump format custom (-Fc) ke BACKUP_DIR/lms-db-<waktu>.dump
// - Berkas (STORAGE_DRIVER=disk): STORAGE_DIR dikemas ke BACKUP_DIR/lms-berkas-<waktu>.tar.gz
//   Untuk Supabase Storage, salin dulu ke disk dengan scripts/salin-storage.mjs.
// - Cadangan lama dihapus, yang disimpan hanya BACKUP_KEEP terbaru (bawaan 14).
//
// Jadwalkan sekali sehari (cron di VPS, atau layanan "backup" di docker-compose).
// Lokasi pg_dump bisa diatur dengan PG_DUMP bila tidak ada di PATH.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

const url = process.env.MIGRATION_DATABASE_URL;
if (!url) {
  console.error("Isi MIGRATION_DATABASE_URL terlebih dahulu.");
  process.exit(1);
}
const dir = resolve(process.env.BACKUP_DIR ?? "./backups");
const keep = Math.max(1, Number(process.env.BACKUP_KEEP ?? 14));
const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
mkdirSync(dir, { recursive: true });

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, stdio: ["ignore", "inherit", "pipe"], encoding: "utf8" });
  if (r.error) throw new Error(`${cmd} tidak bisa dijalankan: ${r.error.message}`);
  // Jangan cetak URL database (berisi kata sandi) bila ada galat
  if (r.status !== 0) throw new Error(`${cmd} gagal: ${(r.stderr ?? "").replace(/postgres(ql)?:\/\/\S+/g, "<url>").slice(0, 500)}`);
}

function prune(prefix) {
  const files = readdirSync(dir)
    .filter((f) => f.startsWith(prefix))
    .map((f) => ({ f, t: statSync(join(dir, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  for (const { f } of files.slice(keep)) rmSync(join(dir, f));
  return Math.max(0, files.length - keep);
}

try {
  const dbFile = join(dir, `lms-db-${stamp}.dump`);
  run(process.env.PG_DUMP ?? "pg_dump", ["-Fc", "--no-owner", "--no-password", "-d", url, "-f", dbFile]);
  console.log(`Database: ${dbFile} (${(statSync(dbFile).size / 1048576).toFixed(1)} MB)`);

  if (process.env.STORAGE_DRIVER === "disk") {
    const storage = resolve(process.env.STORAGE_DIR ?? "./data/berkas");
    if (existsSync(storage)) {
      const tarFile = join(dir, `lms-berkas-${stamp}.tar.gz`);
      // Nama arsip relatif (cwd = folder cadangan): tar GNU membaca "C:" sebagai host jarak jauh
      run("tar", ["-czf", basename(tarFile), "-C", dirname(storage).replace(/\\/g, "/"), basename(storage)], dir);
      console.log(`Berkas  : ${tarFile} (${(statSync(tarFile).size / 1048576).toFixed(1)} MB)`);
    } else {
      console.log(`Berkas  : folder ${storage} belum ada, dilewati.`);
    }
  } else {
    console.log("Berkas  : STORAGE_DRIVER bukan disk. Cadangkan Supabase Storage dengan scripts/salin-storage.mjs.");
  }

  const removed = prune("lms-db-") + prune("lms-berkas-");
  if (removed) console.log(`Dihapus ${removed} cadangan lama (disimpan ${keep} terbaru).`);
} catch (e) {
  console.error(`Cadangan gagal: ${e.message}`);
  process.exit(1);
}
