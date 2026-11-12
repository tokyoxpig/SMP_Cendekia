# Panduan pengembangan LMS Cendekia

Untuk anggota tim yang melanjutkan pengembangan. Tujuannya agar kode tetap seragam: struktur, pola,
aturan database, tampilan, dan cara uji yang sama.

Acuan fitur: **PRD v1.3** dan **Product Backlog v1.3**. Setiap fitur sebaiknya bisa ditelusuri ke ID
di sana (US-xx, R-xx, TR-xx, T-xx).

Dokumen terkait:
- [README](../README.md): cara menjalankan pertama kali dan daftar perintah
- [SERAH-TERIMA.md](SERAH-TERIMA.md): deploy ke VPS, cadangan, pindah dari Supabase
- [CEK-HP.md](CEK-HP.md): daftar cek tampilan HP
- [AKUN-UJI.md](AKUN-UJI.md): akun dummy untuk mencoba

---

## 1. Peta proyek

```
prisma/migrations/        Skema database dalam SQL: tabel, RLS, trigger log, fungsi (sumber kebenaran)
prisma/schema.prisma      Hasil `npm run db:pull`, jangan diedit manual
                          Setelah `db:pull`, pastikan blok `generator` tetap `provider = "prisma-client"` dengan
                          `output = "../src/generated/prisma"`. Bila berubah, klien tidak terbentuk di clone baru
                          atau Vercel (build gagal: Can't resolve '@/generated/prisma/client')
src/proxy.ts              Cek cookie sesi sebelum halaman dirender
src/app/
  masuk/, keluar/         Login dan logout
  admin/ guru/ siswa/     Halaman per peran (nama rute dalam Bahasa Indonesia)
  <peran>/actions.ts      Semua Server Action peran itu ("use server")
  api/unggah/             Rute unggah berkas (satu-satunya jalan berkas masuk)
  berkas/[token]/         Membuka berkas dari penyimpanan disk
src/lib/
  auth/                   Sesi JWT, hash kata sandi, requireRole(), db()
  db.ts, db/              Klien Prisma, withUser/withSystem, serialize
  data/                   Pembaca data per fitur (server-only), dipakai halaman
  storage/                Antarmuka penyimpanan berkas (driver supabase / disk)
  import/                 Pembaca CSV impor akun
  report/, pdf/           Ringkasan laporan dan PDF daftar akun
  format.ts               Format tanggal WIB, nilai, ukuran berkas
  action-state.ts         Bentuk hasil Server Action: ok/fail/okWith/dbError
src/components/
  ui/                     Komponen dasar: Button, Field, Sheet, PageHeader, StatusChip, ActionForm, ...
  emas/, shell/           Tata letak ala EMAS: header, menu, kalender, blok beranda
  student/, quiz/, charts/  Komponen per bagian
tests/db/                 Uji database (RLS dan aturan bisnis) di PGlite
tests/unit/               Uji tanpa database
tests/e2e/                Uji E2E Playwright (auth, admin, guru, siswa, performansi)
tests/e2e/uji/            Uji black box per peran, berurutan (config: playwright.uji.config.ts)
scripts/                  Seed (seed-semester: scripts/lib/data-semester.mjs), Super Admin, cadangan, salin data/berkas
docs/                     Dokumen proyek
```

## 2. Aturan bahasa dan penamaan

| Bagian | Aturan | Contoh |
|---|---|---|
| Teks di layar, pesan galat, komentar kode, pesan commit | Bahasa Indonesia | `"Nilai harus 0 sampai 100."` |
| Rute URL | Bahasa Indonesia, huruf kecil | `/guru/kelas/[taId]/presensi/baru` |
| Nama berkas komponen | kebab-case | `attendance-sheet.tsx`, `submission-form.tsx` |
| Fungsi, variabel, tipe | Bahasa Inggris, camelCase / PascalCase | `saveAttendance`, `getStudentTasks`, `TaskItem` |
| Tabel dan kolom database | snake_case. Nama baru boleh Bahasa Indonesia bila istilah sekolah | `submissions`, `nilai_tampil`, `nomor_induk` |
| Varian UI | Mengikuti yang ada | tombol `utama/kedua/polos/bahaya`, chip `sukses/merah/netral/stabilo` |

Komentar menjelaskan **mengapa**, bukan apa. Sertakan ID PRD bila berhubungan dengan aturan bisnis:

```ts
// R-18: nilai tersembunyi dikosongkan database sebelum sampai ke siswa
```

## 3. Next.js 16: yang berbeda

Proyek ini memakai Next.js 16 dengan `cacheComponents`. Beberapa hal berbeda dari tutorial lama:

- Middleware bernama `src/proxy.ts`.
- Halaman yang membaca sesi memanggil `requireRole()`, yang sudah memanggil `connection()`, jadi halaman dirender saat permintaan.
- Setelah aksi yang mengubah data, panggil `refresh()` dari `next/cache` agar halaman memuat ulang datanya.
- Tipe props halaman dan rute dibuat otomatis: `PageProps<"/guru/kelas/[taId]">` dan `RouteContext<"/...">`.
  Setelah menambah rute baru, jalankan `npx next typegen` (atau biarkan `npm run dev` berjalan).
- Sebelum memakai API Next.js yang belum pernah dipakai di proyek, baca dokumentasinya di
  `node_modules/next/dist/docs/`, karena dokumentasi di internet sering untuk versi lama.

## 4. Pola halaman

Halaman adalah Server Component. Selalu mulai dengan `requireRole()`, ambil data lewat fungsi di
`src/lib/data/`, lalu render dengan komponen `ui/`.

```tsx
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/dal";
import { getStudentTasks } from "@/lib/data/student";
import { EmptyState, PageHeader } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Tugas" };

export default async function StudentTasksPage() {
  const viewer = await requireRole("siswa");      // wajib: menolak peran lain
  const tasks = await getStudentTasks(viewer.id);  // data lewat src/lib/data
  return (
    <>
      <PageHeader title="Tugas" description="Semua tugas dari mata pelajaranmu di semester ini." />
      {tasks.length === 0 ? <EmptyState title="Belum ada tugas">...</EmptyState> : null}
    </>
  );
}
```

Aturan:
- **Jangan** query database langsung dari komponen klien. Semua data lewat Server Component atau Server Action.
- Fungsi di `src/lib/data/` diawali `import "server-only"`. Bungkus dengan `cache()` dari React bila dipanggil berulang dalam satu permintaan.
- Gunakan `notFound()` bila data tidak ada atau bukan milik pengguna.

## 5. Pola Server Action

Semua perubahan data lewat Server Action di `src/app/<peran>/actions.ts`. Pola bakunya:

```ts
export async function saveSubject(subjectId: string | null, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole("admin");                                        // 1. cek peran
  const parsed = subjectSchema.safeParse({ ... });                  // 2. validasi isian
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Periksa kembali isian.");
  try {
    await db((tx) => tx.subjects.createMany({ data: [parsed.data] })); // 3. tulis lewat db()
  } catch (error) {
    return dbError(error, "Mata pelajaran belum tersimpan.");        // 4. galat yang ramah
  }
  refresh();                                                         // 5. muat ulang data halaman
  return ok(`Mata pelajaran ${parsed.data.nama} ditambahkan.`);      // 6. pesan sukses
}
```

- `db(fn)` menjalankan `fn` dalam satu transaksi sebagai pengguna yang login, sehingga RLS database berlaku.
  Semua akses data aplikasi lewat `db()`. `withSystem()` hanya untuk login dan pengecekan sesi.
- `fail(pesan, { kolom: pesan })` mengisi pesan galat per kolom (ditampilkan oleh `Field error=`).
- `dbError()` meneruskan pesan `raise exception` dari database (sudah Bahasa Indonesia) dan mengganti galat teknis dengan pesan umum.
- Pakai `redirect()` hanya untuk pindah halaman (mis. setelah membuat item baru). Jangan panggil `redirect()`
  di aksi yang baru saja mengubah cookie sesi. Di build produksi, halaman tujuan dirender sebelum cookie
  baru terbaca. Lihat `signIn` di `src/lib/auth/actions.ts`.
- Bila setelah aksi barisnya hilang dari daftar (mis. dipulihkan, dinilai di daftar tersaring), pesan
  di formulirnya ikut hilang. Bawa pesan lewat alamat: `redirect("/admin/pengguna?status=terhapus&info=pulih")`
  lalu halaman menampilkan `FormMessage` dari parameter itu.

### Formulir di sisi klien

| Kebutuhan | Pakai |
|---|---|
| Tombol aksi sederhana, dengan atau tanpa konfirmasi | `<ActionForm action={aksi.bind(null, id)} submitLabel="..." confirmText="..." />` |
| Formulir sendiri | `useFormAction(aksi)` dari `src/lib/use-form-action.ts` (isian tidak hilang saat galat) |
| Konfirmasi | `useConfirm()` (dialog aplikasi, bukan `window.confirm`) |
| Unggah satu berkas (materi, lampiran tugas) | `UploadForm` + `FileOrLinkField` |
| Pengumpulan tugas siswa | `SubmissionForm` |

## 6. Database

### Aturan utama
1. **Skema hanya diubah lewat berkas SQL** di `prisma/migrations/<YYYYMMDDHHMMSS>_<nama>/migration.sql`.
   Jangan memakai `prisma migrate dev` atau `prisma db push`, karena RLS, trigger, dan fungsi hanya ada di SQL.
2. Migrasi yang sudah terpasang **tidak boleh diubah**. Perbaikan selalu berupa migrasi baru.
3. Setelah menulis migrasi: `npm run test:db`, lalu `npm run db:migrate`, `npm run db:pull`, `npm run db:generate`.
4. Database pilot Supabase dipakai bersama tim. Buat cadangan sebelum memasang migrasi, dan buat migrasi yang
   tidak merusak kode di cabang lain bila bisa.

### Setiap tabel baru wajib punya
- `alter table ... enable row level security;` dan policy per operasi (select/insert/update/delete).
- `grant` seperlunya ke role `authenticated` (aplikasi selalu berjalan sebagai role ini).
- Trigger log bila datanya penting (data master, nilai, presensi, setelan):
  `execute function public.audit_trigger('kolom1', 'kolom2', ...)`. Sebutkan kolom yang dicatat agar
  isi jawaban, kata sandi, atau data pribadi tidak masuk log.
- Uji di `tests/db/rls.test.mjs`: siapa boleh membaca, siapa ditolak.

### Fungsi pembantu di database
| Fungsi | Arti |
|---|---|
| `public.current_uid()` | ID pengguna yang login (dari `app.user_id`). NULL = skrip sistem/seed |
| `public.auth_role()`, `is_admin()`, `is_super_admin()` | Peran pengguna |
| `teaches(ta_id)`, `enrolled(ta_id)`, `wali_of_ta(ta_id)`, `teaches_student(id)` | Hubungan guru/siswa/wali dengan ruang mapel |
| `task_ta()`, `quiz_ta()`, `submission_ta()`, `question_quiz()` | Mencari ruang mapel dari id turunan (untuk policy) |
| `log_event(entitas, id, data)` | Mencatat event aplikasi ke log (tanpa kata sandi) |

Fungsi `security definer` selalu memakai `set search_path = ''` dan nama lengkap (`public.tabel`).

### Data yang dibaca siswa lewat view
Siswa **tidak** membaca tabel ini langsung, karena ada data yang harus disembunyikan:

| Data | Dibaca siswa lewat | Alasan |
|---|---|---|
| Pengumpulan tugas | `v_pengumpulan_siswa`, tulis lewat `submit_task()` | Nilai dan komentar tersembunyi (R-18) |
| Percobaan kuis | `v_percobaan_siswa`, `get_quiz_paper()`, `submit_quiz()` | Nilai tersembunyi, kunci jawaban (T-06) |
| Rekap nilai | `v_rekap_nilai` | Item tersembunyi, pembebasan, tanggal masuk kelas |
| Rekap presensi | `v_rekap_presensi` | Pertemuan sejak masuk kelas |

Kunci jawaban pilihan ganda ada di `quiz_answer_keys` dan hanya terbaca guru pengampu. Nomor WhatsApp
wali (`student_guardians`) tidak boleh terbaca siswa.

### Prisma: hal yang sering keliru
- Pakai `updateMany` / `deleteMany`, bukan `update` / `delete`. Baris yang disembunyikan RLS membuat
  `update` melempar galat P2025, sedangkan `updateMany` cukup mengembalikan `count: 0`.
- Insert tanpa perlu hasil: `createMany`. Butuh id: `create({ select: { id: true } })`.
- Filter relasi (pengganti `!inner`): `where: { classes: { semester_id: id } }`.
- View dan fungsi SQL lewat `tx.$queryRaw\`select ... from public.v_...\`` (selalu template literal, jangan merangkai string).
- Kolom JSON dikosongkan dengan `Prisma.DbNull`.
- Hasil `db()` sudah melalui `serialize()`: waktu menjadi string ISO, kolom tanggal menjadi `YYYY-MM-DD`, Decimal menjadi number.
- Setelah `db:generate`, matikan lalu nyalakan lagi `npm run dev` agar klien Prisma baru terpakai.

### Waktu dan tanggal
- Kolom waktu bertipe `timestamptz` dan disimpan UTC. Koneksi aplikasi dipaksa UTC (`src/lib/db.ts`).
- Tampilkan dengan fungsi `src/lib/format.ts` (`formatDateTime`, `formatDate`, `describeDue`), semuanya WIB.
- Input `datetime-local` dari formulir: `fromWibInputValue()`. Mengisi nilai awal: `toWibInputValue()`.
- Tanggal tanpa jam (presensi, semester): string `YYYY-MM-DD`, hari ini WIB: `todayWib()`.
- Perbandingan tenggat dan jadwal yang menentukan boleh/tidak dilakukan di database atau server, bukan hanya di browser.

## 7. Keamanan dan privasi (wajib)

- Setiap halaman dan aksi memanggil `requireRole()`. Proxy saja tidak cukup.
- Admin tidak membuka atau mengubah materi, tugas, kuis, dan nilai (US-02).
- Berkas hanya masuk lewat `/api/unggah` (cek hak, ukuran, isi berkas). Aksi hanya menerima token
  bertanda tangan dari rute itu, tidak pernah path dari browser.
- Berkas dibuka lewat `fileUrl()` (tautan sementara) setelah hak akses diperiksa.
- Log tidak pernah memuat kata sandi atau isi jawaban.
- NISN disimpan sebagai teks. CSV keluaran memakai `src/lib/csv-export.ts` (NISN utuh di Excel, aman dari rumus).
- Kata sandi awal dan reset dibuat acak (`generatePassword()`) dan hanya tampil sekali.
- Jangan commit `.env.local`, isi folder `backups/` atau `data/`, maupun kredensial apa pun.

## 8. Tampilan

### Komponen dasar (pakai yang ada, jangan buat ulang)
| Komponen | Untuk |
|---|---|
| `PageHeader`, `SectionTitle`, `BackLink` | Judul halaman, judul bagian, tautan kembali |
| `Sheet`, `Panel` / `Block` (beranda) | Kotak isi |
| `Button`, `ButtonLink`, `buttonClass()` | Tombol: `utama` (aksi utama, satu per area), `kedua`, `polos`, `bahaya` |
| `Field` + `Input` / `Select` / `Textarea` | Isian berlabel, dengan `hint` dan `error` |
| `StatusChip` | Status: `sukses`, `merah`, `netral`, `stabilo` |
| `FormMessage` | Pesan sukses/galat hasil aksi |
| `EmptyState` | Daftar kosong, dengan saran langkah berikutnya |
| `DataWarnings` | Peringatan data untuk Admin |

### Warna dan teks
- Pakai token warna Tailwind dari `globals.css`: `tinta`, `tinta-2`, `lembar`, `lembar-2`, `kertas`,
  `garis`, `garis-kuat`, `biru`, `merah`, `sukses`, `stabilo`, dan varian `-muda`. Jangan menulis kode warna langsung.
- Angka (nilai, tanggal, jumlah) diberi kelas `angka` agar lebarnya rata.
- Judul memakai `font-display`. Ikon dari `@phosphor-icons/react` (di Server Component: `/dist/ssr`).
- `Stabilo` hanya untuk hal yang mendesak (tenggat kurang dari 48 jam).
- Tulisan di layar: kalimat pendek, menyapa siswa dengan "kamu", guru/admin tanpa sapaan. Pesan galat
  menjelaskan apa yang salah dan apa yang harus dilakukan.

### Tampilan HP (T-08)
- Halaman tidak boleh bisa digulir ke samping di lebar 360 px.
- Tabel lebar diganti kartu di HP: `<ul className="... md:hidden">` untuk kartu dan
  `<table className="hidden ... md:table">` untuk desktop (contoh: `gradebook-table.tsx`, `hafalan-table.tsx`).
- Target sentuh sekitar 44 px: `min-h-11` di HP, boleh lebih kecil di desktop (`md:min-h-9`).
  Tombol `size="sm"` sudah mengikuti aturan ini.
- Cek dengan DevTools mode responsif 360 px sebelum push, lalu ikuti [CEK-HP.md](CEK-HP.md) sebelum rilis.

## 9. Pengujian

| Perintah | Kapan |
|---|---|
| `npm run test:db` | Setiap mengubah migrasi atau aturan akses. Menjalankan semua migrasi di PGlite lalu uji per peran |
| `npm run test:unit` | Setiap mengubah aturan tanpa database (impor CSV, username) |
| `npm run test:seed` | Setiap mengubah skema yang dipakai data dummy atau `scripts/lib/data-semester.mjs`. Menjalankan seed semester di PGlite dan memeriksa konsistensinya |
| `npm run typecheck`, `npm run lint` | Sebelum commit |
| `npm run build` lalu `npm start` | Sebelum fitur besar dianggap selesai |
| `npx playwright test` | Uji E2E ringan per halaman (butuh `npm run dev` dan database pilot) |
| `npx playwright test -c playwright.uji.config.ts` | Uji black box Guru dan Siswa untuk laporan, sekitar 24 menit. Membuat data `[UJI ...]` di database, jangan dijalankan ke database sekolah |

Cara menambah uji database di `tests/db/rls.test.mjs`:

```js
await expect("siswa B tidak melihat pengumpulan A", () => as("sB", "select * from v_pengumpulan_siswa"), rows(0));
await expect("guru2 tidak bisa membebaskan siswa kelas guru1", () => as("guru2", `insert into task_exemptions ...`), err);
```

`as(peran, sql)` menjalankan SQL sebagai pengguna itu dengan RLS aktif. `asTx(peran, sql)` menjalankan
beberapa perintah dalam satu transaksi.

**Aturan uji black box per peran** (`tests/e2e/uji/`):
- Berkas `01` sampai `04` saling bergantung (guru membuat tugas dan kuis, siswa mengerjakannya, guru menilai, siswa
  melihat hasil), jadi dijalankan berurutan dengan satu worker. Jangan diparalelkan.
- Guru diuji di desktop. Siswa diuji hanya di HP (390 x 844, sentuh) dan setiap kasus Siswa memeriksa tidak ada gulir
  ke samping (`afterEach` di berkas siswa).
- ID kasus `TC-GR-xx` dan `TC-SW-xx` sama dengan nomor di Excel test design dan Bab IV.3. Bila menambah atau
  mengurutkan ulang kasus, perbarui ketiganya.
- Data uji diberi awalan `[UJI <penanda putaran>]` dan tidak dihapus. Keluar akun mengarah ke landing page `/`, bukan `/masuk`.
- Kasus waktu muat (TC-GR-25, TC-SW-14) bergantung pada jarak ke database. Di pilot Supabase eu-north-1 keduanya gagal.

**Uji juga di build produksi.** `npm run dev` menyembunyikan beberapa bug yang hanya muncul setelah build,
misalnya pengalihan setelah login dan berkas yang dipilih sebelum halaman selesai dimuat.

Uji manual memakai akun di [AKUN-UJI.md](AKUN-UJI.md). Cek minimal: peran yang benar bisa, peran lain
ditolak, tampilan HP, dan pesan galat saat isian salah.

## 10. Alur Git

- Cabang utama `main`. Setiap orang bekerja di cabang sendiri (contoh: `Fredy_branch`, `dev-b-qalam`),
  lalu digabung ke `main` lewat pull request.
- Tarik perubahan `main` secara berkala agar tidak jauh tertinggal, terutama migrasi database.
- Satu commit untuk satu kumpulan perubahan yang utuh. **Jangan menggabungkan semua perubahan ke satu
  commit.** Pecah per jenis atau per fitur, misalnya:

  | Urutan | Isi commit | Awalan judul |
  |---|---|---|
  | 1 | Perubahan bersama yang dipakai fitur lain (komponen UI, helper) | `feat:` / `refactor:` |
  | 2 | Fitur itu sendiri (halaman, Server Action, pengurai, uji unit fitur) | `feat:` |
  | 3 | Migrasi database dan uji `tests/db` | `db:` / `test:` |
  | 4 | Perbaikan bug yang ditemukan di tengah jalan | `fix:` |
  | 5 | Dokumen (README, `docs/`) | `docs:` |

  Setiap commit sebaiknya tetap bisa di-build sendiri. Bila satu berkas berisi dua jenis perubahan,
  stage sebagian saja (`git add -p` di terminal sendiri), jangan dicampur ke satu commit.
- Pesan commit Bahasa Indonesia: awalan seperti tabel di atas, judul ringkas, lalu poin perubahan
  dengan ID PRD bila ada:

```
feat: tugas v1.3 dengan jadwal buka, batas berkas, nilai tersembunyi

- Setelan per tugas: tanggal buka, batas 1-10 berkas dan 1-10 MB (US-06)
- Siswa membaca pengumpulan lewat view v_pengumpulan_siswa (T-06, R-18)
- Uji DB 206 kasus lulus
```

- Migrasi baru di cabang sendiri: kabari tim sebelum dipasang ke database bersama, karena migrasi
  berlaku untuk semua cabang sekaligus.

## 11. Daftar cek sebelum push

- [ ] Halaman dan aksi baru memanggil `requireRole()` dengan peran yang tepat
- [ ] Data lewat `db()`, perubahan lewat Server Action, pesan galat Bahasa Indonesia
- [ ] Tabel baru punya RLS, grant, trigger log (bila perlu), dan uji di `tests/db`
- [ ] Data tersembunyi (nilai, kunci jawaban, WA wali) tidak sampai ke siswa
- [ ] Tidak ada gulir samping di 360 px, tabel lebar punya tampilan kartu
- [ ] `npm run typecheck`, `npm run lint`, `npm run test:db`, `npm run build` lulus
- [ ] Tidak ada `.env.local`, cadangan, atau kredensial yang ikut di-commit
- [ ] README atau dokumen di `docs/` diperbarui bila ada perintah, variabel, atau alur baru
- [ ] Perubahan dipecah menjadi beberapa commit per jenis/fitur (lihat bagian 10), bukan satu commit besar
