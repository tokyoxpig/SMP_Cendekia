---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: []
---

# Landing page `/` (pengunjung belum login)

Mode: Persuade. Audiens: publik, calon siswa dan orang tuanya; warga sekolah memakai form Masuk di halaman ini. Landing umum untuk semua pengunjung, tanpa form login; tombol Masuk ke /masuk lalu beranda sesuai peran. Konten: fitur PRD v1.3, logo dan nama sekolah, cuplikan UI dengan data contoh berlabel, kontak sekolah (data belum diberikan user; field kosong disembunyikan).

## Direction contract

THESIS: Halaman awal memakai dunia yang sama dengan aplikasi ("Kalender Sekolah"): kepala navy bermotif bintang khatam, sapuan stabilo kuning, dan warna-motif mapel dari sampul kartu mapel. Menolak hero generik judul + tombol + deretan kartu fitur yang sama besar. (Diperbarui 7 Nov 2026 atas permintaan user; dunia binder lama ditinggalkan.)
OWN-WORLD: Figtree; navy #04296d, kuning stabilo #fde930, latar kertas #f3f6fb; tiap fitur punya warna --mapel-* dan motif Motif (segitiga/lingkaran/garis/kotak) seperti sampul kartu mapel.
STORY: Pengunjung paham ini LMS resmi SMP Islam Cendekia Darussalam; percaya akademik, tahfiz, dan laporan ke orang tua tercatat di satu tempat; warga sekolah langsung Masuk, calon siswa menelusuri fitur lalu menghubungi sekolah.
FIRST VIEWPORT: Kepala navy menempel (logo, menu bagian di desktop / chip bagian di HP, tombol Masuk kuning). Sampul navy bermotif: logo resmi, judul besar dengan "satu tempat" distabilo, tombol Masuk ke LMS dan Lihat isinya. Desktop: panel putih "Yang ada di LMS Cendekia" di kanan.
FORM: HP = satu kolom, cuplikan duduk di pita warna mapel selebar layar, tabel nilai menjadi daftar. Desktop = dua kolom bergantian kiri-kanan, cuplikan di panel warna bermotif berujung bulat.
SIGNATURE: Menu bagian mengikuti gulir: garis kuning di bawah menu aktif (desktop, sama dengan navigasi aplikasi), chip putih yang ikut bergeser ke tengah (HP).
