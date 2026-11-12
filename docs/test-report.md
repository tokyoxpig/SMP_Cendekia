# Laporan Pengujian E2E — LMS Cendekia

**Tanggal:** 2 November 2026  
**Tools:** Playwright (Chromium)  
**Environment:** `localhost:3000` (Next.js dev) → Supabase (DB + Storage)  
**Total test:** 39 (5 file) — **30 dijalankan, semua lolos ✓**  
*(9 test performansi belum dijalankan — lihat bagian Todo)*

> **Diperbarui 12 November 2026.** Bagian di bawah sampai "Todo" adalah hasil suite ringan 2 November dan belum dijalankan
> ulang. Hasil terbaru uji black box Guru dan Siswa (10 November) ada di
> [Pengujian Black Box per Peran](#pengujian-black-box-per-peran-10-november-2026).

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

Baris yang dicentang sudah tercakup di suite black box (`tests/e2e/uji/`), bukan di suite ringan di atas.

### Prioritas Tinggi

- [x] **Siswa: buka detail mapel dan lihat materi per minggu** — verify grouping `Minggu ke-X` tampil, materi masuk section yang benar *(tercakup di uji black box: TC-SW-03, TC-SW-06)*
- [x] **Siswa: submit tugas** — upload file, klik submit, verify status berubah "Dikumpulkan" *(tercakup di uji black box: TC-SW-08)*
- [x] **Siswa: mulai dan submit kuis** — start quiz, jawab soal, submit, verify ada skor *(tercakup di uji black box: TC-SW-11)*
- [x] **Guru: beri nilai tugas siswa** — buka submission, isi nilai, klik simpan, verify nilai tersimpan *(tercakup di uji black box: TC-GR-26)*
- [x] **Guru: tambah tugas baru** — isi form tugas, simpan, verify muncul di daftar *(tercakup di uji black box: TC-GR-11)*
- [x] **Guru: presensi** — buat pertemuan baru, tandai hadir/absen siswa, simpan *(tercakup di uji black box: TC-GR-19)*
- [ ] **Admin: tambah pengguna baru** — isi form, simpan, verify muncul di daftar pengguna
- [ ] **Admin: impor CSV** — upload file CSV valid, preview, konfirmasi, verify akun terbuat
- [x] **Auth: akses ditolak lintas role** — siswa coba akses `/guru/*` → redirect; guru coba `/admin/*` → redirect *(tercakup di uji black box: TC-GR-04, TC-SW-02)*

### Prioritas Menengah

- [ ] **Performansi: jalankan semua 9 test** di `performansi.test.ts` dan catat hasilnya
- [x] **Guru: tambah kuis + soal** — buat kuis, tambah soal pilihan ganda dan esai *(tercakup di uji black box: TC-GR-13 sampai TC-GR-16)*
- [x] **Guru: buat minggu (section) baru** — isi judul, simpan, verify muncul di outline *(tercakup di uji black box: TC-GR-06)*
- [ ] **Admin: buat semester baru** — isi form, simpan (atau batalkan agar tidak konflik data aktif)
- [x] **Siswa: lihat nilai** — verify nilai tugas dan kuis tampil di halaman `/siswa/nilai` *(tercakup di uji black box: TC-SW-15, TC-SW-17)*

### Prioritas Rendah

- [x] **Guru: download laporan PDF** — generate rapor, verify file diunduh *(tercakup di uji black box: TC-GR-30)*
- [x] **Guru: hafalan** — tambah catatan hafalan siswa *(tercakup di uji black box: TC-GR-21)*
- [ ] **Guru: wali kelas** — isi catatan wali, verify tersimpan
- [ ] **Siswa: ganti kata sandi** — isi form ganti password, verify bisa login dengan password baru

---

## Pengujian Black Box per Peran (10 November 2026)

**Suite:** `tests/e2e/uji/01..04-*.uji.ts`, config `playwright.uji.config.ts` (satu worker, berurutan)  
**Tools:** Playwright (Chromium)  
**Environment:** `localhost:3000` (Next.js dev) dengan database pilot Supabase eu-north-1  
**Putaran:** `20261110-1235` (sekitar 24 menit). Dua kasus yang gagal sesaat diuji ulang terpisah.  
**Cakupan:** peran Guru (desktop) dan Siswa (layar HP 390 x 844, setiap kasus memeriksa tidak ada gulir ke samping).
Peran Super Admin dan Admin diuji anggota tim lain di sheet masing-masing.

### Hasil

| Peran | Kasus | Lolos | Gagal |
|---|---|---|---|
| Guru | 31 | 30 | 1 |
| Siswa | 18 | 17 | 1 |
| **Total** | **49** | **47 (95,9%)** | **2** |

Target keberhasilan (Tabel 3.1 No. 7): minimal 90%. Tercapai.

### Kasus gagal

| Kasus | Hasil | Penyebab |
|---|---|---|
| TC-GR-25 Waktu muat beranda guru | 10,7 detik (batas 3 detik) | Jarak ke database pilot di Stockholm, sekitar 250 ms per query. Belum diperbaiki |
| TC-SW-14 Waktu muat beranda siswa | 8,2 detik (batas 3 detik) | Sama. Rekomendasi: pindah project Supabase ke ap-southeast-1 atau jalankan di VPS |

### Catatan putaran ini

| Kasus | Catatan |
|---|---|
| TC-GR-02 | Gagal sekali karena galat koneksi sesaat dari database pilot ("Halaman belum bisa dimuat"). Lolos pada uji ulang |
| TC-SW-06 | Sejak redesain 7 November, materi satu berkas (PDF) langsung terbuka lewat `/siswa/materi/<id>/buka` yang mengalihkan ke URL penyimpanan bertanda tangan, bukan ke halaman detail. Tes dan langkahnya disesuaikan, lalu lolos |
| TC-GR-31, TC-SW-18 | Kasus baru: keluar akun mengarah ke landing page `/` (bukan `/masuk`) dan sesi benar-benar berakhir |
| Penomoran Siswa | Diurutkan ulang per skenario (TC-SW-01 sampai TC-SW-18). Kasus TC-SW-13 lama (tampilan HP 360 px) dihapus karena semua kasus Siswa sudah berjalan di layar HP |

### Menjalankan ulang

```bash
npm run dev                                     # atau biarkan Playwright menyalakannya
npx playwright test -c playwright.uji.config.ts # hasil: test-results/uji/hasil.json
```

Folder `test-results/` tidak ikut di-commit. Foto bukti dan Excel test design disimpan di luar repositori.
