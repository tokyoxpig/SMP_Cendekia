# LMS Cendekia

Learning Management System untuk SMP Islam Cendekia Darussalam Aceh. Proyek Capstone (PRD v1.1, ditambah user story baru dari PRD v1.3; lihat [Fitur PRD v1.3](#fitur-prd-v13)). Penyesuaian fitur lama ke v1.3 dicatat terpisah di dokumen Laporan Penyesuaian v1.3.

| Lapisan | Teknologi |
|---|---|
| Frontend | React 19 dan Tailwind CSS 4 (komponen UI, mode gelap) |
| Backend/Server | Next.js 16 (App Router): Server Actions, Route Handlers, Proxy |
| Database | PostgreSQL 17 dengan Row Level Security, diakses lewat Prisma 7 (`adapter-pg`). Pilot di Supabase, produksi di VPS |
| Login | JWT buatan server (`jose`) di cookie `sesi`, kata sandi di-hash `bcryptjs`. Tidak memakai Supabase Auth |
| Berkas | Supabase Storage (pilot) atau folder lokal di VPS (`STORAGE_DRIVER`) |
| Laporan | PDF dan ZIP dibuat di server dengan `pdf-lib` dan `fflate` |
| Pengujian | Playwright (E2E), `node:test` (unit), PGlite (RLS) |

Tiga peran: **Admin Sekolah** (satu akun di antaranya Super Admin), **Guru** (bisa menjadi wali kelas dan ustadz tahfiz), dan **Siswa**. Orang tua tidak punya akun; mereka menerima ringkasan laporan PDF dari wali kelas atau Admin.

## Menjalankan pertama kali

### 1. Buat project Supabase (gratis)
1. Daftar di [supabase.com](https://supabase.com), lalu buat project baru. Pilih region **Singapore (ap-southeast-1)**.
   Project pilot saat ini berada di eu-north-1 (Stockholm), sekitar 250 ms per query dari Indonesia, sehingga
   beranda dimuat 8-10 detik (lihat [Catatan kinerja pilot](#catatan-kinerja-pilot)).
2. Aplikasi memakai login sendiri, bukan Supabase Auth, jadi tidak ada pengaturan Authentication yang perlu diubah.
   Akun hanya dibuat oleh Admin (R-01).
3. Di **Project Settings > Database**, salin *connection string* untuk `MIGRATION_DATABASE_URL` dan `DATABASE_URL`.
   Di **Project Settings > API Keys**, salin *Project URL* dan *Secret key* (dipakai hanya untuk Storage).

### 2. Isi variabel lingkungan
```bash
cp .env.example .env.local
# lalu isi MIGRATION_DATABASE_URL, DATABASE_URL, SESSION_SECRET, dan kunci Supabase
```

### 3. Buat tabel, aturan akses, dan storage
Skema dikelola Prisma Migrate dari berkas SQL di `prisma/migrations/` (TR-01):
```bash
npm run db:migrate   # memasang migrasi yang belum ada (prisma migrate deploy)
npm run db:generate  # membuat klien Prisma
```
Database Supabase yang dulu dipasang lewat SQL Editor perlu di-*baseline* sekali: jalankan
`node --env-file=.env.local scripts/db/cek-supabase.mjs` untuk melihat migrasi yang sudah ada, tandai
dengan `npx prisma migrate resolve --applied <nama>`, lalu `npm run db:migrate`.

### 4. Isi data dummy dan jalankan
```bash
npm install
npm run seed:semester                 # melihat rencana saja (tidak mengubah apa pun)
npm run seed:semester -- --jalankan   # reset dan isi data satu semester (20 minggu) untuk semua peran
npm run dev                           # buka http://localhost:3000
```

`seed:semester` membuat 3 akun Admin (termasuk Super Admin), 6 guru, dan 40 siswa di VIII-A dan VIII-B dengan
8 mata pelajaran, lengkap dengan minggu, materi, tugas dan nilai, kuis, presensi, hafalan tahfiz, catatan wali,
dan log perubahan. Data mengikuti kalender hari itu sehingga terlihat berjalan (tugas lama sudah dinilai, tugas
baru masih terbuka). **Perintah dengan `--jalankan` menghapus semua data lama** (dalam satu transaksi dan dengan
snapshot di `backups/`). Rincian dan daftar akun: [docs/AKUN-UJI.md](docs/AKUN-UJI.md).

Semua akun dummy memakai kata sandi `cendekia2026`:

| Peran | Username |
|---|---|
| Super Admin | `superadmin` |
| Admin | `admin`, `admin.kurikulum` |
| Guru | `hendra.saputra` (IPA, wali VIII-A, ustadz tahfiz VIII-A), `rahmi.fitria` (MTK, B. Arab, wali VIII-B), `fauzan.akbar` (B. Indonesia, PKN, ustadz tahfiz VIII-B), `nurhayati.ismail` (B. Inggris), `marzuki.daud` (IPS, PKN), `mutia.rahmah` (Al-Qur'an Hadits, B. Arab, ustadz tahfiz) |
| Siswa | `rizki.maulana`, `cut.aisyah`, ... (VIII-A), `syahrul.ramadhan`, ... (VIII-B) |

Skrip lama `npm run seed` dan `npm run seed:demo` masih ada untuk data minimal, tetapi untuk demo dan pilot
gunakan `seed:semester`.

### Memperbarui database yang sudah berjalan
Jalankan `npm run db:migrate` untuk memasang migrasi baru. Data dummy tidak perlu diisi ulang kecuali ingin
mengembalikannya ke keadaan awal (`npm run seed:semester -- --jalankan`, menghapus semua data).
Alur perubahan skema: tulis migrasi SQL baru di `prisma/migrations/<tanggal>_<nama>/migration.sql`, jalankan `npm run db:migrate`, lalu `npm run db:pull` dan `npm run db:generate`. Jangan memakai `prisma migrate dev`, karena RLS, trigger, dan fungsi hanya ada di SQL.

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run lint` / `npm run typecheck` | Pemeriksaan kode |
| `npm run test:db` | Menjalankan semua migrasi di Postgres lokal (PGlite) lalu menguji RLS dan aturan bisnis per peran. Tidak butuh Supabase. |
| `npm run test:unit` | Menguji aturan tanpa database, misalnya pembacaan CSV impor, username otomatis, dan pratinjau baris. |
| `npx playwright test -c playwright.uji.config.ts` | Uji black box per peran (Guru 31 kasus, Siswa 18 kasus, bahan Bab IV.3). Berjalan sekitar 24 menit dan membuat data berawalan `[UJI ...]` di database. Lihat [Pengujian black box](#pengujian-black-box-per-peran) |
| `npx playwright test` | Uji E2E di browser (login, halaman Admin/Guru/Siswa, unggah materi, performansi). Menyalakan `npm run dev` sendiri bila belum berjalan dan memakai akun di [docs/AKUN-UJI.md](docs/AKUN-UJI.md). Hasil terakhir: [docs/test-report.md](docs/test-report.md). |
| `npm run seed:semester` | Menampilkan rencana reset. Dengan `-- --jalankan`: menghapus semua data lalu mengisi data dummy satu semester (20 minggu, semua peran) |
| `npm run test:seed` | Menguji skrip `seed:semester` di Postgres lokal (PGlite): semua aturan database lolos dan datanya konsisten. Tidak butuh Supabase |
| `npm run seed` | Mengisi data dummy minimal (skrip lama) |
| `npm run db:migrate` / `db:status` | Memasang / memeriksa migrasi Prisma |
| `npm run db:pull` / `db:generate` | Membaca skema dari database / membuat klien Prisma |
| `npm run super-admin -- buat ...` / `reset` | Membuat Super Admin pertama / memulihkan kata sandinya dari server |
| `npm run backup` / `npm run restore` | Cadangan database dan berkas / pemulihan dari cadangan |
| `npm run salin-storage` / `npm run salin-data` | Menyalin berkas dan data dari pilot Supabase ke server baru |

**Mau ikut mengembangkan?** Baca dulu [docs/PANDUAN-PENGEMBANGAN.md](docs/PANDUAN-PENGEMBANGAN.md): struktur,
pola kode, aturan database, tampilan, pengujian, dan alur Git yang dipakai tim.

Menjalankan di VPS dengan Docker Compose, cadangan terjadwal, dan pindah dari Supabase:
lihat [docs/SERAH-TERIMA.md](docs/SERAH-TERIMA.md). Daftar cek tampilan HP: [docs/CEK-HP.md](docs/CEK-HP.md).

## Struktur

```
prisma/migrations/     skema, RLS, logika kuis/tugas, log audit, storage (SQL, Prisma Migrate)
tests/db/              uji RLS per peran (bahan Black Box Testing)
tests/unit/            uji aturan tanpa database (impor CSV, username)
tests/e2e/             uji E2E Playwright per peran
tests/e2e/uji/         uji black box Guru dan Siswa berurutan (01-04), config: playwright.uji.config.ts
src/proxy.ts           cek sesi & peran sebelum halaman dirender (TR-02)
src/lib/auth/dal.ts    requireRole(): dipanggil di setiap halaman dan aksi
src/app/admin|guru|siswa/        halaman per peran
src/app/*/actions.ts   Server Actions (semua perubahan data)
src/components/        komponen UI bersama
scripts/               seed, Super Admin, cadangan/pemulihan, salin data & berkas ke VPS
docker/, Dockerfile, docker-compose.yml   menjalankan di VPS (T-09)
docs/                  panduan pengembangan, serah terima, akun uji, ERD, cek tampilan HP, laporan uji E2E
```

## Keamanan berlapis
1. **Proxy**: pengguna yang belum login dialihkan ke `/masuk`, dan tidak bisa membuka area peran lain.
2. **requireRole()**: setiap halaman dan Server Action memeriksa ulang peran di server.
3. **Row Level Security**: database sendiri menolak akses yang tidak sesuai (R-08, R-09, R-12), meski kode aplikasi keliru.
4. **Trigger**: nilai tidak bisa diubah siswa, jawaban terkunci setelah dinilai (R-04), tenggat dijaga (R-02).
5. **Log audit**: setiap perubahan data master, nilai, dan presensi tercatat (TR-04).

## Fitur PRD v1.3
Nomor US di README dan komentar kode (US-01 sampai US-27) mengikuti Product Backlog v1.3, bukan nomor
User Story di dokumen PRD v1.3 (US-1 sampai US-16). Contoh: login adalah US-01 di kode, US-2 di PRD.

| User story | Di mana | Catatan |
|---|---|---|
| US-16 Super Admin mengelola akun Admin | Admin > **Akun Admin** (hanya Super Admin) | Super Admin = akun admin dengan penanda `is_super_admin`, tetap di area `/admin`. Kata sandi Admin dibuat acak dan tampil sekali; reset tercatat di log. Admin biasa tidak bisa membuat, mengubah, atau mereset akun Admin. |
| US-18 Kenaikan kelas dan salin penugasan | Admin > Semester > **Salin semester dan kenaikan kelas** | Salin kelas, wali kelas, dan pengampu (opsional anggota kelas) ke semester aktif; kenaikan per kelas dengan pengecualian siswa yang tidak naik. Data semester lama tidak berubah. |
| US-20 Wali kelas melihat rekap lintas mapel | Guru > **Perwalian** (muncul bila wali kelas) | Rata-rata tugas dan kuis, presensi, dan hafalan semua mapel di kelasnya. Baca saja (dijaga RLS). |
| US-21 Admin menugaskan ustadz tahfiz | Admin > **Tahfiz** | Satu kelas boleh lebih dari satu ustadz (akun guru). |
| US-22 Ustadz mencatat hafalan | Guru > **Tahfiz** (muncul bila ditugaskan) | Daftar 114 surah; ayat melebihi jumlah ayat surah dan tanggal masa depan ditolak database. Ustadz hanya mengubah entrinya sendiri; siswa tidak punya akses. Predikat Mumtaz, Jayyid Jiddan, Jayyid, Maqbul adalah usulan tim (R-27). |
| US-23 Ringkasan laporan PDF | Admin > **Laporan**, Guru > Perwalian > **Laporan** | Satu siswa = PDF, satu kelas = ZIP berisi satu PDF per siswa. Seksi: presensi, tugas dan kuis, hafalan, catatan wali kelas. Dibuat di server dengan `pdf-lib`; pembuatan laporan tercatat di log. |
| US-24 WhatsApp wali | Halaman laporan | Tombol `wa.me` membuka percakapan; PDF dilampirkan manual. Nama dan nomor WA wali diisi Admin di halaman detail siswa, tidak pernah terbaca siswa. |

### Impor soal kuis (tambahan, di luar PRD)
Guru > ruang mapel > Kuis > **Impor soal** (juga lewat tautan di halaman Kuis baru). Guru menempel teks
atau memilih berkas `.docx`/`.txt`, melihat pratinjau, lalu menyimpannya sebagai kuis draf baru (tanpa
jadwal). Format: nomor soal `1.`, pilihan `A.` sampai `E.`, baris `KUNCI: B`, dan `POIN: 2` (opsional);
soal tanpa pilihan menjadi esai. Penomoran otomatis Word ikut terbaca. PDF tidak didukung: salin isinya
lalu tempel. Pengurai ada di `src/lib/quiz-import.ts` (diuji di `tests/unit/kuis-impor.test.mts`), dan
server mengurai ulang teks sebelum menyimpan soal beserta kuncinya dalam satu transaksi. Pembuatan soal
manual tidak berubah.

Menandai Super Admin di project Supabase yang sudah ada (hanya bisa lewat SQL, bukan dari aplikasi):

```sql
update public.profiles set is_super_admin = true where username = 'nama.akun.admin';
```

## Pengujian black box per peran
Uji ini dijalankan dengan `npx playwright test -c playwright.uji.config.ts` (config terpisah dari `playwright.config.ts`).
Empat berkas di `tests/e2e/uji/` berjalan berurutan dengan satu worker: guru menyiapkan konten, siswa mengerjakan,
guru menilai, lalu siswa melihat hasil. Setiap kasus menyimpan foto bukti. Data yang dibuat diberi awalan
`[UJI <penanda putaran>]` dan sengaja tidak dihapus.

- **Guru** berjalan di desktop (1280 x 800). Satu kasus (TC-GR-24) memeriksa tampilan 360 px.
- **Siswa** berjalan hanya di layar HP (390 x 844, sentuh), dan setiap kasus Siswa memeriksa tidak ada gulir ke samping.
- Akun yang dipakai ada di [docs/AKUN-UJI.md](docs/AKUN-UJI.md). Butuh `.env.local` yang mengarah ke database pilot.

| Peran | Kasus | Lolos | Gagal |
|---|---|---|---|
| Guru | 31 | 30 | 1 (TC-GR-25, waktu muat beranda 10,7 detik) |
| Siswa | 18 | 17 | 1 (TC-SW-14, waktu muat beranda 8,2 detik) |
| **Total** | **49** | **47 (95,9%)** | **2** |

Hasil putaran 10 November 2026. Kedua kasus yang gagal adalah kebutuhan non-fungsional (batas 3 detik, Tabel 3.1 No. 7)
dan penyebabnya jarak ke database pilot, bukan kode aplikasi. Rincian ada di [docs/test-report.md](docs/test-report.md).
Sheet Excel test design dikelola di luar repositori.

## Catatan kinerja pilot
Database pilot Supabase berada di eu-north-1 (Stockholm). Setiap query memakan sekitar 250 ms dari Indonesia, dan satu
halaman menjalankan beberapa query, sehingga beranda Guru dan Siswa dimuat 8-10 detik. Dua langkah yang disarankan:
pindahkan project Supabase ke ap-southeast-1 (Singapura), atau jalankan di VPS dengan PostgreSQL lokal
(lihat [docs/SERAH-TERIMA.md](docs/SERAH-TERIMA.md)). Keduanya belum dilakukan.

## Aturan bisnis yang perlu dikonfirmasi saat UAT
- **R-02** tugas terlambat: bisa diatur guru per tugas (diterima berlabel "Terlambat" atau ditolak).
- **R-05** kuis: durasi diatur guru, sekali kerja, otomatis terkirim saat waktu habis.
- **Rekap nilai (R-24)**: rata-rata biasa semua tugas dan kuis, tanpa bobot, tanpa nilai akhir, dan tanpa KKM. Tugas lewat tenggat tanpa pengumpulan dan kuis tertutup tanpa dikerjakan dihitung 0. Rekap bersifat indikatif, bukan nilai rapor.

## Desain
Konsep "Buku Tulis" dengan warna dari logo sekolah: biru navy `#04296D` sebagai aksen utama, kuning sebagai stabilo penanda tenggat < 48 jam, dan merah seperti margin buku untuk status bermasalah. Font: Plus Jakarta Sans (judul) dan Lexend (isi, dirancang untuk keterbacaan). Mendukung mode gelap mengikuti pengaturan perangkat.

Logo diolah dari berkas asli dengan `python scripts/process-logo.py "Logo SMP Cendikia.png"`.
