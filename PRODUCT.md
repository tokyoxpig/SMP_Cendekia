# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Warga sekolah (pengguna akun):** Siswa SMP, Guru (sebagian juga wali kelas dan/atau ustadz tahfiz), Admin Sekolah, dan satu akun Super Admin. Akun dibuat oleh admin; tidak ada pendaftaran mandiri.
- **Orang tua/wali:** bukan pengguna sistem. Mereka menerima ringkasan laporan perkembangan siswa dalam bentuk PDF dari wali kelas atau Admin.
- **Publik dan calon siswa beserta orang tuanya:** pengunjung halaman awal (`/`) yang belum login. Mereka ingin tahu sekolah ini dan bagaimana kegiatan belajar dikelola. (Dikonfirmasi user, 6 Nov 2026.)

## Product Purpose

LMS Cendekia adalah Learning Management System berbasis web untuk SMP Islam Cendekia Darussalam, Aceh. Satu platform untuk data siswa, guru, kelas, mata pelajaran, materi, tugas, kuis, presensi, nilai, dan pencatatan hafalan tahfiz, dengan hak akses per peran, serta ringkasan laporan perkembangan siswa dalam PDF untuk orang tua/wali. Spesifikasi resmi: PRD v1.3 (18 Okt 2026).

## Positioning

LMS ini dibuat khusus untuk satu sekolah Islam: akademik dan hafalan Al-Qur'an (tahfiz) dicatat di sistem yang sama, dan perkembangan anak sampai ke orang tua dalam laporan PDF walaupun orang tua tidak punya akun.

## Operating Context

- Siswa banyak mengakses dari HP; guru dan admin dari laptop/HP.
- Pilot berjalan di Supabase (region eu-north-1, halaman terasa lambat); dirancang untuk pindah ke VPS.
- Proyek Capstone S1 Sistem Informasi Telkom University; presentasi akhir 4 Des 2026.

## Capabilities and Constraints

- Peran: Super Admin, Admin Sekolah, Guru (wali kelas, ustadz tahfiz), Siswa.
- Fitur (PRD v1.3): materi, tugas (berkas/tautan/teks, revisi, terlambat), kuis (timer server, impor soal dari berkas), presensi oleh guru, rekap nilai tanpa bobot, hafalan tahfiz (114 surah, predikat Mumtaz/Jayyid Jiddan/Jayyid/Maqbul), ringkasan laporan PDF per siswa atau per kelas, log aktivitas, impor akun CSV dan PDF daftar akun.
- Auth JWT sendiri (cookie httpOnly). Landing `/` adalah halaman umum untuk semua pengunjung dan tidak berisi form login; tombol Masuk mengarah ke `/masuk`, lalu pengguna diarahkan ke beranda sesuai perannya (diputuskan user, 6 Nov 2026).
- Bahasa antarmuka: Bahasa Indonesia.

## Brand Commitments

- Nama: "LMS Cendekia"; sekolah: "SMP Islam Cendekia Darussalam", Aceh.
- Logo resmi di `public/brand/logo-full.png` dan `public/brand/emblem.png`; warna navy `#04296d` dan kuning dari logo.
- Pesan login: akun dibuat oleh admin; lupa kata sandi atau belum punya akun → hubungi Tata Usaha.

## Evidence on Hand

- Logo sekolah (`public/brand/`).
- Fitur nyata aplikasi dan data contoh dari seed (nama siswa, kelas VIII-A/VIII-B, mapel) boleh dipakai sebagai cuplikan tampilan, diberi label contoh.
- Situs resmi sekolah https://www.smpislamcendekiadarussalam.sch.id/ (diberikan user, 7 Nov 2026): alamat, telepon/WhatsApp, email, Instagram (akun baru @smp_islamcendekiadarussalam, dari user; tautan di situs sudah lama), YouTube, tautan PPDB, slogan "Tumbuh Bersama untuk Generasi Emas". Data ini ada di `src/lib/sekolah.ts`.
- **Tidak ada:** foto sekolah, jumlah siswa/guru (situs menampilkan 0), rincian PPDB, testimoni. Jangan dikarang; minta ke user.

## Product Principles

1. Jujur: tampilkan apa yang benar-benar bisa dilakukan aplikasi, tanpa angka atau klaim yang tidak ada datanya.
2. Orang tua tetap terlibat walau tanpa akun: laporan PDF adalah jembatan sekolah ke rumah.
3. Akademik dan tahfiz setara pentingnya.
4. Mudah di HP: target sentuh minimal 44px, teks terbaca.

## Accessibility & Inclusion

- Target sentuh minimal 44px; kontras teks memadai; mengikuti `prefers-color-scheme` (mode gelap) tanpa toggle manual.
