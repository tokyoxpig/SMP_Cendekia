# ERD LMS Cendekia

Skema basis data (Supabase Postgres) setelah semua migrasi di `supabase/migrations/` dijalankan.
Gambar siap pakai: [`erd.png`](erd.png) dan [`erd.svg`](erd.svg).

Catatan membaca diagram:
- `PK` kunci utama, `FK` kunci asing, `UK` unik.
- Kolom `created_by`, `graded_by`, dan `recorded_by` juga mengacu ke `profiles`, tetapi garisnya tidak digambar agar diagram tetap terbaca.
- `profiles.role` menentukan peran: `admin`, `guru`, atau `siswa`. Satu tabel `profiles` dipakai untuk ketiganya.
- `teaching_assignments` (kelas-mapel) adalah pusat isi pembelajaran: satu mata pelajaran di satu kelas dengan satu guru pengampu.
- `audit_logs` tidak punya FK; tabel ini diisi trigger untuk setiap perubahan data penting.

```mermaid
erDiagram
    auth_users ||--|| profiles : "akun login"
    semesters ||--o{ classes : "memiliki"
    profiles |o--o{ classes : "wali kelas"
    classes ||--o{ class_students : "berisi"
    profiles ||--o{ class_students : "siswa"
    classes ||--o{ teaching_assignments : "diajar di"
    subjects ||--o{ teaching_assignments : "mapel"
    profiles ||--o{ teaching_assignments : "guru pengampu"

    teaching_assignments ||--o{ course_sections : "minggu"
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

    quizzes ||--o{ quiz_questions : "soal"
    quizzes ||--o{ quiz_attempts : "dikerjakan"
    profiles ||--o{ quiz_attempts : "siswa"
    quiz_attempts ||--o{ quiz_answers : "jawaban"
    quiz_questions ||--o{ quiz_answers : "untuk soal"

    meetings ||--o{ attendance : "presensi"
    profiles ||--o{ attendance : "siswa"

    profiles ||--o{ course_visits : "pengunjung"
    profiles ||--o{ activity_log : "pelaku"

    auth_users {
        uuid id PK
        text email
    }
    profiles {
        uuid id PK,FK "auth.users"
        user_role role "admin | guru | siswa"
        text username UK
        text full_name
        text nomor_induk "NIS/NISN atau NIP"
        char gender "L | P"
        text phone
        boolean is_active
        timestamptz deleted_at "soft delete"
        timestamptz created_at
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
        timestamptz created_at
    }
    teaching_assignments {
        uuid id PK
        uuid class_id FK
        uuid subject_id FK
        uuid teacher_id FK
        smallint bobot_tugas "bobot kuis = 100 - ini"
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
        timestamptz due_at
        boolean allow_late
        text_array submission_types "pdf, word, ppt, gambar, tautan"
        text file_path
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
        text file_path
        text file_name
        integer file_size
        text link_url
        text note
        timestamptz submitted_at
        boolean is_late
        numeric score "0-100"
        text feedback
        timestamptz graded_at
        uuid graded_by FK
        timestamptz updated_at
    }
    quizzes {
        uuid id PK
        uuid ta_id FK
        uuid section_id FK
        text title
        text description
        integer duration_minutes
        timestamptz opens_at
        timestamptz closes_at
        boolean shuffle_questions
        boolean shuffle_options
        text review_mode "nilai | setelah_tutup | langsung"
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
        jsonb options
        integer correct_index
        numeric points
        timestamptz created_at
    }
    quiz_attempts {
        uuid id PK
        uuid quiz_id FK "UK bersama student_id"
        uuid student_id FK
        timestamptz started_at
        timestamptz deadline_at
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
        date meeting_date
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
        text action "INSERT | UPDATE | DELETE"
        jsonb old_data
        jsonb new_data
        uuid actor_id
        user_role actor_role
        timestamptz created_at
    }
```

## Daftar tabel

| Tabel | Isi |
|---|---|
| `profiles` | Data semua pengguna (admin, guru, siswa); terhubung 1:1 dengan akun login Supabase `auth.users`. |
| `semesters` | Tahun ajaran dan periode; hanya satu yang aktif. |
| `subjects` | Mata pelajaran beserta kode dan warna penanda. |
| `classes` | Rombongan belajar per semester (VII–IX) dengan wali kelas. |
| `class_students` | Siswa anggota tiap kelas. |
| `teaching_assignments` | Kelas-mapel: mata pelajaran di satu kelas, guru pengampu, dan bobot nilai. |
| `course_sections` | Minggu/topik di outline kelas-mapel. |
| `materials` | Materi (teks, berkas, tautan). |
| `tasks` | Tugas beserta tenggat, aturan terlambat, dan format pengumpulan. |
| `submissions` | Pengumpulan tugas siswa dan nilainya. |
| `quizzes` | Kuis beserta durasi, jadwal, acak soal, dan mode pembahasan. |
| `quiz_questions` | Soal pilihan ganda dan esai. |
| `quiz_attempts` | Pengerjaan kuis (satu kali per siswa) dan skor totalnya. |
| `quiz_answers` | Jawaban per soal dan skornya. |
| `meetings` | Pertemuan untuk presensi. |
| `attendance` | Status kehadiran siswa per pertemuan. |
| `course_visits` | Waktu terakhir pengguna membuka kelas-mapel. |
| `activity_log` | Aktivitas pengguna sendiri (beranda siswa). |
| `audit_logs` | Riwayat perubahan data untuk admin. |

Tampilan rekap nilai `v_rekap_nilai` adalah *view* (bukan tabel) yang menghitung nilai tugas, kuis, dan nilai akhir per siswa per kelas-mapel.
