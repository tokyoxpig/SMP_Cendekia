# Laporan Pengujian E2E — LMS Cendekia

**Tanggal:** 2 November 2026  
**Tools:** Playwright (Chromium)  
**Environment:** `localhost:3000` (Next.js dev) → Supabase (DB + Storage)  
**Total test:** 39 (5 file) — **30 dijalankan, semua lolos ✓**  
*(9 test performansi belum dijalankan — lihat bagian Todo)*

---

## Hasil per File

### 1. `tests/e2e/auth/login.test.ts` — 6 test ✓

| # | Test | Status |
|---|---|---|
| 1 | Super Admin login berhasil | ✓ Lolos |
| 2 | Admin login berhasil | ✓ Lolos |
| 3 | Guru login berhasil | ✓ Lolos |
| 4 | Siswa login berhasil | ✓ Lolos |
| 5 | Login gagal dengan kata sandi salah | ✓ Lolos |
| 6 | Logout berhasil | ✓ Lolos |

**Cakupan:** Login multi-role, validasi error, sesi cookie, redirect logout.

---

### 2. `tests/e2e/admin/admin.test.ts` — 13 test ✓

| # | Test | Status |
|---|---|---|
| 1 | Admin bisa buka Beranda | ✓ Lolos |
| 2 | Admin bisa buka Pengguna | ✓ Lolos |
| 3 | Admin bisa buka Kelas | ✓ Lolos |
| 4 | Admin bisa buka Mata pelajaran | ✓ Lolos |
| 5 | Admin bisa buka Semester | ✓ Lolos |
| 6 | Admin bisa buka Tahfiz | ✓ Lolos |
| 7 | Admin bisa buka Log perubahan | ✓ Lolos |
| 8 | Admin bisa buka Ringkasan laporan | ✓ Lolos |
| 9 | Admin bisa buka Akun Admin | ✓ Lolos |
| 10 | Admin bisa buka halaman tambah pengguna | ✓ Lolos |
| 11 | Admin bisa buka halaman impor CSV | ✓ Lolos |
| 12 | Admin bisa buka halaman buat semester | ✓ Lolos |
| 13 | Admin bisa buka halaman tambah mapel | ✓ Lolos |

**Cakupan:** Semua halaman navigasi admin, akses form tambah pengguna/semester/mapel, impor CSV.  
**Akun:** Super Admin (`superadmin`).

---

### 3. `tests/e2e/guru/kelas.test.ts` — 5 test ✓

| # | Test | Status | Catatan |
|---|---|---|---|
| 1 | Guru bisa buka daftar kelas yang diampu | ✓ Lolos | |
| 2 | Guru bisa buka halaman minggu kelas pertama | ✓ Lolos | |
| 3 | Guru bisa buka daftar materi kelas | ✓ Lolos | |
| 4 | Guru bisa buka halaman tambah materi | ✓ Lolos | |
| 5 | Guru dapat menambahkan materi dengan lampiran PDF | ✓ Lolos | Upload PDF ke Supabase Storage, redirect ke `/minggu?tersimpan=1` |

**Cakupan:** Navigasi kelas, upload PDF end-to-end (client → `/api/unggah` → Supabase Storage → `saveMaterial` action → redirect).  
**Akun:** `hendra.saputra` (guru).

---

### 4. `tests/e2e/siswa/siswa.test.ts` — 6 test ✓

| # | Test | Status |
|---|---|---|
| 1 | Siswa bisa buka Beranda | ✓ Lolos |
| 2 | Siswa bisa buka Tugas | ✓ Lolos |
| 3 | Siswa bisa buka Nilai | ✓ Lolos |
| 4 | Siswa bisa buka Presensi | ✓ Lolos |
| 5 | Siswa bisa buka Mata pelajaran | ✓ Lolos |
| 6 | Siswa bisa buka Akun | ✓ Lolos |

**Cakupan:** Semua halaman navigasi siswa.  
**Akun:** `rizki.maulana` (siswa).

---

### 5. `tests/e2e/performansi.test.ts` — 9 test (belum dijalankan)

| # | Test | Ambang |
|---|---|---|
| 1 | Guru: waktu load beranda | < 8000ms |
| 2 | Admin: waktu load beranda | < 8000ms |
| 3 | Siswa: waktu load beranda | < 8000ms |
| 4 | Admin: waktu load daftar pengguna | < 8000ms |
| 5 | Guru: waktu load daftar kelas | < 8000ms |
| 6 | Siswa: waktu load daftar tugas | < 8000ms |
| 7 | Guru: waktu simpan materi (tanpa lampiran) | < 10000ms |
| 8 | Admin: waktu buat semester (buka form) | < 8000ms |
| 9 | Admin: waktu buka log perubahan | < 8000ms |

---

## Rangkuman

| File | Total | Lolos | Gagal | Belum Jalan |
|---|---|---|---|---|
| auth/login.test.ts | 6 | 6 | 0 | 0 |
| admin/admin.test.ts | 13 | 13 | 0 | 0 |
| guru/kelas.test.ts | 5 | 5 | 0 | 0 |
| siswa/siswa.test.ts | 6 | 6 | 0 | 0 |
| performansi.test.ts | 9 | 0 | 0 | 9 |
| **Total** | **39** | **30** | **0** | **9** |

---

## Fix yang Dilakukan Selama Pengujian

| # | Masalah | Fix |
|---|---|---|
| 1 | Test upload PDF lolos tapi tidak verify upload sungguhan | Test diperketat: cek response `/api/unggah` punya token, lalu verify redirect berhasil |
| 2 | Assertion redirect salah (`/materi` padahal server redirect ke `/minggu?tersimpan=1`) | `waitForURL` diubah ke pattern yang cocok dengan redirect sebenarnya |
| 3 | Halaman detail materi siswa tidak tampilkan info minggu | Fetch `course_sections` berdasarkan `section_id` materi, tampilkan di breadcrumb dengan link ke section |

---

## Todo — Test yang Perlu Ditambahkan

### Prioritas Tinggi

- [ ] **Siswa: buka detail mapel dan lihat materi per minggu** — verify grouping `Minggu ke-X` tampil, materi masuk section yang benar
- [ ] **Siswa: submit tugas** — upload file, klik submit, verify status berubah "Dikumpulkan"
- [ ] **Siswa: mulai dan submit kuis** — start quiz, jawab soal, submit, verify ada skor
- [ ] **Guru: beri nilai tugas siswa** — buka submission, isi nilai, klik simpan, verify nilai tersimpan
- [ ] **Guru: tambah tugas baru** — isi form tugas, simpan, verify muncul di daftar
- [ ] **Guru: presensi** — buat pertemuan baru, tandai hadir/absen siswa, simpan
- [ ] **Admin: tambah pengguna baru** — isi form, simpan, verify muncul di daftar pengguna
- [ ] **Admin: impor CSV** — upload file CSV valid, preview, konfirmasi, verify akun terbuat
- [ ] **Auth: akses ditolak lintas role** — siswa coba akses `/guru/*` → redirect; guru coba `/admin/*` → redirect

### Prioritas Menengah

- [ ] **Performansi: jalankan semua 9 test** di `performansi.test.ts` dan catat hasilnya
- [ ] **Guru: tambah kuis + soal** — buat kuis, tambah soal pilihan ganda dan esai
- [ ] **Guru: buat minggu (section) baru** — isi judul, simpan, verify muncul di outline
- [ ] **Admin: buat semester baru** — isi form, simpan (atau batalkan agar tidak konflik data aktif)
- [ ] **Siswa: lihat nilai** — verify nilai tugas dan kuis tampil di halaman `/siswa/nilai`

### Prioritas Rendah

- [ ] **Guru: download laporan PDF** — generate rapor, verify file diunduh
- [ ] **Guru: hafalan** — tambah catatan hafalan siswa
- [ ] **Guru: wali kelas** — isi catatan wali, verify tersimpan
- [ ] **Siswa: ganti kata sandi** — isi form ganti password, verify bisa login dengan password baru
