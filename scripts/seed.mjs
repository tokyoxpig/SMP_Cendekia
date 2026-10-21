// Mengisi data dummy untuk pengembangan dan demo (Asumsi PRD K-6: data dummy).
// Jalankan setelah migrasi:  npm run seed
// Aman dijalankan ulang: data yang sudah ada dilewati.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const domain = process.env.NEXT_PUBLIC_AUTH_EMAIL_DOMAIN ?? "lms.cendekia.sch.id";
const PASSWORD = process.env.SEED_PASSWORD ?? "cendekia2026";

if (!url || !secret) {
  console.error("Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SECRET_KEY di .env.local terlebih dahulu.");
  process.exit(1);
}

const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

async function must(promise, label) {
  const { data, error } = await promise;
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
}

async function user(username, role, full_name, extra = {}) {
  const existing = await must(db.from("profiles").select("id").eq("username", username).maybeSingle(), `cek ${username}`);
  if (existing) return existing.id;
  const { data, error } = await db.auth.admin.createUser({
    email: `${username}@${domain}`,
    password: PASSWORD,
    email_confirm: true,
    app_metadata: { role },
    user_metadata: { full_name },
  });
  if (error) throw new Error(`buat akun ${username}: ${error.message}`);
  await must(db.from("profiles").insert({ id: data.user.id, role, username, full_name, ...extra }), `profil ${username}`);
  return data.user.id;
}

async function upsertOne(table, match, values) {
  let q = db.from(table).select("id");
  for (const [k, v] of Object.entries(match)) q = q.eq(k, v);
  const found = await must(q.maybeSingle(), `cek ${table}`);
  if (found) return found.id;
  const row = await must(db.from(table).insert({ ...match, ...values }).select("id").single(), `isi ${table}`);
  return row.id;
}

const day = 24 * 3600_000;
const at = (offsetDays, hour = 23, minute = 59) => {
  // jam WIB
  const d = new Date(Date.now() + offsetDays * day);
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);
  return new Date(`${ymd}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00+07:00`).toISOString();
};
const dateOnly = (offsetDays) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(Date.now() + offsetDays * day));

console.log("Mengisi data dummy...");

// Semester aktif
const semesterId = await upsertOne("semesters", { tahun_ajaran: "2026/2027", periode: "Ganjil" }, { starts_on: "2026-07-13", ends_on: "2026-12-18" });
const active = await must(db.from("semesters").select("id").eq("is_active", true).maybeSingle(), "cek semester aktif");
if (!active) await must(db.from("semesters").update({ is_active: true }).eq("id", semesterId), "aktifkan semester");

// Mata pelajaran
const subjectDefs = [
  ["IPA", "Ilmu Pengetahuan Alam", "daun"],
  ["MTK", "Matematika", "laut"],
  ["BIND", "Bahasa Indonesia", "senja"],
  ["BARAB", "Bahasa Arab", "ungu"],
  ["BING", "Bahasa Inggris", "langit"],
  ["PKN", "Pendidikan Pancasila", "bata"],
  ["IPS", "Ilmu Pengetahuan Sosial", "tanah"],
  ["QH", "Al-Qur'an Hadits", "zaitun"],
];
const subject = {};
for (const [kode, nama, color] of subjectDefs) subject[kode] = await upsertOne("subjects", { kode }, { nama, color });

// Akun
await user("admin", "admin", "Admin Tata Usaha");
const guru = {
  hendra: await user("hendra.saputra", "guru", "Ustad Hendra Saputra", { nomor_induk: "198703122014", gender: "L" }),
  rahmi: await user("rahmi.fitria", "guru", "Ustazah Rahmi Fitria", { nomor_induk: "199105082016", gender: "P" }),
  fauzan: await user("fauzan.akbar", "guru", "Ustad Fauzan Akbar", { nomor_induk: "198911232015", gender: "L" }),
};

const kelasA = await upsertOne("classes", { semester_id: semesterId, nama: "VIII-A" }, { tingkat: 8, wali_kelas_id: guru.hendra });
const kelasB = await upsertOne("classes", { semester_id: semesterId, nama: "VIII-B" }, { tingkat: 8, wali_kelas_id: guru.rahmi });

const studentDefs = [
  ["rizki.maulana", "Rizki Maulana", "L", kelasA],
  ["cut.aisyah", "Cut Nyak Aisyah", "P", kelasA],
  ["teuku.fadhil", "Teuku Fadhil", "L", kelasA],
  ["nurul.hidayah", "Nurul Hidayah", "P", kelasA],
  ["muhammad.iqbal", "Muhammad Iqbal", "L", kelasA],
  ["cut.intan", "Cut Intan Sari", "P", kelasA],
  ["syahrul.ramadhan", "Syahrul Ramadhan", "L", kelasB],
  ["putri.nabila", "Putri Nabila", "P", kelasB],
  ["teuku.raihan", "Teuku Raihan", "L", kelasB],
  ["zahra.humaira", "Zahra Humaira", "P", kelasB],
  ["farhan.alfarisi", "Farhan Alfarisi", "L", kelasB],
  ["dara.salsabila", "Dara Salsabila", "P", kelasB],
];
const students = {};
let nis = 9123401;
for (const [username, name, gender, classId] of studentDefs) {
  const id = await user(username, "siswa", name, { nomor_induk: `00${nis++}`, gender });
  students[username] = id;
  const inClass = await must(db.from("class_students").select("class_id").eq("student_id", id).maybeSingle(), "cek kelas");
  if (!inClass) await must(db.from("class_students").insert({ class_id: classId, student_id: id }), "masukkan kelas");
}

// Guru pengampu
const ta = {};
const assignments = [
  [kelasA, "IPA", guru.hendra],
  [kelasA, "MTK", guru.rahmi],
  [kelasA, "BARAB", guru.rahmi],
  [kelasA, "BIND", guru.fauzan],
  [kelasA, "PKN", guru.fauzan],
  [kelasB, "IPA", guru.hendra],
  [kelasB, "MTK", guru.rahmi],
  [kelasB, "BIND", guru.fauzan],
];
for (const [classId, kode, teacher] of assignments) {
  const found = await must(
    db.from("teaching_assignments").select("id").eq("class_id", classId).eq("subject_id", subject[kode]).is("deleted_at", null).maybeSingle(),
    "cek pengampu",
  );
  ta[`${classId}:${kode}`] = found
    ? found.id
    : (await must(db.from("teaching_assignments").insert({ class_id: classId, subject_id: subject[kode], teacher_id: teacher }).select("id").single(), "pengampu")).id;
}
const ipaA = ta[`${kelasA}:IPA`];
const mtkA = ta[`${kelasA}:MTK`];
const arabA = ta[`${kelasA}:BARAB`];

// Minggu (outline mapel)
async function weeks(taId, teacher, defs) {
  const out = [];
  for (const [i, [title, description]] of defs.entries()) {
    out.push(await upsertOne("course_sections", { ta_id: taId, title }, { description, position: i + 1, created_by: teacher }));
  }
  return out;
}
const ipaWeeks = await weeks(ipaA, guru.hendra, [
  ["Minggu ke-1 – Sel sebagai unit kehidupan", "Tujuan pembelajaran:\nSiswa mampu menjelaskan sel sebagai unit terkecil makhluk hidup.\n\nIndikator:\n1. Membedakan sel hewan dan sel tumbuhan.\n2. Menyebutkan fungsi organel utama sel."],
  ["Minggu ke-2 – Fotosintesis", "Tujuan pembelajaran:\nSiswa mampu menjelaskan proses fotosintesis dan faktor yang memengaruhinya.\n\nIndikator:\n1. Menuliskan bahan dan hasil fotosintesis.\n2. Merancang pengamatan sederhana pada daun."],
  ["Minggu ke-3 – Respirasi tumbuhan", "Tujuan pembelajaran:\nSiswa mampu membandingkan fotosintesis dengan respirasi."],
]);
const mtkWeeks = await weeks(mtkA, guru.rahmi, [
  ["Minggu ke-1 – Bentuk aljabar", "Tujuan pembelajaran:\nSiswa mampu menyederhanakan bentuk aljabar."],
  ["Minggu ke-2 – Persamaan linear satu variabel", "Tujuan pembelajaran:\nSiswa mampu menyelesaikan PLSV dengan langkah yang runtut.\n\nIndikator:\n1. Mengubah soal cerita menjadi persamaan.\n2. Memeriksa kebenaran jawaban dengan substitusi."],
]);
const arabWeeks = await weeks(arabA, guru.rahmi, [
  ["Pekan 6 – Mufradat sekolah", "Tujuan pembelajaran:\nSiswa mampu mengenal dan menggunakan kosakata seputar sekolah dalam kalimat sederhana."],
]);

// Materi
await upsertOne("materials", { ta_id: ipaA, title: "Fotosintesis dan respirasi tumbuhan" }, {
  section_id: ipaWeeks[1],
  body: "Baca ringkasan ini sebelum pertemuan berikutnya. Perhatikan perbedaan bahan dan hasil fotosintesis dengan respirasi.",
  link_url: "https://id.wikipedia.org/wiki/Fotosintesis",
  created_by: guru.hendra,
});
await upsertOne("materials", { ta_id: ipaA, title: "Struktur sel hewan dan tumbuhan" }, {
  section_id: ipaWeeks[0],
  body: "Perhatikan gambar perbandingan sel hewan dan sel tumbuhan, lalu catat perbedaannya.",
  link_url: "https://id.wikipedia.org/wiki/Sel_(biologi)",
  created_by: guru.hendra,
});
await upsertOne("materials", { ta_id: mtkA, title: "Persamaan linear satu variabel" }, {
  section_id: mtkWeeks[1],
  body: "Contoh soal dan langkah penyelesaian bab 3.",
  created_by: guru.rahmi,
});

// Tugas
const tLaporan = await upsertOne("tasks", { ta_id: ipaA, title: "Laporan pengamatan fotosintesis" }, {
  section_id: ipaWeeks[1],
  instructions: "Amati daun di sekitar rumah selama 3 hari. Tulis laporan 1-2 halaman berisi foto, hasil pengamatan, dan kesimpulan.",
  due_at: at(1),
  allow_late: true,
  created_by: guru.hendra,
});
const tSel = await upsertOne("tasks", { ta_id: ipaA, title: "Gambar struktur sel tumbuhan" }, {
  section_id: ipaWeeks[0],
  instructions: "Gambar sel tumbuhan beserta keterangan organelnya.",
  due_at: at(-6),
  allow_late: false,
  created_by: guru.hendra,
});
await upsertOne("tasks", { ta_id: mtkA, title: "Latihan soal bab 3" }, {
  section_id: mtkWeeks[1],
  instructions: "Kerjakan nomor 1 sampai 10 di buku paket halaman 64.",
  due_at: at(4, 21, 0),
  allow_late: true,
  created_by: guru.rahmi,
});

// Pengumpulan + nilai untuk tugas yang sudah lewat (service role: trigger tidak menimpa nilai)
const kelasAStudents = studentDefs.filter((s) => s[3] === kelasA).map((s) => students[s[0]]);
const scores = [88, 92, 76, 85, null, 90];
for (const [i, sid] of kelasAStudents.entries()) {
  if (scores[i] === null) continue;
  const exists = await must(db.from("submissions").select("id").eq("task_id", tSel).eq("student_id", sid).maybeSingle(), "cek pengumpulan");
  if (!exists) {
    await must(
      db.from("submissions").insert({
        task_id: tSel,
        student_id: sid,
        link_url: "https://drive.google.com/file/d/contoh",
        submitted_at: at(-7, 19, 30),
        score: scores[i],
        feedback: scores[i] >= 85 ? "Rapi dan lengkap. Pertahankan." : "Keterangan organel masih kurang lengkap.",
        graded_at: at(-5, 10, 0),
        graded_by: guru.hendra,
      }),
      "isi pengumpulan",
    );
  }
}
// Satu siswa sudah mengumpulkan laporan, belum dinilai
const sub2 = await must(db.from("submissions").select("id").eq("task_id", tLaporan).eq("student_id", students["cut.aisyah"]).maybeSingle(), "cek");
if (!sub2) {
  await must(
    db.from("submissions").insert({ task_id: tLaporan, student_id: students["cut.aisyah"], link_url: "https://drive.google.com/file/d/laporan-aisyah", submitted_at: at(0, 8, 15) }),
    "isi pengumpulan",
  );
}

// Kuis Bahasa Arab
const quizId = await upsertOne("quizzes", { ta_id: arabA, title: "Mufradat pekan 6" }, {
  section_id: arabWeeks[0],
  description: "Kosakata tentang sekolah dan kegiatan sehari-hari.",
  duration_minutes: 20,
  is_published: true,
  created_by: guru.rahmi,
});
const hasQuestions = await must(db.from("quiz_questions").select("id").eq("quiz_id", quizId).limit(1), "cek soal");
if (!hasQuestions.length) {
  await must(
    db.from("quiz_questions").insert([
      { quiz_id: quizId, position: 1, type: "pg", prompt: "Apa arti kata مَدْرَسَةٌ ?", options: ["Rumah", "Sekolah", "Masjid", "Pasar"], correct_index: 1, points: 2 },
      { quiz_id: quizId, position: 2, type: "pg", prompt: "Bahasa Arab dari \"buku\" adalah ...", options: ["قَلَمٌ", "كِتَابٌ", "بَابٌ", "كُرْسِيٌّ"], correct_index: 1, points: 2 },
      { quiz_id: quizId, position: 3, type: "pg", prompt: "Apa arti kata مُعَلِّمٌ ?", options: ["Murid", "Guru", "Kepala sekolah", "Penjaga"], correct_index: 1, points: 2 },
      { quiz_id: quizId, position: 4, type: "esai", prompt: "Tuliskan 3 kosakata benda di kelas beserta artinya.", points: 4 },
    ]),
    "isi soal",
  );
}

// Pertemuan + presensi IPA VIII-A
const statuses = ["hadir", "hadir", "hadir", "sakit", "hadir", "hadir"];
for (const [n, offset] of [[1, -14], [2, -7], [3, -1]]) {
  const meetingId = await upsertOne("meetings", { ta_id: ipaA, number: n }, { meeting_date: dateOnly(offset), topic: ["Sel dan jaringan", "Organel sel tumbuhan", "Fotosintesis"][n - 1], created_by: guru.hendra });
  const filled = await must(db.from("attendance").select("student_id").eq("meeting_id", meetingId).limit(1), "cek presensi");
  if (!filled.length) {
    await must(
      db.from("attendance").insert(
        kelasAStudents.map((sid, i) => ({
          meeting_id: meetingId,
          student_id: sid,
          status: n === 2 && i === 4 ? "alpa" : statuses[(i + n) % statuses.length],
          note: statuses[(i + n) % statuses.length] === "sakit" ? "Surat dari orang tua" : null,
          recorded_by: guru.hendra,
        })),
      ),
      "isi presensi",
    );
  }
}

// --- PRD v1.3 ------------------------------------------------------------
// Super Admin: akun admin dengan penanda khusus (hanya bisa diset tanpa sesi pengguna)
const superId = await user("superadmin", "admin", "Kepala Sekolah");
const currentSuper = await must(db.from("profiles").select("id").eq("is_super_admin", true).maybeSingle(), "cek super admin");
if (!currentSuper) await must(db.from("profiles").update({ is_super_admin: true }).eq("id", superId), "tandai super admin");

// Data wali siswa. nurul.hidayah sengaja tanpa nomor untuk mencoba tombol WhatsApp nonaktif.
const guardians = [
  ["rizki.maulana", "Bapak Maulana Ibrahim", "6281234500001"],
  ["cut.aisyah", "Ibu Cut Meutia", "6281234500002"],
  ["teuku.fadhil", "Bapak Teuku Hamdan", "6281234500003"],
  ["muhammad.iqbal", "Ibu Rosmawati", "6281234500005"],
  ["cut.intan", "Bapak Zulkifli", "6281234500006"],
  ["syahrul.ramadhan", "Ibu Nurhayati", "6281234500007"],
  ["putri.nabila", "Bapak Rahmat", "6281234500008"],
];
for (const [username, nama_wali, wa_wali] of guardians) {
  await must(db.from("student_guardians").upsert({ student_id: students[username], nama_wali, wa_wali }, { onConflict: "student_id" }), "data wali");
}

// Ustadz tahfiz: Ustad Hendra di VIII-A, Ustad Fauzan di VIII-B
for (const [classId, ustadz] of [[kelasA, guru.hendra], [kelasB, guru.fauzan]]) {
  await must(db.from("tahfiz_assignments").upsert({ class_id: classId, ustadz_id: ustadz }, { onConflict: "class_id,ustadz_id", ignoreDuplicates: true }), "ustadz tahfiz");
}

// Beberapa setoran VIII-A (minggu lalu dan minggu ini)
const hasHafalan = await must(db.from("hafalan").select("id").eq("class_id", kelasA).limit(1), "cek hafalan");
if (!hasHafalan.length) {
  const setoran = [
    ["rizki.maulana", -8, "setoran", 78, 1, 16, "Jayyid Jiddan", "Makhraj huruf ain perlu diperhatikan."],
    ["rizki.maulana", 0, "setoran", 78, 17, 30, "Mumtaz", null],
    ["cut.aisyah", -1, "murajaah", 78, 1, 40, "Mumtaz", "Lancar, tanpa kesalahan."],
    ["teuku.fadhil", -2, "setoran", 79, 1, 10, "Jayyid", "Perlu mengulang ayat 7 sampai 10."],
    ["muhammad.iqbal", -9, "setoran", 80, 1, 16, "Maqbul", "Belum lancar, ulang di rumah."],
  ];
  await must(
    db.from("hafalan").insert(
      setoran.map(([u, offset, jenis, surah, ayat_mulai, ayat_selesai, predikat, catatan]) => ({
        class_id: kelasA,
        student_id: students[u],
        ustadz_id: guru.hendra,
        tanggal: dateOnly(offset),
        jenis,
        surah,
        ayat_mulai,
        ayat_selesai,
        predikat,
        catatan,
      })),
    ),
    "isi hafalan",
  );
}

// Catatan wali kelas VIII-A untuk ringkasan laporan
for (const [username, catatan] of [
  ["rizki.maulana", "Rizki aktif di kelas dan hafalannya bertambah dua halaman pekan ini. Mohon dampingi latihan soal Matematika di rumah."],
  ["cut.aisyah", "Aisyah disiplin mengumpulkan tugas dan lancar dalam murajaah. Pertahankan."],
]) {
  await must(db.from("catatan_wali").upsert({ class_id: kelasA, student_id: students[username], catatan, updated_by: guru.hendra }, { onConflict: "class_id,student_id" }), "catatan wali");
}

console.log("\nSelesai. Semua akun dummy memakai kata sandi:", PASSWORD);
console.log("  Super Admin: superadmin");
console.log("  Admin  : admin");
console.log("  Guru   : hendra.saputra (IPA, wali VIII-A, ustadz VIII-A), rahmi.fitria (MTK, B. Arab, wali VIII-B), fauzan.akbar (B. Indonesia, PKN, ustadz VIII-B)");
console.log("  Siswa  : rizki.maulana, cut.aisyah (VIII-A) ... dara.salsabila (VIII-B)");
