// Pemulihan dari cadangan scripts/backup.mjs (T-09).
//
//   node --env-file=.env.local scripts/restore.mjs backups/lms-db-<waktu>.dump --ya
//   node --env-file=.env.local scripts/restore.mjs backups/lms-db-<waktu>.dump --berkas backups/lms-berkas-<waktu>.tar.gz --ya
//
// Isi database tujuan DITIMPA (pg_restore --clean). Hentikan aplikasi dulu agar
// tidak ada yang menulis selama pemulihan, lalu jalankan lagi setelah selesai.
// Tanpa --ya, skrip hanya menampilkan apa yang akan dilakukan.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";

const url = process.env.MIGRATION_DATABASE_URL;
const dump = process.argv[2];
const i = process.argv.indexOf("--berkas");
const tarFile = i > 0 ? process.argv[i + 1] : null;
const yes = process.argv.includes("--ya");

if (!url || !dump || dump.startsWith("--")) {
  console.log("Pemakaian: scripts/restore.mjs <berkas.dump> [--berkas <berkas.tar.gz>] --ya");
  process.exit(1);
}
for (const f of [dump, tarFile].filter(Boolean)) {
  if (!existsSync(f)) {
    console.error(`Berkas ${f} tidak ditemukan.`);
    process.exit(1);
  }
}
const storage = resolve(process.env.STORAGE_DIR ?? "./data/berkas");
const host = (() => {
  try {
    return new URL(url).host;
  } catch {
    return "(tidak terbaca)";
  }
})();

console.log(`Database tujuan : ${host}`);
console.log(`Cadangan        : ${dump}`);
if (tarFile) console.log(`Berkas          : ${tarFile} -> ${storage}`);
if (!yes) {
  console.log("\nIsi database tujuan akan ditimpa. Ulangi perintah dengan --ya untuk melanjutkan.");
  process.exit(0);
}

// tar GNU di Windows membaca garis miring terbalik sebagai escape
const posix = (p) => p.replace(/\\/g, "/");

function run(cmd, args, okCodes = [0], cwd) {
  const r = spawnSync(cmd, args, { cwd, stdio: ["ignore", "inherit", "pipe"], encoding: "utf8" });
  if (r.error) throw new Error(`${cmd} tidak bisa dijalankan: ${r.error.message}`);
  if (!okCodes.includes(r.status)) throw new Error(`${cmd} gagal: ${(r.stderr ?? "").replace(/postgres(ql)?:\/\/\S+/g, "<url>").slice(0, 800)}`);
  return r.stderr ?? "";
}

try {
  // --clean --if-exists: hapus objek lama lalu buat ulang dari cadangan. Satu
  // transaksi: bila ada galat, database tujuan dibiarkan seperti semula.
  run(process.env.PG_RESTORE ?? "pg_restore", ["--clean", "--if-exists", "--no-owner", "--no-password", "--single-transaction", "--exit-on-error", "-d", url, dump]);
  console.log("Database dipulihkan.");
  if (tarFile) {
    mkdirSync(dirname(storage), { recursive: true });
    // Nama arsip relatif (cwd = folder arsip): tar GNU membaca "C:" sebagai host jarak jauh
    run("tar", ["-xzf", basename(tarFile), "-C", posix(dirname(storage))], [0], dirname(resolve(tarFile)));
    console.log(`Berkas dipulihkan ke ${storage}.`);
  }
  console.log("Selesai. Jalankan `npm run db:migrate` bila cadangan lebih lama dari kode, lalu nyalakan aplikasi.");
} catch (e) {
  console.error(`Pemulihan gagal: ${e.message}`);
  process.exit(1);
}
