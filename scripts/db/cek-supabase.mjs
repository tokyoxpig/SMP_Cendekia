// Pemeriksaan baca-saja sebelum memasang migrasi fondasi v1.3 ke database pilot.
// Menampilkan migrasi mana yang sudah terpasang (untuk baseline Prisma), hak role
// pemilik, dan data yang bisa membuat migrasi berikutnya gagal. Tidak mengubah apa pun.
// Pakai: node --env-file=.env.local scripts/db/cek-supabase.mjs
import pg from "pg";

const url = process.env.MIGRATION_DATABASE_URL;
if (!url) {
  console.error("MIGRATION_DATABASE_URL belum diisi di .env.local");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query("begin transaction read only");
const one = async (sql) => (await client.query(sql)).rows[0];
const has = async (sql) => Boolean(Object.values(await one(sql))[0]);

const info = await one(`
  select version() as versi, current_user as pengguna, r.rolsuper as superuser, r.rolbypassrls as bypassrls,
         pg_has_role(current_user, 'authenticated', 'member') as anggota_authenticated,
         exists (select 1 from pg_auth_members m join pg_roles g on g.oid = m.roleid
                 where g.rolname = 'authenticated' and m.member = r.oid and m.admin_option) as bisa_grant_authenticated,
         current_setting('TimeZone') as zona_waktu
  from pg_roles r where r.rolname = current_user`);
console.log("\n== Koneksi ==");
console.table(info);

// Penanda tiap migrasi lama: true bila efeknya sudah ada di database
const fn = (name) => `select to_regprocedure('public.${name}') is not null`;
const col = (table, column) =>
  `select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = '${table}' and column_name = '${column}')`;
const markers = [
  ["20261010000100_schema", "select to_regclass('public.profiles') is not null"],
  ["20261010000200_access", fn("auth_role()")],
  ["20261010000300_logic", fn("start_quiz(uuid)")],
  ["20261010000400_audit", fn("audit_trigger()")],
  ["20261010000500_storage", "select exists (select 1 from storage.buckets where id = 'materi')"],
  ["20261010000600_admin_rpc", fn("activate_semester(uuid)")],
  ["20261010000700_sections", "select to_regclass('public.course_sections') is not null"],
  ["20261010000800_participants", fn("course_participants(uuid)")],
  ["20261010000900_course_visits", "select to_regclass('public.course_visits') is not null"],
  ["20261010001000_remove_parent_role", "select exists (select 1 from pg_constraint where conname = 'profiles_no_parent_role')"],
  ["20261011000100_quiz_options", col("quizzes", "shuffle_questions")],
  ["20261011000200_copy_content", fn("my_teaching_history()")],
  ["20261011000300_recent_courses", fn("my_recent_courses(integer)")],
  ["20261011000400_submission_types", col("tasks", "submission_types")],
  ["20261011000500_activity_log", "select to_regclass('public.activity_log') is not null"],
  ["20261019000100_app_events", fn("log_event(text,text,jsonb)")],
  ["20261019000200_wali_dan_super_admin", col("profiles", "is_super_admin")],
  ["20261019000300_kenaikan", fn("promote_class(uuid,uuid,uuid,uuid[])")],
  ["20261019000400_tahfiz", "select to_regclass('public.hafalan') is not null"],
  ["20261020000100_rekap_rata_rata", `select not (${col("teaching_assignments", "bobot_tugas")})`],
  ["20261020000200_pilihan_ganda_lima", "select exists (select 1 from pg_constraint where conname = 'quiz_questions_pg_valid' and pg_get_constraintdef(oid) like '%<= 5%')"],
  ["20261020000300_kuis_tanpa_pembahasan", `select not (${col("quizzes", "review_mode")})`],
  ["20261020000400_log_audit_v13", "select exists (select 1 from pg_proc where proname = 'log_event' and prosrc like '%daftar_akun%')"],
];
console.log("\n== Migrasi lama yang sudah terpasang ==");
const status = [];
for (const [name, sql] of markers) {
  let ok;
  try {
    ok = await has(sql);
  } catch {
    ok = false;
  }
  status.push({ migrasi: name, terpasang: ok });
}
console.table(status);
console.log("Tabel _prisma_migrations ada:", await has("select to_regclass('public._prisma_migrations') is not null"));

console.log("\n== Data yang perlu diperhatikan ==");
const data = await one(`
  select
    (select count(*) from auth.users)::int as akun_auth,
    (select count(*) from auth.users where encrypted_password like '$2%')::int as hash_bcrypt,
    (select count(*) from public.profiles)::int as profil,
    (select count(*) from public.profiles p where not exists (select 1 from auth.users u where u.id = p.id))::int as profil_tanpa_akun_auth,
    (select count(*) from (select nomor_induk from public.profiles
       where role = 'siswa' and deleted_at is null and nomor_induk is not null
       group by nomor_induk having count(*) > 1) d)::int as nisn_ganda,
    (select count(*) from public.quizzes where is_published and (opens_at is null or closes_at is null))::int as kuis_terbit_tanpa_jadwal,
    (select count(*) from public.quiz_questions where type = 'pg' and jsonb_array_length(options) > 5)::int as soal_pg_lebih_5`);
console.table(data);

await client.query("rollback");
await client.end();
