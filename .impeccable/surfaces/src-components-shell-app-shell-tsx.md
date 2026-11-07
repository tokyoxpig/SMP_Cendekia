---
version: 1
slug: "src-components-shell-app-shell-tsx"
primary_target: "src/components/shell/app-shell.tsx"
related_targets: ["src/app/siswa/page.tsx","src/app/guru/page.tsx","src/app/admin/page.tsx"]
---

# Aplikasi LMS (semua role): shell, komponen, halaman Siswa, Guru, Admin

Mode: Operate. Siswa dan guru mobile-first (HP Android, siang hari di kelas atau rumah); admin dan Super Admin desktop (kantor TU). Dikerjakan bertahap: fondasi + Siswa, lalu Guru, lalu Admin; user meninjau tiap tahap. Teks dan label yang dipakai tes Playwright dipertahankan.

## Direction contract

THESIS: Aplikasi disusun mengikuti kalender sekolah: tanggal hari ini (Masehi dan Hijriah) dan strip tujuh hari memimpin, dan semua isi berjangkar ke tanggal dan jam. Menolak tumpukan panel berlabel huruf kapital, kartu dan chip seragam, dan tema berbeda per role.
OWN-WORLD: Kepala navy #04296d pekat; kuning #fde930 hanya untuk hari ini, hari terpilih, dan yang mendesak; dasar putih dengan permukaan biru sangat muda; titik dan garis warna mapel sebagai seri data; satu keluarga huruf Figtree (900 untuk angka tanggal dan judul, 400/600 untuk isi) dengan angka tabular; daftar berbaris dengan kolom jam di kiri, pemisah garis rambut, tanpa label kapital.
STORY: Siswa membuka HP dan langsung tahu hari ini tanggal berapa, apa yang jatuh tempo hari ini dan minggu ini, lalu mengerjakannya; guru melihat jadwal, yang perlu dinilai, dan presensi; admin memeriksa kesehatan data semester di desktop.
FIRST VIEWPORT: (Siswa, 390 px) bilah atas navy ramping dengan lambang dan avatar; blok tanggal navy: angka tanggal sangat besar, hari dan bulan, tanggal Hijriah; strip Senin-Minggu dengan titik tenggat berwarna mapel dan hari ini kuning; di bawahnya daftar hari terpilih (jam di kiri, judul, mapel) dengan tombol aksi utama pada item pertama; navigasi bawah 4 tab berikon. Desktop: rel navy di kiri menggantikan navigasi bawah.
FORM: Kalender Sekolah, posisi 6 dari 7 di daftar; dipilih pada putaran safer; seed:4e1e94345d58c52d.
SIGNATURE: Strip minggu: tujuh hari dengan titik tenggat, hari ini kuning, ketuk hari untuk memfilter daftar di bawahnya; dipakai siswa (tenggat) dan admin (kalender semester versi desktop). Beranda guru tanpa strip dan tanpa tenggat (permintaan user, 6 Nov 2026); isi utamanya tugas yang harus dinilai.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
