# LMS Cendekia

Learning Management System untuk SMP Islam Cendekia Darussalam Aceh. Proyek Capstone (PRD v1.1, ditambah user story baru dari PRD v1.3; lihat [Fitur PRD v1.3](#fitur-prd-v13)). Penyesuaian fitur lama ke v1.3 dicatat terpisah di dokumen Laporan Penyesuaian v1.3.

| Lapisan | Teknologi |
|---|---|
| Frontend | React.js (komponen UI) |
| Backend/Server | Next.js 16: Server Actions, Route Handlers, Proxy |
| Database | PostgreSQL di Supabase, Row Level Security, Storage |

Tiga peran: **Admin Sekolah** (satu akun di antaranya Super Admin), **Guru** (bisa menjadi wali kelas dan ustadz tahfiz), dan **Siswa**. Orang tua tidak punya akun; mereka menerima ringkasan laporan PDF dari wali kelas atau Admin.

## Menjalankan pertama kali

### 1. Buat project Supabase (gratis)
1. Daftar di [supabase.com](https://supabase.com), lalu buat project baru. Region terdekat: Singapore.
2. Di **Authentication > Sign In / Providers**, matikan **Allow new users to sign up**. Akun hanya dibuat oleh admin (R-01).
3. Di **Project Settings > API Keys**, salin *Project URL*, *Publishable key*, dan *Secret key*.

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
npm run seed      # membuat semester, kelas, mapel, akun dummy, tugas, kuis, presensi
npm run dev       # buka http://localhost:3000
```

Semua akun dummy memakai kata sandi `cendekia2026`:

| Peran | Username |
|---|---|
| Super Admin | `superadmin` |
| Admin | `admin` |
| Guru | `hendra.saputra` (IPA, wali VIII-A, ustadz tahfiz VIII-A), `rahmi.fitria` (MTK, B. Arab, wali VIII-B), `fauzan.akbar` (B. Indonesia, PKN, ustadz tahfiz VIII-B) |
| Siswa | `rizki.maulana`, `cut.aisyah`, ... (VIII-A), `syahrul.ramadhan`, ... (VIII-B) |

### Memperbarui database yang sudah berjalan
Jalankan `npm run db:migrate` lalu `npm run seed` lagi. Seed aman dijalankan ulang dan menambahkan akun `superadmin`, data wali, ustadz tahfiz, contoh hafalan, dan catatan wali.
Alur perubahan skema: tulis migrasi SQL baru di `prisma/migrations/<tanggal>_<nama>/migration.sql`, jalankan `npm run db:migrate`, lalu `npm run db:pull` dan `npm run db:generate`. Jangan memakai `prisma migrate dev`, karena RLS, trigger, dan fungsi hanya ada di SQL.

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run lint` / `npm run typecheck` | Pemeriksaan kode |
| `npm run test:db` | Menjalankan semua migrasi di Postgres lokal (PGlite) lalu menguji RLS dan aturan bisnis per peran. Tidak butuh Supabase. |
| `npm run test:unit` | Menguji aturan tanpa database, misalnya pembacaan CSV impor, username otomatis, dan pratinjau baris. |
| `npx playwright test` | Uji E2E di browser (login, halaman Admin/Guru/Siswa, unggah materi, performansi). Menyalakan `npm run dev` sendiri bila belum berjalan dan memakai akun di [docs/AKUN-UJI.md](docs/AKUN-UJI.md). Hasil terakhir: [docs/test-report.md](docs/test-report.md). |
| `npm run seed` | Mengisi data dummy |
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

## Aturan bisnis yang perlu dikonfirmasi saat UAT
- **R-02** tugas terlambat: bisa diatur guru per tugas (diterima berlabel "Terlambat" atau ditolak).
- **R-05** kuis: durasi diatur guru, sekali kerja, otomatis terkirim saat waktu habis.
- **Rekap nilai (R-24)**: rata-rata biasa semua tugas dan kuis, tanpa bobot, tanpa nilai akhir, dan tanpa KKM. Tugas lewat tenggat tanpa pengumpulan dan kuis tertutup tanpa dikerjakan dihitung 0. Rekap bersifat indikatif, bukan nilai rapor.

## Desain
Konsep "Buku Tulis" dengan warna dari logo sekolah: biru navy `#04296D` sebagai aksen utama, kuning sebagai stabilo penanda tenggat < 48 jam, dan merah seperti margin buku untuk status bermasalah. Font: Plus Jakarta Sans (judul) dan Lexend (isi, dirancang untuk keterbacaan). Mendukung mode gelap mengikuti pengaturan perangkat.

Logo diolah dari berkas asli dengan `python scripts/process-logo.py "Logo SMP Cendikia.png"`.
