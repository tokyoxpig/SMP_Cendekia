// Membuat data dummy satu semester (20 minggu) untuk semua peran: Super Admin, Admin,
// Guru, dan Siswa. Isi dibuat acak tetapi tetap (seed tetap), dan mengikuti kalender:
// hanya kejadian yang waktunya sudah lewat dari `now` yang tercatat, sehingga data
// terlihat berjalan secara organik (tugas lama sudah dinilai, tugas baru masih terbuka).
//
// Semua fungsi menerima `q(sql, params)` yang mengembalikan { rows }. Pemanggil yang
// membuka dan menutup transaksi, sehingga reset dan pengisian berhasil atau batal bersama.
import { randomUUID } from "node:crypto";
import {
  ADMIN, CATATAN_WALI, GURU, JAWABAN_TEKS, MAPEL, MINGGU_UAS_PERSIAPAN, MINGGU_UTS,
  NAMA_AYAH, NAMA_IBU, PENGAMPU, SISWA, UMPAN_BALIK, URUTAN_SURAH,
} from "./konten-semester.mjs";

const DAY = 86400000;
const JUMLAH_MINGGU = 20;
const LIBUR = new Set(["2026-08-17"]); // HUT RI; tidak ada pertemuan

// Pembangkit angka acak dengan seed tetap, agar hasil bisa diulang
function buatRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n) => String(n).padStart(2, "0");
const ymd = (ms) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Tabel dengan kolom tertentu diisi massal lewat json_populate_recordset: satu perintah
// per ribuan baris, penting karena basis data pilot jauh (sekitar 250 ms per perintah).
async function isi(q, tabel, kolom, baris, potong = 1500) {
  for (let i = 0; i < baris.length; i += potong) {
    const bagian = baris.slice(i, i + potong);
    await q(
      `insert into ${tabel} (${kolom.join(", ")}) select ${kolom.join(", ")} from json_populate_recordset(null::${tabel}, $1::json)`,
      [JSON.stringify(bagian)],
    );
  }
}

export const TABEL_DIKOSONGKAN = [
  "public.profiles", "public.semesters", "public.subjects", "public.audit_logs", "public.activity_log",
  "private.user_credentials", "private.login_attempts",
];

// Menghapus semua data aplikasi (akun, akademik, log). Tabel surah (daftar 114 surah) tetap.
export async function kosongkanData(q) {
  await q(`truncate table ${TABEL_DIKOSONGKAN.join(", ")} restart identity cascade`);
}

export async function isiSemester(q, opsi) {
  const { sandiHash, log = () => {} } = opsi;
  const now = opsi.now ?? new Date();
  const mulai = opsi.mulai ?? "2026-08-03"; // Senin minggu pertama
  const rand = buatRng(opsi.seed ?? 20261112);
  const pilih = (arr) => arr[Math.floor(rand() * arr.length)];
  const antara = (a, b) => a + rand() * (b - a);
  const peluang = (p) => rand() < p;
  const kocok = (arr) => {
    const c = [...arr];
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c;
  };
  const acakId = (n) => Array.from({ length: n }, () => "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-"[Math.floor(rand() * 64)]).join("");

  // ---------- Kalender ----------
  const startMs = Date.parse(`${mulai}T00:00:00Z`);
  const hariMs = (minggu, dow) => startMs + ((minggu - 1) * 7 + (dow - 1)) * DAY; // dow 1 = Senin
  const wib = (tglMs, jam = 0, menit = 0) => new Date(tglMs + (jam - 7) * 3600_000 + menit * 60_000);
  const nowMs = now.getTime();
  const hariIniMs = Date.parse(`${ymd(nowMs + 7 * 3600_000)}T00:00:00Z`);
  const mingguKini = clamp(Math.floor((hariIniMs - startMs) / (7 * DAY)) + 1, 1, JUMLAH_MINGGU);
  const sudah = (d) => d.getTime() <= nowMs;
  const iso = (d) => d.toISOString();
  log(`Kalender: ${mulai} (minggu 1) sampai minggu ${JUMLAH_MINGGU}. Hari ini minggu ke-${mingguKini}.`);

  // ---------- Surah ----------
  const { rows: surahRows } = await q("select nomor, nama_latin, jumlah_ayat from public.surah");
  const surah = new Map(surahRows.map((s) => [Number(s.nomor), s]));
  if (surah.size < 114) throw new Error("Tabel surah belum berisi 114 surah. Jalankan migrasi terlebih dahulu.");

  // ---------- Akun ----------
  const setupAt = wib(startMs - 12 * DAY, 9, 0);
  const profil = []; // baris profiles
  const idDari = new Map(); // username -> id
  const tambahProfil = (p) => {
    const id = randomUUID();
    idDari.set(p.username, id);
    profil.push({ id, is_active: true, created_at: iso(setupAt), updated_at: iso(setupAt), ...p });
    return id;
  };
  for (const a of ADMIN) tambahProfil({ role: "admin", username: a.username, full_name: a.nama, nomor_induk: null, gender: null, phone: a.hp });
  for (const g of GURU) tambahProfil({ role: "guru", username: g.username, full_name: g.nama, nomor_induk: g.nip, gender: g.jk, phone: `62812${String(Math.floor(antara(1e7, 9.9e7)))}` });

  const siswa = []; // { id, username, nama, kelas, k, rajin, bias, pAbsen }
  let nisBaru = 9123413;
  for (const [kelas, daftar] of Object.entries(SISWA)) {
    daftar.forEach(([username, nama, jk], i) => {
      const lama = i < 6;
      const nis = lama ? 9123401 + i + (kelas === "VIII-B" ? 6 : 0) : nisBaru++;
      const id = tambahProfil({ role: "siswa", username, full_name: nama, nomor_induk: `00${nis}`, gender: jk, phone: null });
      // Kemampuan dan kerajinan berbeda tiap siswa; beberapa siswa sengaja lemah atau sangat rajin
      let k = 0.52 + 0.42 * ((rand() + rand()) / 2);
      let rajin = 0.8 + 0.18 * rand();
      if (username === "rizki.maulana") { k = 0.86; rajin = 0.96; }
      siswa.push({ id, username, nama, kelas, jk, k, rajin, bias: {}, pAbsen: 0.012 + 0.045 * rand() });
    });
  }
  // Tiga siswa dengan tugas sering terlewat dan satu siswa yang kerap sakit
  for (const u of ["ilham.syahputra", "reza.maulana", "teuku.habibi"]) {
    const s = siswa.find((x) => x.username === u);
    s.rajin = 0.62 + 0.08 * rand();
    s.k = Math.min(s.k, 0.62);
  }
  siswa.find((x) => x.username === "keumala.dewi").pAbsen = 0.09;
  for (const s of siswa) for (const m of MAPEL) s.bias[m.kode] = antara(-6, 6);

  // ---------- Data master ----------
  const idSemester = randomUUID();
  const akhirMs = hariMs(JUMLAH_MINGGU, 7); // Minggu terakhir, tepat 20 minggu dari tanggal mulai
  const idMapel = new Map(MAPEL.map((m) => [m.kode, randomUUID()]));
  const kelasList = Object.keys(SISWA).map((nama) => ({
    id: randomUUID(), nama, wali: GURU.find((g) => g.wali === nama)?.username,
  }));
  const kelasId = new Map(kelasList.map((k) => [k.nama, k.id]));

  await isi(q, "public.profiles", ["id", "role", "username", "full_name", "nomor_induk", "gender", "phone", "is_active", "created_at", "updated_at"], profil);
  // Super Admin hanya bisa ditandai lewat pembaruan (trigger melindungi kolom ini)
  await q("update public.profiles set is_super_admin = true where username = $1", [ADMIN.find((a) => a.super).username]);
  await q(
    "insert into private.user_credentials (user_id, password_hash, password_changed_at) select id, $1, $2 from public.profiles",
    [sandiHash, iso(setupAt)],
  );
  await q(
    "insert into public.semesters (id, tahun_ajaran, periode, is_active, starts_on, ends_on, created_at, updated_at) values ($1, '2026/2027', 'Ganjil', false, $2, $3, $4, $4)",
    [idSemester, mulai, ymd(akhirMs), iso(setupAt)],
  );
  await q("update public.semesters set is_active = true where id = $1", [idSemester]);
  await isi(q, "public.subjects", ["id", "kode", "nama", "color", "created_at", "updated_at"],
    MAPEL.map((m) => ({ id: idMapel.get(m.kode), kode: m.kode, nama: m.nama, color: m.warna, created_at: iso(setupAt), updated_at: iso(setupAt) })));
  await isi(q, "public.classes", ["id", "semester_id", "nama", "tingkat", "wali_kelas_id", "created_at", "updated_at"],
    kelasList.map((k) => ({ id: k.id, semester_id: idSemester, nama: k.nama, tingkat: 8, wali_kelas_id: idDari.get(k.wali), created_at: iso(setupAt), updated_at: iso(setupAt) })));
  await isi(q, "public.class_students", ["class_id", "student_id", "created_at"],
    siswa.map((s) => ({ class_id: kelasId.get(s.kelas), student_id: s.id, created_at: iso(wib(startMs - 7 * DAY, 8, 0)) })));

  const mapelOf = new Map(MAPEL.map((m) => [m.kode, m]));
  const kursus = PENGAMPU.map(([kode, kelas, guru], i) => {
    const dasar = [1, 2, 3, 4, 5, 1, 2, 3][MAPEL.findIndex((m) => m.kode === kode)];
    const dow = ((dasar - 1 + (kelas === "VIII-B" ? 1 : 0)) % 5) + 1;
    return { id: randomUUID(), kode, kelas, guru, guruId: idDari.get(guru), mapel: mapelOf.get(kode), dow, murid: siswa.filter((s) => s.kelas === kelas), i };
  });
  await isi(q, "public.teaching_assignments", ["id", "class_id", "subject_id", "teacher_id", "created_at", "updated_at"],
    kursus.map((c) => ({ id: c.id, class_id: kelasId.get(c.kelas), subject_id: idMapel.get(c.kode), teacher_id: c.guruId, created_at: iso(setupAt), updated_at: iso(setupAt) })));

  const tahfizRows = [];
  for (const g of GURU) for (const kelas of g.tahfiz) tahfizRows.push({ class_id: kelasId.get(kelas), ustadz_id: idDari.get(g.username), created_at: iso(setupAt) });
  await isi(q, "public.tahfiz_assignments", ["class_id", "ustadz_id", "created_at"], tahfizRows);

  // Data wali siswa (beberapa sengaja tanpa nomor WhatsApp)
  const wali = siswa.map((s, i) => {
    const ayah = i % 3 !== 0;
    const nama = `${ayah ? "Bapak" : "Ibu"} ${pilih(ayah ? NAMA_AYAH : NAMA_IBU)}`;
    const tanpaNomor = ["nurul.hidayah", "iqbal.ramadhan", "cut.nabila"].includes(s.username);
    return { student_id: s.id, nama_wali: nama, wa_wali: tanpaNomor ? null : `62812${String(Math.floor(antara(1e7, 9.9e7)))}`, updated_at: iso(setupAt) };
  });
  await isi(q, "public.student_guardians", ["student_id", "nama_wali", "wa_wali", "updated_at"], wali);

  // Log audit dari tahap master dibuat tertanggal awal semester, atas nama Admin Tata Usaha
  await q(
    "update public.audit_logs set actor_id = $1, actor_role = 'admin', created_at = $2::timestamptz + (id * interval '2 seconds')",
    [idDari.get("admin"), iso(setupAt)],
  );
  // Sisanya (tugas, presensi, nilai, dst.) dicatat log-nya di bagian akhir dengan waktu kejadian
  const { rows: pemicu } = await q(
    "select c.relname, t.tgname from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and not t.tgisinternal and t.tgname like '%\\_audit'",
  );
  for (const p of pemicu) await q(`alter table public.${p.relname} disable trigger ${p.tgname}`);

  // ---------- Minggu, materi, tugas, kuis ----------
  const seksi = [], materi = [], tugas = [], kuis = [], soal = [], kunci = [], pertemuan = [];
  const tugasPerKursus = new Map(), kuisPerKursus = new Map();
  const NAMA_JENIS = [["tautan"], ["teks"], ["pdf", "word", "tautan"], ["gambar", "tautan"], ["tautan"], ["pdf", "word", "tautan"]];

  for (const c of kursus) {
    const m = c.mapel;
    c.seksi = [];
    const tp = (w) => m.topik[w - 1];
    for (let w = 1; w <= JUMLAH_MINGGU; w++) {
      const id = randomUUID();
      c.seksi[w] = id;
      const terbuka = w <= mingguKini + 1;
      seksi.push({
        id, ta_id: c.id, position: w, title: `Minggu ke-${w} – ${tp(w)}`,
        description: `Tujuan pembelajaran:\nSiswa mampu memahami dan menjelaskan materi "${tp(w).toLowerCase()}" serta menerapkannya dalam latihan.\n\nIndikator:\n1. Menjelaskan konsep utama dengan bahasa sendiri.\n2. Mengerjakan latihan dan tugas dengan benar.`,
        is_published: terbuka, created_by: c.guruId, created_at: iso(wib(startMs - 5 * DAY, 10, 0)), updated_at: iso(wib(startMs - 5 * DAY, 10, 0)),
      });
    }

    // Pertemuan dan materi per minggu (hanya yang tanggalnya sudah lewat)
    c.pertemuan = [];
    let nomor = 0;
    for (let w = 1; w <= JUMLAH_MINGGU; w++) {
      const tgl = hariMs(w, c.dow);
      if (tgl > hariIniMs || LIBUR.has(ymd(tgl))) continue;
      nomor++;
      const id = randomUUID();
      c.pertemuan.push({ id, nomor, w, tgl });
      pertemuan.push({ id, ta_id: c.id, number: nomor, meeting_date: ymd(tgl), topic: tp(w), created_by: c.guruId, created_at: iso(wib(tgl, 7, 15)) });

      const ringkas = tp(w).toLowerCase();
      const badan = pilih([
        `Ringkasan materi ${ringkas}. Bacalah sebelum pertemuan dan catat istilah yang belum kamu pahami.`,
        `Materi ${ringkas}. Perhatikan contoh pada halaman buku paket yang ditandai, lalu siapkan pertanyaan untuk didiskusikan di kelas.`,
        `Bahan bacaan ${ringkas}. Kerjakan latihan singkat di akhir materi dan bawa hasilnya ke pertemuan berikutnya.`,
      ]);
      const link = m.tautan[w] ?? null;
      const jenisMateri = w === 9 ? { t: "Kisi-kisi Ulangan Tengah Semester", b: `Kisi-kisi UTS ${m.nama}: pelajari topik minggu ke-1 sampai minggu ke-8, terutama latihan dan tugas yang sudah dinilai. Soal berupa pilihan ganda dan satu esai.`, l: null } : { t: tp(w), b: badan, l: link };
      const jam = wib(tgl, 6, 30 + Math.floor(rand() * 40));
      materi.push({ id: randomUUID(), ta_id: c.id, section_id: c.seksi[w], title: jenisMateri.t, body: jenisMateri.b, link_url: jenisMateri.l, is_published: true, created_by: c.guruId, created_at: iso(jam), updated_at: iso(jam) });
      if (w % 4 === 3 && w !== 19) {
        const jam2 = wib(tgl, 12, 10);
        materi.push({ id: randomUUID(), ta_id: c.id, section_id: c.seksi[w], title: `Contoh soal dan pembahasan: ${tp(w)}`, body: "Contoh soal beserta langkah penyelesaian. Coba kerjakan sendiri dulu sebelum melihat pembahasan.", link_url: null, is_published: true, created_by: c.guruId, created_at: iso(jam2), updated_at: iso(jam2) });
      }
    }

    // Tugas
    c.tugas = [];
    let urut = 0;
    for (const [wStr, judul] of Object.entries(m.tugas)) {
      const w = Number(wStr);
      const tgl = hariMs(w, c.dow);
      const buka = wib(tgl, 13, Math.floor(rand() * 50));
      if (buka.getTime() > nowMs + 3 * DAY) continue; // guru tidak menjadwalkan terlalu jauh
      const tenggat = wib(tgl + 6 * DAY, 23, 59);
      const dibuat = new Date(Math.min(buka.getTime() - 2 * 3600_000, nowMs - 3600_000));
      const jenis = NAMA_JENIS[(urut + c.i) % NAMA_JENIS.length];
      urut++;
      const petunjukJenis = jenis.length === 1 && jenis[0] === "teks" ? "Tulis jawabanmu langsung pada kolom jawaban."
        : jenis.length === 1 ? "Kumpulkan dalam bentuk tautan Google Drive dan pastikan akses tautan dibuka untuk guru."
          : "Kumpulkan dalam format PDF atau Word, atau kirim tautannya.";
      const t = {
        id: randomUUID(), ta_id: c.id, section_id: c.seksi[w], title: judul,
        instructions: `Kerjakan tugas "${judul}" sesuai penjelasan di kelas dan materi minggu ke-${w}. ${petunjukJenis} Kerjakan sendiri, pekerjaan yang sama persis dengan teman akan dikurangi nilainya.`,
        due_at: iso(tenggat), allow_late: peluang(0.65), is_published: true, created_by: c.guruId,
        created_at: iso(dibuat), updated_at: iso(dibuat), submission_types: jenis, opens_at: iso(buka), max_files: 3, max_file_mb: 5, nilai_tampil: false,
        _w: w, _jenis: jenis, _tenggat: tenggat, _buka: buka,
      };
      tugas.push(t);
      c.tugas.push(t);
    }

    // Kuis: kuis 1 (minggu 5), UTS (minggu 10), kuis 2 (minggu 15), lalu draf kuis 3 dan UAS
    c.kuis = [];
    const rencana = [
      { w: 5, judul: "Kuis 1", durasi: 20, bank: 0, deskripsi: "Kuis pilihan ganda dan satu esai singkat. Waktu berjalan sejak tombol mulai ditekan dan jawaban tidak bisa diubah setelah dikirim." },
      { w: MINGGU_UTS, judul: "Ulangan Tengah Semester (UTS)", durasi: 40, bank: 1, deskripsi: "Ulangan tengah semester materi minggu ke-1 sampai ke-9. Kerjakan sendiri dan tepat waktu." },
      { w: 15, judul: "Kuis 2", durasi: 20, bank: 2, deskripsi: "Kuis pilihan ganda dan satu esai singkat materi minggu ke-11 sampai ke-14." },
      { w: 17, judul: "Kuis 3", durasi: 20, bank: null, deskripsi: "Draf kuis. Soal belum disusun." },
      { w: MINGGU_UAS_PERSIAPAN, judul: "Ujian Akhir Semester (UAS)", durasi: 60, bank: null, deskripsi: "Draf ujian akhir semester. Soal belum disusun." },
    ];
    for (const r of rencana) {
      const tgl = hariMs(r.w, c.dow);
      const buka = wib(tgl, 7, 0);
      const tutup = wib(tgl + 2 * DAY, 23, 59);
      const terbit = r.bank !== null && buka.getTime() <= nowMs + 3 * DAY;
      const dibuat = new Date(Math.min(buka.getTime() - 3 * DAY, nowMs - 3600_000));
      const id = randomUUID();
      const k = {
        id, ta_id: c.id, section_id: c.seksi[r.w], title: r.judul, description: r.deskripsi, duration_minutes: r.durasi,
        opens_at: terbit ? iso(buka) : null, closes_at: terbit ? iso(tutup) : null, is_published: terbit, created_by: c.guruId,
        created_at: iso(dibuat), updated_at: iso(dibuat), shuffle_questions: true, shuffle_options: true, nilai_tampil: true,
        _buka: buka, _tutup: tutup, _soal: [],
      };
      if (r.bank !== null) {
        m.bank[r.bank].forEach((b, idx) => {
          const [teks, opsi, kuncinya] = b;
          const qid = randomUUID();
          if (opsi) {
            // Kunci di data konten selalu pilihan pertama; acak urutan agar kunci tersebar
            const urutan = kocok(opsi.map((_, n) => n));
            const pilihan = urutan.map((n) => opsi[n]);
            const idxKunci = urutan.indexOf(kuncinya);
            soal.push({ id: qid, quiz_id: id, position: idx + 1, type: "pg", prompt: teks, options: pilihan, points: 2 });
            kunci.push({ question_id: qid, correct_index: idxKunci });
            k._soal.push({ id: qid, type: "pg", kunci: idxKunci, n: pilihan.length, poin: 2 });
          } else {
            soal.push({ id: qid, quiz_id: id, position: idx + 1, type: "esai", prompt: teks, options: null, points: 4 });
            k._soal.push({ id: qid, type: "esai", contoh: kuncinya, poin: 4 });
          }
        });
      }
      k._terbit = terbit;
      kuis.push(k);
      c.kuis.push(k);
    }
    tugasPerKursus.set(c.id, c.tugas);
    kuisPerKursus.set(c.id, c.kuis);
  }

  const bersih = (arr) => arr.map(({ ...r }) => { for (const key of Object.keys(r)) if (key.startsWith("_")) delete r[key]; return r; });
  await isi(q, "public.course_sections", ["id", "ta_id", "position", "title", "description", "is_published", "created_by", "created_at", "updated_at"], seksi);
  await isi(q, "public.materials", ["id", "ta_id", "section_id", "title", "body", "link_url", "is_published", "created_by", "created_at", "updated_at"], materi);
  await isi(q, "public.tasks", ["id", "ta_id", "section_id", "title", "instructions", "due_at", "allow_late", "is_published", "created_by", "created_at", "updated_at", "submission_types", "opens_at", "max_files", "max_file_mb", "nilai_tampil"], bersih(tugas));
  await isi(q, "public.quizzes", ["id", "ta_id", "section_id", "title", "description", "duration_minutes", "opens_at", "closes_at", "is_published", "created_by", "created_at", "updated_at", "shuffle_questions", "shuffle_options", "nilai_tampil"], bersih(kuis));
  await isi(q, "public.quiz_questions", ["id", "quiz_id", "position", "type", "prompt", "options", "points"], soal);
  await isi(q, "public.quiz_answer_keys", ["question_id", "correct_index"], kunci);
  await isi(q, "public.meetings", ["id", "ta_id", "number", "meeting_date", "topic", "created_by", "created_at"], pertemuan);
  log(`Minggu ${seksi.length}, materi ${materi.length}, tugas ${tugas.length}, kuis ${kuis.length} (soal ${soal.length}), pertemuan ${pertemuan.length}`);

  // ---------- Presensi ----------
  // Ketidakhadiran dibuat per siswa per hari (sakit bisa beberapa hari berturut-turut),
  // lalu dipakai oleh semua mapel yang bertemu pada hari itu.
  const CATATAN_SAKIT = ["Demam", "Surat dokter", "Flu dan batuk", "Sakit perut", "Sakit gigi"];
  const CATATAN_IZIN = ["Acara keluarga", "Mengikuti lomba MTQ", "Kontrol ke rumah sakit", "Urusan keluarga", "Mengikuti latihan pramuka tingkat kabupaten"];
  const harian = new Map(); // `${siswa}|${tgl}` -> { status, note }
  const hariSekolah = [];
  for (let w = 1; w <= mingguKini; w++) for (let d = 1; d <= 5; d++) { const t = hariMs(w, d); if (t <= hariIniMs && !LIBUR.has(ymd(t))) hariSekolah.push(t); }
  for (const s of siswa) {
    let sisa = 0, jenisEpisode = null, catatan = null;
    for (const t of hariSekolah) {
      if (sisa === 0 && peluang(s.pAbsen)) {
        const r = rand();
        jenisEpisode = r < 0.55 ? "sakit" : r < 0.9 ? "izin" : "alpa";
        sisa = jenisEpisode === "sakit" ? 1 + Math.floor(rand() * 3) : jenisEpisode === "izin" ? 1 + Math.floor(rand() * 2) : 1;
        catatan = jenisEpisode === "sakit" ? pilih(CATATAN_SAKIT) : jenisEpisode === "izin" ? pilih(CATATAN_IZIN) : null;
      }
      if (sisa > 0) { harian.set(`${s.id}|${t}`, { status: jenisEpisode, note: catatan }); sisa--; }
    }
  }
  const kehadiran = [];
  for (const c of kursus) {
    for (const p of c.pertemuan) {
      for (const s of c.murid) {
        let h = harian.get(`${s.id}|${p.tgl}`) ?? { status: "hadir", note: null };
        if (h.status === "hadir" && peluang(0.006)) h = { status: "alpa", note: null };
        kehadiran.push({ meeting_id: p.id, student_id: s.id, status: h.status, note: h.note, recorded_by: c.guruId, updated_at: iso(wib(p.tgl, 9, 30)) });
      }
    }
  }
  await isi(q, "public.attendance", ["meeting_id", "student_id", "status", "note", "recorded_by", "updated_at"], kehadiran, 3000);
  log(`Presensi ${kehadiran.length} baris`);

  // ---------- Pengumpulan tugas dan nilai ----------
  const bandNilai = (n) => (n >= 85 ? "tinggi" : n >= 72 ? "sedang" : "rendah");
  const kiriman = [], dibebaskan = [];
  for (const c of kursus) {
    for (const t of c.tugas) {
      const adaTerlambat = t.allow_late;
      const tglNilai = wib(Date.parse(`${ymd(t._tenggat.getTime() + 7 * 3600_000)}T00:00:00Z`) + (1 + Math.floor(rand() * 3)) * DAY, 9 + Math.floor(rand() * 7), Math.floor(rand() * 60));
      const sudahDinilai = sudah(tglNilai);
      for (const s of c.murid) {
        if (!peluang(s.rajin)) continue;
        const terlambat = adaTerlambat && peluang(0.08 + (1 - s.rajin) * 0.5);
        let kirim;
        if (terlambat) kirim = new Date(t._tenggat.getTime() + antara(1, 30) * 3600_000);
        else {
          // Banyak yang mengumpulkan mendekati tenggat, sebagian lebih awal sejak tugas dibuka
          const rentang = (t._tenggat.getTime() - t._buka.getTime()) / 3600_000;
          kirim = new Date(Math.max(t._buka.getTime() + 3600_000, t._tenggat.getTime() - (0.5 + rentang * Math.pow(rand(), 1.8)) * 3600_000));
        }
        if (!sudah(kirim)) continue;
        const pertama = peluang(0.1) ? new Date(Math.max(t._buka.getTime(), kirim.getTime() - antara(2, 20) * 3600_000)) : kirim;
        const teks = t._jenis.length === 1 && t._jenis[0] === "teks";
        let skor = null, umpan = null, nilaiPada = null, penilai = null;
        const dinilaiUntukIni = sudahDinilai && kirim.getTime() <= tglNilai.getTime();
        if (dinilaiUntukIni) {
          skor = clamp(Math.round(42 + 50 * s.k + s.bias[c.kode] + antara(-7, 7) - (terlambat ? 5 : 0)), 40, 100);
          umpan = pilih(UMPAN_BALIK[bandNilai(skor)]);
          nilaiPada = tglNilai;
          penilai = c.guruId;
        }
        // yang dikirim setelah guru selesai menilai menunggu penilaian berikutnya
        kiriman.push({
          id: randomUUID(), task_id: t.id, student_id: s.id,
          link_url: teks ? null : `https://drive.google.com/file/d/${acakId(33)}/view?usp=sharing`,
          text_answer: teks ? pilih(JAWABAN_TEKS) : null,
          note: terlambat && peluang(0.4) ? pilih(["Mohon maaf, kuota internet saya habis sehingga terlambat mengirim.", "Maaf Ustad, kemarin saya sakit.", "Mohon maaf terlambat, tugas baru selesai tadi pagi."]) : null,
          submitted_at: iso(kirim), first_submitted_at: iso(pertama), is_late: terlambat,
          score: skor, feedback: umpan, graded_at: nilaiPada ? iso(nilaiPada) : null, graded_by: penilai,
          updated_at: iso(nilaiPada ?? kirim),
        });
      }
      t.nilai_tampil = sudahDinilai;
    }
  }
  await isi(q, "public.submissions", ["id", "task_id", "student_id", "link_url", "text_answer", "note", "submitted_at", "first_submitted_at", "is_late", "score", "feedback", "graded_at", "graded_by", "updated_at"], kiriman, 1000);
  const tampil = tugas.filter((t) => t.nilai_tampil).map((t) => t.id);
  if (tampil.length) await q("update public.tasks set nilai_tampil = true where id = any($1::uuid[])", [tampil]);
  // Tiga siswa dibebaskan dari satu tugas karena sakit lama (tidak dihitung nol)
  {
    const sudahKirim = new Set(kiriman.map((k) => `${k.task_id}|${k.student_id}`));
    const kandidat = [];
    for (const c of kursus) for (const t of c.tugas) if (t._tenggat.getTime() < nowMs) for (const s of c.murid) if (!sudahKirim.has(`${t.id}|${s.id}`)) kandidat.push({ t, s, c });
    for (const x of kocok(kandidat).slice(0, 3)) dibebaskan.push({ task_id: x.t.id, student_id: x.s.id, created_by: x.c.guruId, created_at: iso(wib(Date.parse(`${ymd(x.t._tenggat.getTime() + 7 * 3600_000)}T00:00:00Z`) + DAY, 11, 0)) });
  }
  if (dibebaskan.length) await isi(q, "public.task_exemptions", ["task_id", "student_id", "created_by", "created_at"], dibebaskan);
  log(`Pengumpulan tugas ${kiriman.length}, dibebaskan ${dibebaskan.length}`);

  // ---------- Pengerjaan kuis ----------
  const percobaan = [], jawaban = [];
  for (const c of kursus) {
    for (const k of c.kuis) {
      if (!k._terbit || !k._soal.length || k._buka.getTime() > nowMs) continue;
      const jendela = k._tutup.getTime() - k._buka.getTime();
      const nilaiEsai = wib(Date.parse(`${ymd(k._tutup.getTime() + 7 * 3600_000)}T00:00:00Z`) + (1 + Math.floor(rand() * 3)) * DAY, 13, Math.floor(rand() * 59));
      const esaiSudahDinilai = sudah(nilaiEsai);
      for (const s of c.murid) {
        if (!peluang(Math.min(0.98, s.rajin + 0.05))) continue;
        const durasi = k.duration_minutes * 60_000;
        const mulaiMs = k._buka.getTime() + Math.pow(rand(), 1.6) * (jendela - durasi);
        const lama = durasi * antara(0.45, 0.95);
        if (mulaiMs + lama > nowMs) continue; // belum mengerjakan atau masih berjalan
        const idPercobaan = randomUUID();
        percobaan.push({ id: idPercobaan, quiz_id: k.id, student_id: s.id, started_at: iso(new Date(mulaiMs)), deadline_at: iso(new Date(mulaiMs + durasi)), submitted_at: iso(new Date(mulaiMs + lama)) });
        const kirimIso = iso(new Date(mulaiMs + lama));
        for (const so of k._soal) {
          if (so.type === "pg") {
            let pilihan = null;
            if (!peluang(0.04)) {
              const benar = peluang(clamp(0.45 + 0.5 * s.k + antara(-0.08, 0.08), 0.1, 0.97));
              pilihan = benar ? so.kunci : pilih([...Array(so.n).keys()].filter((n) => n !== so.kunci));
            }
            const betul = pilihan === so.kunci;
            jawaban.push({ attempt_id: idPercobaan, question_id: so.id, choice_index: pilihan, essay_text: null, is_correct: betul, score: betul ? so.poin : 0, graded_at: kirimIso, graded_by: null, updated_at: kirimIso });
          } else {
            const kal = so.contoh.split(". ");
            const mutu = clamp(s.k + antara(-0.15, 0.15), 0, 1);
            let teks, bagian;
            if (peluang(0.04)) { teks = ""; bagian = 0; }
            else if (mutu > 0.8) { teks = so.contoh; bagian = antara(0.8, 1); }
            else if (mutu > 0.62) { teks = kal.slice(0, Math.max(1, Math.ceil(kal.length / 2))).join(". ").replace(/\.?$/, "."); bagian = antara(0.45, 0.75); }
            else { teks = kal[0].split(" ").slice(0, 9).join(" ") + "..."; bagian = antara(0.1, 0.4); }
            const nilai = teks ? Math.round(so.poin * bagian * 2) / 2 : 0;
            const dinilai = !teks || esaiSudahDinilai;
            jawaban.push({ attempt_id: idPercobaan, question_id: so.id, choice_index: null, essay_text: teks || null, is_correct: null, score: dinilai ? nilai : null, graded_at: dinilai ? iso(!teks ? new Date(mulaiMs + lama) : nilaiEsai) : null, graded_by: dinilai && teks ? c.guruId : null, updated_at: iso(dinilai && teks ? nilaiEsai : new Date(mulaiMs + lama)) });
          }
        }
      }
    }
  }
  await isi(q, "public.quiz_attempts", ["id", "quiz_id", "student_id", "started_at", "deadline_at", "submitted_at"], percobaan, 1000);
  await isi(q, "public.quiz_answers", ["attempt_id", "question_id", "choice_index", "essay_text", "is_correct", "score", "graded_at", "graded_by", "updated_at"], jawaban, 2000);
  // Hitung nilai total dan status final dengan fungsi yang sama dengan aplikasi
  await q("select public._recompute_attempt(id) from public.quiz_attempts");
  log(`Pengerjaan kuis ${percobaan.length}, jawaban ${jawaban.length}`);

  // ---------- Tahfiz ----------
  const hafalan = [];
  const PRED = (v) => (v >= 0.85 ? "Mumtaz" : v >= 0.7 ? "Jayyid Jiddan" : v >= 0.55 ? "Jayyid" : "Maqbul");
  const CATATAN_HAFALAN = {
    Mumtaz: ["Lancar dan tartil.", "Makhraj dan tajwid sudah baik.", null, null],
    "Jayyid Jiddan": ["Hampir sempurna, perhatikan panjang pendek bacaan.", "Lancar, tinggal merapikan waqaf.", null],
    Jayyid: ["Perlu mengulang beberapa ayat.", "Perhatikan mad dan dengung.", "Cukup lancar, masih ada ragu di ayat akhir."],
    Maqbul: ["Belum lancar, ulang di rumah.", "Perlu pendampingan membaca makhraj huruf.", "Ulangi dari awal surah."],
  };
  const ustadzKelas = new Map(kelasList.map((k) => [k.nama, GURU.filter((g) => g.tahfiz.includes(k.nama)).map((g) => idDari.get(g.username))]));
  for (const s of siswa) {
    const ustadz = ustadzKelas.get(s.kelas);
    const dowTahfiz = s.kelas === "VIII-A" ? 2 : 3;
    const pSetor = clamp(0.3 + 0.7 * s.k * (0.8 + 0.4 * rand()), 0.3, 0.95); // peluang menyetor pada suatu minggu
    let w = 2 + Math.floor(rand() * 2);
    let idxSurah = 0, ayat = 1;
    const selesai = [];
    let terakhirMurajaah = 0;
    while (w <= mingguKini) {
      const tgl = hariMs(w, dowTahfiz);
      if (tgl > hariIniMs || LIBUR.has(ymd(tgl)) || !peluang(pSetor)) { w++; continue; }
      const nomorSurah = URUTAN_SURAH[Math.min(idxSurah, URUTAN_SURAH.length - 1)];
      const info = surah.get(nomorSurah);
      const batas = Math.min(info.jumlah_ayat, ayat + 9);
      const mutu = clamp(s.k * 0.85 + antara(-0.12, 0.14), 0, 1);
      const pred = PRED(mutu);
      hafalan.push({ id: randomUUID(), class_id: kelasId.get(s.kelas), student_id: s.id, ustadz_id: pilih(ustadz), tanggal: ymd(tgl), jenis: "setoran", surah: nomorSurah, ayat_mulai: ayat, ayat_selesai: batas, predikat: pred, catatan: pilih(CATATAN_HAFALAN[pred]), created_at: iso(wib(tgl, 10, Math.floor(rand() * 50))) });
      if (batas >= info.jumlah_ayat) { selesai.push(nomorSurah); idxSurah++; ayat = 1; } else ayat = batas + 1;
      // murajaah surah yang sudah selesai kira-kira tiap tiga minggu
      if (selesai.length && w - terakhirMurajaah >= 3 && peluang(0.8)) {
        const ulang = selesai[selesai.length - 1 - Math.floor(rand() * Math.min(2, selesai.length))];
        const iu = surah.get(ulang);
        const pm = PRED(clamp(mutu + antara(-0.05, 0.1), 0, 1));
        const tglM = hariMs(w, dowTahfiz + 2 <= 5 ? dowTahfiz + 2 : dowTahfiz);
        if (tglM <= hariIniMs && !LIBUR.has(ymd(tglM))) {
          hafalan.push({ id: randomUUID(), class_id: kelasId.get(s.kelas), student_id: s.id, ustadz_id: pilih(ustadz), tanggal: ymd(tglM), jenis: "murajaah", surah: ulang, ayat_mulai: 1, ayat_selesai: iu.jumlah_ayat, predikat: pm, catatan: pilih(CATATAN_HAFALAN[pm]), created_at: iso(wib(tglM, 10, 20)) });
          terakhirMurajaah = w;
        }
      }
      w++;
    }
  }
  await isi(q, "public.hafalan", ["id", "class_id", "student_id", "ustadz_id", "tanggal", "jenis", "surah", "ayat_mulai", "ayat_selesai", "predikat", "catatan", "created_at", "updated_at"], hafalan.map((h) => ({ ...h, updated_at: h.created_at })), 1000);
  log(`Hafalan ${hafalan.length} entri`);

  // ---------- Catatan wali kelas ----------
  const jumatLalu = (() => { let t = hariIniMs; while (new Date(t).getUTCDay() !== 5) t -= DAY; return t; })();
  const catatanWali = siswa.map((s) => {
    const tier = s.k > 0.78 && s.rajin > 0.85 ? "tinggi" : s.k < 0.62 || s.rajin < 0.75 ? "rendah" : "sedang";
    const kata = s.nama.split(" ");
    const namaPanggil = ["Cut", "Teuku", "Muhammad", "Nur"].includes(kata[0]) && kata.length > 1 ? kata[1] : kata[0];
    return { class_id: kelasId.get(s.kelas), student_id: s.id, catatan: pilih(CATATAN_WALI[tier]).replace("{n}", namaPanggil), updated_by: idDari.get(kelasList.find((k) => k.nama === s.kelas).wali), updated_at: iso(wib(jumatLalu, 14, Math.floor(rand() * 50))) };
  });
  await isi(q, "public.catatan_wali", ["class_id", "student_id", "catatan", "updated_by", "updated_at"], catatanWali);

  // ---------- Aktivitas pengguna ----------
  const kunjungan = [];
  for (const c of kursus) {
    kunjungan.push({ ta_id: c.id, user_id: c.guruId, last_seen_at: iso(new Date(nowMs - antara(0.3, 40) * 3600_000)) });
    for (const s of c.murid) kunjungan.push({ ta_id: c.id, user_id: s.id, last_seen_at: iso(new Date(nowMs - antara(1, 24 * (s.rajin > 0.8 ? 4 : 12)) * 3600_000)) });
  }
  await isi(q, "public.course_visits", ["ta_id", "user_id", "last_seen_at"], kunjungan);
  await q(
    `insert into public.activity_log (user_id, kind, ref_id, ta_id, title, created_at)
     select s.student_id, 'kirim_tugas', t.id, t.ta_id, t.title, s.submitted_at
     from public.submissions s join public.tasks t on t.id = s.task_id where s.submitted_at > $1::timestamptz - interval '10 days'`,
    [iso(now)],
  );
  await q(
    `insert into public.activity_log (user_id, kind, ref_id, ta_id, title, created_at)
     select a.student_id, 'kerjakan_kuis', z.id, z.ta_id, z.title, a.submitted_at
     from public.quiz_attempts a join public.quizzes z on z.id = a.quiz_id where a.submitted_at > $1::timestamptz - interval '10 days'`,
    [iso(now)],
  );
  const aktivitas = [];
  for (const c of kursus) {
    const terbaru = materi.filter((m) => m.ta_id === c.id).slice(-3);
    for (const s of c.murid) {
      if (!peluang(0.8)) continue;
      const m = pilih(terbaru);
      aktivitas.push({ user_id: s.id, kind: "buka_materi", ref_id: m.id, ta_id: c.id, title: m.title, created_at: iso(new Date(nowMs - antara(2, 90) * 3600_000)) });
    }
  }
  for (const s of siswa) {
    aktivitas.push({ user_id: s.id, kind: pilih(["buka_nilai", "buka_presensi"]), ref_id: null, ta_id: null, title: null, created_at: iso(new Date(nowMs - antara(1, 60) * 3600_000)) });
  }
  await isi(q, "public.activity_log", ["user_id", "kind", "ref_id", "ta_id", "title", "created_at"], aktivitas);

  // ---------- Log audit mengikuti data (diberi waktu kejadian sebenarnya) ----------
  const LOG = "insert into public.audit_logs (table_name, record_id, action, old_data, new_data, actor_id, actor_role, created_at)";
  await q(`${LOG} select 'tasks', t.id::text, 'INSERT', null, to_jsonb(t) - 'instructions', t.created_by, 'guru', t.created_at from public.tasks t`);
  await q(`${LOG} select 'quizzes', z.id::text, 'INSERT', null, to_jsonb(z) - 'description', z.created_by, 'guru', z.created_at from public.quizzes z`);
  await q(`${LOG} select 'submissions', s.id::text, 'INSERT', null, to_jsonb(s) || jsonb_build_object('score', null, 'feedback', null, 'graded_at', null, 'graded_by', null), s.student_id, 'siswa', s.first_submitted_at from public.submissions s`);
  await q(`${LOG} select 'submissions', s.id::text, 'UPDATE', to_jsonb(s) || jsonb_build_object('score', null, 'feedback', null, 'graded_at', null, 'graded_by', null), to_jsonb(s), s.graded_by, 'guru', s.graded_at from public.submissions s where s.graded_at is not null`);
  await q(`${LOG} select 'attendance', concat_ws(':', a.meeting_id, a.student_id), 'INSERT', null, to_jsonb(a), a.recorded_by, 'guru', a.updated_at from public.attendance a`);
  await q(`${LOG} select 'quiz_attempts', p.id::text, 'INSERT', null, to_jsonb(p), p.student_id, 'siswa', p.started_at from public.quiz_attempts p`);
  await q(`${LOG} select 'hafalan', h.id::text, 'INSERT', null, to_jsonb(h), h.ustadz_id, 'guru', h.created_at from public.hafalan h`);
  for (const p of pemicu) await q(`alter table public.${p.relname} enable trigger ${p.tgname}`);

  return {
    mingguKini,
    akun: { admin: ADMIN.length, guru: GURU.length, siswa: siswa.length },
    baris: { seksi: seksi.length, materi: materi.length, tugas: tugas.length, kuis: kuis.length, soal: soal.length, pertemuan: pertemuan.length, presensi: kehadiran.length, kiriman: kiriman.length, percobaan: percobaan.length, hafalan: hafalan.length },
  };
}
