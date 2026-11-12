// Mengosongkan semua data aplikasi (akun, akademik, log, berkas unggahan) lalu mengisinya
// dengan data dummy satu semester (20 minggu) untuk semua peran. Dipakai untuk menyiapkan
// pilot Vercel + Supabase atau demo, menggantikan `npm run seed` dan `npm run seed:demo`.
//
//   node --env-file=.env.local scripts/reset-seed-semester.mjs              hanya menampilkan rencana (tidak mengubah apa pun)
//   node --env-file=.env.local scripts/reset-seed-semester.mjs --jalankan   benar-benar mereset dan mengisi
//
// Opsi:
//   --mulai=2026-08-03   Senin minggu pertama (bawaan 2026-08-03; minggu ke-20 berakhir 140 hari kemudian)
//   --tanpa-berkas       jangan hapus berkas di Storage (materi, tugas)
//   --tanpa-cadangan     jangan simpan snapshot data lama ke ./backups
//
// Reset dan pengisian berjalan dalam SATU transaksi: bila ada yang gagal, data lama tetap utuh.
// Sebelum itu data lama disimpan ke backups/sebelum-reset-<waktu>.json.gz (berisi hash kata sandi,
// folder backups sudah masuk .gitignore). Kata sandi semua akun: SEED_PASSWORD, bawaan cendekia2026.
import bcrypt from "bcryptjs";
import { createClient } from "@supabase/supabase-js";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import pg from "pg";
import { TABEL_DIKOSONGKAN, isiSemester, kosongkanData } from "./lib/data-semester.mjs";

const args = process.argv.slice(2);
const jalankan = args.includes("--jalankan");
const tanpaBerkas = args.includes("--tanpa-berkas");
const tanpaCadangan = args.includes("--tanpa-cadangan");
const mulai = args.find((a) => a.startsWith("--mulai="))?.slice(8) ?? "2026-08-03";
if (!/^\d{4}-\d{2}-\d{2}$/.test(mulai) || new Date(`${mulai}T00:00:00Z`).getUTCDay() !== 1) {
  console.error("--mulai harus berformat YYYY-MM-DD dan jatuh pada hari Senin.");
  process.exit(1);
}

const url = process.env.MIGRATION_DATABASE_URL;
if (!url) {
  console.error("Isi MIGRATION_DATABASE_URL di .env.local terlebih dahulu.");
  process.exit(1);
}
const PASSWORD = process.env.SEED_PASSWORD ?? "cendekia2026";
const BUCKETS = ["materi", "tugas"];

// ---- Storage ----
const driver = process.env.STORAGE_DRIVER ?? "supabase";
let storage = null;
if (driver === "supabase") {
  const sUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (sUrl && sKey) storage = createClient(sUrl, sKey, { auth: { persistSession: false, autoRefreshToken: false } }).storage;
}
async function daftarBerkas(bucket, prefix = "") {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await storage.from(bucket).list(prefix, { limit: 1000, offset });
    if (error) throw new Error(`${bucket}/${prefix}: ${error.message}`);
    for (const item of data) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) out.push(...(await daftarBerkas(bucket, path)));
      else out.push(path);
    }
    if (data.length < 1000) break;
  }
  return out;
}
const dirDisk = (b) => join(resolve(process.env.STORAGE_DIR ?? "./data/berkas"), b);

const client = new pg.Client({ connectionString: url });
await client.connect();
const q = (sql, params) => client.query(sql, params);

try {
  const u = new URL(url);
  console.log(`Database : ${u.hostname}${u.pathname} (pengguna ${decodeURIComponent(u.username)})`);
  console.log(`Berkas   : ${driver}${driver === "supabase" && !storage ? " (kunci Supabase belum diisi, berkas tidak disentuh)" : ""}`);
  console.log(`Semester : minggu pertama ${mulai}\n`);

  // Isi saat ini
  const { rows: tabel } = await q(
    "select table_schema s, table_name t from information_schema.tables where table_schema in ('public', 'private') and table_type = 'BASE TABLE' order by 1, 2",
  );
  // Tabel yang ikut terhapus oleh TRUNCATE ... CASCADE: tabel akar dan semua yang merujuknya lewat foreign key
  const { rows: ikut } = await q(
    `with recursive dep(oid) as (
       select unnest($1::text[])::regclass::oid
       union
       select c.conrelid from pg_constraint c join dep d on c.confrelid = d.oid where c.contype = 'f'
     )
     select n.nspname || '.' || c.relname nama from dep join pg_class c on c.oid = dep.oid join pg_namespace n on n.oid = c.relnamespace`,
    [TABEL_DIKOSONGKAN],
  );
  const terhapus = new Set(ikut.map((r) => r.nama));
  const sekarang = [];
  for (const { s, t } of tabel) {
    const { rows } = await q(`select count(*)::int n from ${s}.${t}`);
    if (rows[0].n) sekarang.push({ tabel: `${s}.${t}`, baris: rows[0].n, nasib: terhapus.has(`${s}.${t}`) ? "dihapus" : "dipertahankan" });
  }
  console.log("Isi database sekarang:");
  console.table(sekarang);
  const { rows: uji } = await q(
    `select (select count(*) from public.tasks where title like '[UJI%')::int tugas, (select count(*) from public.quizzes where title like '[UJI%')::int kuis,
            (select count(*) from public.materials where title like '[UJI%')::int materi, (select count(*) from public.course_sections where title like '[UJI%')::int minggu`,
  );
  console.log(`Data uji berawalan [UJI: ${JSON.stringify(uji[0])}`);

  let berkas = { materi: [], tugas: [] };
  if (!tanpaBerkas && storage) {
    for (const b of BUCKETS) berkas[b] = await daftarBerkas(b).catch((e) => { console.log(`  (bucket ${b}: ${e.message})`); return []; });
    console.log(`Berkas di Storage: materi ${berkas.materi.length}, tugas ${berkas.tugas.length}`);
  } else if (!tanpaBerkas && driver === "disk") {
    console.log(`Berkas disk di ${dirDisk("")} akan dikosongkan.`);
  }

  if (!jalankan) {
    console.log(`
Ini hanya rencana, belum ada yang diubah. Yang akan terjadi bila dijalankan:
  1. Snapshot data lama ke ./backups (kecuali --tanpa-cadangan)
  2. Dalam satu transaksi: hapus semua akun dan data akademik, lalu isi data semester 20 minggu
     (3 admin termasuk Super Admin, 6 guru, 40 siswa di VIII-A dan VIII-B, kata sandi semua akun: ${PASSWORD})
  3. Hapus berkas di Storage (kecuali --tanpa-berkas)

Untuk menjalankan: tambahkan --jalankan`);
  } else {
    // 1. Snapshot
    if (!tanpaCadangan) {
      const snap = {};
      for (const { s, t } of tabel) snap[`${s}.${t}`] = (await q(`select coalesce(json_agg(x), '[]'::json) d from ${s}.${t} x`)).rows[0].d;
      mkdirSync("backups", { recursive: true });
      const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
      const file = join("backups", `sebelum-reset-${stamp}.json.gz`);
      writeFileSync(file, gzipSync(JSON.stringify(snap)));
      console.log(`\nSnapshot data lama: ${file}`);
    }

    // 2. Reset dan isi dalam satu transaksi
    const sandiHash = await bcrypt.hash(PASSWORD, 10);
    console.log("Mereset dan mengisi data (satu transaksi)...");
    await q("begin");
    let hasil;
    try {
      await kosongkanData(q);
      hasil = await isiSemester(q, { sandiHash, mulai, log: (s) => console.log("  " + s) });
      await q("commit");
    } catch (e) {
      await q("rollback").catch(() => {});
      console.error(`\nGAGAL, data lama tidak berubah: ${e.message}`);
      process.exitCode = 1;
      throw e;
    }
    console.log("Basis data selesai.");

    // 3. Berkas
    if (!tanpaBerkas && storage) {
      for (const b of BUCKETS) {
        for (let i = 0; i < berkas[b].length; i += 100) {
          const { error } = await storage.from(b).remove(berkas[b].slice(i, i + 100));
          if (error) console.log(`  (bucket ${b}: ${error.message})`);
        }
      }
      console.log(`Berkas Storage dihapus: materi ${berkas.materi.length}, tugas ${berkas.tugas.length}`);
    } else if (!tanpaBerkas && driver === "disk") {
      for (const b of BUCKETS) if (existsSync(dirDisk(b))) { for (const f of readdirSync(dirDisk(b))) rmSync(join(dirDisk(b), f), { recursive: true, force: true }); }
      console.log("Berkas disk dikosongkan.");
    }

    console.log(`
Selesai. Hari ini minggu ke-${hasil.mingguKini} dari 20. Kata sandi semua akun: ${PASSWORD}
  Super Admin : superadmin
  Admin       : admin, admin.kurikulum
  Guru        : hendra.saputra, rahmi.fitria, fauzan.akbar, nurhayati.ismail, marzuki.daud, mutia.rahmah
  Siswa       : rizki.maulana (VIII-A), syahrul.ramadhan (VIII-B), dan 38 siswa lain (daftar: docs/AKUN-UJI.md)`);
  }
} finally {
  await client.end();
}
