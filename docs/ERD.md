# ERD LMS Cendekia

Skema basis data PostgreSQL setelah semua migrasi di `prisma/migrations/` (32 migrasi, terakhir
`20261026000100_presensi_v13`) dijalankan. Diperbarui 5 November 2026 dari berkas migrasi dan
`prisma/schema.prisma`. Gambar: [`erd.png`](erd.png) dan [`erd.svg`](erd.svg), dibuat dari diagram di
bawah (lihat [Memperbarui gambar](#memperbarui-gambar)).

Catatan membaca diagram:
- `PK` kunci utama, `FK` kunci asing, `UK` unik. Semua kunci utama bertipe UUID, kecuali `surah`
  (nomor 1-114) dan tabel log (`bigint`).
- Kolom `created_by`, `graded_by`, `recorded_by`, dan `updated_by` juga mengacu ke `profiles`, tetapi
  sebagian besar garisnya tidak digambar agar diagram tetap terbaca. Kolom ini diisi otomatis oleh
  database (`current_uid()`).
- `profiles.role` menentukan peran: `admin`, `guru`, atau `siswa`. Super Admin adalah akun `admin` dengan
  `is_super_admin = true` (R-06). Nilai enum `ortu` masih ada di tipe `user_role`, tetapi diblokir
  constraint `profiles_no_parent_role` karena orang tua tidak punya akun (R-26).
- Kata sandi tidak ada di `profiles`. Hash bcrypt dan data sesi disimpan di skema `private`
  (`user_credentials`, `login_attempts`), yang tidak bisa dibaca aplikasi kecuali lewat fungsi
  `SECURITY DEFINER` (TR-03).
- `teaching_assignments` (ruang mapel) adalah pusat isi pembelajaran: satu mata pelajaran di satu kelas
  dengan satu guru pengampu (R-11).
- Wali kelas adalah kolom `classes.wali_kelas_id`, bukan peran (R-10). Ustadz tahfiz adalah guru yang
  terdaftar di `tahfiz_assignments` (R-27).
- `audit_logs` tidak punya FK; tabel ini diisi trigger untuk setiap perubahan data penting (R-28, TR-06).

```mermaid
erDiagram
    profiles ||--|| user_credentials : "kata sandi (private)"
    profiles ||--o| student_guardians : "data wali"

    semesters ||--o{ classes : "memiliki"
    profiles |o--o{ classes : "wali kelas"
    classes ||--o{ class_students : "berisi"
    profiles ||--o{ class_students : "siswa"
    classes ||--o{ teaching_assignments : "diajar di"
    subjects ||--o{ teaching_assignments : "mapel"
    profiles ||--o{ teaching_assignments : "guru pengampu"

    teaching_assignments ||--o{ course_sections : "topik/minggu"
    teaching_assignments ||--o{ materials : "materi"
    teaching_assignments ||--o{ tasks : "tugas"
    teaching_assignments ||--o{ quizzes : "kuis"
    teaching_assignments ||--o{ meetings : "pertemuan"
    teaching_assignments ||--o{ course_visits : "dikunjungi"
    teaching_assignments |o--o{ activity_log : "konteks"

    course_sections |o--o{ materials : "ditaruh di"
    course_sections |o--o{ tasks : "ditaruh di"
    course_sections |o--o{ quizzes : "ditaruh di"

    tasks ||--o{ submissions : "dikumpulkan"
    profiles ||--o{ submissions : "siswa"
    submissions ||--o{ submission_files : "berkas"
    tasks ||--o{ task_exemptions : "pembebasan"
    profiles ||--o{ task_exemptions : "siswa"

    quizzes ||--o{ quiz_questions : "soal"
    quiz_questions ||--o| quiz_answer_keys : "kunci PG"
    quizzes ||--o{ quiz_attempts : "dikerjakan"
    profiles ||--o{ quiz_attempts : "siswa"
    quiz_attempts ||--o{ quiz_answers : "jawaban"
    quiz_questions ||--o{ quiz_answers : "untuk soal"

    meetings ||--o{ attendance : "presensi"
    profiles ||--o{ attendance : "siswa"

    classes ||--o{ tahfiz_assignments : "ustadz tahfiz"
    profiles ||--o{ tahfiz_assignments : "ustadz"
    classes ||--o{ hafalan : "kelas"
    profiles ||--o{ hafalan : "siswa / ustadz"
    surah ||--o{ hafalan : "surah"

    classes ||--o{ catatan_wali : "kelas"
    profiles ||--o{ catatan_wali : "siswa"

    profiles ||--o{ course_visits : "pengunjung"
    profiles ||--o{ activity_log : "pelaku"

    profiles {
        uuid id PK
        user_role role "admin | guru | siswa"
        text username UK
        text full_name
        text nomor_induk "NISN siswa, UK, boleh kosong"
        char gender "L | P"
        text phone
        boolean is_active
        boolean is_super_admin "hanya role admin"
        timestamptz deleted_at "soft delete"
        timestamptz created_at
        timestamptz updated_at
    }
    user_credentials {
        uuid user_id PK,FK "skema private"
        text password_hash "bcrypt"
        timestamptz password_changed_at "null = kata sandi awal"
        timestamptz sessions_valid_after
        timestamptz updated_at
    }
    student_guardians {
        uuid student_id PK,FK
        text nama_wali
        text wa_wali "format 62..., tidak terbaca siswa"
        timestamptz updated_at
    }
    semesters {
        uuid id PK
        text tahun_ajaran "UK bersama periode"
        text periode "Ganjil | Genap"
        boolean is_active "hanya satu aktif"
        date starts_on
        date ends_on
        timestamptz created_at
        timestamptz updated_at
    }
    subjects {
        uuid id PK
        text kode UK
        text nama
        text color
        timestamptz deleted_at
        timestamptz created_at
        timestamptz updated_at
    }
    classes {
        uuid id PK
        uuid semester_id FK
        text nama "UK per semester"
        smallint tingkat "7 | 8 | 9"
        uuid wali_kelas_id FK
        timestamptz deleted_at
        timestamptz created_at
        timestamptz updated_at
    }
    class_students {
        uuid class_id PK,FK
        uuid student_id PK,FK
        timestamptz created_at "tanggal masuk kelas"
    }
    teaching_assignments {
        uuid id PK
        uuid class_id FK "UK bersama subject_id"
        uuid subject_id FK
        uuid teacher_id FK
        timestamptz deleted_at
        timestamptz created_at
        timestamptz updated_at
    }
    course_sections {
        uuid id PK
        uuid ta_id FK
        integer position
        text title
        text description
        boolean is_published
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
    }
    materials {
        uuid id PK
        uuid ta_id FK
        uuid section_id FK
        text title
        text body
        text file_path
        text file_name
        integer file_size
        text link_url
        boolean is_published
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
    }
    tasks {
        uuid id PK
        uuid ta_id FK
        uuid section_id FK
        text title
        text instructions
        timestamptz opens_at
        timestamptz due_at
        boolean allow_late
        text_array submission_types "pdf, word, ppt, gambar, tautan, teks"
        integer max_files "1-10, bawaan 3"
        integer max_file_mb "1-10, bawaan 5"
        boolean nilai_tampil "bawaan tersembunyi"
        text file_path "lampiran guru"
        text file_name
        text link_url
        boolean is_published
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
    }
    submissions {
        uuid id PK
        uuid task_id FK "UK bersama student_id"
        uuid student_id FK
        text text_answer
        text link_url
        text note
        text file_path "lama, kini di submission_files"
        text file_name
        integer file_size
        timestamptz first_submitted_at
        timestamptz submitted_at
        boolean is_late
        numeric score "0-100"
        text feedback
        timestamptz graded_at
        uuid graded_by FK
        timestamptz returned_at "dikembalikan untuk revisi"
        timestamptz updated_at
    }
    submission_files {
        uuid id PK
        uuid submission_id FK "UK bersama file_path"
        text file_path
        text file_name
        integer file_size
        timestamptz created_at
    }
    task_exemptions {
        uuid task_id PK,FK
        uuid student_id PK,FK
        uuid created_by FK
        timestamptz created_at
    }
    quizzes {
        uuid id PK
        uuid ta_id FK
        uuid section_id FK
        text title
        text description
        integer duration_minutes
        timestamptz opens_at "wajib saat terbit"
        timestamptz closes_at "wajib saat terbit"
        boolean shuffle_questions
        boolean shuffle_options
        boolean nilai_tampil
        boolean is_published
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
    }
    quiz_questions {
        uuid id PK
        uuid quiz_id FK
        integer position
        question_type type "pg | esai"
        text prompt
        jsonb options "2-5 opsi"
        numeric points
        timestamptz created_at
    }
    quiz_answer_keys {
        uuid question_id PK,FK
        integer correct_index "hanya terbaca guru pengampu"
    }
    quiz_attempts {
        uuid id PK
        uuid quiz_id FK "UK bersama student_id"
        uuid student_id FK
        timestamptz started_at
        timestamptz deadline_at "timer server"
        timestamptz submitted_at
        numeric auto_score
        numeric essay_score
        numeric max_points
        numeric total_score "0-100"
        boolean is_final
    }
    quiz_answers {
        uuid attempt_id PK,FK
        uuid question_id PK,FK
        integer choice_index
        text essay_text
        boolean is_correct
        numeric score
        timestamptz graded_at
        uuid graded_by FK
        timestamptz updated_at
    }
    meetings {
        uuid id PK
        uuid ta_id FK "UK bersama number"
        integer number
        date meeting_date "hari ini WIB atau sebelumnya"
        text topic
        uuid created_by FK
        timestamptz created_at
    }
    attendance {
        uuid meeting_id PK,FK
        uuid student_id PK,FK
        attendance_status status "hadir | sakit | izin | alpa"
        text note
        uuid recorded_by FK
        timestamptz updated_at
    }
    tahfiz_assignments {
        uuid class_id PK,FK
        uuid ustadz_id PK,FK
        timestamptz created_at
    }
    surah {
        integer nomor PK "1-114"
        text nama_latin
        integer jumlah_ayat
    }
    hafalan {
        uuid id PK
        uuid class_id FK
        uuid student_id FK
        uuid ustadz_id FK
        date tanggal "tidak boleh masa depan"
        text jenis "setoran | murajaah"
        integer surah FK
        integer ayat_mulai
        integer ayat_selesai "maks jumlah_ayat surah"
        text predikat "Mumtaz | Jayyid Jiddan | Jayyid | Maqbul"
        text catatan
        timestamptz created_at
        timestamptz updated_at
    }
    catatan_wali {
        uuid class_id PK,FK
        uuid student_id PK,FK
        text catatan "maks 2000 karakter"
        uuid updated_by FK
        timestamptz updated_at
    }
    course_visits {
        uuid ta_id PK,FK
        uuid user_id PK,FK
        timestamptz last_seen_at
    }
    activity_log {
        bigint id PK
        uuid user_id FK
        text kind
        uuid ref_id
        uuid ta_id FK
        text title
        timestamptz created_at
    }
    audit_logs {
        bigint id PK
        text table_name
        text record_id
        text action "INSERT | UPDATE | DELETE | EVENT"
        jsonb old_data
        jsonb new_data
        uuid actor_id
        user_role actor_role
        timestamptz created_at
    }
```

## Daftar tabel

### Akun dan data master

| Tabel | Isi |
|---|---|
| `profiles` | Data semua pengguna (admin, guru, siswa). Penanda Super Admin, status aktif, dan soft delete. |
| `private.user_credentials` | Hash kata sandi (bcrypt), waktu terakhir diganti, dan batas sesi lama. Tidak terbaca aplikasi secara langsung. |
| `private.login_attempts` | Hitungan gagal login per username dan IP untuk penundaan 10 menit (R-08). |
| `student_guardians` | Nama dan nomor WhatsApp wali per siswa. Hanya Admin yang mengelola; siswa tidak bisa membaca (R-26). |
| `semesters` | Tahun ajaran dan periode; hanya satu yang aktif. |
| `subjects` | Mata pelajaran beserta kode dan warna penanda. |
| `classes` | Rombongan belajar per semester (VII-IX) dengan wali kelas. |
| `class_students` | Siswa anggota tiap kelas. `created_at` dipakai sebagai tanggal masuk kelas (R-17, R-23). |
| `teaching_assignments` | Ruang mapel: mata pelajaran di satu kelas dengan satu guru pengampu. |

### Pembelajaran

| Tabel | Isi |
|---|---|
| `course_sections` | Topik/minggu di outline ruang mapel. |
| `materials` | Materi (teks, satu berkas, atau satu tautan). |
| `tasks` | Tugas: jadwal buka, tenggat, aturan terlambat, jenis pengumpulan, batas berkas, visibilitas nilai. |
| `submissions` | Pengumpulan tugas siswa, nilai, komentar, dan status revisi. |
| `submission_files` | Berkas pengumpulan (bisa lebih dari satu per tugas). |
| `task_exemptions` | Siswa yang dibebaskan dari tugas tertentu. |
| `quizzes` | Kuis: durasi, jadwal, acak soal/opsi, visibilitas nilai. |
| `quiz_questions` | Soal pilihan ganda dan esai (tanpa kunci jawaban). |
| `quiz_answer_keys` | Kunci jawaban pilihan ganda, terpisah agar hanya terbaca guru pengampu (TR-10). |
| `quiz_attempts` | Pengerjaan kuis (satu kali per siswa), batas waktu server, dan skor. |
| `quiz_answers` | Jawaban per soal dan skornya. |
| `meetings` | Pertemuan untuk presensi per ruang mapel. |
| `attendance` | Status kehadiran siswa per pertemuan. |

### Tahfiz dan pelaporan

| Tabel | Isi |
|---|---|
| `tahfiz_assignments` | Ustadz (akun guru) yang ditugaskan ke kelas; satu kelas boleh lebih dari satu ustadz. |
| `surah` | Daftar 114 surah (nama Latin dan jumlah ayat) untuk validasi hafalan. |
| `hafalan` | Setoran hafalan siswa: jenis, surah, ayat, predikat, catatan. |
| `catatan_wali` | Catatan wali kelas per siswa untuk ringkasan laporan PDF. |

### Log dan jejak

| Tabel | Isi |
|---|---|
| `audit_logs` | Riwayat perubahan data (trigger) dan event aplikasi untuk Admin. Hanya-tambah. |
| `activity_log` | Aktivitas pengguna sendiri (beranda siswa). |
| `course_visits` | Waktu terakhir pengguna membuka ruang mapel (daftar "terakhir dibuka"). |

## View

| View | Dibaca oleh | Isi |
|---|---|---|
| `people` | Semua peran | Nama dan peran pengguna yang belum dihapus (tanpa data pribadi lain). |
| `v_pengumpulan_siswa` | Siswa | Pengumpulan milik siswa; nilai dan komentar dikosongkan bila disembunyikan guru (R-18). |
| `v_percobaan_siswa` | Siswa | Percobaan kuis milik siswa; nilai dikosongkan bila disembunyikan. |
| `v_rekap_nilai` | Siswa, guru, wali kelas, Admin | Rata-rata tugas, kuis, dan gabungan tanpa bobot per siswa per ruang mapel (R-24). |
| `v_rekap_presensi` | Siswa, guru, wali kelas, Admin | Hitungan Hadir/Sakit/Izin/Alpa dan persentase sejak siswa masuk kelas (R-23). |

## Memperbarui gambar

`erd.png` dan `erd.svg` dibuat dari blok `mermaid` di atas:

```bash
npx -y @mermaid-js/mermaid-cli -i docs/ERD.md -o docs/erd.svg
npx -y @mermaid-js/mermaid-cli -i docs/ERD.md -o docs/erd.png -s 2 -b white
```

Bila mermaid-cli membuat berkas bernomor (misalnya `erd-1.svg`), ganti namanya menjadi `erd.svg` / `erd.png`.
Setiap kali menambah migrasi yang mengubah tabel, perbarui diagram dan daftar tabel di dokumen ini.
