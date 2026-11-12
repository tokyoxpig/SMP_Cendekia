# Akun uji coba LMS Cendekia

Akun di database pilot (Supabase) untuk pengembangan dan uji coba. Total 49 akun (3 Admin, 6 Guru, 40 Siswa), semester aktif **2026/2027 Ganjil**, dan semua akun memakai
kata sandi yang sama di bawah.

> **Jangan dipakai di server sekolah.** Semua akun dummy memakai kata sandi yang sama dan tertulis di
> repositori. Di server sungguhan, buat Super Admin baru dengan kata sandi acak (lihat bagian akhir).

Kata sandi semua akun di bawah: **`cendekia2026`**

## Super Admin dan Admin

| Peran | Username | Nama | Bisa dipakai untuk |
|---|---|---|---|
| Super Admin | `superadmin` | Kepala Sekolah | Semua menu Admin, menu Akun Admin, grafik di beranda |
| Admin | `admin` | Admin Tata Usaha | Pengguna, impor CSV, kelas, mapel, pengampu, semester, laporan, log |
| Admin | `admin.kurikulum` | Admin Kurikulum | Sama dengan Admin Tata Usaha (akun Admin kedua) |

## Guru

| Username | Nama | Mengampu | Wali kelas | Ustadz tahfiz |
|---|---|---|---|---|
| `hendra.saputra` | Ustad Hendra Saputra | IPA VIII-A, IPA VIII-B | VIII-A | VIII-A |
| `rahmi.fitria` | Ustazah Rahmi Fitria | MTK VIII-A, MTK VIII-B, B. Arab VIII-A | VIII-B | - |
| `fauzan.akbar` | Ustad Fauzan Akbar | B. Indonesia VIII-A, B. Indonesia VIII-B, PKN VIII-A | - | VIII-B |
| `nurhayati.ismail` | Ustazah Nurhayati Ismail | B. Inggris VIII-A, B. Inggris VIII-B | - | - |
| `marzuki.daud` | Ustad Marzuki Daud | IPS VIII-A, IPS VIII-B, PKN VIII-B | - | - |
| `mutia.rahmah` | Ustazah Mutia Rahmah | Al-Qur'an Hadits VIII-A, VIII-B, B. Arab VIII-B | - | VIII-A, VIII-B |

Untuk mencoba fitur wali kelas (rekap lintas mapel, CSV semua mapel, laporan PDF), pakai
`hendra.saputra` (VIII-A) atau `rahmi.fitria` (VIII-B). Untuk fitur tahfiz, pakai `hendra.saputra`,
`fauzan.akbar`, atau `mutia.rahmah`.

## Siswa

Setiap kelas berisi 20 siswa dan 8 mata pelajaran (IPA, MTK, B. Indonesia, B. Arab, B. Inggris,
PKN, IPS, Al-Qur'an Hadits).

| Kelas | Username |
|---|---|
| VIII-A | `rizki.maulana`, `cut.aisyah`, `teuku.fadhil`, `nurul.hidayah`, `muhammad.iqbal`, `cut.intan`, `muhammad.rafli`, `cut.sarah`, `teuku.alfarizi`, `nadia.khairunnisa`, `fachrul.razi`, `safira.ramadhani`, `aulia.rahman`, `keumala.dewi`, `ilham.syahputra`, `mutia.zahara`, `rayhan.fadilla`, `salsabila.anwar`, `ridwan.hakim`, `cut.nabila` |
| VIII-B | `syahrul.ramadhan`, `putri.nabila`, `teuku.raihan`, `zahra.humaira`, `farhan.alfarisi`, `dara.salsabila`, `ananda.pratama`, `cut.rizka`, `teuku.habibi`, `maulida.sari`, `zulfahmi.akbar`, `nurul.fajri`, `reza.maulana`, `shafa.aulia`, `iqbal.ramadhan`, `cut.zahratul`, `rafiq.hidayat`, `nur.azizah`, `fakhrul.islam`, `rahmatul.husna` |

`rizki.maulana` adalah siswa dengan data paling lengkap (nilai tinggi, hampir tidak pernah absen).
Siswa dengan pola berbeda untuk dicoba: `reza.maulana` dan `teuku.habibi` (banyak tugas belum
dikumpulkan), `ilham.syahputra` (tugas terlewat dan nilai rendah), `keumala.dewi` (sering sakit dan izin).
Data wali siswa `nurul.hidayah`, `iqbal.ramadhan`, dan `cut.nabila` sengaja tanpa nomor WhatsApp untuk
mencoba tombol WhatsApp yang nonaktif.

## Data satu semester

Akun dan datanya dibuat oleh `npm run seed:semester` (lihat di bawah). Semester aktif **2026/2027 Ganjil**
berlangsung 20 minggu mulai Senin 3 Agustus 2026. Data mengikuti kalender hari itu:

- Minggu 1 sampai hari ini: pertemuan dan presensi (ada sakit beberapa hari berturut-turut, izin, dan alpa),
  materi, tugas yang sudah dinilai guru, Kuis 1 dan UTS lengkap dengan nilai.
- Yang sedang berjalan: tugas dengan tenggat beberapa hari lagi (sebagian siswa sudah mengumpulkan), kuis
  yang sedang dibuka, dan esai kuis yang menunggu penilaian guru.
- Ke depan: minggu berikutnya sudah disiapkan, Kuis 3 dan UAS berstatus draf tanpa soal.
- Tahfiz: setoran dan murajaah Juz 30 per siswa dengan kecepatan berbeda-beda, plus catatan wali kelas dan
  data wali untuk setiap siswa.
- Log perubahan di menu Admin terisi sesuai kejadian (pembuatan akun, tugas, presensi, penilaian).

## Mengisi atau mereset data

```bash
npm run seed:semester                 # hanya menampilkan rencana, tidak mengubah apa pun
npm run seed:semester -- --jalankan   # menghapus SEMUA data lama lalu mengisi data semester
```

Perintah kedua **menghapus semua akun dan data** (termasuk berkas di Storage) lalu membuat ulang. Isinya
berjalan dalam satu transaksi, jadi bila gagal data lama tidak berubah, dan snapshot data lama disimpan di
`backups/` (tidak ikut Git). Opsi: `--mulai=YYYY-MM-DD` (Senin minggu pertama), `--tanpa-berkas`,
`--tanpa-cadangan`. Jangan dijalankan ke database sekolah yang sudah berisi data sungguhan.

## Catatan saat mencoba

- Salah kata sandi 5 kali untuk satu username dari satu perangkat membuat login ditunda 10 menit.
- Akun dummy dianggap sudah mengganti kata sandi awal, jadi banner pengingat tidak muncul.
- Bila kata sandi salah satu akun dummy terlanjur diganti, Admin bisa mereset akun guru dan siswa dari
  menu **Pengguna**, dan Super Admin bisa mereset akun Admin dari menu **Akun Admin**. Kata sandi baru
  tampil sekali. Untuk mengembalikan semuanya ke `cendekia2026`, jalankan ulang
  `npm run seed:semester -- --jalankan`.

## Bila Super Admin lupa kata sandi

Super Admin hanya bisa dipulihkan dari server, bukan dari aplikasi:

```bash
npm run super-admin -- reset
```

Perintah ini membuat kata sandi acak baru, menampilkannya sekali di terminal, dan mengeluarkan semua
sesi Super Admin yang sedang berjalan.

Di server sekolah yang masih kosong, buat Super Admin pertama dengan:

```bash
npm run super-admin -- buat --username kepsek --nama "Nama Kepala Sekolah"
```

Panduan lengkap ada di [SERAH-TERIMA.md](SERAH-TERIMA.md) bagian 4.
