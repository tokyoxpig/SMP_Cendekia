// Menjalankan semua migrasi Prisma di PGlite (Postgres di memori), lalu menguji
// RLS dan aturan bisnis per peran. Skema auth/storage/role Supabase dibuat oleh
// migrasi kompat (00), jadi jalur Postgres biasa (VPS) ikut teruji.
import { PGlite } from "@electric-sql/pglite";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const MIG = process.argv[2] ?? "prisma/migrations";
const db = new PGlite();

for (const name of readdirSync(MIG).sort()) {
  const file = join(MIG, name, "migration.sql");
  if (!existsSync(file)) continue;
  try {
    await db.exec(readFileSync(file, "utf8"));
    console.log("OK  migrasi", name);
  } catch (e) {
    console.log("ERR migrasi", name, e.message);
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
insert into public.class_students values ('30000000-0000-0000-0000-000000000001','${ids.sA}', now() - interval '30 days'),('30000000-0000-0000-0000-000000000002','${ids.sB}', now() - interval '30 days'),('30000000-0000-0000-0000-000000000001','${ids.nonaktif}', now() - interval '30 days');
insert into public.teaching_assignments (id, class_id, subject_id, teacher_id) values
 ('40000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','${ids.guru1}'),
 ('40000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','${ids.guru2}');
insert into public.tasks (id, ta_id, title, due_at, allow_late) values
 ('50000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','Laporan fotosintesis', now() + interval '1 day', true),
 ('50000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000001','Tugas lewat', now() - interval '1 day', false);
update public.tasks set nilai_tampil = true;
insert into public.quizzes (id, ta_id, title, duration_minutes, is_published, opens_at, closes_at) values ('60000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','Kuis sel', 20, true, now() - interval '1 hour', now() + interval '1 day');
begin;
insert into public.quiz_questions (id, quiz_id, position, type, prompt, options, points) values
 ('70000000-0000-0000-0000-000000000001','60000000-0000-0000-0000-000000000001',1,'pg','Organel fotosintesis?','["Mitokondria","Kloroplas","Ribosom"]',2),
 ('70000000-0000-0000-0000-000000000002','60000000-0000-0000-0000-000000000001',2,'esai','Jelaskan fungsi klorofil',null,2);
insert into public.quiz_answer_keys values ('70000000-0000-0000-0000-000000000001', 1);
commit;
`);

let pass = 0, fail = 0;
async function as(who, sql, params) {
  await db.exec(`reset role; select set_config('app.user_id', '${ids[who] ?? ""}', false); set role authenticated;`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec("reset role; select set_config('app.user_id', '', false);");
  }
}
// Beberapa perintah dalam satu transaksi sebagai pengguna (mis. soal + kuncinya)
async function asTx(who, sql) {
  await db.exec(`reset role; select set_config('app.user_id', '${ids[who] ?? ""}', false); set role authenticated;`);
  try {
    return await db.exec(`begin; ${sql}; commit;`);
  } catch (e) {
    await db.exec("rollback;").catch(() => {});
    throw e;
  } finally {
    await db.exec("reset role; select set_config('app.user_id', '', false);");
  }
}
// Sesi lama lewat JWT Supabase (masa transisi): app.user_id kosong, klaim diisi
async function asJwt(who, sql, params) {
  await db.exec(`reset role; select set_config('app.user_id', '', false), set_config('request.jwt.claim.sub', '${ids[who] ?? ""}', false); set role authenticated;`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);");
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
await expect("siswa tidak bisa menulis tabel submissions langsung", () => as("sA", `insert into submissions (task_id, student_id, link_url, score) values ('50000000-0000-0000-0000-000000000001', '${ids.sA}', 'https://drive.google.com/x', 100)`), err);
await expect("siswa A kumpulkan tugas lewat submit_task", () => as("sA", "select submit_task('50000000-0000-0000-0000-000000000001', '[]', 'https://drive.google.com/x', null, null) as r"), (r) => r && r.rows[0].r.late === false);
await expect("siswa A membaca kirimannya lewat view, nilai kosong", () => as("sA", "select score, link_url from v_pengumpulan_siswa"), (r) => r && r.rows.length === 1 && r.rows[0].score === null && r.rows[0].link_url === "https://drive.google.com/x");
await expect("siswa A tidak membaca tabel submissions langsung", () => as("sA", "select * from submissions"), rows(0));
await expect("siswa A ditolak kumpulkan tugas lewat tenggat (allow_late=false)", () => as("sA", "select submit_task('50000000-0000-0000-0000-000000000002', '[]', 'https://x.id', null, null)"), err);
await expect("siswa A tanpa berkas, tautan, dan teks ditolak (R-11)", () => as("sA", "select submit_task('50000000-0000-0000-0000-000000000001', '[]', null, '  ', null)"), err);
await expect("siswa A teks ke tugas tanpa jenis teks ditolak", () => as("sA", "select submit_task('50000000-0000-0000-0000-000000000001', '[]', null, 'jawaban', null)"), err);
await expect("siswa B tidak melihat pengumpulan A di view", () => as("sB", "select * from v_pengumpulan_siswa"), rows(0));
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
await expect("siswa A tidak bisa membaca jawaban per soal (benar/salah) setelah submit (R-21)", () => as("sA", "select * from quiz_answers"), rows(0));

// --- Guru ------------------------------------------------------------
await expect("guru2 tidak bisa menilai esai kelas guru1", () => as("guru2", "select grade_essay($1, '70000000-0000-0000-0000-000000000002', 2)", [attempt]), err);
await expect("guru1 nilai esai melebihi poin ditolak", () => as("guru1", "select grade_essay($1, '70000000-0000-0000-0000-000000000002', 5)", [attempt]), err);
await expect("guru1 nilai esai -> final 100", async () => { await as("guru1", "select grade_essay($1, '70000000-0000-0000-0000-000000000002', 2)", [attempt]); return as("sA", "select total_score, is_final from v_percobaan_siswa"); }, (r) => r && Number(r.rows[0].total_score) === 100 && r.rows[0].is_final === true);
await expect("log jawaban kuis hanya nilai esai dari guru (tanpa teks jawaban, TR-06)", () => as("admin", "select actor_id, new_data from audit_logs where table_name = 'quiz_answers'"), (r) => r && r.rows.length === 1 && r.rows[0].actor_id === ids.guru1 && Object.keys(r.rows[0].new_data).sort().join() === "attempt_id,question_id,score" && Number(r.rows[0].new_data.score) === 2);
await expect("guru1 PG tanpa kunci ditolak (US-6)", () => as("guru1", `insert into quiz_questions (quiz_id, type, prompt, options) values ('60000000-0000-0000-0000-000000000001','pg','Soal?','["a","b"]')`), err);
await expect("guru1 menilai tugas, file/tautan siswa tidak bisa diubah guru", () => as("guru1", `update submissions set score = 88, feedback = 'Bagus', link_url = 'https://hack.id' where student_id = '${ids.sA}' returning score, link_url, graded_at`), (r) => r && Number(r.rows[0].score) === 88 && r.rows[0].link_url === "https://drive.google.com/x" && r.rows[0].graded_at);
await expect("siswa A tidak bisa mengganti jawaban setelah dinilai (R-04)", () => as("sA", "select submit_task('50000000-0000-0000-0000-000000000001', '[]', 'https://baru.id', null, null)"), err);
await expect("nilai tugas lama tetap tampil di view siswa", () => as("sA", "select score from v_pengumpulan_siswa where task_id = '50000000-0000-0000-0000-000000000001'"), (r) => r && Number(r.rows[0].score) === 88);
await expect("guru2 tidak melihat siswa kelas guru1", () => as("guru2", `select * from profiles where id = '${ids.sA}'`), rows(0));
await expect("guru1 melihat siswa kelasnya", () => as("guru1", `select * from profiles where id = '${ids.sA}'`), rows(1));
await expect("guru1 buat pertemuan + presensi", async () => {
  await as("guru1", `insert into meetings (id, ta_id, number, topic) values ('80000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001',1,'Sel')`);
  return as("guru1", `insert into attendance (meeting_id, student_id, status) values ('80000000-0000-0000-0000-000000000001','${ids.sA}','hadir') returning recorded_by`);
}, (r) => r && r.rows[0].recorded_by === ids.guru1);
await expect("log presensi hanya id dan status; ubah catatan saja tidak dicatat (R-28)", async () => {
  await as("guru1", `update attendance set note = 'Datang terlambat karena sakit perut' where student_id = '${ids.sA}'`);
  await as("guru1", `update attendance set status = 'sakit' where student_id = '${ids.sA}'`);
  return as("admin", "select action, new_data from audit_logs where table_name = 'attendance' order by created_at, id");
}, (r) => r && r.rows.length === 2 && r.rows.every((x) => Object.keys(x.new_data).sort().join() === "meeting_id,status,student_id") && r.rows[1].new_data.status === "sakit");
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
await expect("rekap siswa A hanya baris miliknya, rata-rata 62.7 tanpa bobot (88 + 0 + 100) / 3 (R-24)", () => as("sA", "select student_id, nilai_tugas, nilai_kuis, rata_rata from v_rekap_nilai"), (r) => r && r.rows.length === 1 && Number(r.rows[0].nilai_tugas) === 44 && Number(r.rows[0].nilai_kuis) === 100 && Number(r.rows[0].rata_rata) === 62.7);
await expect("bobot tugas sudah tidak ada (R-24)", () => as("admin", "select bobot_tugas from teaching_assignments"), err);
await expect("rekap siswa B tidak berisi data A", () => as("sB", `select * from v_rekap_nilai where student_id = '${ids.sA}'`), rows(0));
await expect("audit mencatat penilaian guru1", () => as("admin", `select * from audit_logs where table_name = 'submissions' and action = 'UPDATE' and actor_id = '${ids.guru1}'`), (r) => r && r.rows.length >= 1);
await expect("non-admin tidak bisa membaca audit", () => as("guru1", "select * from audit_logs"), rows(0));
await expect("audit tidak bisa dihapus", () => as("admin", "delete from audit_logs"), noRowsAffected);

// --- Storage ------------------------------------------------------------
await expect("siswa A unggah ke folder miliknya", () => asJwt("sA", `insert into storage.objects (bucket_id, name) values ('tugas', '50000000-0000-0000-0000-000000000001/${ids.sA}/laporan.pdf') returning id`), rows(1));
await expect("siswa B tidak bisa unggah ke folder A", () => asJwt("sB", `insert into storage.objects (bucket_id, name) values ('tugas', '50000000-0000-0000-0000-000000000001/${ids.sA}/x.pdf')`), err);
await expect("siswa B tidak melihat berkas A", () => asJwt("sB", "select * from storage.objects"), rows(0));
await expect("guru1 melihat berkas tugas kelasnya", () => asJwt("guru1", "select * from storage.objects where bucket_id = 'tugas'"), rows(1));

// --- Kuis: acak, tanpa pembahasan (R-21, TR-10) -------------------------------
await db.exec(`
insert into public.quizzes (id, ta_id, title, duration_minutes, is_published, opens_at, closes_at)
values ('60000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000001','Kuis acak', 20, true, now() - interval '1 hour', now() + interval '1 day');
begin;
insert into public.quiz_questions (quiz_id, position, type, prompt, options, points)
select '60000000-0000-0000-0000-000000000002', g, 'pg', 'Soal ' || g, '["a","b","c","d"]', 1 from generate_series(1, 6) g;
insert into public.quiz_answer_keys select id, 2 from public.quiz_questions where quiz_id = '60000000-0000-0000-0000-000000000002';
commit;
`);
let attempt2;
await expect("siswa A mulai kuis acak", async () => { const r = await as("sA", "select start_quiz('60000000-0000-0000-0000-000000000002') as id"); attempt2 = r.rows[0].id; return r; }, rows(1));
let paper1;
await expect("lembar acak memuat option_order, tanpa kunci", async () => { const r = await as("sA", "select get_quiz_paper($1) as p", [attempt2]); paper1 = r.rows[0].p; return r; }, () => paper1.questions.every((q) => Array.isArray(q.option_order) && q.option_order.length === 4) && !JSON.stringify(paper1).includes("correct_index"));
await expect("urutan acak stabil saat dimuat ulang", () => as("sA", "select get_quiz_paper($1) as p", [attempt2]), (r) => r && JSON.stringify(r.rows[0].p.questions) === JSON.stringify(paper1.questions));
await expect("autosave jawaban tidak dicatat di log (TR-06)", async () => {
  await as("sA", "select save_answer($1, $2, 1, null)", [attempt2, paper1.questions[0].id]);
  await as("sA", "select save_answer($1, $2, 2, null)", [attempt2, paper1.questions[0].id]);
  return as("admin", "select * from audit_logs where table_name = 'quiz_answers' and actor_role = 'siswa'");
}, rows(0));
await expect("siswa A kirim kuis acak (indeks asli dinilai benar)", () => as("sA", "select submit_quiz($1, $2::jsonb) as r", [attempt2, JSON.stringify(paper1.questions.map((q) => ({ question_id: q.id, choice_index: 2 })))]), (r) => r && Number(r.rows[0].r.total_score) === 100);
await expect("pembahasan kuis sudah dihapus", () => as("sA", "select get_quiz_review($1)", [attempt2]), err);
await db.exec("update public.quizzes set closes_at = now() - interval '1 minute' where id = '60000000-0000-0000-0000-000000000002'");
await expect("setelah kuis ditutup siswa tetap tidak membaca jawaban per soal", () => as("sA", "select * from quiz_answers"), rows(0));
await expect("siswa A tetap melihat nilai totalnya", () => as("sA", "select total_score from v_percobaan_siswa where id = $1", [attempt2]), (r) => r && Number(r.rows[0].total_score) === 100);
await expect("guru pengampu membaca jawaban per soal", () => as("guru1", "select * from quiz_answers where attempt_id = $1", [attempt2]), rows(6));
await expect("setelan mode pembahasan sudah tidak ada", () => as("guru1", "select review_mode from quizzes"), err);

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

// --- Pilihan ganda 2 sampai 5 pilihan (R-20) -----------------------------------
await db.exec("insert into public.quizzes (id, ta_id, title, duration_minutes) values ('60000000-0000-0000-0000-000000000005','40000000-0000-0000-0000-000000000001','Kuis draf', 10)");
await expect("soal PG dengan 6 pilihan ditolak", () => asTx("guru1", `insert into quiz_questions (id, quiz_id, type, prompt, options) values ('70000000-0000-0000-0000-0000000000f6', '60000000-0000-0000-0000-000000000005','pg','Soal?','["a","b","c","d","e","f"]'); insert into quiz_answer_keys values ('70000000-0000-0000-0000-0000000000f6', 0)`), err);
await expect("soal PG dengan 5 pilihan diterima", async () => {
  await asTx("guru1", `insert into quiz_questions (id, quiz_id, type, prompt, options) values ('70000000-0000-0000-0000-0000000000f5', '60000000-0000-0000-0000-000000000005','pg','Soal?','["a","b","c","d","e"]'); insert into quiz_answer_keys values ('70000000-0000-0000-0000-0000000000f5', 4)`);
  return as("guru1", "select * from quiz_answer_keys where question_id = '70000000-0000-0000-0000-0000000000f5'");
}, rows(1));

// --- Kelas yang baru diakses -----------------------------------------------
await expect("guru1 melihat kelas yang baru ia akses", async () => {
  await as("guru1", "select touch_course('40000000-0000-0000-0000-000000000001')");
  return as("guru1", "select ta_id from my_recent_courses()");
}, (r) => r && r.rows.length === 1 && r.rows[0].ta_id === "40000000-0000-0000-0000-000000000001");
await expect("guru2 tidak melihat kunjungan guru1", () => as("guru2", "select * from my_recent_courses()"), rows(0));

// --- Format pengumpulan ------------------------------------------------------
await db.exec(`insert into public.tasks (id, ta_id, title, due_at, allow_late, submission_types) values
 ('50000000-0000-0000-0000-000000000009','40000000-0000-0000-0000-000000000001','Tugas PDF saja', now() + interval '1 day', true, '{pdf}');
 update public.tasks set max_files = 3, max_file_mb = 5, nilai_tampil = false where id = '50000000-0000-0000-0000-000000000009';`);
await expect("format tidak dikenal ditolak", () => as("guru1", "update tasks set submission_types = '{exe}' where id = '50000000-0000-0000-0000-000000000009'"), err);
await expect("format kosong ditolak", () => as("guru1", "update tasks set submission_types = '{}' where id = '50000000-0000-0000-0000-000000000009'"), err);
const file = (name, size = 1000, owner = ids.sA) => JSON.stringify([{ path: `50000000-0000-0000-0000-000000000009/${owner}/${name}`, name, size }]);
await expect("siswa A kirim JPG ke tugas PDF-saja ditolak", () => as("sA", "select submit_task('50000000-0000-0000-0000-000000000009', $1, null, null, null)", [file("foto.jpg")]), err);
await expect("siswa A kirim tautan ke tugas PDF-saja ditolak", () => as("sA", "select submit_task('50000000-0000-0000-0000-000000000009', '[]', 'https://drive.google.com/x', null, null)"), err);
await expect("berkas di folder siswa lain ditolak", () => as("sA", "select submit_task('50000000-0000-0000-0000-000000000009', $1, null, null, null)", [file("x.pdf", 1000, ids.sB)]), err);
await expect("berkas melebihi batas MB tugas ditolak", () => as("sA", "select submit_task('50000000-0000-0000-0000-000000000009', $1, null, null, null)", [file("x.pdf", 6 * 1048576)]), err);
await expect("lebih dari batas jumlah berkas ditolak", () => as("sA", "select submit_task('50000000-0000-0000-0000-000000000009', $1, null, null, null)", [JSON.stringify([1, 2, 3, 4].map((i) => ({ path: `50000000-0000-0000-0000-000000000009/${ids.sA}/${i}.pdf`, name: `${i}.pdf`, size: 10 })))]), err);
await expect("siswa A kirim 2 PDF ke tugas PDF-saja diterima", () => as("sA", "select submit_task('50000000-0000-0000-0000-000000000009', $1, null, null, 'catatan') as r", [JSON.stringify([1, 2].map((i) => ({ path: `50000000-0000-0000-0000-000000000009/${ids.sA}/${i}.pdf`, name: `Laporan${i}.PDF`, size: 1000 })))]), (r) => r && r.rows[0].r.removed.length === 0);
await expect("mengganti berkas mengembalikan berkas lama yang dibuang", () => as("sA", "select submit_task('50000000-0000-0000-0000-000000000009', $1, null, null, null) as r", [file("1.pdf")]), (r) => r && JSON.stringify(r.rows[0].r.removed) === JSON.stringify([`50000000-0000-0000-0000-000000000009/${ids.sA}/2.pdf`]));
await expect("view siswa memuat daftar berkas", () => as("sA", "select files from v_pengumpulan_siswa where task_id = '50000000-0000-0000-0000-000000000009'"), (r) => r && r.rows[0].files.length === 1);
await expect("guru menilai tugas baru (nilai tersembunyi)", () => as("guru1", `update submissions set score = 77, feedback = 'Cukup' where task_id = '50000000-0000-0000-0000-000000000009' returning graded_at`), (r) => r && r.rows[0].graded_at);
await expect("nilai dan komentar tersembunyi kosong di view siswa", () => as("sA", "select score, feedback, graded_at, dinilai from v_pengumpulan_siswa where task_id = '50000000-0000-0000-0000-000000000009'"), (r) => r && r.rows[0].score === null && r.rows[0].feedback === null && r.rows[0].graded_at === null && r.rows[0].dinilai === true);
await expect("tugas tersembunyi tidak ada di rekap siswa, ada di rekap guru", async () => {
  const s = await as("sA", "select tugas_total from v_rekap_nilai where ta_id = '40000000-0000-0000-0000-000000000001'");
  const g = await as("guru1", `select tugas_total from v_rekap_nilai where ta_id = '40000000-0000-0000-0000-000000000001' and student_id = '${ids.sA}'`);
  return { s: Number(s.rows[0].tugas_total), g: Number(g.rows[0].tugas_total) };
}, (r) => r && r.g === r.s + 1);
await expect("guru mengembalikan untuk revisi: nilai kosong", () => as("guru1", "update submissions set returned_at = now(), score = null where task_id = '50000000-0000-0000-0000-000000000009' returning graded_at, returned_at"), (r) => r && r.rows[0].graded_at === null && r.rows[0].returned_at);
await expect("siswa mengirim ulang setelah dikembalikan", () => as("sA", "select submit_task('50000000-0000-0000-0000-000000000009', $1, null, null, null) as r", [file("1.pdf")]), rows(1));
await expect("siswa B membaca rekap, tidak melihat rekap siswa A", () => as("sB", `select * from v_rekap_nilai where student_id = '${ids.sA}'`), rows(0));
await expect("guru membebaskan siswa A dari tugas", () => as("guru1", `insert into task_exemptions (task_id, student_id) values ('50000000-0000-0000-0000-000000000009', '${ids.sA}') returning created_by`), (r) => r && r.rows[0].created_by === ids.guru1);
await expect("siswa yang dibebaskan tidak bisa mengumpulkan", () => as("sA", "select submit_task('50000000-0000-0000-0000-000000000009', $1, null, null, null)", [file("1.pdf")]), err);
await expect("guru2 tidak bisa membebaskan siswa di tugas guru1", () => as("guru2", `insert into task_exemptions (task_id, student_id) values ('50000000-0000-0000-0000-000000000001', '${ids.sA}')`), err);
await expect("tugas belum dibuka ditolak", async () => {
  await db.exec(`reset role; insert into public.tasks (id, ta_id, title, opens_at, due_at) values ('50000000-0000-0000-0000-00000000000a','40000000-0000-0000-0000-000000000001','Belum dibuka', now() + interval '1 day', now() + interval '2 day');`);
  return as("sA", "select submit_task('50000000-0000-0000-0000-00000000000a', '[]', 'https://x.id', null, null)");
}, (r, e) => /belum dibuka/.test(e?.message ?? ""));
await expect("tanggal buka setelah tenggat ditolak", () => as("guru1", "update tasks set opens_at = due_at + interval '1 hour' where id = '50000000-0000-0000-0000-000000000009'"), err);
await expect("batas 11 berkas ditolak", () => as("guru1", "update tasks set max_files = 11 where id = '50000000-0000-0000-0000-000000000009'"), err);
await expect("perubahan setelan tugas tercatat di log", async () => {
  await as("guru1", "update tasks set max_file_mb = 4 where id = '50000000-0000-0000-0000-000000000009'");
  return as("admin", "select old_data, new_data from audit_logs where table_name = 'tasks' and action = 'UPDATE' and actor_id = $1", [ids.guru1]);
}, (r) => r && r.rows.some((x) => x.old_data.max_file_mb === 5 && x.new_data.max_file_mb === 4));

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

// =============================================================================
// PRD v1.3: Super Admin, wali kelas, data wali, kenaikan, tahfiz, event log
// =============================================================================
Object.assign(ids, {
  super: "00000000-0000-0000-0000-0000000000e1",
  admin2: "00000000-0000-0000-0000-0000000000e2",
  guru3: "00000000-0000-0000-0000-0000000000a3",
  s7a: "00000000-0000-0000-0000-0000000000c1",
  s7b: "00000000-0000-0000-0000-0000000000c2",
  baru: "00000000-0000-0000-0000-0000000000e3",
});
const KELAS_A = "30000000-0000-0000-0000-000000000001";
const KELAS_B = "30000000-0000-0000-0000-000000000002";
const KELAS_LAMA = "30000000-0000-0000-0000-000000000003";
const SEM_LAMA = "10000000-0000-0000-0000-000000000002";
// Data awal ditulis tanpa sesi pengguna (seperti skrip seed)
await db.exec(`
select set_config('app.user_id', '', false);
insert into auth.users (id) values ('${ids.super}'), ('${ids.admin2}'), ('${ids.guru3}'), ('${ids.s7a}'), ('${ids.s7b}'), ('${ids.baru}');
insert into public.profiles (id, role, username, full_name, is_super_admin) values
 ('${ids.super}','admin','superadmin','Kepala Sekolah', true),
 ('${ids.admin2}','admin','firdaus','Ustad Firdaus', false),
 ('${ids.guru3}','guru','guru.tahfiz','Ustad Tahfiz', false),
 ('${ids.s7a}','siswa','naik.kelas','Siswa Naik', false),
 ('${ids.s7b}','siswa','tinggal.kelas','Siswa Tinggal', false);
insert into public.class_students (class_id, student_id) values ('${KELAS_LAMA}','${ids.s7a}'), ('${KELAS_LAMA}','${ids.s7b}');
update public.classes set wali_kelas_id = '${ids.guru2}' where id = '${KELAS_A}';
`);

// --- Super Admin (US-16, R-06) -------------------------------------------------
await expect("Super Admin kedua ditolak (hanya satu)", () => db.query(`update public.profiles set is_super_admin = true where id = '${ids.admin2}'`), err);
await expect("admin biasa tidak bisa mengubah akun Admin lain", () => as("admin", `update profiles set full_name = 'x' where id = '${ids.admin2}'`), noRowsAffected);
await expect("admin biasa tidak bisa membuat akun ber-peran admin", () => as("admin", `insert into profiles (id, role, username, full_name) values ('${ids.baru}','admin','admin.baru','Admin Baru')`), err);
await expect("admin biasa tetap bisa mengubah data siswa", () => as("admin", `update profiles set full_name = 'Cut Nyak Aisyah' where id = '${ids.sB}' returning id`), rows(1));
await expect("Super Admin bisa menonaktifkan akun Admin", () => as("super", `update profiles set is_active = false where id = '${ids.admin2}' returning id`), rows(1));
await expect("Super Admin bisa membuat akun Admin", () => as("super", `insert into profiles (id, role, username, full_name) values ('${ids.baru}','admin','admin.baru','Admin Baru') returning id`), rows(1));
await expect("penanda Super Admin tidak bisa diubah dari aplikasi", () => as("super", `update profiles set is_super_admin = true where id = '${ids.baru}'`), err);

// --- Event aplikasi di log (R-28) --------------------------------------------
await expect("admin mencatat event laporan", async () => {
  await as("admin", `select log_event('laporan', '${KELAS_A}', '{"cakupan":"semua"}'::jsonb)`);
  return as("admin", "select * from audit_logs where action = 'EVENT' and table_name = 'laporan'");
}, rows(1));
await expect("siswa tidak bisa mencatat event", () => as("sA", "select log_event('laporan', null, null)"), err);
await expect("jenis event asing ditolak", () => as("admin", "select log_event('hapus_log', null, null)"), err);
await expect("admin mencatat reset kata sandi dan PDF daftar akun (R-03, R-05)", async () => {
  await as("admin", `select log_event('akun', '${ids.sA}', '{"aksi":"reset kata sandi","username":"rizki"}'::jsonb)`);
  await as("admin", `select log_event('daftar_akun', null, '{"jumlah":3,"sumber":"impor"}'::jsonb)`);
  return as("admin", "select * from audit_logs where action = 'EVENT' and table_name in ('akun', 'daftar_akun')");
}, rows(2));
await expect("guru tidak bisa mencatat kegiatan akun", () => as("guru1", "select log_event('akun', null, null)"), err);
await expect("rincian event yang memuat kata sandi ditolak", () => as("admin", `select log_event('akun', null, '{"kata_sandi":"rahasia"}'::jsonb)`), err);

// --- Wali kelas lintas mapel (US-20, R-10) -----------------------------------
await expect("wali VIII-A membaca pengumpulan IPA milik guru lain", () => as("guru2", `select * from submissions where student_id = '${ids.sA}'`), (r) => r && r.rows.length >= 1);
await expect("wali VIII-A membaca presensi kelasnya", () => as("guru2", `select * from attendance where student_id = '${ids.sA}'`), rows(1));
await expect("wali VIII-A membaca rekap kelasnya", () => as("guru2", `select * from v_rekap_nilai where class_id = '${KELAS_A}'`), (r) => r && r.rows.length >= 1);
await expect("wali tidak bisa mengubah nilai mapel yang tidak diampu", () => as("guru2", `update submissions set score = 1 where student_id = '${ids.sA}'`), (r, e) => !!e || r.affectedRows === 0);
await expect("wali tidak bisa mengubah presensi mapel yang tidak diampu", () => as("guru2", `update attendance set status = 'alpa' where student_id = '${ids.sA}'`), (r, e) => !!e || r.affectedRows === 0);
await expect("guru bukan wali tidak membaca pengumpulan kelas itu", () => as("guru3", "select * from submissions"), rows(0));

// --- Catatan wali dan data wali siswa (R-25, R-26, TR-13) --------------------
await expect("wali menulis catatan siswa kelasnya", () => as("guru2", `insert into catatan_wali (class_id, student_id, catatan) values ('${KELAS_A}','${ids.sA}','Rajin bertanya') returning updated_by`), (r) => r && r.rows[0].updated_by === ids.guru2);
await expect("guru bukan wali tidak bisa menulis catatan", () => as("guru1", `insert into catatan_wali (class_id, student_id, catatan) values ('${KELAS_A}','${ids.sA}','x')`), err);
await expect("wali tidak bisa menulis catatan siswa kelas lain", () => as("guru2", `insert into catatan_wali (class_id, student_id, catatan) values ('${KELAS_A}','${ids.sB}','x')`), err);
await expect("siswa tidak membaca catatan wali", () => as("sA", "select * from catatan_wali"), rows(0));
await expect("admin menyimpan data wali siswa", () => as("admin", `insert into student_guardians (student_id, nama_wali, wa_wali) values ('${ids.sA}','Bapak Maulana','6281234567890') returning student_id`), rows(1));
await expect("nomor WA tidak berformat 62 ditolak", () => as("admin", `insert into student_guardians (student_id, wa_wali) values ('${ids.sB}','0812345')`), err);
await expect("siswa tidak bisa membaca nomor WA wali", () => as("sA", "select * from student_guardians"), rows(0));
await expect("wali kelas membaca nomor WA wali siswanya", () => as("guru2", "select * from student_guardians"), rows(1));
await expect("guru bukan wali tidak membaca nomor WA wali", () => as("guru3", "select * from student_guardians"), rows(0));
await expect("wali kelas tidak bisa mengubah data wali", () => as("guru2", "update student_guardians set wa_wali = '628111111111'"), noRowsAffected);

// --- Salin semester dan kenaikan kelas (US-18) -------------------------------
await expect("guru tidak bisa menjalankan kenaikan kelas", () => as("guru1", `select promote_class('${KELAS_LAMA}', '${KELAS_B}')`), err);
await expect("kelas asal dari semester aktif ditolak", () => as("admin", `select promote_class('${KELAS_A}', '${KELAS_B}')`), err);
await expect("kenaikan: 1 naik ke VIII-B, 1 tinggal di VIII-A", () => as("admin", `select promote_class('${KELAS_LAMA}', '${KELAS_B}', '${KELAS_A}', array['${ids.s7b}']::uuid[]) as r`), (r) => r && r.rows[0].r.naik === 1 && r.rows[0].r.tinggal === 1);
await expect("kenaikan kedua kali melewati siswa yang sudah punya kelas", () => as("admin", `select promote_class('${KELAS_LAMA}', '${KELAS_B}') as r`), (r) => r && r.rows[0].r.dilewati === 2 && r.rows[0].r.naik === 0);
await expect("data kelas lama tetap tersimpan", () => as("admin", `select * from class_students where class_id = '${KELAS_LAMA}'`), rows(2));
await expect("salin semester: kelas VII-A + pengampunya masuk semester aktif", () => as("admin", `select copy_semester_setup('${SEM_LAMA}', false) as r`), (r) => r && r.rows[0].r.kelas === 1 && r.rows[0].r.pengampu === 1);
await expect("salin semester kedua kali tidak menggandakan", () => as("admin", `select copy_semester_setup('${SEM_LAMA}', false) as r`), (r) => r && r.rows[0].r.kelas === 0 && r.rows[0].r.pengampu === 0);
await expect("guru tidak bisa menyalin semester", () => as("guru1", `select copy_semester_setup('${SEM_LAMA}', false)`), err);

// --- Tahfiz (US-21, US-22, R-27) ---------------------------------------------
await expect("114 surah, total 6236 ayat", () => as("sA", "select count(*)::int as n, sum(jumlah_ayat)::int as t from surah"), (r) => r && r.rows[0].n === 114 && r.rows[0].t === 6236);
await expect("admin menugaskan ustadz (guru) ke VIII-A", () => as("admin", `insert into tahfiz_assignments (class_id, ustadz_id) values ('${KELAS_A}','${ids.guru1}') returning class_id`), rows(1));
await expect("log penugasan ustadz mencatat id kelas:ustadz", () => as("admin", "select record_id from audit_logs where table_name = 'tahfiz_assignments'"), (r) => r && r.rows.length === 1 && r.rows[0].record_id === `${KELAS_A}:${ids.guru1}`);
await expect("akun siswa tidak bisa menjadi ustadz", () => as("admin", `insert into tahfiz_assignments (class_id, ustadz_id) values ('${KELAS_A}','${ids.sA}')`), err);
await expect("guru tidak bisa menugaskan ustadz", () => as("guru1", `insert into tahfiz_assignments (class_id, ustadz_id) values ('${KELAS_B}','${ids.guru1}')`), err);
const today = "(now() at time zone 'Asia/Jakarta')::date";
await expect("ustadz mencatat setoran (entri miliknya)", () => as("guru1", `insert into hafalan (class_id, student_id, tanggal, jenis, surah, ayat_mulai, ayat_selesai, predikat) values ('${KELAS_A}','${ids.sA}', ${today}, 'setoran', 1, 1, 7, 'Mumtaz') returning ustadz_id`), (r) => r && r.rows[0].ustadz_id === ids.guru1);
await expect("ayat melebihi jumlah ayat surah ditolak", () => as("guru1", `insert into hafalan (class_id, student_id, tanggal, jenis, surah, ayat_mulai, ayat_selesai, predikat) values ('${KELAS_A}','${ids.sA}', ${today}, 'setoran', 1, 1, 9, 'Jayyid')`), (r, e) => !!e && /hanya memiliki 7 ayat/.test(e.message));
await expect("tanggal besok ditolak", () => as("guru1", `insert into hafalan (class_id, student_id, tanggal, jenis, surah, ayat_mulai, ayat_selesai, predikat) values ('${KELAS_A}','${ids.sA}', ${today} + 1, 'murajaah', 114, 1, 6, 'Jayyid')`), err);
await expect("siswa kelas lain ditolak", () => as("guru1", `insert into hafalan (class_id, student_id, tanggal, jenis, surah, ayat_mulai, ayat_selesai, predikat) values ('${KELAS_A}','${ids.sB}', ${today}, 'setoran', 114, 1, 6, 'Jayyid')`), err);
await expect("guru yang tidak ditugaskan tidak bisa mencatat", () => as("guru3", `insert into hafalan (class_id, student_id, tanggal, jenis, surah, ayat_mulai, ayat_selesai, predikat) values ('${KELAS_A}','${ids.sA}', ${today}, 'setoran', 114, 1, 6, 'Jayyid')`), err);
await db.exec(`select set_config('app.user_id', '', false); insert into public.tahfiz_assignments (class_id, ustadz_id) values ('${KELAS_A}','${ids.guru3}');`);
await expect("ustadz kedua melihat siswa kelasnya", () => as("guru3", `select full_name from profiles where id = '${ids.sA}'`), rows(1));
await expect("ustadz lain tidak bisa mengubah entri milik ustadz pertama", () => as("guru3", "update hafalan set predikat = 'Maqbul'"), noRowsAffected);
await expect("ustadz pemilik bisa mengubah entrinya", () => as("guru1", "update hafalan set predikat = 'Jayyid Jiddan' returning predikat"), rows(1));
await expect("wali kelas membaca hafalan (baca saja)", () => as("guru2", "select * from hafalan"), rows(1));
await expect("wali kelas tidak bisa mengubah hafalan", () => as("guru2", "update hafalan set predikat = 'Maqbul'"), noRowsAffected);
await expect("siswa tidak punya akses hafalan", () => as("sA", "select * from hafalan"), rows(0));
await expect("perubahan hafalan tercatat di log", () => as("admin", "select * from audit_logs where table_name = 'hafalan'"), (r) => r && r.rows.length >= 2);

// =============================================================================
// TR-04: identitas dari session variable, tanpa ketergantungan Supabase Auth
// =============================================================================
await expect("current_uid kosong = konteks sistem (NULL)", () => db.query("select set_config('app.user_id', '', false), public.current_uid() as u"), (r) => r && r.rows[0].u === null);
await expect("current_uid membaca app.user_id", () => as("sA", "select public.current_uid() as u"), (r) => r && r.rows[0].u === ids.sA);
await expect("app.user_id didahulukan dari klaim JWT", async () => {
  await db.exec(`select set_config('request.jwt.claim.sub', '${ids.sB}', false)`);
  try {
    return await as("sA", "select public.current_uid() as u");
  } finally {
    await db.exec("select set_config('request.jwt.claim.sub', '', false)");
  }
}, (r) => r && r.rows[0].u === ids.sA);
await expect("sesi JWT lama masih dikenali selama transisi", () => asJwt("sA", "select public.current_uid() as u"), (r) => r && r.rows[0].u === ids.sA);
await expect("tidak ada lagi auth.uid() di policy, fungsi, dan default kolom public", () => db.query(`
  select (select count(*) from pg_policies where schemaname = 'public' and concat(qual, with_check) like '%auth.uid()%')
       + (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.prokind = 'f' and pg_get_functiondef(p.oid) like '%auth.uid()%')
       + (select count(*) from information_schema.columns where table_schema = 'public' and column_default like '%auth.uid()%') as n`), (r) => r && Number(r.rows[0].n) === 0);
await expect("profiles tidak lagi terikat ke auth.users", () => db.query(`select count(*) as n from pg_constraint where conrelid = 'public.profiles'::regclass and contype = 'f' and confrelid = 'auth.users'::regclass`), (r) => r && Number(r.rows[0].n) === 0);
await expect("semua tabel public memakai RLS", () => db.query(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`), rows(0));
await expect("tabel kata sandi tidak bisa dibaca pengguna", () => as("admin", "select * from private.user_credentials"), err);
await expect("tabel percobaan login tidak bisa dibaca pengguna", () => as("admin", "select * from private.login_attempts"), err);
for (const tz of ["UTC", "Asia/Bangkok", "Etc/GMT+12"]) {
  await expect(`tanggal hafalan WIB benar di zona server ${tz}`, async () => {
    await db.exec(`set timezone = '${tz}'`);
    try {
      return await as("guru1", `insert into hafalan (class_id, student_id, tanggal, jenis, surah, ayat_mulai, ayat_selesai, predikat) values ('${KELAS_A}','${ids.sA}', (now() at time zone 'Asia/Jakarta')::date + 1, 'murajaah', 112, 1, 4, 'Jayyid')`);
    } finally {
      await db.exec("reset timezone");
    }
  }, (r, e) => !!e && /masa depan/.test(e.message));
}

// =============================================================================
// T-01: login tanpa Supabase Auth (R-08, R-04, R-05)
// =============================================================================
const HASH = "$2a$10$abcdefghijklmnopqrstuuDQhDDl0mPj6g8nHdQJ8f3tTq6wD7m2e"; // bentuk bcrypt
const sys = async (sql, params) => {
  await db.exec("reset role; select set_config('app.user_id', '', false); set role authenticated;");
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec("reset role;");
  }
};
await db.exec(`reset role; select set_config('app.user_id', '', false);
  insert into auth.users (id, encrypted_password) values ('00000000-0000-0000-0000-0000000000f1', '${HASH}');
  insert into public.profiles (id, role, username, full_name) values ('00000000-0000-0000-0000-0000000000f1', 'siswa', 'lama.supabase', 'Akun Lama');`);
await expect("hash bcrypt dari Supabase Auth disalin (kata sandi lama tetap)", async () => {
  await db.query("select private.import_supabase_hashes()");
  return db.query("select password_hash, password_changed_at from private.user_credentials where user_id = '00000000-0000-0000-0000-0000000000f1'");
}, (r) => r && r.rows.length === 1 && r.rows[0].password_hash === HASH && r.rows[0].password_changed_at === null);
await expect("login_lookup menemukan akun dan hash-nya", () => sys("select * from private.login_lookup('LAMA.Supabase', '1.1.1.1')"), (r) => r && r.rows[0].password_hash === HASH && r.rows[0].is_active === true && r.rows[0].locked_until === null);
await expect("login_lookup username tak dikenal tetap satu baris kosong", () => sys("select * from private.login_lookup('tidak.ada', '1.1.1.1')"), (r) => r && r.rows.length === 1 && r.rows[0].user_id === null);
await expect("fungsi login ditolak bila sudah ada pengguna di sesi", () => as("sA", "select * from private.login_lookup('rizki', '1.1.1.1')"), err);
await expect("5 kali gagal -> ditunda 10 menit dan tercatat", async () => {
  let until = null;
  for (let i = 0; i < 5; i++) until = (await sys("select private.login_failed('rizki', '10.0.0.1') as t")).rows[0].t;
  const look = await sys("select locked_until from private.login_lookup('rizki', '10.0.0.1')");
  const log = await db.query("select * from audit_logs where table_name = 'penguncian' and record_id = 'rizki'");
  return { until, look: look.rows[0].locked_until, log: log.rows.length };
}, (r) => r && r.until && r.look && r.log === 1);
await expect("kegagalan ke-4 belum mengunci", async () => {
  for (let i = 0; i < 4; i++) await sys("select private.login_failed('cut.nyak', '10.0.0.1')");
  return sys("select locked_until from private.login_lookup('cut.nyak', '10.0.0.1')");
}, (r) => r && r.rows[0].locked_until === null);
await expect("IP lain tidak ikut terkunci", () => sys("select locked_until from private.login_lookup('rizki', '10.0.0.2')"), (r) => r && r.rows[0].locked_until === null);
await expect("login berhasil menghapus hitungan gagal", async () => {
  await sys(`select private.login_succeeded('${ids.sB}', 'cut.nyak', '10.0.0.1')`);
  return db.query("select * from private.login_attempts where username = 'cut.nyak'");
}, rows(0));
await expect("login Admin tercatat, login siswa tidak", async () => {
  await sys(`select private.login_succeeded('${ids.admin}', 'admin', '10.0.0.3')`);
  await sys(`select private.login_succeeded('${ids.sA}', 'rizki.x', '10.0.0.3')`);
  return db.query("select actor_id from audit_logs where table_name = 'login'");
}, (r) => r && r.rows.length === 1 && r.rows[0].actor_id === ids.admin);
await expect("session_lookup: akun nonaktif terbaca tidak aktif", () => sys(`select is_active from private.session_lookup('${ids.nonaktif}')`), (r) => r && r.rows[0].is_active === false);
await expect("siswa mengganti kata sandinya sendiri", () => as("sA", `select private.set_password('${ids.sA}', '${HASH}') as t`), rows(1));
await expect("ganti sendiri mengisi password_changed_at", () => db.query(`select password_changed_at from private.user_credentials where user_id = '${ids.sA}'`), (r) => r && r.rows[0].password_changed_at !== null);
await expect("siswa tidak bisa mengganti kata sandi siswa lain", () => as("sA", `select private.set_password('${ids.sB}', '${HASH}')`), err);
await expect("guru tidak bisa mereset kata sandi siswa", () => as("guru1", `select private.set_password('${ids.sA}', '${HASH}')`), err);
await expect("Admin mereset kata sandi siswa (kembali jadi sandi awal)", async () => {
  await as("admin", `select private.set_password('${ids.sA}', '${HASH}')`);
  return db.query(`select password_changed_at from private.user_credentials where user_id = '${ids.sA}'`);
}, (r) => r && r.rows[0].password_changed_at === null);
await expect("Admin biasa tidak bisa mereset akun Admin lain", () => as("admin", `select private.set_password('${ids.admin2}', '${HASH}')`), err);
await expect("Admin biasa tidak bisa mengganti kata sandinya sendiri", () => as("admin", `select private.set_password('${ids.admin}', '${HASH}')`), err);
await expect("Super Admin bisa mereset akun Admin",() => as("super", `select private.set_password('${ids.admin2}', '${HASH}') as t`), rows(1));
await expect("hash bukan bcrypt ditolak", () => as("sA", `select private.set_password('${ids.sA}', 'polos123')`), err);

// =============================================================================
// Akun v1.3: NISN unik, hapus permanen (US-02, US-17)
// =============================================================================
await expect("NISN siswa disimpan utuh dengan nol di depan", () => as("admin", `update profiles set nomor_induk = '0012345678' where id = '${ids.sA}' returning nomor_induk`), (r) => r && r.rows[0].nomor_induk === "0012345678");
await expect("NISN ganda ditolak", () => as("admin", `update profiles set nomor_induk = '0012345678' where id = '${ids.sB}'`), (r, e) => e?.code === "23505");
await expect("NISN kosong boleh lebih dari satu", () => as("admin", `update profiles set nomor_induk = null where id in ('${ids.sB}', '${ids.nonaktif}') returning id`), rows(2));
await expect("NIP guru tidak terkena aturan NISN", () => as("admin", `update profiles set nomor_induk = '0012345678' where id = '${ids.guru2}' returning id`), rows(1));
const fresh = "00000000-0000-0000-0000-0000000000f9";
await db.exec(`reset role; select set_config('app.user_id', '', false);
  insert into public.profiles (id, role, username, full_name) values ('${fresh}', 'siswa', 'salah.input', 'Salah Input');`);
await expect("hapus permanen akun yang belum dihapus sementara ditolak", () => as("admin", `select hard_delete_user('${fresh}')`), err);
await expect("guru tidak bisa menghapus permanen", async () => {
  await as("admin", `update profiles set deleted_at = now(), is_active = false where id = '${fresh}'`);
  return as("guru1", `select hard_delete_user('${fresh}')`);
}, err);
await expect("akun dengan data akademik tidak bisa dihapus permanen", async () => {
  await as("admin", `update profiles set deleted_at = now() where id = '${ids.sA}'`);
  try {
    return await as("admin", `select hard_delete_user('${ids.sA}')`);
  } finally {
    await as("admin", `update profiles set deleted_at = null where id = '${ids.sA}'`);
  }
}, (r, e) => /data akademik/.test(e?.message ?? ""));
await expect("akun di Terhapus tanpa data akademik terhapus permanen dan tercatat", async () => {
  await as("admin", `select hard_delete_user('${fresh}')`);
  const left = await db.query(`select id from profiles where id = '${fresh}'`);
  const log = await db.query(`select actor_id from audit_logs where table_name = 'profiles' and action = 'DELETE' and record_id = '${fresh}'`);
  return { left: left.rows.length, log: log.rows[0]?.actor_id };
}, (r) => r && r.left === 0 && r.log === ids.admin);

// =============================================================================
// Kuis v1.3: kunci terpisah, jadwal wajib, terkunci, nilai tersembunyi, reset
// =============================================================================
const QZ = "60000000-0000-0000-0000-0000000000a1";
await db.exec(`insert into public.quizzes (id, ta_id, title, duration_minutes, opens_at, closes_at) values ('${QZ}','40000000-0000-0000-0000-000000000001','Kuis v13', 30, now() - interval '1 hour', now() + interval '10 minutes');`);
await expect("soal PG tanpa kunci ditolak di akhir transaksi", () => asTx("guru1", `insert into quiz_questions (quiz_id, type, prompt, options) values ('${QZ}','pg','Tanpa kunci?','["a","b"]')`), err);
await expect("kunci di luar jumlah opsi ditolak", () => asTx("guru1", `insert into quiz_questions (id, quiz_id, type, prompt, options) values ('70000000-0000-0000-0000-0000000000a1','${QZ}','pg','Soal?','["a","b"]'); insert into quiz_answer_keys values ('70000000-0000-0000-0000-0000000000a1', 2)`), err);
await expect("guru menyimpan soal PG + kunci dalam satu transaksi", async () => {
  await asTx("guru1", `insert into quiz_questions (id, quiz_id, type, prompt, options, points) values ('70000000-0000-0000-0000-0000000000a1','${QZ}','pg','Ibu kota Aceh?','["Medan","Banda Aceh","Padang"]', 4); insert into quiz_answer_keys values ('70000000-0000-0000-0000-0000000000a1', 1)`);
  return as("guru1", `select * from quiz_questions where quiz_id = '${QZ}'`);
}, rows(1));
await expect("siswa tidak membaca tabel kunci", () => as("sA", "select * from quiz_answer_keys"), rows(0));
await expect("wali kelas (bukan pengampu) tidak membaca kunci", () => as("guru2", "select * from quiz_answer_keys"), rows(0));
await expect("kuis terbit tanpa jadwal tutup ditolak", () => as("guru1", `update quizzes set closes_at = null, is_published = true where id = '${QZ}'`), err);
await expect("guru menerbitkan kuis berjadwal dan menyembunyikan nilai", () => as("guru1", `update quizzes set is_published = true, nilai_tampil = false where id = '${QZ}' returning id`), rows(1));
let attemptV;
await expect("batas waktu efektif = jadwal tutup bila lebih dulu dari durasi", async () => {
  const r = await as("sA", `select start_quiz('${QZ}') as id`);
  attemptV = r.rows[0].id;
  return as("sA", "select extract(epoch from deadline_at - started_at) / 60 as menit from v_percobaan_siswa where id = $1", [attemptV]);
}, (r) => r && Number(r.rows[0].menit) <= 10.1);
await expect("setelah ada percobaan, soal terkunci", () => as("guru1", "update quiz_questions set prompt = 'Ubah' where id = '70000000-0000-0000-0000-0000000000a1'"), err);
await expect("setelah ada percobaan, kunci jawaban terkunci", () => as("guru1", "update quiz_answer_keys set correct_index = 0 where question_id = '70000000-0000-0000-0000-0000000000a1'"), err);
await expect("setelah ada percobaan, durasi dan jadwal terkunci", () => as("guru1", `update quizzes set duration_minutes = 45 where id = '${QZ}'`), err);
await expect("setelah ada percobaan, visibilitas nilai tetap bisa diubah", () => as("guru1", `update quizzes set nilai_tampil = false, title = 'Kuis v13 (ubah judul)' where id = '${QZ}' returning id`), rows(1));
await expect("nilai tersembunyi: submit_quiz tidak mengembalikan nilai", () => as("sA", "select submit_quiz($1, $2::jsonb) as r", [attemptV, JSON.stringify([{ question_id: "70000000-0000-0000-0000-0000000000a1", choice_index: 1 }])]), (r) => r && r.rows[0].r.total_score === null && r.rows[0].r.is_final === true);
await expect("nilai tersembunyi: view siswa kosong, guru melihat 100", async () => {
  const s = await as("sA", "select total_score from v_percobaan_siswa where id = $1", [attemptV]);
  const g = await as("guru1", "select total_score from quiz_attempts where id = $1", [attemptV]);
  return { s: s.rows[0].total_score, g: Number(g.rows[0].total_score) };
}, (r) => r && r.s === null && r.g === 100);
await expect("siswa tidak lagi membaca quiz_attempts langsung", () => as("sA", "select * from quiz_attempts"), rows(0));
await expect("kuis tersembunyi tidak ada di rekap siswa, ada di rekap guru", async () => {
  const s = await as("sA", "select kuis_total from v_rekap_nilai where ta_id = '40000000-0000-0000-0000-000000000001'");
  const g = await as("guru1", `select kuis_total from v_rekap_nilai where ta_id = '40000000-0000-0000-0000-000000000001' and student_id = '${ids.sA}'`);
  return { s: Number(s.rows[0].kuis_total), g: Number(g.rows[0].kuis_total) };
}, (r) => r && r.g === r.s + 1);
await expect("siswa yang sudah selesai tidak bisa mulai lagi (percobaan sama)", () => as("sA", `select start_quiz('${QZ}') as id`), (r) => r && r.rows[0].id === attemptV);
await expect("wali kelas bukan pengampu tidak bisa mereset", () => as("guru2", "select reset_quiz_attempt($1)", [attemptV]), err);
await expect("guru pengampu mereset percobaan; tercatat di log", async () => {
  await as("guru1", "select reset_quiz_attempt($1)", [attemptV]);
  const left = await db.query("select 1 from quiz_attempts where id = $1", [attemptV]);
  const log = await db.query("select actor_id from audit_logs where table_name = 'quiz_attempts' and action = 'DELETE' and record_id = $1", [attemptV]);
  return { left: left.rows.length, actor: log.rows[0]?.actor_id };
}, (r) => r && r.left === 0 && r.actor === ids.guru1);
await expect("setelah direset siswa bisa mulai dari awal", () => as("sA", `select start_quiz('${QZ}') as id`), (r) => r && r.rows[0].id !== attemptV);
await expect("percobaan yang waktunya habis difinalkan otomatis saat dibaca", async () => {
  await db.exec(`update public.quiz_attempts set started_at = now() - interval '40 minutes', deadline_at = now() - interval '5 minutes' where quiz_id = '${QZ}'`);
  const n = await as("sA", "select finalize_expired_attempts() as n");
  const v = await as("sA", `select submitted_at, is_final from v_percobaan_siswa where quiz_id = '${QZ}'`);
  return { n: n.rows[0].n, done: v.rows[0].submitted_at !== null && v.rows[0].is_final };
}, (r) => r && r.n === 1 && r.done);
await expect("kuis belum dibuka tidak bisa dimulai", async () => {
  await db.exec(`insert into public.quizzes (id, ta_id, title, duration_minutes, opens_at, closes_at, is_published) values ('60000000-0000-0000-0000-0000000000a2','40000000-0000-0000-0000-000000000001','Besok', 10, now() + interval '1 day', now() + interval '2 day', true);
    begin; insert into public.quiz_questions (quiz_id, type, prompt, points) values ('60000000-0000-0000-0000-0000000000a2','esai','Esai?',1); commit;`);
  return as("sA", "select start_quiz('60000000-0000-0000-0000-0000000000a2')");
}, (r, e) => /belum dibuka/.test(e?.message ?? ""));
await expect("Salin Kuis: draf tanpa jadwal, soal dan kunci ikut", async () => {
  const r = await as("guru1", `select duplicate_quiz('${QZ}', '40000000-0000-0000-0000-000000000003') as id`);
  const id = r.rows[0].id;
  const qz = await as("guru1", "select is_published, opens_at, closes_at from quizzes where id = $1", [id]);
  const keys = await as("guru1", "select k.correct_index from quiz_answer_keys k join quiz_questions q on q.id = k.question_id where q.quiz_id = $1", [id]);
  return { q: qz.rows[0], keys: keys.rows };
}, (r) => r && r.q.is_published === false && r.q.opens_at === null && r.q.closes_at === null && r.keys.length === 1 && r.keys[0].correct_index === 1);
await expect("guru lain tidak bisa menyalin kuis guru1", () => as("guru2", `select duplicate_quiz('${QZ}', '40000000-0000-0000-0000-000000000002')`), err);
// Impor soal (importQuiz): kuis draf, semua soal dulu lalu semua kunci, satu transaksi
const IMP = "60000000-0000-0000-0000-0000000000b1";
const impor = (quiz, q1, q2, keys) => `insert into quizzes (id, ta_id, title, duration_minutes, is_published) values ('${quiz}','40000000-0000-0000-0000-000000000001','Impor', 30, false);
  insert into quiz_questions (id, quiz_id, type, prompt, options, points, position) values
    ('${q1}','${quiz}','pg','Ibu kota Aceh?','["Medan","Banda Aceh"]', 2, 1),
    ('${q2}','${quiz}','esai','Jelaskan!', null, 5, 2);
  ${keys}`;
await expect("impor: soal tanpa kunci membatalkan seluruh kuis", async () => {
  try {
    await asTx("guru1", impor(IMP, "70000000-0000-0000-0000-0000000000b1", "70000000-0000-0000-0000-0000000000b2", "select 1"));
  } catch {
    return as("guru1", `select * from quizzes where id = '${IMP}'`);
  }
  return null;
}, rows(0));
await expect("impor: guru pengampu menyimpan kuis draf, soal, dan kunci", async () => {
  await asTx("guru1", impor(IMP, "70000000-0000-0000-0000-0000000000b1", "70000000-0000-0000-0000-0000000000b2", "insert into quiz_answer_keys (question_id, correct_index) values ('70000000-0000-0000-0000-0000000000b1', 1)"));
  return as("guru1", `select q.type, k.correct_index from quiz_questions q left join quiz_answer_keys k on k.question_id = q.id where q.quiz_id = '${IMP}' order by q.position`);
}, (r) => r && r.rows.length === 2 && r.rows[0].correct_index === 1 && r.rows[1].correct_index === null);
await expect("impor: guru lain tidak bisa mengimpor ke ruang mapel guru1", () =>
  asTx("guru2", impor("60000000-0000-0000-0000-0000000000b2", "70000000-0000-0000-0000-0000000000b3", "70000000-0000-0000-0000-0000000000b4", "insert into quiz_answer_keys (question_id, correct_index) values ('70000000-0000-0000-0000-0000000000b3', 0)")), err);
await expect("perubahan setelan kuis tercatat di log", () => as("admin", `select new_data from audit_logs where table_name = 'quizzes' and action = 'UPDATE' and record_id = '${QZ}'`), (r) => r && r.rows.some((x) => x.new_data.nilai_tampil === false));

// =============================================================================
// Presensi v1.3: tanggal tidak boleh besok, rekap sejak siswa masuk kelas
// =============================================================================
await expect("presensi bertanggal besok ditolak", () => as("guru1", `insert into meetings (ta_id, number, meeting_date) values ('40000000-0000-0000-0000-000000000001', 90, ((now() at time zone 'Asia/Jakarta')::date + 1))`), (r, e) => /hari ini atau sebelumnya/.test(e?.message ?? ""));
await expect("presensi bertanggal hari ini diterima", () => as("guru1", `insert into meetings (id, ta_id, number, meeting_date) values ('80000000-0000-0000-0000-0000000000a1', '40000000-0000-0000-0000-000000000001', 91, (now() at time zone 'Asia/Jakarta')::date) returning id`), rows(1));
await expect("rekap presensi: Hadir dibagi total pertemuan", async () => {
  await as("guru1", `insert into attendance (meeting_id, student_id, status) values ('80000000-0000-0000-0000-0000000000a1', '${ids.sA}', 'alpa')`);
  return as("guru1", `select total, hadir, sakit, alpa, persen from v_rekap_presensi where ta_id = '40000000-0000-0000-0000-000000000001' and student_id = '${ids.sA}'`);
}, (r) => r && Number(r.rows[0].total) === 2 && Number(r.rows[0].sakit) === 1 && Number(r.rows[0].alpa) === 1 && Number(r.rows[0].persen) === 0);
await expect("siswa pindahan: pertemuan sebelum masuk kelas tidak dihitung", async () => {
  await db.exec(`reset role; select set_config('app.user_id', '', false);
    insert into public.meetings (id, ta_id, number, meeting_date) values ('80000000-0000-0000-0000-0000000000a2', '40000000-0000-0000-0000-000000000001', 92, (now() at time zone 'Asia/Jakarta')::date - 10);
    update public.class_students set created_at = now() - interval '3 days' where student_id = '${ids.nonaktif}';`);
  return as("guru1", `select total from v_rekap_presensi where ta_id = '40000000-0000-0000-0000-000000000001' and student_id = '${ids.nonaktif}'`);
}, (r) => r && Number(r.rows[0].total) === 2); // dua pertemuan hari ini; yang 10 hari lalu tidak dihitung
await expect("pertemuan sebelum masuk kelas yang sudah tercatat presensinya tetap dihitung", async () => {
  await as("guru1", `insert into attendance (meeting_id, student_id, status) values ('80000000-0000-0000-0000-0000000000a2', '${ids.nonaktif}', 'alpa')`);
  return as("guru1", `select total, alpa from v_rekap_presensi where ta_id = '40000000-0000-0000-0000-000000000001' and student_id = '${ids.nonaktif}'`);
}, (r) => r && Number(r.rows[0].total) === 3 && Number(r.rows[0].alpa) === 1);
await expect("siswa hanya membaca rekap presensinya sendiri", () => as("sB", `select * from v_rekap_presensi where student_id = '${ids.sA}'`), rows(0));
await expect("wali kelas membaca rekap presensi kelasnya", () => as("guru2", `select * from v_rekap_presensi where student_id = '${ids.sA}' and ta_id = '40000000-0000-0000-0000-000000000001'`), rows(1));

console.log(`\n${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
