// Super Admin lewat CLI (T-09, R-06). Super Admin hanya satu dan tidak bisa
// dibuat dari aplikasi; akun ini dibuat dan dipulihkan dari server.
//
//   node --env-file=.env.local scripts/super-admin.mjs buat --username kepsek --nama "Nama Lengkap"
//   node --env-file=.env.local scripts/super-admin.mjs reset
//
// Kata sandi dibuat acak dan hanya tampil sekali di terminal. Reset juga
// mengeluarkan semua sesi Super Admin yang sedang berjalan. Keduanya tercatat
// di log aktivitas tanpa kata sandi.
import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import pg from "pg";

const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const password = () => Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

const command = process.argv[2];
if (command !== "buat" && command !== "reset") {
  console.log(`Pemakaian:
  scripts/super-admin.mjs buat --username <username> --nama "<nama lengkap>"
  scripts/super-admin.mjs reset`);
  process.exit(1);
}
const url = process.env.MIGRATION_DATABASE_URL;
if (!url) {
  console.error("Isi MIGRATION_DATABASE_URL (kredensial pemilik tabel) terlebih dahulu.");
  process.exit(1);
}

const db = new pg.Client({ connectionString: url });
await db.connect();
try {
  const [existing] = (await db.query("select id, username, full_name from public.profiles where is_super_admin")).rows;

  if (command === "buat") {
    if (existing) throw new Error(`Super Admin sudah ada (${existing.username}). Pakai perintah reset bila kata sandinya hilang.`);
    const username = (arg("username") ?? "").trim().toLowerCase();
    const nama = (arg("nama") ?? "").trim();
    if (!/^[a-z0-9._]{3,32}$/.test(username)) throw new Error("--username wajib: 3-32 huruf kecil, angka, titik, atau garis bawah.");
    if (!nama) throw new Error('--nama wajib diisi, misalnya --nama "Kepala Sekolah"');
    const sandi = password();
    const hash = await bcrypt.hash(sandi, 10);
    await db.query("begin");
    const { rows: [row] } = await db.query(
      "insert into public.profiles (role, username, full_name, is_super_admin) values ('admin', $1, $2, true) returning id",
      [username, nama],
    );
    await db.query("insert into private.user_credentials (user_id, password_hash) values ($1, $2)", [row.id, hash]);
    await db.query(
      "insert into public.audit_logs (table_name, record_id, action, new_data) values ('akun_admin', $1, 'EVENT', $2)",
      [row.id, JSON.stringify({ aksi: "Super Admin dibuat lewat CLI", username })],
    );
    await db.query("commit");
    console.log(`Super Admin dibuat.\n  Username   : ${username}\n  Kata sandi : ${sandi}\nCatat sekarang; kata sandi ini tidak ditampilkan lagi. Ganti setelah login pertama.`);
  } else {
    if (!existing) throw new Error("Belum ada Super Admin. Pakai perintah buat.");
    const sandi = password();
    const hash = await bcrypt.hash(sandi, 10);
    await db.query("begin");
    // password_changed_at kosong = pengingat ganti sandi muncul; sesi lama ditolak
    await db.query(
      `insert into private.user_credentials (user_id, password_hash, password_changed_at, sessions_valid_after)
       values ($1, $2, null, date_trunc('second', now()))
       on conflict (user_id) do update set password_hash = excluded.password_hash, password_changed_at = null,
         sessions_valid_after = now(), updated_at = now()`,
      [existing.id, hash],
    );
    await db.query("update public.profiles set is_active = true, deleted_at = null where id = $1", [existing.id]);
    await db.query("delete from private.login_attempts where username = $1", [existing.username]);
    await db.query(
      "insert into public.audit_logs (table_name, record_id, action, new_data) values ('akun_admin', $1, 'EVENT', $2)",
      [existing.id, JSON.stringify({ aksi: "reset kata sandi Super Admin lewat CLI", username: existing.username })],
    );
    await db.query("commit");
    console.log(`Kata sandi Super Admin direset.\n  Username   : ${existing.username}\n  Kata sandi : ${sandi}\nSemua sesi lama dikeluarkan. Ganti kata sandi setelah login.`);
  }
} catch (e) {
  await db.query("rollback").catch(() => {});
  console.error(`Gagal: ${e.message}`);
  process.exitCode = 1;
} finally {
  await db.end();
}
