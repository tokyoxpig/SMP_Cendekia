// Salin data dari database lama (mis. pilot Supabase) ke database baru di VPS (T-09).
//
//   SOURCE_DATABASE_URL=<database lama> MIGRATION_DATABASE_URL=<database baru> \
//     node scripts/salin-data.mjs --ya
//
// Langkah sebelumnya: database baru sudah berisi skema terbaru (`npm run db:migrate`)
// dan masih kosong. Yang disalin hanya data skema public dan private (akun,
// kata sandi, data akademik, log); skema bawaan Supabase (auth, storage) tidak
// diperlukan. Trigger dimatikan selama penyalinan agar log audit tidak terisi
// ulang dan urutan tabel tidak menjadi masalah. Database lama hanya dibaca.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";

const source = process.env.SOURCE_DATABASE_URL;
const target = process.env.MIGRATION_DATABASE_URL;
if (!source || !target) {
  console.error("Isi SOURCE_DATABASE_URL (database lama) dan MIGRATION_DATABASE_URL (database baru).");
  process.exit(1);
}
const host = (u) => {
  try {
    return new URL(u).host;
  } catch {
    return "(tidak terbaca)";
  }
};
console.log(`Dari : ${host(source)}\nKe   : ${host(target)}`);
if (!process.argv.includes("--ya")) {
  console.log("\nData di database baru akan diisi dari database lama. Ulangi dengan --ya untuk melanjutkan.");
  process.exit(0);
}

const clean = (s) => (s ?? "").replace(/postgres(ql)?:\/\/\S+/g, "<url>");
function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: ["ignore", "inherit", "pipe"], encoding: "utf8" });
  if (r.error) throw new Error(`${cmd} tidak bisa dijalankan: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${cmd} gagal: ${clean(r.stderr).slice(0, 1500)}`);
}

const TABLES = "select n.nspname || '.' || c.relname t, c.reltuples from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and n.nspname in ('public', 'private') and c.relname <> '_prisma_migrations' order by 1";
async function counts(url) {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  try {
    const out = new Map();
    for (const { t } of (await db.query(TABLES)).rows) out.set(t, Number((await db.query(`select count(*) n from ${t}`)).rows[0].n));
    return out;
  } finally {
    await db.end();
  }
}

const dir = mkdtempSync(join(tmpdir(), "lms-salin-"));
const file = join(dir, "data.dump");
try {
  // Data rujukan yang sudah diisi migrasi (mis. daftar surah) tidak disalin ulang
  const REFERENCE = new Set(["public.surah"]);
  const before = await counts(target);
  const filled = [...before].filter(([t, n]) => n > 0 && !REFERENCE.has(t)).map(([t]) => t);
  if (filled.length) throw new Error(`Database baru tidak kosong (${filled.slice(0, 5).join(", ")}). Pakai database baru yang hanya berisi skema.`);

  run(process.env.PG_DUMP ?? "pg_dump", [
    "-Fc", "--data-only", "--no-owner", "--no-privileges", "--no-password",
    "--schema=public", "--schema=private", "--exclude-table=public._prisma_migrations",
    ...[...REFERENCE].filter((t) => (before.get(t) ?? 0) > 0).map((t) => `--exclude-table-data=${t}`),
    "-d", source, "-f", file,
  ]);
  run(process.env.PG_RESTORE ?? "pg_restore", ["--data-only", "--disable-triggers", "--single-transaction", "--exit-on-error", "--no-owner", "--no-password", "-d", target, file]);

  const [from, to] = await Promise.all([counts(source), counts(target)]);
  let diff = 0;
  for (const [t, n] of from) {
    if ((to.get(t) ?? -1) !== n) {
      diff++;
      console.log(`  BEDA ${t}: lama ${n}, baru ${to.get(t) ?? "tidak ada"}`);
    }
  }
  const total = [...to.values()].reduce((a, b) => a + b, 0);
  console.log(diff ? `\n${diff} tabel berbeda jumlah barisnya. Periksa sebelum dipakai.` : `\nSelesai: ${to.size} tabel, ${total} baris, jumlah baris sama dengan database lama.`);
  process.exitCode = diff ? 1 : 0;
} catch (e) {
  console.error(`Penyalinan gagal: ${e.message}`);
  process.exitCode = 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
