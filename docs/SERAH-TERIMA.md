# Dokumen serah terima LMS Cendekia

Untuk: pengelola teknis sekolah dan pengembang yang melanjutkan. Rujukan: PBI T-09, TR-16, R-06.

Dokumen ini menjelaskan cara menjalankan LMS di server sendiri (VPS), membuat dan memulihkan akun
Super Admin, mencadangkan dan memulihkan data, memindahkan data dari pilot Supabase, dan mengubah
skema database.

## 1. Gambaran sistem

| Bagian | Isi |
|---|---|
| Aplikasi | Next.js 16 (React) dalam satu proses Node.js, port 3000 |
| Database | PostgreSQL 17. Semua aturan akses (RLS), trigger log, dan logika kuis/tugas ada di berkas SQL `prisma/migrations/` |
| Berkas unggahan | Folder lokal (`STORAGE_DRIVER=disk`), atau Supabase Storage selama pilot |
| Login | JWT buatan server di cookie `sesi` (7 hari). Kata sandi di-hash bcrypt di skema `private` |
| Peran database | `postgres` untuk migrasi, cadangan, dan skrip CLI. `lms_app` untuk aplikasi: bukan pemilik tabel, tanpa BYPASSRLS, dan selalu berganti ke role `authenticated` sehingga RLS berlaku |

```
Pengguna --HTTPS--> Caddy/Nginx --> app (Next.js, lms_app) --> db (PostgreSQL 17)
                                     |                          ^
                                     +-- /data/berkas            | migrate (postgres), sekali jalan
                                                                 | backup (pg_dump harian)
```

## 2. Variabel lingkungan

### Aplikasi (`.env.local` saat pengembangan, `.env` untuk Docker Compose)

| Variabel | Wajib | Keterangan |
|---|---|---|
| `DATABASE_URL` | Ya | Koneksi aplikasi. Di VPS: `postgresql://lms_app:<sandi>@db:5432/lms` |
| `MIGRATION_DATABASE_URL` | Untuk migrasi/CLI | Koneksi pemilik tabel (`postgres`). Tidak dipakai aplikasi |
| `SESSION_SECRET` | Ya | Minimal 32 karakter acak. Mengganti nilainya membuat semua pengguna harus masuk ulang |
| `STORAGE_DRIVER` | Ya | `disk` (VPS) atau `supabase` (pilot) |
| `STORAGE_DIR` | Bila `disk` | Folder berkas, bawaan `./data/berkas` (di Docker: `/data/berkas`) |
| `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Bila `supabase` | Hanya untuk penyimpanan berkas di Supabase |
| `TRUST_PROXY` | Tidak | `1` bila di belakang reverse proxy. Dipakai menghitung batas 5 kali gagal login per IP |
| `COOKIE_SECURE` | Tidak | Cookie sesi hanya lewat HTTPS di produksi. `0` hanya untuk uji tanpa HTTPS |

### Docker Compose (`.env`, contoh di `.env.docker.example`)

| Variabel | Keterangan |
|---|---|
| `POSTGRES_PASSWORD` | Kata sandi `postgres` (migrasi dan cadangan) |
| `LMS_APP_PASSWORD` | Kata sandi role aplikasi `lms_app` |
| `SESSION_SECRET` | Lihat di atas |
| `TRUST_PROXY`, `COOKIE_SECURE` | Bawaan `1` |
| `APP_PORT` | Port lokal aplikasi, bawaan 3000 (hanya di 127.0.0.1, buka lewat reverse proxy) |
| `BACKUP_KEEP` | Jumlah cadangan harian yang disimpan, bawaan 14 |

Buat `SESSION_SECRET` dengan:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## 3. Menjalankan di VPS dengan Docker Compose

Kebutuhan: VPS Linux 2 vCPU / 2 GB RAM atau lebih, Docker Engine dan Docker Compose, domain yang
mengarah ke VPS.

```bash
git clone <repositori> lms && cd lms
cp .env.docker.example .env      # lalu isi semua nilainya
docker compose up -d --build     # db -> migrate -> app, plus layanan backup
docker compose ps                # migrate harus "exited (0)", app dan db "running"
```

Urutan yang terjadi:
1. `db`: PostgreSQL 17. Saat volume masih kosong, `docker/initdb/01-roles.sh` membuat role `anon`,
   `authenticated`, `service_role`, dan role login `lms_app`.
2. `migrate`: menjalankan `prisma migrate deploy` (semua berkas di `prisma/migrations/`), lalu berhenti.
3. `app`: Next.js mode standalone, berkas di volume `berkas`.
4. `backup`: cadangan harian ke folder `./backups` di VPS.

Pasang reverse proxy HTTPS di depan port 3000. Contoh `Caddyfile`:
```
lms.sekolah.sch.id {
  reverse_proxy 127.0.0.1:3000
  request_body {
    max_size 12MB
  }
}
```

Lalu buat Super Admin pertama (bagian 4) dan login.

**Memperbarui aplikasi:** `git pull && docker compose up -d --build`. Migrasi baru dipasang otomatis
oleh layanan `migrate` sebelum aplikasi menyala.

**Tanpa Docker:** pasang PostgreSQL 17 dan Node.js 22, jalankan SQL di `docker/initdb/01-roles.sh`
sekali, lalu `npm ci && npm run db:migrate && npm run build && node .next/standalone/server.js`
(salin `.next/static` dan `public` ke `.next/standalone/` seperti di `Dockerfile`).

## 4. Super Admin

Super Admin hanya satu dan tidak bisa dibuat dari aplikasi (R-06). Super Admin dipegang bersama
Kepala Sekolah, pemilik yayasan, dan pengembang.

```bash
# Membuat Super Admin pertama (gagal bila sudah ada)
docker compose run --rm migrate npm run super-admin -- buat --username kepsek --nama "Nama Kepala Sekolah"

# Kata sandi Super Admin lupa: buat yang baru, semua sesi lama dikeluarkan
docker compose run --rm migrate npm run super-admin -- reset
```

Tanpa Docker: `npm run super-admin -- buat ...` atau `npm run super-admin -- reset`. Kata sandi
acak hanya tampil sekali di terminal. Ganti setelah login. Keduanya tercatat di log aktivitas
tanpa kata sandi.

Akun Admin dibuat, direset, dan dinonaktifkan oleh Super Admin dari menu **Akun Admin**. Akun guru
dan siswa dikelola Admin dari menu **Pengguna**.

## 5. Cadangan dan pemulihan

### Cadangan otomatis (Docker)
Layanan `backup` membuat dua berkas sekali sehari di `./backups`:
- `lms-db-<waktu>.dump`: database lengkap (pg_dump format custom)
- `lms-berkas-<waktu>.tar.gz`: semua berkas unggahan

Hanya `BACKUP_KEEP` cadangan terbaru yang disimpan. **Salin folder `backups` ke tempat lain secara
berkala** (Google Drive sekolah, disk eksternal), karena cadangan di VPS yang sama ikut hilang bila
VPS rusak.

### Cadangan manual
```bash
npm run backup        # memakai MIGRATION_DATABASE_URL, STORAGE_DRIVER, STORAGE_DIR, BACKUP_DIR, BACKUP_KEEP
```
Tanpa Docker, jadwalkan dengan cron, misalnya setiap hari pukul 01.00 WIB:
```
0 18 * * * cd /srv/lms && npm run backup >> /var/log/lms-backup.log 2>&1
```

### Pemulihan
1. Hentikan aplikasi: `docker compose stop app`.
2. Jalankan pemulihan. Tanpa `--ya`, skrip hanya menampilkan apa yang akan dilakukan:
   ```bash
   npm run restore -- backups/lms-db-<waktu>.dump --berkas backups/lms-berkas-<waktu>.tar.gz --ya
   ```
   Database dipulihkan dalam satu transaksi: bila gagal, database tidak berubah.
3. Bila cadangan lebih lama dari kode: `npm run db:migrate`.
4. Nyalakan lagi: `docker compose start app`.

Uji pemulihan ke database terpisah minimal sekali per semester agar yakin cadangan bisa dipakai.

## 6. Pindah dari pilot Supabase ke VPS

1. Siapkan VPS sampai langkah `docker compose up` (bagian 3). Database baru berisi skema terbaru dan
   belum ada akun.
2. Hentikan sementara penggunaan aplikasi pilot (umumkan jadwal ke guru dan siswa).
3. Salin data (akun dan kata sandi, data akademik, log). Database Supabase hanya dibaca:
   ```bash
   SOURCE_DATABASE_URL=<koneksi Supabase, user postgres> \
   MIGRATION_DATABASE_URL=postgresql://postgres:<sandi>@<vps>:5432/lms \
   npm run salin-data -- --ya
   ```
   Skrip menolak bila database tujuan sudah berisi data, lalu membandingkan jumlah baris setiap tabel.
4. Salin berkas dari Supabase Storage ke folder VPS. Bisa dijalankan ulang, berkas yang sudah ada dilewati:
   ```bash
   STORAGE_DIR=<folder berkas VPS> npm run salin-storage
   ```
5. Pastikan aplikasi VPS memakai `STORAGE_DRIVER=disk`, lalu login dengan akun lama. Kata sandi tetap sama.
6. Arahkan domain ke VPS. Matikan project Supabase setelah semua berjalan beberapa hari.

Perpindahan ini sudah diuji: data pilot (29 tabel, 10.247 baris) dan berkasnya tersalin ke
PostgreSQL 17 biasa, lalu login dan alur presensi/rekap berjalan di build produksi dengan role `lms_app`.

## 7. Mengubah skema database

Semua perubahan skema berupa berkas SQL di repositori (TR-01), bukan diklik di dasbor:

1. Buat folder baru `prisma/migrations/<YYYYMMDDHHMMSS>_<nama>/migration.sql` dan tulis SQL-nya.
   Sertakan RLS, grant, dan trigger yang diperlukan.
2. Uji di Postgres lokal: `npm run test:db`. Tambahkan kasus uji di `tests/db/rls.test.mjs`.
3. Pasang: `npm run db:migrate`, lalu `npm run db:pull` dan `npm run db:generate`.
4. **Jangan** memakai `prisma migrate dev` atau `prisma db push`, karena RLS, trigger, dan fungsi
   hanya ada di SQL dan akan dihapus atau dianggap berbeda.
5. Migrasi yang sudah dipasang tidak boleh diubah. Perbaikan selalu berupa migrasi baru.

Cadangkan database sebelum memasang migrasi di server produksi (`npm run backup`).

## 8. Pemeriksaan rutin

| Kapan | Apa |
|---|---|
| Harian (otomatis) | Cadangan database dan berkas |
| Mingguan | Lihat `docker compose ps` dan `docker compose logs --tail 100 app`. Salin `backups` ke luar VPS |
| Awal semester | Admin: buat semester, salin kelas dan pengampu, kenaikan kelas, nonaktifkan siswa lulus |
| Per semester | Uji pemulihan cadangan ke database terpisah. Perbarui VPS (`apt upgrade`) dan aplikasi |
| Bila ada kebocoran | Ganti `SESSION_SECRET` (semua sesi keluar), ganti kata sandi database, reset Super Admin |

## 9. Uji otomatis

| Perintah | Isi |
|---|---|
| `npm run test:db` | Semua migrasi di PostgreSQL dalam memori (PGlite), lalu ratusan kasus RLS dan aturan bisnis per peran |
| `npm run test:unit` | Aturan impor CSV dan username otomatis |
| `npm run lint`, `npm run typecheck`, `npm run build` | Pemeriksaan kode dan build produksi |
