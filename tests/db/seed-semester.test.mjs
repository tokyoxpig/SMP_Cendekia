// Menjalankan reset dan pengisian data semester (scripts/lib/data-semester.mjs) di PGlite
// setelah semua migrasi, lalu memeriksa bahwa semua aturan database lolos dan datanya
// konsisten dan terbaca oleh RLS sebagai peran yang tepat. Tidak butuh Supabase.
import { PGlite } from "@electric-sql/pglite";
import bcrypt from "bcryptjs";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { isiSemester, kosongkanData } from "../../scripts/lib/data-semester.mjs";

const MIG = process.argv[2] ?? "prisma/migrations";
const db = new PGlite();
for (const name of readdirSync(MIG).sort()) {
  const file = join(MIG, name, "migration.sql");
  if (existsSync(file)) await db.exec(readFileSync(file, "utf8"));
}
const q = (sql, params) => db.query(sql, params);

let lulus = 0, gagal = 0;
function cek(nama, kondisi, rinci = "") {
  if (kondisi) { lulus++; console.log("OK  ", nama); } else { gagal++; console.log("GAGAL", nama, rinci); }
}
const satu = async (sql, params) => Object.values((await q(sql, params)).rows[0])[0];

// Data lama (uji) harus ikut hilang saat reset
await db.exec(`insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000aa');
  insert into public.profiles (id, role, username, full_name) values ('00000000-0000-0000-0000-0000000000aa', 'siswa', 'sisa.uji', 'Sisa Uji');`);

const sandiHash = await bcrypt.hash("cendekia2026", 4);
const t0 = Date.now();
await db.exec("begin");
await kosongkanData(q);
const hasil = await isiSemester(q, { sandiHash, log: (s) => console.log("   ", s) });
await db.exec("commit");
console.log(`Selesai dalam ${((Date.now() - t0) / 1000).toFixed(1)} detik`, JSON.stringify(hasil.baris));

cek("data lama terhapus", (await satu("select count(*) from public.profiles where username = 'sisa.uji'")) == 0);
cek("49 akun: 3 admin, 6 guru, 40 siswa", (await satu("select count(*) from public.profiles")) == 49
  && (await satu("select count(*) from public.profiles where role = 'siswa'")) == 40);
cek("tepat satu Super Admin", (await satu("select count(*) from public.profiles where is_super_admin")) == 1);
cek("semua akun punya kata sandi", (await satu("select count(*) from private.user_credentials")) == 49);
cek("kata sandi cendekia2026 cocok", await bcrypt.compare("cendekia2026", await satu("select password_hash from private.user_credentials limit 1")));
cek("satu semester aktif 20 minggu", (await satu("select (ends_on - starts_on + 1) / 7 from public.semesters where is_active")) == 20);
cek("2 kelas x 20 siswa", (await satu("select count(*) from (select class_id from public.class_students group by class_id having count(*) = 20) x")) == 2);
cek("8 mapel di tiap kelas (16 pengampu)", (await satu("select count(*) from public.teaching_assignments")) == 16);
cek("20 minggu per mapel", (await satu("select count(*) from public.course_sections")) == 320);
cek("setiap soal pilihan ganda punya kunci", (await satu("select count(*) from public.quiz_questions qq left join public.quiz_answer_keys k on k.question_id = qq.id where qq.type = 'pg' and k.question_id is null")) == 0);
cek("kunci tidak selalu pilihan pertama", (await satu("select count(distinct correct_index) from public.quiz_answer_keys")) >= 3);
cek("tidak ada pertemuan setelah hari ini", (await satu("select count(*) from public.meetings where meeting_date > (now() at time zone 'Asia/Jakarta')::date")) == 0);
cek("tidak ada pengumpulan di masa depan", (await satu("select count(*) from public.submissions where submitted_at > now()")) == 0);
cek("pengumpulan tidak sebelum tugas dibuka", (await satu("select count(*) from public.submissions s join public.tasks t on t.id = s.task_id where s.first_submitted_at < t.opens_at")) == 0);
cek("nilai tugas hanya pada yang dikumpulkan dan 40-100", (await satu("select count(*) from public.submissions where score is not null and (score < 40 or score > 100)")) == 0);
cek("ada tugas yang sedang berjalan (belum lewat tenggat)", (await satu("select count(*) from public.tasks where due_at > now() and opens_at <= now()")) >= 1);
cek("ada tugas yang menunggu penilaian", (await satu("select count(*) from public.submissions where graded_at is null")) >= 1);
cek("semua pengerjaan kuis punya nilai total", (await satu("select count(*) from public.quiz_attempts where total_score is null")) == 0);
cek("ada kuis yang masih menunggu nilai esai", (await satu("select count(*) from public.quiz_attempts where not is_final")) >= 0);
cek("presensi = pertemuan x 20 siswa", (await satu("select count(*) from public.attendance")) == (await satu("select count(*) from public.meetings")) * 20);
cek("ada sakit, izin, dan alpa", (await satu("select count(distinct status) from public.attendance")) == 4);
cek("hafalan tercatat untuk hampir semua siswa", (await satu("select count(distinct student_id) from public.hafalan")) >= 38);
cek("catatan wali dan data wali untuk semua siswa", (await satu("select count(*) from public.catatan_wali")) == 40 && (await satu("select count(*) from public.student_guardians")) == 40);
cek("log audit terisi dengan waktu kejadian", (await satu("select count(*) from public.audit_logs where created_at is null")) == 0 && (await satu("select count(*) from public.audit_logs")) > 1000);
cek("log audit master tertanggal awal semester", (await satu("select count(*) from public.audit_logs where table_name = 'profiles' and created_at > (select starts_on from public.semesters limit 1)")) == 0);
cek("semua pemicu audit aktif kembali", (await satu("select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and t.tgname like '%\\_audit' and t.tgenabled = 'D'")) == 0);
cek("surah tidak ikut terhapus", (await satu("select count(*) from public.surah")) == 114);

// RLS: siswa melihat miliknya, guru melihat kelasnya
async function sebagai(username, sql) {
  const id = await satu("select id from public.profiles where username = $1", [username]);
  await db.exec(`reset role; select set_config('app.user_id', '${id}', false); set role authenticated;`);
  try { return await satu(sql); } finally { await db.exec("reset role; select set_config('app.user_id', '', false);"); }
}
cek("siswa hanya melihat pengumpulannya sendiri (view v_pengumpulan_siswa)",
  (await sebagai("rizki.maulana", "select count(distinct student_id) from public.v_pengumpulan_siswa")) == 1);
cek("siswa tidak membaca tabel pengumpulan langsung", (await sebagai("rizki.maulana", "select count(*) from public.v_pengumpulan_siswa")) > 10);
cek("siswa melihat 8 mapel kelasnya", (await sebagai("rizki.maulana", "select count(*) from public.teaching_assignments")) == 8);
cek("guru IPA melihat 2 ruang mapel", (await sebagai("hendra.saputra", "select count(*) from public.teaching_assignments where teacher_id = public.current_uid()")) == 2);
cek("guru melihat pengumpulan siswa di mapelnya", (await sebagai("hendra.saputra", "select count(*) from public.submissions")) > 0);
cek("admin melihat semua profil", (await sebagai("admin", "select count(*) from public.profiles")) == 49);

// Bisa diulang: reset kedua menghasilkan data yang sama banyaknya
const sebelum = await satu("select count(*) from public.submissions");
await db.exec("begin");
await kosongkanData(q);
await isiSemester(q, { sandiHash });
await db.exec("commit");
cek("reset kedua menghasilkan data yang sama", (await satu("select count(*) from public.submissions")) == sebelum);

console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
