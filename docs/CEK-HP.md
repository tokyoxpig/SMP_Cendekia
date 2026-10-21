# Daftar cek tampilan HP (T-08)

Acuan: TR-14 dan PBI T-08. Aplikasi harus nyaman dipakai di lebar 360 px, target sentuh sekitar
44 px, tabel lebar berubah menjadi kartu di HP, dan foto dikompres di HP sebelum diunggah.

## Yang sudah diterapkan

| Bagian | Di HP (di bawah 768 px) |
|---|---|
| Buku nilai guru | Kartu per siswa: rata-rata tugas, kuis, rata-rata, kehadiran; nilai tiap item bisa dibuka |
| Rekap presensi guru | Kartu per siswa: H/S/I/A dan persentase |
| Rekap nilai dan presensi wali kelas | Kartu per siswa berisi semua mapel |
| Daftar peserta kelas | Daftar, bukan tabel |
| Pratinjau impor CSV | Kartu per baris beserta alasan bila bermasalah |
| Daftar akun baru (kata sandi awal) | Kartu per akun |
| Daftar pengguna, log, hafalan | Sudah berupa daftar/kartu |
| Tombol kecil, chip saringan, tautan Kembali, breadcrumb, menu minggu | Tinggi 44 px di HP, ukuran semula di desktop |
| Bar Simpan presensi | Menempel di bawah layar saat daftar siswa digulir |
| Unggah foto tugas | Foto dikecilkan di browser sebelum dikirim (`src/lib/image-compress.ts`) |
| Kuis | Satu soal per layar di HP |

## Pemeriksaan otomatis

Dilakukan dengan browser headless di lebar 360 x 780 untuk 50 halaman (Admin, Super Admin,
guru, wali kelas, siswa):

- Tidak ada halaman yang bisa digulir ke samping.
- Tidak ada tabel yang lebih lebar dari layar tampil di HP.
- Elemen yang masih di bawah 40 px: judul kartu mapel (seluruh kartu sebenarnya bisa disentuh),
  breadcrumb teks di bagian atas halaman, dan beberapa tautan di beranda guru.

## Pemeriksaan manual sebelum rilis

Cek di tiga perangkat: **Chrome Android**, **Safari iOS**, dan **Chrome desktop**. Di desktop,
cek juga mode responsif DevTools pada lebar 360 px.

### Semua peran
- [ ] Login, logout, dan ganti kata sandi bisa dilakukan tanpa zoom.
- [ ] Menu atas bisa digulir ke samping dan semua menu terjangkau.
- [ ] Banner pengingat ganti kata sandi bisa ditutup.
- [ ] Teks tidak terpotong dan tidak ada gulir samping di halaman mana pun.

### Siswa
- [ ] Beranda: tenggat 7 hari, tugas belum dikumpulkan, kuis sedang dibuka, mapel.
- [ ] Kumpulkan tugas dengan foto dari kamera HP: foto mengecil, unggah berhasil.
- [ ] Kumpulkan tugas dengan dua berkas lalu hapus salah satu.
- [ ] Kerjakan kuis: satu soal per layar, timer terlihat, jawaban tersimpan saat pindah soal.
- [ ] Tutup tab saat kuis berjalan, buka lagi: jawaban dan sisa waktu sama.
- [ ] Halaman Nilai dan Presensi terbaca tanpa gulir samping.

### Guru
- [ ] Presensi baru: semua Hadir, ubah satu siswa, tombol Simpan tetap terlihat di bawah.
- [ ] Penilaian tugas: isi nilai, Kembalikan untuk revisi, Bebaskan.
- [ ] Buku nilai: kartu per siswa, buka "Nilai tiap item".
- [ ] Nilai esai per soal.
- [ ] Unduh CSV dan buka di Excel/Google Sheets: NISN tetap diawali 0.

### Wali kelas
- [ ] Rekap nilai dan presensi semua mapel tampil sebagai kartu.
- [ ] Buat PDF ringkasan laporan dan buka tautan WhatsApp.

### Admin
- [ ] Impor CSV: pratinjau tampil sebagai kartu, Konfirmasi, unduh PDF daftar akun.
- [ ] Tab Aktif/Nonaktif/Terhapus, Pulihkan, Hapus permanen.
- [ ] Log: saringan tanggal, pelaku, aksi, jenis data.

## Catatan hasil uji

| Tanggal | Perangkat dan browser | Penguji | Temuan |
|---|---|---|---|
| 2026-10-22 | Edge headless 360 x 780 (otomatis) | Tim pengembang | 0 halaman bergulir ke samping |
| | Chrome Android | | |
| | Safari iOS | | |
| | Chrome desktop | | |
