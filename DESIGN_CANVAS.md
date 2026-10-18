# DESIGN CANVAS — LMS SMP Cendekia Darussalam (PRD v1.3)

Dokumen ini adalah acuan desain antarmuka untuk tim. Tujuannya: tim bisa buat desain di Figma atau langsung kode komponen, lalu backend baru diimplementasi, dan terakhir dipolish UI. Dokumentasi ini direvisi agar sesuai **PRD Versi 1.3** dan keputusan arsitektur terbaru (JWT sendiri, bukan Supabase Auth).

---

## 1. Status & Tujuan

| Item | Keterangan |
|------|------------|
| Versi PRD | 1.3 (18 Oktober 2026) |
| Target pengguna | Admin Sekolah, Guru, Siswa, Super Admin (1 akun bersama) |
| Orang tua/wali | **Bukan pengguna sistem**. Terima laporan PDF saja |
| Tahap | Pilot di Supabase, dirancang untuk dipindah ke VPS |
| Auth | JWT sendiri (cookie httpOnly), bukan Supabase Auth |
| Storage | Di-abstraksi (pilot Supabase Storage, nanti disk/MinIO di VPS) |

---

## 2. Design System

### Warna (berdasarkan logo sekolah)
| Token | Nilai | Penggunaan |
|-------|-------|------------|
| `--color-primary` | `#04296D` (biru navy) | Header, tombol utama, link aktif, border fokus |
| `--color-accent` | `#F5C518` (kuning stabilo) | Badge tenggat < 48 jam, notifikasi penting |
| `--color-danger` | `#C0392B` (merah margin buku) | Status error, overdue, hapus, peringatan |
| `--color-success` | `#1E8449` | Sukses, status Hadir, lulus |
| `--color-bg` | `#FFFFFF` / `#0B1220` (dark) | Latar halaman |
| `--color-surface` | `#F7F9FC` / `#161E30` | Kartu, elevasi rendah |
| `--color-text-primary` | `#1A1A1A` / `#EEEEEE` | Teks utama |
| `--color-text-secondary` | `#6B7280` / `#9CA3AF` | Keterangan, caption |
| `--color-border` | `#E5E7EB` / `#2A344A` | Garis pemisah, input border |

### Tipografi
- **Judul:** Plus Jakarta Sans (semibold, 600–800)
- **Isi / antarmuka:** Lexend (400, 500) — dirancang untuk keterbacaan layar
- **Monospace (NISN, username, kode):** JetBrains Mono atau Source Code Pro

### Skala ukuran (rem)
- Text: `0.875` (14px), `1` (16px), `1.125` (18px), `1.5` (24px)
- Spasi: `0.5`, `1`, `1.5`, `2`, `3`, `4` rem
- Border radius: `0.5rem` (8px) kartu, `0.375rem` (6px) tombol/input
- Target sentuh: minimal `44px` (tombol presensi, soal kuis HP)
- Bayangan: `0 1px 3px rgba(0,0,0,0.1)` (light), `0 4px 6px rgba(0,0,0,0.4)` (dark)

### Dark Mode
- Mengikuti `prefers-color-scheme` perangkat. Tidak ada toggle manual di v1.3.

---

## 3. App Shell & Navigasi

Struktur sesuai repo: `/admin`, `/guru`, `/siswa` dengan `layout.tsx` masing-masing. Semua di bawah root layout yang sudah ada (`src/app/layout.tsx`).

### Komponen Shell
- **TopBar:** Logo sekolah (kiri), search (tengah), profil user + logout (kanan)
- **SideNav (Admin & Guru):** Daftar menu per peran, kolapsibel di HP
- **BottomNav (Siswa di HP):** Beranda, Mapel Saya, Tugas, Nilai, Profil
- **Breadcrumbs:** Untuk nested route (mis. admin > kelas > VII-A > Matematika)
- **Flash/Toast:** Notifikasi sukses/error setelah Server Action

### Menu per Peran

**Super Admin:** Dashboard, Kelola Admin, Log Aktivitas, Pengaturan Sistem  
**Admin Sekolah:** Dashboard, Data Master (siswa, guru, mapel, kelas, wali), Tahun Ajaran & Semester, Penugasan Guru, Import CSV, PDF Daftar Akun, Log Aktivitas  
**Guru:** Dashboard, Mapel Saya, Materi, Tugas, Kuis, Presensi, Nilai, Hafalan (ustadz), Ringkasan Laporan, Profil  
**Siswa:** Beranda, Mapel Saya, Materi, Tugas, Kuis, Presensi, Nilai, Profil  

---

## 4. Peta Halaman (Page Map)

### Halaman Umum
- `/masuk` — Login (username + password, pesan generik)
- `/keluar` — Logout

### Admin Sekolah (`/admin/*`)
| Halaman | Isi Utama |
|---------|-----------|
| `/admin` | Dashboard: peringatan data (mapel tanpa guru, kelas tanpa wali, siswa tanpa kelas/WA), jumlah akun per peran, 10 aktivitas terakhir |
| `/admin/data-master` | Kelola siswa, guru, mata pelajaran, data wali (nama + WA) |
| `/admin/akun/baru` | Form input manual satu akun |
| `/admin/akun/impor` | Upload CSV, preview per baris, tombol konfirmasi |
| `/admin/akun/pdf` | Unduh PDF daftar akun (username + password) |
| `/admin/tahun-ajaran` | Kelola tahun ajaran, semester aktif |
| `/admin/kelas` | Daftar kelas, wali kelas, tingkat |
| `/admin/kelas/[id]` | Detail kelas: daftar siswa, wali kelas, daftar mapel di kelas itu |
| `/admin/penugasan` | Tetapkan guru per ruang mapel, salin dari semester sebelumnya, kenaikan kelas |
| `/admin/log-aktivitas` | Tabel log dengan filter tanggal, pelaku, aksi, entitas (baca saja) |

### Guru (`/guru/*`)
| Halaman | Isi Utama |
|---------|-----------|
| `/guru` | Dashboard: tugas/esai belum dinilai, tenggat 7 hari, presensi terakhir diisi, kuis berlangsung, daftar mapel yang diampu, kartu wali kelas (jika wali), kartu tahfiz (jika ustadz) |
| `/guru/kelas` | Daftar kelas yang diampu / diwali |
| `/guru/kelas/[taId]/[mapelId]` | Detail ruang mapel: materi, tugas, kuis, presensi, nilai, daftar siswa |
| `/guru/materi` | Buat/ubah/hapus materi per topik |
| `/guru/tugas` | Buat tugas (tenggat, jenis pengumpulan, batas file, allow_late, score_visible) |
| `/guru/tugas/[id]` | Detail tugas: daftar pengumpulan, nilai, komentar, revisi |
| `/guru/kuis` | Buat kuis (PG + esai, jadwal buka/tutup, durasi, poin) |
| `/guru/kuis/[id]` | Detail kuis: daftar pengerjaan, nilai, nilai esai |
| `/guru/presensi` | Input presensi per pertemuan (satu daftar semua siswa) |
| `/guru/nilai` | Rekap nilai per siswa per mapel, ekspor CSV |
| `/guru/laporan` | Buat ringkasan laporan PDF (satu siswa atau satu kelas, ZIP) |
| `/guru/akun` | Ganti password sendiri |

### Siswa (`/siswa/*`)
| Halaman | Isi Utama |
|---------|-----------|
| `/siswa` | Dashboard: tenggat 7 hari, mapel saya, tugas belum dikumpulkan, kuis yang dibuka |
| `/siswa/materi` | Daftar materi per mapel yang diikuti |
| `/siswa/materi/[id]` | Detail materi (buka file atau tautan) |
| `/siswa/tugas` | Daftar tugas per mapel dengan status dan tenggat |
| `/siswa/tugas/[id]` | Halaman pengumpulan: upload file / tautan / teks, tombol kumpul (hilang setelah tenggat jika tidak allow_late) |
| `/siswa/kuis/[id]` | Halaman kuis: satu soal per layar, timer server, autosave, jawaban |
| `/siswa/kuis/[id]/kerjakan` | (jika perlu) Halaman pengerjaan kuis terpisah |
| `/siswa/kuis/[id]/pembahasan` | Pembahasan kuis setelah selesai |
| `/siswa/presensi` | Rekap kehadirannya (Hadir, Sakit, Izin, Alpa, persentase) |
| `/siswa/nilai` | Nilai yang hanya ditampilkan guru (score_visible) |
| `/siswa/akun` | Ganti password sendiri |

---

## 5. Komponen UI

### Atoms (dasar)
- `Button` (primary, secondary, ghost, danger)
- `Input`, `Textarea`, `Select`, `Checkbox`, `Radio`
- `Badge` (status chip: Hadir/Sakit/Izin/Alpa, Terlambat, Dinilai, Menunggu)
- `Avatar`, `Separator`
- `Toast`, `Dialog`, `ConfirmDialog`

### Molecules (gabungan)
- `CourseCard` — kartu mata pelajaran (nama, guru, warna, progres)
- `StatCard` — kartu angka di dashboard
- `UploadForm` — upload file dengan validasi ukuran dan tipe (preview error)
- `QuizRunner` — satu soal per layar, timer server, tombol lanjutan
- `AttendanceGrid` — daftar siswa dengan tombol status besar (44px+)
- `GradeTable` — rekap nilai (tabel di desktop, kartu bertumpuk di HP)

### Organisms (halaman besar)
- `AppShell` — layout per peran
- `DataTable` — tabel admin dengan filter dan aksi baris
- `PDFReportPreview` — pratinjau ringkasan laporan sebelum unduh ZIP

---

## 6. Alur UX Kunci

### Login
1. Buka `/masuk`, ketik username + password
2. Server verifikasi hash, terbitkan JWT cookie httpOnly, set session variable RLS
3. Redirect ke dashboard sesuai role
4. Jika gagal: pesan generik "Username atau kata sandi salah"

### Admin Buat Akun via CSV
1. Unduh template CSV (UTF-8, kolom: nama, NISN, kelas, nama wali, no WA wali)
2. Upload → validasi per baris (NISN duplikat, kelas tidak ada, format WA salah)
3. Tampilkan preview + baris error
4. Admin konfirmasi → sistem buat akun, profil, data siswa, enrollment
5. Sistem generate PDF daftar akun (username + password, sekali tampil)
6. Admin unduh PDF; password tidak bisa dilihat lagi

### Guru Buat Tugas
1. Pilih ruang mapel, judul, instruksi
2. Set tanggal buka, tenggat, jenis pengumpulan (berkas/tautan/teks), batas jumlah & ukuran file, allow_late, score_visible
3. Simpan → tugas muncul di dashboard siswa

### Siswa Kumpulkan Tugas
1. Buka tugas, lihat status dan sisa waktu
2. Pilih jenis pengumpulan, upload file (maksimal 10 MB) atau masukkan tautan/teks
3. Klik kumpul → muncul di daftar guru, berlabel Terlambat jika melewati tenggat (dan allow_late = true)

### Guru Buat Kuis
1. Buat kuis: jadwal buka, jadwal tutup, durasi, poin per soal, acak soal/opsinya
2. Buat soal PG (2-5 opsi, satu benar) atau esai
3. Siswa mulai kuis → timer server, autosave jawaban
4. Setelah tutup atau waktu habis → otomatis selesai; PG dinilai otomatis, esai dinilai guru

### Guru Input Presensi
1. Pilih mata pelajaran dan pertemuan (hari ini atau sebelumnya)
2. Daftar semua siswa, status awal Hadir
3. Ubah yang Sakit/Izin/Alpa, klik Simpan
4. Siswa melihat rekap; wali kelas lihat lintas mapel

### Wali Kelas Buat Laporan PDF
1. Pilih periode ("minggu ini" atau rentang tanggal)
2. Pilih cakupan: satu siswa atau semua siswa di kelas
3. Pilih seksi: presensi, tugas & kuis, hafalan, catatan wali kelas
4. Sistem generate PDF per siswa (atau ZIP untuk semua)
5. Tombol wa.me opsional buka chat WhatsApp wali (pengiriman manual)

---

## 7. Aturan Responsif

| Elemen | HP (≥360px) | Tablet | Desktop |
|--------|-------------|--------|---------|
| Navigasi | BottomNav + SideNav kolapsibel | SideNav | SideNav penuh |
| Tabel (nilai, rekap, log) | Kartu bertumpuk per baris | Tabel + scroll horizontal dalam kontainer | Tabel penuh |
| Kuis | Satu soal per layar, tombol besar | Satu soal atau dua kolom | Bisa beberapa soal |
| Upload | Kompres foto di klien sebelum upload | Sama | Sama |
| Dashboard | Satu kolom, tenggat di atas | Dua kolom | Grid 3-4 kolom |
| Target sentuh | Minimal 44px | Minimal 44px | Cursor biasa |

Browser uji: Chrome Android, Safari iOS, Chrome desktop.

---

## 8. Stack Frontend (Rekomendasi)

- **Framework:** Next.js 16 App Router + React 19 (sudah ada di repo)
- **Styling:** Tailwind CSS (sudah ada)
- **Komponen UI:** shadcn/ui (komponen kopel, tidak ada runtime berat)
- **Icons:** lucide-react
- **Formulir:** react-hook-form + zod (zod sudah ada di package.json)
- **Tanggal:** date-fns atau dayjs
- **HTTP:** fetch bawaannya atau axios
- **State:** React Context / useState (belum perlu Redux)
- **PDF (opsional client-side):** @react-pdf/renderer (kalau mau cetak di browser, tapi PRD bilang PDF dihasilkan server)

### Library yang perlu diinstall (jika tim setuju)
```bash
npm install lucide-react react-hook-form date-fns clsx tailwind-merge
```
Atau gunakan shadcn/ui via CLI. Karena masih pilot, tim bisa memulai dengan komponen sederhana dulu.

---

## 9. Handoff ke Backend (apa yang frontend butuh)

1. **Auth:** endpoint login (POST), verifikasi JWT, cookie httpOnly, logout
2. **RBAC:** setiap route peran dicek server; RLS di database
3. **Server Actions:** semua perubahan data (buat akun, import CSV, nilai, presensi, kuis) lewat route handler / Server Action
4. **Storage:** interface `put/get/delete` (pilot Supabase Storage, nanti VPS/MinIO)
5. **PDF:** endpoint generate ringkasan laporan (server-side)
6. **Audit log:** endpoint baca log (hanya Admin/Super Admin)
7. **WebSocket (opsional):** tidak diperlukan v1.3; polling cukup

---

## 10. Catatan dari Repo Temen (apa yang di-reuse)

Repo temen (`tokyoxpig/SMP_Cendekia`) sudah cukup solid:
- Sudah ada Next.js 16, Tailwind, Supabase, RLS, audit log, quiz runner, gradebook
- Sudah ada folder `src/components/ui`, `components/quiz`, `components/student`, `components/shell`
- Sudah ada migrasi SQL dan `rls.test.mjs` (PGlite)
- **Perlu disesuaikan:** role `super_admin`, hapus `ortu`/`parent_students`, tambah kolom `tasks` (`opens_at`, `max_files`, `max_file_size_mb`, `score_visible`), tabel `submission_items`, tabel `tahfiz_*`, update RLS policies.

---

## 11. Langkah Selanjutnya (untuk tim)

1. Buat file desain di Figma berdasarkan Page Map di atas (atau gunakan komponen shadcn/ui sebagai dasar langsung di kode).
2. Setujui design system (warna, tipografi, dark mode) dengan semua anggota tim.
3. Tentukan halaman mana yang dikerjakan dulu (saran: Login → Dashboard Guru/Siswa → Buat Tugas → Pengumpulan → Kuis → Presensi → Nilai → Laporan PDF).
4. Setelah desain siap, baru implementasi backend dan polish UI.

---

*Catatan: File ini adalah acuan desain, bukan kode produksi. Simpan di root project agar tim mudah menemukannya.*