# Akun uji coba LMS Cendekia

Akun di database pilot (Supabase) untuk pengembangan dan uji coba. Diperiksa langsung ke database
pada 23 Oktober 2026.

> **Jangan dipakai di server sekolah.** Semua akun dummy memakai kata sandi yang sama dan tertulis di
> repositori. Di server sungguhan, buat Super Admin baru dengan kata sandi acak (lihat bagian akhir).

Kata sandi semua akun di bawah: **`cendekia2026`**

## Super Admin dan Admin

| Peran | Username | Nama | Bisa dipakai untuk |
|---|---|---|---|
| Super Admin | `superadmin` | Kepala Sekolah | Semua menu Admin, menu Akun Admin, grafik di beranda |
| Admin | `admin` | Admin Tata Usaha | Pengguna, impor CSV, kelas, mapel, pengampu, semester, laporan, log |

## Guru

| Username | Nama | Mengampu | Wali kelas | Ustadz tahfiz |
|---|---|---|---|---|
| `hendra.saputra` | Ustad Hendra Saputra | IPA VIII-A, IPA VIII-B | VIII-A | VIII-A |
| `rahmi.fitria` | Ustazah Rahmi Fitria | MTK VIII-A, MTK VIII-B, B. Arab VIII-A, PKN VIII-E, Jawa VII-A | VIII-B | - |
| `fauzan.akbar` | Ustad Fauzan Akbar | B. Indonesia VIII-A, B. Indonesia VIII-B, PKN VIII-A, QH VII-A sampai VII-D | VIII-C, VIII-E | VIII-B |

Untuk mencoba fitur wali kelas (rekap lintas mapel, CSV semua mapel, laporan PDF), pakai
`hendra.saputra` (VIII-A) atau `rahmi.fitria` (VIII-B).

## Siswa

| Kelas | Username |
|---|---|
| VIII-A | `rizki.maulana`, `cut.aisyah`, `cut.intan`, `muhammad.iqbal`, `nurul.hidayah`, `teuku.fadhil` |
| VIII-B | `dara.salsabila`, `farhan.alfarisi`, `putri.nabila`, `syahrul.ramadhan`, `teuku.raihan`, `zahra.humaira` |

`rizki.maulana` punya data paling lengkap (tugas, kuis, presensi, dan nilai 16 minggu) dari
`npm run seed:demo`.

**Pengecualian:** akun siswa `xi.jin1` tidak memakai `cendekia2026` dan belum masuk kelas. Bila perlu,
reset kata sandinya dari menu **Pengguna** sebagai Admin.

## Catatan saat mencoba

- Salah kata sandi 5 kali untuk satu username dari satu perangkat membuat login ditunda 10 menit.
- Akun yang belum pernah mengganti kata sandi awal akan melihat banner pengingat. Banner bisa ditutup
  dan tidak memblokir.
- Bila kata sandi salah satu akun dummy terlanjur diganti, Admin bisa mereset akun guru dan siswa dari
  menu **Pengguna**, dan Super Admin bisa mereset akun Admin dari menu **Akun Admin**. Kata sandi baru
  tampil sekali.
- Untuk mengembalikan akun dummy yang hilang: `npm run seed`. Seed aman dijalankan ulang.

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
