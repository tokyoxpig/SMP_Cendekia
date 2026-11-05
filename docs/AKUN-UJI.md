# Akun uji coba LMS Cendekia

Akun di database pilot (Supabase) untuk pengembangan dan uji coba. Diperiksa langsung ke database
pada 5 November 2026: 17 akun aktif, semester aktif **2026/2027 Ganjil**, dan semua akun memakai kata
sandi di bawah.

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
| `rahmi.fitria` | Ustazah Rahmi Fitria | MTK VIII-A, MTK VIII-B, B. Arab VIII-A | VIII-B | - |
| `fauzan.akbar` | Ustad Fauzan Akbar | B. Indonesia VIII-A, B. Indonesia VIII-B, PKN VIII-A | - | VIII-B |

Untuk mencoba fitur wali kelas (rekap lintas mapel, CSV semua mapel, laporan PDF), pakai
`hendra.saputra` (VIII-A) atau `rahmi.fitria` (VIII-B).

## Siswa

| Kelas | Username |
|---|---|
| VIII-A | `rizki.maulana`, `cut.aisyah`, `cut.intan`, `muhammad.iqbal`, `nurul.hidayah`, `teuku.fadhil` |
| VIII-B | `dara.salsabila`, `farhan.alfarisi`, `putri.nabila`, `syahrul.ramadhan`, `teuku.raihan`, `zahra.humaira` |

Semester aktif hanya punya dua kelas (VIII-A dan VIII-B). Data contoh masih sedikit: tiap siswa punya
3 catatan presensi dan 0-2 pengumpulan tugas, belum ada percobaan kuis. Untuk data demo lengkap
(tugas, kuis, presensi, dan nilai 16 minggu) jalankan `npm run seed:demo`; setelah itu `rizki.maulana`
menjadi akun dengan data paling lengkap.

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
