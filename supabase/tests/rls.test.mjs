// Menjalankan migrasi LMS di PGlite dengan tiruan skema auth/storage Supabase,
// lalu menguji RLS & aturan bisnis per role.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const MIG = process.argv[2];
const db = new PGlite();

const stub = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage;
grant usage on schema public, auth, storage to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security;
grant all on storage.objects to authenticated;
create function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
grant execute on function storage.foldername(text) to authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`;
await db.exec(stub);

for (const f of readdirSync(MIG).sort()) {
  try {
    await db.exec(readFileSync(join(MIG, f), "utf8"));
    console.log("OK  migrasi", f);
  } catch (e) {
    console.log("ERR migrasi", f, e.message);
    process.exit(1);
  }
}

const ids = {
  admin: "00000000-0000-0000-0000-00000000000a",
  guru1: "00000000-0000-0000-0000-0000000000a1",
  guru2: "00000000-0000-0000-0000-0000000000a2",
  sA: "00000000-0000-0000-0000-0000000000b1",
  sB: "00000000-0000-0000-0000-0000000000b2",
  nonaktif: "00000000-0000-0000-0000-0000000000d1",
};
await db.exec(`
insert into auth.users (id) values ${Object.values(ids).map((i) => `('${i}')`).join(",")};
insert into public.profiles (id, role, username, full_name, is_active) values
 ('${ids.admin}','admin','admin','Najwa Amalia', true),
 ('${ids.guru1}','guru','guru.ipa','Ustad Hendra', true),
 ('${ids.guru2}','guru','guru.mtk','Ustazah Rahmi', true),
 ('${ids.sA}','siswa','rizki','Rizki Maulana', true),
 ('${ids.sB}','siswa','cut.nyak','Cut Nyak Aisyah', true),
 ('${ids.nonaktif}','siswa','keluar','Siswa Keluar', false);
insert into public.semesters (id, tahun_ajaran, periode, is_active) values ('10000000-0000-0000-0000-000000000001','2026/2027','Ganjil', true);
insert into public.subjects (id, kode, nama, color) values ('20000000-0000-0000-0000-000000000001','IPA','Ilmu Pengetahuan Alam','daun'),('20000000-0000-0000-0000-000000000002','MTK','Matematika','laut');
insert into public.classes (id, semester_id, nama, tingkat) values ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','VIII-A',8),('30000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','VIII-B',8);
insert into public.class_students values ('30000000-0000-0000-0000-000000000001','${ids.sA}', now()),('30000000-0000-0000-0000-000000000002','${ids.sB}', now()),('30000000-0000-0000-0000-000000000001','${ids.nonaktif}', now());
insert into public.teaching_assignments (id, class_id, subject_id, teacher_id) values
 ('40000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','${ids.guru1}'),
 ('40000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','${ids.guru2}');
insert into public.tasks (id, ta_id, title, due_at, allow_late) values
 ('50000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','Laporan fotosintesis', now() + interval '1 day', true),
 ('50000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000001','Tugas lewat', now() - interval '1 day', false);
insert into public.quizzes (id, ta_id, title, duration_minutes, is_published) values ('60000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','Kuis sel', 20, true);
insert into public.quiz_questions (id, quiz_id, position, type, prompt, options, correct_index, points) values
 ('70000000-0000-0000-0000-000000000001','60000000-0000-0000-0000-000000000001',1,'pg','Organel fotosintesis?','["Mitokondria","Kloroplas","Ribosom"]',1,2),
 ('70000000-0000-0000-0000-000000000002','60000000-0000-0000-0000-000000000001',2,'esai','Jelaskan fungsi klorofil',null,null,2);
`);

let pass = 0, fail = 0;
async function as(who, sql, params) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${ids[who] ?? ""}', false); set role authenticated;`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec("reset role;");
  }
}
async function expect(name, fn, check) {
  try {
    const r = await fn();
    const ok = check(r, null);
    ok ? pass++ : fail++;
    console.log(ok ? "PASS" : "FAIL", name, ok ? "" : JSON.stringify(r?.rows ?? r));
  } catch (e) {
    const ok = check(null, e);
    ok ? pass++ : fail++;
    console.log(ok ? "PASS" : "FAIL", name, ok ? `(${e.message})` : e.message);
  }
}
const rows = (n) => (r) => r && r.rows.length === n;
const err = (r, e) => !!e;
const noRowsAffected = (r, e) => !e && r.affectedRows === 0;

// --- Siswa -----------------------------------------------------------
await expect("siswa A melihat tugas kelasnya", () => as("sA", "select id from tasks"), rows(2));
await expect("siswa B tidak melihat tugas kelas A", () => as("sB", "select id from tasks"), rows(0));
await expect("siswa A tidak bisa membaca soal/kunci kuis langsung", () => as("sA", "select * from quiz_questions"), rows(0));
await expect("siswa A kumpulkan tugas (score disisipkan diabaikan)", () => as("sA", `insert into submissions (task_id, student_id, link_url, score) values ('50000000-0000-0000-0000-000000000001', '${ids.sA}', 'https://drive.google.com/x', 100) returning score, is_late`), (r) => r && r.rows[0].score === null && r.rows[0].is_late === false);
await expect("siswa A ditolak kumpulkan tugas lewat tenggat (allow_late=false)", () => as("sA", `insert into submissions (task_id, student_id, link_url) values ('50000000-0000-0000-0000-000000000002', '${ids.sA}', 'https://x.id')`), err);
await expect("siswa A tanpa berkas & tautan ditolak (R-11)", () => as("sA", `update submissions set link_url = null where student_id = '${ids.sA}'`), err);
await expect("siswa B tidak bisa mengumpulkan atas nama A", () => as("sB", `insert into submissions (task_id, student_id, link_url) values ('50000000-0000-0000-0000-000000000001', '${ids.sA}', 'https://x.id')`), err);
await expect("siswa B tidak melihat pengumpulan A", () => as("sB", "select * from submissions"), rows(0));
await expect("siswa nonaktif tidak melihat apa pun", () => as("nonaktif", "select id from tasks"), rows(0));

// --- Kuis ------------------------------------------------------------
let attempt;
await expect("siswa A mulai kuis", async () => { const r = await as("sA", "select start_quiz('60000000-0000-0000-0000-000000000001') as id"); attempt = r.rows[0].id; return r; }, rows(1));
await expect("lembar soal tidak memuat kunci", () => as("sA", "select get_quiz_paper($1) as p", [attempt]), (r) => r && !JSON.stringify(r.rows[0].p).includes("correct_index") && r.rows[0].p.questions.length === 2);
await expect("siswa B tidak bisa membuka lembar A", () => as("sB", "select get_quiz_paper($1)", [attempt]), err);
await expect("siswa B tidak bisa mulai kuis kelas lain", () => as("sB", "select start_quiz('60000000-0000-0000-0000-000000000001')"), err);
await expect("submit kuis: PG benar otomatis 2/4 = 50, belum final karena esai", () => as("sA", "select submit_quiz($1, $2::jsonb) as r", [attempt, JSON.stringify([{ question_id: "70000000-0000-0000-0000-000000000001", choice_index: 1 }, { question_id: "70000000-0000-0000-0000-000000000002", essay_text: "Menyerap cahaya" }])]), (r) => r && Number(r.rows[0].r.total_score) === 50 && r.rows[0].r.is_final === false);
await expect("start_quiz lagi mengembalikan attempt yang sama (sekali kerja)", () => as("sA", "select start_quiz('60000000-0000-0000-0000-000000000001') as id"), (r) => r && r.rows[0].id === attempt);
await expect("save_answer setelah submit ditolak", () => as("sA", "select save_answer($1, '70000000-0000-0000-0000-000000000001', 0, null)", [attempt]), err);

// --- Guru ------------------------------------------------------------
await expect("guru2 tidak bisa menilai esai kelas guru1", () => as("guru2", "select grade_essay($1, '70000000-0000-0000-0000-000000000002', 2)", [attempt]), err);
await expect("guru1 nilai esai melebihi poin ditolak", () => as("guru1", "select grade_essay($1, '70000000-0000-0000-0000-000000000002', 5)", [attempt]), err);
await expect("guru1 nilai esai -> final 100", async () => { await as("guru1", "select grade_essay($1, '70000000-0000-0000-0000-000000000002', 2)", [attempt]); return as("sA", "select total_score, is_final from quiz_attempts"); }, (r) => r && Number(r.rows[0].total_score) === 100 && r.rows[0].is_final === true);
await expect("guru1 PG tanpa kunci ditolak (US-6)", () => as("guru1", `insert into quiz_questions (quiz_id, type, prompt, options) values ('60000000-0000-0000-0000-000000000001','pg','Soal?','["a","b"]')`), err);
await expect("guru1 menilai tugas, file/tautan siswa tidak bisa diubah guru", () => as("guru1", `update submissions set score = 88, feedback = 'Bagus', link_url = 'https://hack.id' where student_id = '${ids.sA}' returning score, link_url, graded_at`), (r) => r && Number(r.rows[0].score) === 88 && r.rows[0].link_url === "https://drive.google.com/x" && r.rows[0].graded_at);
await expect("siswa A tidak bisa mengganti jawaban setelah dinilai (R-04)", () => as("sA", `update submissions set link_url = 'https://baru.id' where student_id = '${ids.sA}'`), (r, e) => !!e || r.affectedRows === 0);
await expect("guru2 tidak melihat siswa kelas guru1", () => as("guru2", `select * from profiles where id = '${ids.sA}'`), rows(0));
await expect("guru1 melihat siswa kelasnya", () => as("guru1", `select * from profiles where id = '${ids.sA}'`), rows(1));
await expect("guru1 buat pertemuan + presensi", async () => {
  await as("guru1", `insert into meetings (id, ta_id, number, topic) values ('80000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001',1,'Sel')`);
  return as("guru1", `insert into attendance (meeting_id, student_id, status) values ('80000000-0000-0000-0000-000000000001','${ids.sA}','hadir') returning recorded_by`);
}, (r) => r && r.rows[0].recorded_by === ids.guru1);
await expect("guru2 tidak bisa mengisi presensi kelas guru1", () => as("guru2", `insert into attendance (meeting_id, student_id, status) values ('80000000-0000-0000-0000-000000000001','${ids.sA}','alpa')`), err);

// --- Minggu (outline mapel) -------------------------------------------
await expect("guru1 buat minggu + materi di dalamnya", async () => {
  await as("guru1", `insert into course_sections (id, ta_id, position, title) values ('90000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001',1,'Minggu 1 - Sel'), ('90000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000001',2,'Minggu 2 - Draf')`);
  await as("guru1", `update course_sections set is_published = false where id = '90000000-0000-0000-0000-000000000002'`);
  return as("guru1", `insert into materials (ta_id, title, section_id) values ('40000000-0000-0000-0000-000000000001','Sel hewan','90000000-0000-0000-0000-000000000001') returning section_id`);
}, rows(1));
await expect("siswa A melihat minggu terbit saja", () => as("sA", "select id from course_sections"), rows(1));
await expect("siswa B tidak melihat minggu kelas A", () => as("sB", "select id from course_sections"), rows(0));
await expect("siswa A tidak bisa menambah minggu", () => as("sA", "insert into course_sections (ta_id, title) values ('40000000-0000-0000-0000-000000000001','x')"), err);
await expect("guru2 tidak bisa mengubah minggu guru1", () => as("guru2", "update course_sections set title = 'x'"), noRowsAffected);
await expect("item tidak bisa ditaruh di minggu kelas-mapel lain", () => as("guru2", `insert into tasks (ta_id, title, due_at, section_id) values ('40000000-0000-0000-0000-000000000002','x', now(), '90000000-0000-0000-0000-000000000001')`), err);

// --- Peserta kelas-mapel ----------------------------------------------
await expect("siswa A melihat peserta kelasnya (guru + siswa aktif, tanpa yang nonaktif)", () => as("sA", "select full_name, role from course_participants('40000000-0000-0000-0000-000000000001')"), (r) => r && r.rows.length === 2 && r.rows.some((x) => x.role === "guru"));
await expect("siswa B tidak melihat peserta kelas A", () => as("sB", "select * from course_participants('40000000-0000-0000-0000-000000000001')"), rows(0));
await expect("akses terakhir siswa A tercatat setelah membuka mapel", async () => {
  await as("sA", "select touch_course('40000000-0000-0000-0000-000000000001')");
  return as("guru1", `select last_seen_at from course_participants('40000000-0000-0000-0000-000000000001') where id = '${ids.sA}'`);
}, (r) => r && r.rows.length === 1 && r.rows[0].last_seen_at);
await expect("siswa B tidak bisa mencatat kunjungan ke kelas A", async () => {
  await as("sB", "select touch_course('40000000-0000-0000-0000-000000000001')");
  return as("admin", `select * from course_participants('40000000-0000-0000-0000-000000000001') where id = '${ids.sB}'`);
}, rows(0));
await expect("tabel kunjungan tidak bisa dibaca langsung", () => as("sA", "select * from course_visits"), err);
await expect("guru2 tidak melihat peserta kelas guru1", () => as("guru2", "select * from course_participants('40000000-0000-0000-0000-000000000001')"), rows(0));

// --- Admin (R-09) ----------------------------------------------------
await expect("admin tidak bisa mengubah tugas", () => as("admin", "update tasks set title = 'x'"), noRowsAffected);
await expect("admin tidak bisa menambah materi", () => as("admin", "insert into materials (ta_id, title) values ('40000000-0000-0000-0000-000000000001','x')"), err);
await expect("admin tidak bisa mengubah nilai", () => as("admin", "update submissions set score = 10"), (r, e) => !!e || r.affectedRows === 0);
await expect("admin bisa mengelola mapel", () => as("admin", "insert into subjects (kode, nama) values ('PKN','Pendidikan Pancasila') returning id"), rows(1));
await expect("admin tidak bisa mengaktifkan 2 semester", () => as("admin", "insert into semesters (tahun_ajaran, periode, is_active) values ('2026/2027','Genap', true)"), err);
await expect("guru tidak bisa mengelola mapel", () => as("guru1", "insert into subjects (kode, nama) values ('SBK','Seni') returning id"), err);

// --- Peran orang tua dihapus -------------------------------------------
await expect("akun dengan peran ortu tidak bisa dibuat lagi", () => as("admin", `update profiles set role = 'ortu' where id = '${ids.sB}'`), (r, e) => !!e && /profiles_no_parent_role/.test(e.message));

// --- Rekap & audit -------------------------------------------------------
await expect("rekap siswa A hanya baris miliknya, nilai akhir 72 (tugas 44, kuis 100)", () => as("sA", "select student_id, nilai_tugas, nilai_kuis, nilai_akhir from v_rekap_nilai"), (r) => r && r.rows.length === 1 && Number(r.rows[0].nilai_akhir) === 72);
await expect("rekap siswa B tidak berisi data A", () => as("sB", `select * from v_rekap_nilai where student_id = '${ids.sA}'`), rows(0));
await expect("audit mencatat penilaian guru1", () => as("admin", `select * from audit_logs where table_name = 'submissions' and action = 'UPDATE' and actor_id = '${ids.guru1}'`), (r) => r && r.rows.length >= 1);
await expect("non-admin tidak bisa membaca audit", () => as("guru1", "select * from audit_logs"), rows(0));
await expect("audit tidak bisa dihapus", () => as("admin", "delete from audit_logs"), noRowsAffected);

// --- Storage ------------------------------------------------------------
await expect("siswa A unggah ke folder miliknya", () => as("sA", `insert into storage.objects (bucket_id, name) values ('tugas', '50000000-0000-0000-0000-000000000001/${ids.sA}/laporan.pdf') returning id`), rows(1));
await expect("siswa B tidak bisa unggah ke folder A", () => as("sB", `insert into storage.objects (bucket_id, name) values ('tugas', '50000000-0000-0000-0000-000000000001/${ids.sA}/x.pdf')`), err);
await expect("siswa B tidak melihat berkas A", () => as("sB", "select * from storage.objects"), rows(0));
await expect("guru1 melihat berkas tugas kelasnya", () => as("guru1", "select * from storage.objects where bucket_id = 'tugas'"), rows(1));

// --- Kuis: acak & pembahasan -----------------------------------------------
await db.exec(`
insert into public.quizzes (id, ta_id, title, duration_minutes, is_published, shuffle_questions, shuffle_options, review_mode, closes_at)
values ('60000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000001','Kuis acak', 20, true, true, true, 'setelah_tutup', now() + interval '1 day');
insert into public.quiz_questions (quiz_id, position, type, prompt, options, correct_index, points)
select '60000000-0000-0000-0000-000000000002', g, 'pg', 'Soal ' || g, '["a","b","c","d"]', 2, 1 from generate_series(1, 6) g;
`);
let attempt2;
await expect("pembahasan tanpa closes_at ditolak (setelah_tutup)", () => as("guru1", "insert into quizzes (ta_id, title, duration_minutes, review_mode) values ('40000000-0000-0000-0000-000000000001','x', 10, 'setelah_tutup')"), err);
await expect("siswa A mulai kuis acak", async () => { const r = await as("sA", "select start_quiz('60000000-0000-0000-0000-000000000002') as id"); attempt2 = r.rows[0].id; return r; }, rows(1));
let paper1;
await expect("lembar acak memuat option_order, tanpa kunci", async () => { const r = await as("sA", "select get_quiz_paper($1) as p", [attempt2]); paper1 = r.rows[0].p; return r; }, () => paper1.questions.every((q) => Array.isArray(q.option_order) && q.option_order.length === 4) && !JSON.stringify(paper1).includes("correct_index"));
await expect("urutan acak stabil saat dimuat ulang", () => as("sA", "select get_quiz_paper($1) as p", [attempt2]), (r) => r && JSON.stringify(r.rows[0].p.questions) === JSON.stringify(paper1.questions));
await expect("pembahasan belum tersedia sebelum dikirim", () => as("sA", "select get_quiz_review($1)", [attempt2]), err);
await expect("siswa A kirim kuis acak (indeks asli dinilai benar)", () => as("sA", "select submit_quiz($1, $2::jsonb) as r", [attempt2, JSON.stringify(paper1.questions.map((q) => ({ question_id: q.id, choice_index: 2 })))]), (r) => r && Number(r.rows[0].r.total_score) === 100);
await expect("pembahasan terkunci sebelum kuis ditutup", () => as("sA", "select get_quiz_review($1)", [attempt2]), err);
await db.exec("update public.quizzes set closes_at = now() - interval '1 minute' where id = '60000000-0000-0000-0000-000000000002'");
await expect("pembahasan tersedia setelah ditutup, berisi kunci", () => as("sA", "select get_quiz_review($1) as r", [attempt2]), (r) => r && r.rows[0].r.questions.length === 6 && r.rows[0].r.questions.every((q) => q.correct_index === 2 && q.choice_index === 2));
await expect("siswa B tidak bisa membaca pembahasan A", () => as("sB", "select get_quiz_review($1)", [attempt2]), err);
await expect("mode 'nilai' tidak membuka pembahasan", async () => { await db.exec("update public.quizzes set review_mode = 'nilai' where id = '60000000-0000-0000-0000-000000000002'"); return as("sA", "select get_quiz_review($1)", [attempt2]); }, err);

// --- Salin konten antar kelas ----------------------------------------------
await db.exec(`
insert into public.semesters (id, tahun_ajaran, periode, is_active) values ('10000000-0000-0000-0000-000000000002','2025/2026','Genap', false);
insert into public.classes (id, semester_id, nama, tingkat) values ('30000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000002','VII-A',7);
insert into public.teaching_assignments (id, class_id, subject_id, teacher_id) values
 ('40000000-0000-0000-0000-000000000003','30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','${ids.guru1}'),
 ('40000000-0000-0000-0000-000000000009','30000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000001','${ids.guru1}');
insert into public.course_sections (id, ta_id, position, title) values ('90000000-0000-0000-0000-000000000009','40000000-0000-0000-0000-000000000009',1,'Minggu lama');
insert into public.materials (id, ta_id, section_id, title, file_path, file_name) values ('a0000000-0000-0000-0000-000000000009','40000000-0000-0000-0000-000000000009','90000000-0000-0000-0000-000000000009','Materi lama','40000000-0000-0000-0000-000000000009/abc/sel.pdf','sel.pdf');
`);
await expect("riwayat ampu guru1 memuat semester lama", () => as("guru1", "select id from my_teaching_history()"), rows(3));
await expect("guru1 tidak bisa membaca isi semester lama lewat tabel (RLS)", () => as("guru1", "select id from materials where ta_id = '40000000-0000-0000-0000-000000000009'"), rows(0));
await expect("guru1 membaca isi semester lama lewat RPC salin", () => as("guru1", "select course_content_for_copy('40000000-0000-0000-0000-000000000009') as c"), (r) => r && r.rows[0].c.materials.length === 1 && r.rows[0].c.sections.length === 1);
await expect("guru2 tidak bisa membaca isi kelas guru1", () => as("guru2", "select course_content_for_copy('40000000-0000-0000-0000-000000000001')"), err);
await expect("guru2 tidak bisa menyalin dari kelas guru1", () => as("guru2", "select copy_course_content('40000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000002', '{}', '{}', '{50000000-0000-0000-0000-000000000001}')"), err);
await expect("guru1 tidak bisa menyalin ke kelas semester lama", () => as("guru1", "select copy_course_content('40000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000009')"), err);
await expect("guru1 salin minggu+materi lama dan kuis ke kelas VIII-B", () => as("guru1", `select copy_course_content('40000000-0000-0000-0000-000000000009','40000000-0000-0000-0000-000000000003', array['90000000-0000-0000-0000-000000000009']::uuid[]) as r`), (r) => r && r.rows[0].r.count === 1);
await expect("salinan materi ikut minggu baru + path berkas baru", async () => {
  await as("guru1", `select copy_course_content('40000000-0000-0000-0000-000000000009','40000000-0000-0000-0000-000000000003', '{}', '{a0000000-0000-0000-0000-000000000009}')`);
  return as("guru1", "select m.section_id, m.file_path, m.is_published from materials m where ta_id = '40000000-0000-0000-0000-000000000003'");
}, (r) => r && r.rows.length === 1 && r.rows[0].section_id === null && r.rows[0].file_path.startsWith("40000000-0000-0000-0000-000000000003/") && r.rows[0].is_published === false);
await expect("guru1 salin kuis beserta soal", async () => {
  await as("guru1", "select copy_course_content('40000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000003', '{}', '{}', '{}', '{60000000-0000-0000-0000-000000000001}')");
  return as("guru1", "select q.is_published, (select count(*) from quiz_questions where quiz_id = q.id) as n from quizzes q where ta_id = '40000000-0000-0000-0000-000000000003'");
}, (r) => r && r.rows.length === 1 && r.rows[0].is_published === false && Number(r.rows[0].n) === 2);
await expect("siswa B tidak melihat salinan draf", () => as("sB", "select id from quizzes where ta_id = '40000000-0000-0000-0000-000000000003'"), rows(0));

// --- Kelas yang baru diakses -----------------------------------------------
await expect("guru1 melihat kelas yang baru ia akses", async () => {
  await as("guru1", "select touch_course('40000000-0000-0000-0000-000000000001')");
  return as("guru1", "select ta_id from my_recent_courses()");
}, (r) => r && r.rows.length === 1 && r.rows[0].ta_id === "40000000-0000-0000-0000-000000000001");
await expect("guru2 tidak melihat kunjungan guru1", () => as("guru2", "select * from my_recent_courses()"), rows(0));

// --- Format pengumpulan ------------------------------------------------------
await db.exec(`insert into public.tasks (id, ta_id, title, due_at, allow_late, submission_types) values
 ('50000000-0000-0000-0000-000000000009','40000000-0000-0000-0000-000000000001','Tugas PDF saja', now() + interval '1 day', true, '{pdf}');`);
await expect("format tidak dikenal ditolak", () => as("guru1", "update tasks set submission_types = '{exe}' where id = '50000000-0000-0000-0000-000000000009'"), err);
await expect("format kosong ditolak", () => as("guru1", "update tasks set submission_types = '{}' where id = '50000000-0000-0000-0000-000000000009'"), err);
await expect("siswa A kirim JPG ke tugas PDF-saja ditolak", () => as("sA", `insert into submissions (task_id, student_id, file_path, file_name) values ('50000000-0000-0000-0000-000000000009','${ids.sA}','50000000-0000-0000-0000-000000000009/${ids.sA}/x.jpg','foto.jpg')`), err);
await expect("siswa A kirim tautan ke tugas PDF-saja ditolak", () => as("sA", `insert into submissions (task_id, student_id, link_url) values ('50000000-0000-0000-0000-000000000009','${ids.sA}','https://drive.google.com/x')`), err);
await expect("siswa A kirim PDF ke tugas PDF-saja diterima", () => as("sA", `insert into submissions (task_id, student_id, file_path, file_name) values ('50000000-0000-0000-0000-000000000009','${ids.sA}','50000000-0000-0000-0000-000000000009/${ids.sA}/x.pdf','Laporan.PDF') returning id`), rows(1));

// --- Log aktivitas ---------------------------------------------------------
await expect("siswa A mencatat buka tugas kelasnya (judul dari database)", async () => {
  await as("sA", "select log_activity('buka_tugas', '50000000-0000-0000-0000-000000000001')");
  await as("sA", "select log_activity('buka_tugas', '50000000-0000-0000-0000-000000000001')"); // dobel dalam 5 menit diabaikan
  await as("sA", "select log_activity('buka_nilai')");
  return as("sA", "select kind, title from activity_log order by id");
}, (r) => r && r.rows.length === 2 && r.rows[0].title === "Laporan fotosintesis");
await expect("siswa B tidak bisa mencatat tugas kelas lain", async () => {
  await as("sB", "select log_activity('buka_tugas', '50000000-0000-0000-0000-000000000001')");
  return as("sB", "select * from activity_log");
}, rows(0));
await expect("siswa B tidak membaca log siswa A", () => as("sB", `select * from activity_log where user_id = '${ids.sA}'`), rows(0));
await expect("log tidak bisa ditulis langsung", () => as("sA", "insert into activity_log (user_id, kind) values (auth.uid(), 'buka_nilai')"), err);
await expect("jenis aktivitas asing ditolak", () => as("sA", "select log_activity('hapus_semua')"), err);

console.log(`\n${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
