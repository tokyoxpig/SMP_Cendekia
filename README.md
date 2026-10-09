# LMS Cendekia

Learning Management System untuk SMP Islam Cendekia Darussalam Aceh. Proyek Capstone (PRD v1.1).

| Lapisan | Teknologi |
|---|---|
| Frontend | React.js (komponen UI) |
| Backend/Server | Next.js 16: Server Actions, Route Handlers, Proxy |
| Database | PostgreSQL di Supabase, Row Level Security, Storage |

Empat peran: **Admin Sekolah**, **Guru**, **Siswa**, dan **Orang Tua/Wali** (hanya-baca).

## Menjalankan pertama kali

### 1. Buat project Supabase (gratis)
1. Daftar di [supabase.com](https://supabase.com), lalu buat project baru. Region terdekat: Singapore.
2. Di **Authentication > Sign In / Providers**, matikan **Allow new users to sign up**. Akun hanya dibuat oleh admin (R-01).
3. Di **Project Settings > API Keys**, salin *Project URL*, *Publishable key*, dan *Secret key*.

### 2. Isi variabel lingkungan
```bash
cp .env.example .env.local
# lalu isi NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY
```

### 3. Buat tabel, aturan akses, dan storage
Pilih salah satu:
- **SQL Editor** (paling mudah): jalankan `npm run db:bundle`, buka `supabase/.bundle.sql`, salin semua isinya ke **SQL Editor** di dashboard Supabase, lalu klik **Run**.
- **Supabase CLI**: `npx supabase link --project-ref <ref>` lalu `npx supabase db push`.

### 4. Isi data dummy dan jalankan
```bash
npm install
npm run seed      # membuat semester, kelas, mapel, akun dummy, tugas, kuis, presensi
npm run dev       # buka http://localhost:3000
```

Semua akun dummy memakai kata sandi `cendekia2026`:

| Peran | Username |
|---|---|
| Admin | `admin` |
| Guru | `hendra.saputra` (IPA), `rahmi.fitria` (MTK, B. Arab), `fauzan.akbar` (B. Indonesia, PKN) |
| Siswa | `rizki.maulana`, `cut.aisyah`, ... (VIII-A), `syahrul.ramadhan`, ... (VIII-B) |
| Orang tua | `ayah.rizki`, `ibu.aisyah`, `ibu.nurul` (punya 2 anak), `wali.syahrul` |

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run lint` / `npm run typecheck` | Pemeriksaan kode |
| `npm run test:db` | Menjalankan semua migrasi di Postgres lokal (PGlite) lalu menguji RLS dan aturan bisnis per peran. Tidak butuh Supabase. |
| `npm run seed` | Mengisi data dummy ke Supabase |
| `npm run db:bundle` | Menggabungkan migrasi menjadi satu berkas SQL |

## Struktur

```
supabase/migrations/   skema, RLS, logika kuis/tugas, log audit, storage
supabase/tests/        uji RLS per peran (bahan Black Box Testing)
src/proxy.ts           cek sesi & peran sebelum halaman dirender (TR-02)
src/lib/auth/dal.ts    requireRole(): dipanggil di setiap halaman dan aksi
src/app/admin|guru|siswa|ortu/   halaman per peran
src/app/*/actions.ts   Server Actions (semua perubahan data)
src/components/        komponen UI bersama
scripts/               seed data dummy, olah logo, gabung SQL
```

## Keamanan berlapis
1. **Proxy**: pengguna yang belum login dialihkan ke `/masuk`, dan tidak bisa membuka area peran lain.
2. **requireRole()**: setiap halaman dan Server Action memeriksa ulang peran di server.
3. **Row Level Security**: database sendiri menolak akses yang tidak sesuai (R-08, R-09, R-12), meski kode aplikasi keliru.
4. **Trigger**: nilai tidak bisa diubah siswa, jawaban terkunci setelah dinilai (R-04), tenggat dijaga (R-02).
5. **Log audit**: setiap perubahan data master, nilai, dan presensi tercatat (TR-04).

## Aturan bisnis yang perlu dikonfirmasi saat UAT
- **R-02** tugas terlambat: bisa diatur guru per tugas (diterima berlabel "Terlambat" atau ditolak).
- **R-05** kuis: durasi diatur guru, sekali kerja, otomatis terkirim saat waktu habis.
- **Rekap nilai**: tugas lewat tenggat tanpa pengumpulan dan kuis tertutup tanpa dikerjakan dihitung 0. Bobot tugas/kuis diatur admin per kelas-mapel (bawaan 50/50).

## Desain
Konsep "Buku Tulis" dengan warna dari logo sekolah: biru navy `#04296D` sebagai aksen utama, kuning sebagai stabilo penanda tenggat < 48 jam, dan merah seperti margin buku untuk status bermasalah. Font: Plus Jakarta Sans (judul) dan Lexend (isi, dirancang untuk keterbacaan). Mendukung mode gelap mengikuti pengaturan perangkat.

Logo diolah dari berkas asli dengan `python scripts/process-logo.py "Logo SMP Cendikia.png"`.
