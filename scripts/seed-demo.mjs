// Data demo tambahan untuk kelas VIII-A (kelas Rizki Maulana), agar semua mapel
// punya minggu, materi, tugas yang sudah dinilai, presensi, dan kuis.
// Jalankan setelah `npm run seed`:  npm run seed:demo
// Aman dijalankan ulang: data yang sudah ada dilewati.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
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

async function upsertOne(table, match, values) {
  let q = db.from(table).select("id");
  for (const [k, v] of Object.entries(match)) q = q.eq(k, v);
  const found = await must(q.maybeSingle(), `cek ${table}`);
  if (found) return { id: found.id, created: false };
  const row = await must(db.from(table).insert({ ...match, ...values }).select("id").single(), `isi ${table}`);
  return { id: row.id, created: true };
}

const day = 24 * 3600_000;
const at = (offsetDays, hour = 23, minute = 59) => {
  const d = new Date(Date.now() + offsetDays * day);
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);
  return new Date(`${ymd}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00+07:00`).toISOString();
};
const dateOnly = (offsetDays) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(Date.now() + offsetDays * day));

// ---------------------------------------------------------------
// Kelas VIII-A, siswanya (Rizki pertama), dan mapel-mapelnya
// ---------------------------------------------------------------
const semester = await must(db.from("semesters").select("id").eq("is_active", true).single(), "semester aktif");
const kelas = await must(db.from("classes").select("id").eq("semester_id", semester.id).eq("nama", "VIII-A").single(), "kelas VIII-A");
const roster = await must(
  db.from("class_students").select("student:profiles!inner(id, username, full_name)").eq("class_id", kelas.id),
  "siswa VIII-A",
);
const students = roster
  .map((r) => r.student)
  .sort((a, b) => (a.username === "rizki.maulana" ? -1 : b.username === "rizki.maulana" ? 1 : a.full_name.localeCompare(b.full_name)));
const courses = await must(
  db.from("teaching_assignments").select("id, teacher_id, subject:subjects!inner(kode, nama)").eq("class_id", kelas.id).is("deleted_at", null),
  "mapel VIII-A",
);
console.log(`Kelas VIII-A: ${students.length} siswa, ${courses.length} mapel`);

// Isi per mapel: 3 minggu, materi tiap minggu, 2 tugas yang sudah dinilai, 1 kuis terbuka
const CONTENT = {
  IPA: {
    weeks: ["Minggu ke-1 – Sel sebagai unit kehidupan", "Minggu ke-2 – Fotosintesis", "Minggu ke-3 – Respirasi tumbuhan"],
    materials: [["Organel sel dan fungsinya", "https://id.wikipedia.org/wiki/Organel"], ["Faktor yang memengaruhi fotosintesis", "https://id.wikipedia.org/wiki/Fotosintesis"], ["Respirasi seluler", "https://id.wikipedia.org/wiki/Respirasi_seluler"]],
    tasks: ["Tabel perbandingan sel hewan dan tumbuhan", "Kesimpulan percobaan Ingenhousz"],
    topics: ["Sel dan jaringan", "Organel sel tumbuhan", "Fotosintesis", "Respirasi tumbuhan"],
    quiz: ["Kuis sel dan fotosintesis", [
      ["Organel tempat berlangsungnya fotosintesis adalah ...", ["Mitokondria", "Kloroplas", "Ribosom", "Lisosom"], 1],
      ["Gas yang dihasilkan dari fotosintesis adalah ...", ["Karbon dioksida", "Nitrogen", "Oksigen", "Hidrogen"], 2],
      ["Bagian sel yang hanya dimiliki sel tumbuhan adalah ...", ["Membran sel", "Dinding sel", "Sitoplasma", "Inti sel"], 1],
      ["Jelaskan perbedaan fotosintesis dan respirasi dengan kalimatmu sendiri.", null, null],
    ]],
  },
  MTK: {
    weeks: ["Minggu ke-1 – Bentuk aljabar", "Minggu ke-2 – Persamaan linear satu variabel", "Minggu ke-3 – Pertidaksamaan linear"],
    materials: [["Operasi bentuk aljabar", "https://id.wikipedia.org/wiki/Aljabar"], ["Langkah menyelesaikan PLSV", "https://id.wikipedia.org/wiki/Persamaan_linear"], ["Pengantar pertidaksamaan", "https://id.wikipedia.org/wiki/Pertidaksamaan"]],
    tasks: ["Latihan menyederhanakan bentuk aljabar", "Soal cerita PLSV"],
    topics: ["Bentuk aljabar", "Operasi aljabar", "PLSV", "Soal cerita PLSV"],
    quiz: ["Kuis aljabar dan PLSV", [
      ["Bentuk sederhana dari 3x + 5x − 2x adalah ...", ["6x", "8x", "10x", "4x"], 0],
      ["Nilai x dari 2x + 4 = 10 adalah ...", ["2", "3", "4", "7"], 1],
      ["Jika 5x − 3 = 12, maka x = ...", ["2", "3", "4", "5"], 1],
      ["Hasil dari (x + 2)(x + 3) adalah ...", ["x² + 5x + 6", "x² + 6x + 5", "x² + 5x + 5", "2x + 5"], 0],
    ]],
  },
  BARAB: {
    weeks: ["Pekan 6 – Mufradat sekolah", "Pekan 7 – Kegiatan di rumah", "Pekan 8 – Angka dan waktu"],
    materials: [["Daftar mufradat sekolah", "https://id.wikipedia.org/wiki/Bahasa_Arab"], ["Kosakata kegiatan di rumah", "https://id.wikipedia.org/wiki/Bahasa_Arab"], ["Angka 1–10 dalam bahasa Arab", "https://id.wikipedia.org/wiki/Angka_Arab"]],
    tasks: ["Menulis 10 mufradat benda di kelas", "Hiwar singkat tentang kegiatan di rumah"],
    topics: ["Mufradat sekolah", "Hiwar perkenalan", "Kegiatan di rumah", "Angka"],
    quiz: ["Kuis angka dan waktu", [
      ["Angka 3 dalam bahasa Arab adalah ...", ["وَاحِدٌ", "ثَلَاثَةٌ", "خَمْسَةٌ", "عَشَرَةٌ"], 1],
      ["Arti kata سَاعَةٌ adalah ...", ["Hari", "Jam", "Bulan", "Tahun"], 1],
      ["Arti kata صَبَاحٌ adalah ...", ["Pagi", "Siang", "Sore", "Malam"], 0],
    ]],
  },
  BIND: {
    weeks: ["Minggu ke-1 – Teks berita", "Minggu ke-2 – Teks iklan dan slogan", "Minggu ke-3 – Teks eksposisi"],
    materials: [["Struktur teks berita", "https://id.wikipedia.org/wiki/Berita"], ["Ciri-ciri iklan dan slogan", "https://id.wikipedia.org/wiki/Iklan"], ["Mengenal teks eksposisi", "https://id.wikipedia.org/wiki/Eksposisi"]],
    tasks: ["Menulis berita kegiatan sekolah", "Membuat poster slogan kebersihan"],
    topics: ["Teks berita", "Unsur 5W+1H", "Iklan dan slogan", "Teks eksposisi"],
    quiz: ["Kuis teks berita", [
      ["Unsur berita yang menjawab \"di mana\" disebut ...", ["What", "Where", "When", "Who"], 1],
      ["Bagian awal teks berita yang memuat inti peristiwa disebut ...", ["Kepala berita", "Tubuh berita", "Ekor berita", "Judul"], 0],
      ["Kalimat berikut yang merupakan slogan adalah ...", ["Hari ini hujan deras.", "Bersih pangkal sehat.", "Saya pergi ke pasar.", "Buku itu tebal."], 1],
      ["Tuliskan satu contoh judul berita tentang kegiatan di sekolahmu.", null, null],
    ]],
  },
  PKN: {
    weeks: ["Minggu ke-1 – Sejarah perumusan Pancasila", "Minggu ke-2 – Nilai-nilai Pancasila", "Minggu ke-3 – Pancasila dalam kehidupan sehari-hari"],
    materials: [["Sidang BPUPKI dan PPKI", "https://id.wikipedia.org/wiki/BPUPK"], ["Makna sila-sila Pancasila", "https://id.wikipedia.org/wiki/Pancasila"], ["Contoh pengamalan Pancasila", "https://id.wikipedia.org/wiki/Pancasila"]],
    tasks: ["Ringkasan sidang BPUPKI", "Contoh pengamalan sila ke-3 di sekolah"],
    topics: ["Perumusan Pancasila", "Tokoh perumus", "Nilai Pancasila", "Pengamalan Pancasila"],
    quiz: ["Kuis nilai Pancasila", [
      ["Pancasila disahkan sebagai dasar negara pada tanggal ...", ["17 Agustus 1945", "18 Agustus 1945", "1 Juni 1945", "22 Juni 1945"], 1],
      ["Sila ketiga Pancasila berbunyi ...", ["Ketuhanan Yang Maha Esa", "Kemanusiaan yang adil dan beradab", "Persatuan Indonesia", "Keadilan sosial bagi seluruh rakyat Indonesia"], 2],
      ["Gotong royong membersihkan kelas mencerminkan sila ke- ...", ["1", "2", "3", "5"], 2],
    ]],
  },
};

// Pola nilai & kehadiran per siswa (indeks 0 = Rizki)
const SCORES = [[86, 90], [92, 88], [78, 81], [84, 79], [70, 75], [88, 94]];
const FEEDBACK = (s) => (s >= 85 ? "Bagus, rapi dan lengkap. Pertahankan." : s >= 78 ? "Sudah baik, perhatikan lagi kerapian penulisan." : "Masih ada bagian yang kurang, pelajari lagi materinya ya.");
const ATTEND = [
  ["hadir", "hadir", "hadir", "izin"],
  ["hadir", "sakit", "hadir", "hadir"],
  ["hadir", "hadir", "alpa", "hadir"],
  ["sakit", "hadir", "hadir", "hadir"],
  ["hadir", "hadir", "hadir", "hadir"],
  ["hadir", "izin", "hadir", "hadir"],
];

for (const [ci, course] of courses.entries()) {
  const kode = course.subject.kode;
  const c = CONTENT[kode];
  if (!c) {
    console.log(`  - ${course.subject.nama}: tidak ada isi demo, dilewati`);
    continue;
  }
  const teacher = course.teacher_id;
  let added = 0;

  // Minggu
  const weekIds = [];
  for (const [i, title] of c.weeks.entries()) {
    const w = await upsertOne("course_sections", { ta_id: course.id, title }, {
      description: `Tujuan pembelajaran:\nSiswa mampu memahami materi "${title.split("– ")[1] ?? title}" dan menerapkannya dalam latihan.`,
      position: i + 1,
      created_by: teacher,
    });
    weekIds.push(w.id);
    added += w.created ? 1 : 0;
  }

  // Materi (satu per minggu)
  for (const [i, [title, link]] of c.materials.entries()) {
    const m = await upsertOne("materials", { ta_id: course.id, title }, {
      section_id: weekIds[i],
      body: "Baca materi ini sebelum pertemuan, lalu catat hal-hal yang belum kamu pahami.",
      link_url: link,
      created_by: teacher,
      created_at: at(-24 + i * 7, 7, 0),
    });
    added += m.created ? 1 : 0;
  }

  // Dua tugas yang sudah lewat tenggat dan sudah dinilai untuk semua siswa
  for (const [ti, title] of c.tasks.entries()) {
    const due = -18 + ti * 7 + ci; // berbeda-beda per mapel, semuanya sudah lewat
    const t = await upsertOne("tasks", { ta_id: course.id, title }, {
      section_id: weekIds[ti],
      instructions: "Kerjakan sesuai petunjuk di kelas. Kumpulkan dalam bentuk PDF atau tautan Google Drive.",
      due_at: at(due),
      allow_late: true,
      created_by: teacher,
    });
    added += t.created ? 1 : 0;
    for (const [si, s] of students.entries()) {
      const exists = await must(db.from("submissions").select("id").eq("task_id", t.id).eq("student_id", s.id).maybeSingle(), "cek kiriman");
      if (exists) continue;
      const score = SCORES[si % SCORES.length][ti] - (ci % 3) * 2;
      const late = si === 4 && ti === 1; // satu kiriman terlambat sebagai contoh
      await must(
        db.from("submissions").insert({
          task_id: t.id,
          student_id: s.id,
          link_url: `https://drive.google.com/file/d/demo-${kode.toLowerCase()}-${ti + 1}-${si + 1}`,
          submitted_at: at(due + (late ? 1 : -1), 19, 30),
          is_late: late,
          score,
          feedback: FEEDBACK(score),
          graded_at: at(due + 2, 10, 0),
          graded_by: teacher,
        }),
        "isi kiriman",
      );
      added++;
    }
  }

  // Empat pertemuan + presensi semua siswa
  for (const [mi, topic] of c.topics.entries()) {
    const number = mi + 1;
    const existing = await must(db.from("meetings").select("id").eq("ta_id", course.id).eq("number", number).maybeSingle(), "cek pertemuan");
    const meetingId = existing
      ? existing.id
      : (await must(db.from("meetings").insert({ ta_id: course.id, number, meeting_date: dateOnly(-28 + mi * 7 + ci), topic, created_by: teacher }).select("id").single(), "isi pertemuan")).id;
    added += existing ? 0 : 1;
    const filled = new Set((await must(db.from("attendance").select("student_id").eq("meeting_id", meetingId), "cek presensi")).map((r) => r.student_id));
    const rows = students
      .map((s, si) => {
        const status = ATTEND[si % ATTEND.length][(mi + ci) % 4];
        return { meeting_id: meetingId, student_id: s.id, status, note: status === "sakit" ? "Surat dari orang tua" : status === "izin" ? "Acara keluarga" : null, recorded_by: teacher };
      })
      .filter((r) => !filled.has(r.student_id));
    if (rows.length) {
      await must(db.from("attendance").insert(rows), "isi presensi");
      added += rows.length;
    }
  }

  // Satu kuis terbuka (belum dikerjakan siapa pun) di minggu terakhir
  const [quizTitle, questions] = c.quiz;
  const q = await upsertOne("quizzes", { ta_id: course.id, title: quizTitle }, {
    section_id: weekIds[2],
    description: "Kerjakan dengan jujur. Waktu berjalan sejak kamu menekan tombol mulai.",
    duration_minutes: 15,
    is_published: true,
    closes_at: at(10),
    created_by: teacher,
  });
  const hasQ = await must(db.from("quiz_questions").select("id").eq("quiz_id", q.id).limit(1), "cek soal");
  if (!hasQ.length) {
    await must(
      db.from("quiz_questions").insert(
        questions.map(([prompt, options, correct], i) =>
          options
            ? { quiz_id: q.id, position: i + 1, type: "pg", prompt, options, correct_index: correct, points: 2 }
            : { quiz_id: q.id, position: i + 1, type: "esai", prompt, points: 4 },
        ),
      ),
      "isi soal",
    );
    added += questions.length;
  }
  added += q.created ? 1 : 0;

  console.log(`  - ${course.subject.nama}: ${added} baris baru`);
}

// ---------------------------------------------------------------
// Riwayat 16 minggu: tugas & kuis mingguan yang sudah dinilai, dan presensi
// tiap minggu. Item riwayat masuk satu minggu khusus "Latihan & kuis
// mingguan" agar outline mapel tetap rapi.
// ---------------------------------------------------------------
const WEEKS = 16;
const semesterRow = await must(db.from("semesters").select("starts_on").eq("id", semester.id).single(), "awal semester");
const startMs = new Date(`${semesterRow.starts_on ?? "2026-07-13"}T00:00:00+07:00`).getTime();
const dayOfWeek = (w, d, hour, minute = 0) => {
  const t = new Date(startMs + ((w - 1) * 7 + d) * day);
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(t);
  return { iso: new Date(`${ymd}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00+07:00`).toISOString(), ymd };
};

// Angka acak yang selalu sama untuk masukan yang sama (agar skrip bisa diulang)
const rand = (...parts) => {
  let h = 2166136261;
  for (const ch of parts.join("|")) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
};
const clamp = (v) => Math.max(40, Math.min(100, Math.round(v)));
const BASE = [82, 86, 76, 80, 72, 84]; // per siswa (indeks 0 = Rizki)
const STRENGTH = { IPA: 6, MTK: -4, BIND: 2, BARAB: 8, PKN: -8 }; // profil kekuatan Rizki per mapel
const optionsFor = (n) => [`Pilihan A soal ${n}`, `Pilihan B soal ${n}`, `Pilihan C soal ${n}`, `Pilihan D soal ${n}`];

for (const course of courses) {
  const kode = course.subject.kode;
  if (!CONTENT[kode]) continue;
  const teacher = course.teacher_id;
  let added = 0;
  const section = await upsertOne("course_sections", { ta_id: course.id, title: "Latihan & kuis mingguan" }, {
    description: "Kumpulan latihan mingguan dan kuis singkat sepanjang semester.",
    position: 99,
    created_by: teacher,
  });

  for (let w = 1; w <= WEEKS; w++) {
    const trend = (w - 8) * 0.6;

    // Tugas mingguan, tenggat Jumat 23.59
    const t = await upsertOne("tasks", { ta_id: course.id, title: `Latihan minggu ke-${w}` }, {
      section_id: section.id,
      instructions: `Kerjakan latihan minggu ke-${w} di buku paket, lalu kumpulkan fotonya.`,
      due_at: dayOfWeek(w, 4, 23, 59).iso,
      allow_late: true,
      created_by: teacher,
    });
    added += t.created ? 1 : 0;
    const have = new Set((await must(db.from("submissions").select("student_id").eq("task_id", t.id), "cek kiriman")).map((r) => r.student_id));
    const subs = [];
    for (const [si, s] of students.entries()) {
      if (have.has(s.id)) continue;
      const bias = si === 0 ? STRENGTH[kode] : (rand(kode, s.id) - 0.5) * 10;
      const score = clamp(BASE[si % BASE.length] + bias + trend + (rand("t", kode, w, s.id) - 0.5) * 12);
      subs.push({
        task_id: t.id,
        student_id: s.id,
        link_url: `https://drive.google.com/file/d/latihan-${kode.toLowerCase()}-${w}-${si + 1}`,
        submitted_at: dayOfWeek(w, 3, 19, 30).iso,
        score,
        feedback: FEEDBACK(score),
        graded_at: dayOfWeek(w, 6, 10).iso,
        graded_by: teacher,
      });
    }
    if (subs.length) {
      await must(db.from("submissions").insert(subs), "isi kiriman mingguan");
      added += subs.length;
    }

    // Kuis singkat setiap 2 minggu: 10 soal PG @1 poin, sudah dikerjakan semua siswa
    if (w % 2 === 0) {
      const q = await upsertOne("quizzes", { ta_id: course.id, title: `Kuis singkat minggu ke-${w}` }, {
        section_id: section.id,
        description: "Kuis singkat 10 soal pilihan ganda.",
        duration_minutes: 15,
        is_published: true,
        opens_at: dayOfWeek(w, 0, 7).iso,
        closes_at: dayOfWeek(w, 5, 23, 59).iso,
        created_by: teacher,
      });
      added += q.created ? 1 : 0;
      let questions = await must(db.from("quiz_questions").select("id, position, correct_index").eq("quiz_id", q.id).order("position"), "cek soal");
      if (!questions.length) {
        questions = await must(
          db
            .from("quiz_questions")
            .insert(
              Array.from({ length: 10 }, (_, i) => ({
                quiz_id: q.id,
                position: i + 1,
                type: "pg",
                prompt: `Soal ${i + 1} kuis minggu ke-${w}`,
                options: optionsFor(i + 1),
                correct_index: i % 4,
                points: 1,
              })),
            )
            .select("id, position, correct_index"),
          "isi soal kuis",
        );
        questions.sort((a, b) => a.position - b.position);
        added += questions.length;
      }
      const done = new Set((await must(db.from("quiz_attempts").select("student_id").eq("quiz_id", q.id), "cek pengerjaan")).map((r) => r.student_id));
      for (const [si, s] of students.entries()) {
        if (done.has(s.id)) continue;
        const bias = si === 0 ? STRENGTH[kode] : (rand(kode, s.id) - 0.5) * 10;
        const target = clamp(BASE[si % BASE.length] - 3 + bias + trend + (rand("k", kode, w, s.id) - 0.5) * 20);
        const correct = Math.max(0, Math.min(10, Math.round(target / 10)));
        const submitted = dayOfWeek(w, 4, 10, 15).iso;
        const attempt = await must(
          db
            .from("quiz_attempts")
            .insert({
              quiz_id: q.id,
              student_id: s.id,
              started_at: dayOfWeek(w, 4, 10, 0).iso,
              deadline_at: submitted,
              submitted_at: submitted,
              auto_score: correct,
              essay_score: 0,
              max_points: 10,
              total_score: correct * 10,
              is_final: true,
            })
            .select("id")
            .single(),
          "isi pengerjaan",
        );
        await must(
          db.from("quiz_answers").insert(
            questions.map((qq, i) => {
              const right = i < correct;
              return {
                attempt_id: attempt.id,
                question_id: qq.id,
                choice_index: right ? qq.correct_index : (qq.correct_index + 1) % 4,
                is_correct: right,
                score: right ? 1 : 0,
                graded_at: submitted,
              };
            }),
          ),
          "isi jawaban",
        );
        added += 1 + questions.length;
      }
    }
  }

  // Presensi: satu pertemuan per minggu sampai minggu ke-16, lalu nomor diurutkan ulang per tanggal
  const meetings = await must(db.from("meetings").select("id, number, meeting_date").eq("ta_id", course.id), "pertemuan");
  const weekOfDate = (ymd) => Math.floor((new Date(`${ymd}T00:00:00+07:00`).getTime() - startMs) / (7 * day)) + 1;
  const covered = new Set(meetings.map((m) => weekOfDate(m.meeting_date)));
  let nextNumber = Math.max(0, ...meetings.map((m) => m.number)) + 1;
  for (let w = 1; w <= WEEKS; w++) {
    if (covered.has(w)) continue;
    const date = dayOfWeek(w, 1 + (kode.length % 4), 7).ymd;
    const m = await must(
      db.from("meetings").insert({ ta_id: course.id, number: nextNumber++, meeting_date: date, topic: `Pembelajaran minggu ke-${w}`, created_by: teacher }).select("id").single(),
      "isi pertemuan mingguan",
    );
    await must(
      db.from("attendance").insert(
        students.map((s, si) => {
          const r = rand("hadir", kode, w, s.id);
          // Rizki rajin (sekitar 94% hadir); siswa lain sedikit bervariasi
          const hadir = si === 0 ? 0.94 : 0.88;
          const status = r < hadir ? "hadir" : r < hadir + 0.03 ? "sakit" : r < 0.98 ? "izin" : "alpa";
          return { meeting_id: m.id, student_id: s.id, status, note: status === "sakit" ? "Surat dari orang tua" : status === "izin" ? "Acara keluarga" : null, recorded_by: teacher };
        }),
      ),
      "isi presensi mingguan",
    );
    added += 1 + students.length;
  }
  const ordered = (await must(db.from("meetings").select("id, number, meeting_date").eq("ta_id", course.id), "urutkan")).sort(
    (a, b) => a.meeting_date.localeCompare(b.meeting_date) || a.number - b.number,
  );
  if (ordered.some((m, i) => m.number !== i + 1)) {
    for (const m of ordered) await must(db.from("meetings").update({ number: m.number + 1000 }).eq("id", m.id), "nomor sementara");
    for (const [i, m] of ordered.entries()) await must(db.from("meetings").update({ number: i + 1 }).eq("id", m.id), "nomor akhir");
  }

  console.log(`  - ${course.subject.nama} (riwayat ${WEEKS} minggu): ${added} baris baru`);
}

// ---------------------------------------------------------------
// Rapikan outline: Minggu ke-1 .. ke-16 berurutan. Setiap materi/tugas/kuis
// dipindah ke minggu sesuai tanggalnya; minggu yang punya topik membawa judul
// dan tujuan pembelajarannya. Bagian lain (Pekan .., Latihan & kuis mingguan)
// dihapus setelah kosong. Aman dijalankan ulang.
// ---------------------------------------------------------------
const TIDY = /^Minggu ke-(\d+)(?: – (.+))?$/;
const weekIndex = (iso) => Math.min(WEEKS, Math.max(1, Math.floor((new Date(iso).getTime() - startMs) / (7 * day)) + 1));
const topicOf = (title) => (title.includes(" – ") ? title.split(" – ").slice(1).join(" – ") : null);

for (const course of courses) {
  if (!CONTENT[course.subject.kode]) continue;
  const sections = await must(db.from("course_sections").select("id, title, description, position").eq("ta_id", course.id), "minggu");
  const [mats, tsks, qzs] = await Promise.all([
    must(db.from("materials").select("id, title, section_id, created_at").eq("ta_id", course.id), "materi"),
    must(db.from("tasks").select("id, section_id, due_at").eq("ta_id", course.id), "tugas"),
    must(db.from("quizzes").select("id, section_id, opens_at, closes_at, created_at").eq("ta_id", course.id), "kuis"),
  ]);
  const items = [
    ...mats.map((m) => ({ table: "materials", id: m.id, section_id: m.section_id, week: weekIndex(m.created_at) })),
    ...tsks.map((t) => ({ table: "tasks", id: t.id, section_id: t.section_id, week: weekIndex(t.due_at) })),
    ...qzs.map((q) => ({ table: "quizzes", id: q.id, section_id: q.section_id, week: weekIndex(q.closes_at ?? q.opens_at ?? q.created_at) })),
  ];

  // Bagian "Minggu ke-N" yang sudah ada dipakai ulang sebagai wadah minggu N
  const tidyAt = new Map();
  for (const s of sections) {
    const m = s.title.match(TIDY);
    if (m && Number(m[1]) === s.position && !tidyAt.has(s.position)) tidyAt.set(s.position, s);
  }
  // Topik mengikuti tanggal materinya: materi ke-i di CONTENT milik topik ke-i.
  // Tujuan pembelajaran diambil dari bagian lama yang bertopik sama bila ada.
  const descByTopic = new Map();
  for (const s of sections) {
    const name = topicOf(s.title);
    if (name && s.description && !descByTopic.has(name)) descByTopic.set(name, s.description);
  }
  const topic = new Map();
  const c = CONTENT[course.subject.kode];
  c.materials.forEach(([title], i) => {
    const mat = mats.find((m) => m.title === title);
    const name = topicOf(c.weeks[i]);
    if (!mat || !name) return;
    const w = weekIndex(mat.created_at);
    if (!topic.has(w)) topic.set(w, { name, description: descByTopic.get(name) ?? null });
  });

  // Bagian Minggu ke-1..16
  const target = new Map();
  for (let w = 1; w <= WEEKS; w++) {
    const t = topic.get(w);
    const title = t ? `Minggu ke-${w} – ${t.name}` : `Minggu ke-${w}`;
    const description = t?.description ?? null;
    const existing = tidyAt.get(w);
    if (existing) {
      if (existing.title !== title || existing.description !== description) {
        await must(db.from("course_sections").update({ title, description }).eq("id", existing.id), "ubah minggu");
      }
      target.set(w, existing.id);
    } else {
      const row = await must(
        db.from("course_sections").insert({ ta_id: course.id, title, description, position: w, created_by: course.teacher_id }).select("id").single(),
        "buat minggu",
      );
      target.set(w, row.id);
    }
  }

  // Pindahkan item ke minggunya (dikelompokkan per tabel & minggu agar sedikit permintaan)
  let moved = 0;
  for (const table of ["materials", "tasks", "quizzes"]) {
    for (let w = 1; w <= WEEKS; w++) {
      const ids = items.filter((it) => it.table === table && it.week === w && it.section_id !== target.get(w)).map((it) => it.id);
      if (!ids.length) continue;
      await must(db.from(table).update({ section_id: target.get(w) }).in("id", ids), `pindah ${table}`);
      moved += ids.length;
    }
  }

  // Hapus bagian lama yang sekarang kosong
  const keep = new Set(target.values());
  const old = sections.filter((s) => !keep.has(s.id)).map((s) => s.id);
  if (old.length) await must(db.from("course_sections").delete().in("id", old), "hapus bagian lama");

  console.log(`  - ${course.subject.nama}: 16 minggu, ${moved} item dipindah, ${old.length} bagian lama dihapus`);
}

console.log("\nSelesai. Masuk sebagai rizki.maulana untuk melihat hasilnya.");
