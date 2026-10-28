-- =============================================================
-- LMS SMP Cendekia Darussalam Aceh
-- 01. Skema dasar: tipe, tabel, indeks
-- =============================================================

create type public.user_role as enum ('admin', 'guru', 'siswa', 'ortu');
create type public.attendance_status as enum ('hadir', 'sakit', 'izin', 'alpa');
create type public.question_type as enum ('pg', 'esai');

-- Kolom updated_at otomatis
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -------------------------------------------------------------
-- Pengguna
-- -------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  role         public.user_role not null,
  username     text not null unique check (username ~ '^[a-z0-9._]{3,32}$'),
  full_name    text not null check (length(trim(full_name)) > 0),
  nomor_induk  text,             -- NIS/NISN untuk siswa, NIP/NIY untuk guru
  gender       char(1) check (gender in ('L', 'P')),
  phone        text,
  is_active    boolean not null default true,
  deleted_at   timestamptz,      -- soft delete (R-10)
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role) where deleted_at is null;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- -------------------------------------------------------------
-- Data master akademik
-- -------------------------------------------------------------
create table public.semesters (
  id            uuid primary key default gen_random_uuid(),
  tahun_ajaran  text not null check (tahun_ajaran ~ '^\d{4}/\d{4}$'),
  periode       text not null check (periode in ('Ganjil', 'Genap')),
  is_active     boolean not null default false,
  starts_on     date,
  ends_on       date,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (tahun_ajaran, periode)
);
-- Hanya satu semester aktif pada satu waktu (US-3)
create unique index semesters_one_active on public.semesters ((true)) where is_active;
create trigger semesters_touch before update on public.semesters
  for each row execute function public.touch_updated_at();

create table public.subjects (
  id          uuid primary key default gen_random_uuid(),
  kode        text not null unique check (kode ~ '^[A-Z0-9-]{2,12}$'),
  nama        text not null,
  color       text not null default 'daun'
              check (color in ('daun', 'laut', 'senja', 'bata', 'ungu', 'zaitun', 'langit', 'tanah')),
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger subjects_touch before update on public.subjects
  for each row execute function public.touch_updated_at();

create table public.classes (
  id             uuid primary key default gen_random_uuid(),
  semester_id    uuid not null references public.semesters (id),
  nama           text not null,                 -- contoh: IX-A
  tingkat        smallint not null check (tingkat between 7 and 9),
  wali_kelas_id  uuid references public.profiles (id),
  deleted_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (semester_id, nama)
);
create trigger classes_touch before update on public.classes
  for each row execute function public.touch_updated_at();

create table public.class_students (
  class_id    uuid not null references public.classes (id) on delete cascade,
  student_id  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (class_id, student_id)
);
create index class_students_student_idx on public.class_students (student_id);

-- Seorang siswa hanya boleh berada di satu kelas per semester
create or replace function public.check_one_class_per_semester()
returns trigger
language plpgsql
as $$
begin
  if exists (
    select 1
    from public.class_students cs
    join public.classes c on c.id = cs.class_id
    where cs.student_id = new.student_id
      and cs.class_id <> new.class_id
      and c.semester_id = (select semester_id from public.classes where id = new.class_id)
  ) then
    raise exception 'Siswa sudah terdaftar di kelas lain pada semester ini'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger class_students_one_class before insert or update on public.class_students
  for each row execute function public.check_one_class_per_semester();

create table public.parent_students (
  parent_id   uuid not null references public.profiles (id) on delete cascade,
  student_id  uuid not null references public.profiles (id) on delete cascade,
  hubungan    text not null default 'Wali' check (hubungan in ('Ayah', 'Ibu', 'Wali')),
  created_at  timestamptz not null default now(),
  primary key (parent_id, student_id)
);
create index parent_students_student_idx on public.parent_students (student_id);

-- "Kelas-mapel": satu mata pelajaran di satu kelas, diampu satu guru
create table public.teaching_assignments (
  id           uuid primary key default gen_random_uuid(),
  class_id     uuid not null references public.classes (id),
  subject_id   uuid not null references public.subjects (id),
  teacher_id   uuid not null references public.profiles (id),
  bobot_tugas  smallint not null default 50 check (bobot_tugas between 0 and 100), -- bobot kuis = 100 - bobot_tugas
  deleted_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index teaching_assignments_unique
  on public.teaching_assignments (class_id, subject_id) where deleted_at is null;
create index teaching_assignments_teacher_idx on public.teaching_assignments (teacher_id);
create trigger teaching_assignments_touch before update on public.teaching_assignments
  for each row execute function public.touch_updated_at();

-- -------------------------------------------------------------
-- Pembelajaran
-- -------------------------------------------------------------
create table public.materials (
  id            uuid primary key default gen_random_uuid(),
  ta_id         uuid not null references public.teaching_assignments (id) on delete cascade,
  title         text not null check (length(trim(title)) > 0),
  body          text,
  file_path     text,
  file_name     text,
  file_size     integer check (file_size <= 10485760),
  link_url      text check (link_url is null or link_url ~* '^https?://'),
  is_published  boolean not null default true,
  created_by    uuid references public.profiles (id) default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index materials_ta_idx on public.materials (ta_id, created_at desc);
create trigger materials_touch before update on public.materials
  for each row execute function public.touch_updated_at();

create table public.tasks (
  id            uuid primary key default gen_random_uuid(),
  ta_id         uuid not null references public.teaching_assignments (id) on delete cascade,
  title         text not null check (length(trim(title)) > 0),
  instructions  text,
  due_at        timestamptz not null,
  allow_late    boolean not null default true,  -- R-02: true = diterima berlabel "Terlambat", false = ditolak
  file_path     text,                            -- lampiran soal dari guru (opsional)
  file_name     text,
  link_url      text check (link_url is null or link_url ~* '^https?://'),
  is_published  boolean not null default true,
  created_by    uuid references public.profiles (id) default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index tasks_ta_idx on public.tasks (ta_id, due_at);
create trigger tasks_touch before update on public.tasks
  for each row execute function public.touch_updated_at();

create table public.submissions (
  id            uuid primary key default gen_random_uuid(),
  task_id       uuid not null references public.tasks (id) on delete cascade,
  student_id    uuid not null references public.profiles (id) on delete cascade,
  file_path     text,
  file_name     text,
  file_size     integer check (file_size <= 10485760),
  link_url      text check (link_url is null or link_url ~* '^https?://'),
  note          text,
  submitted_at  timestamptz not null default now(),
  is_late       boolean not null default false,
  score         numeric(5, 2) check (score between 0 and 100),
  feedback      text,
  graded_at     timestamptz,
  graded_by     uuid references public.profiles (id),
  updated_at    timestamptz not null default now(),
  unique (task_id, student_id),
  -- R-11/R-13: wajib berkas atau tautan
  check (file_path is not null or link_url is not null)
);
create index submissions_student_idx on public.submissions (student_id);
create trigger submissions_touch before update on public.submissions
  for each row execute function public.touch_updated_at();

create table public.quizzes (
  id                uuid primary key default gen_random_uuid(),
  ta_id             uuid not null references public.teaching_assignments (id) on delete cascade,
  title             text not null check (length(trim(title)) > 0),
  description       text,
  duration_minutes  integer not null check (duration_minutes between 1 and 240),
  opens_at          timestamptz,
  closes_at         timestamptz,
  is_published      boolean not null default false,
  created_by        uuid references public.profiles (id) default auth.uid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (closes_at is null or opens_at is null or closes_at > opens_at)
);
create index quizzes_ta_idx on public.quizzes (ta_id);
create trigger quizzes_touch before update on public.quizzes
  for each row execute function public.touch_updated_at();

create table public.quiz_questions (
  id             uuid primary key default gen_random_uuid(),
  quiz_id        uuid not null references public.quizzes (id) on delete cascade,
  position       integer not null default 0,
  type           public.question_type not null,
  prompt         text not null check (length(trim(prompt)) > 0),
  options        jsonb,             -- array teks pilihan untuk PG
  correct_index  integer,           -- kunci jawaban PG; siswa tidak pernah membaca tabel ini langsung
  points         numeric(5, 2) not null default 1 check (points > 0),
  created_at     timestamptz not null default now(),
  -- US-6: soal PG tanpa kunci jawaban ditolak
  constraint quiz_questions_pg_valid check (
    (type = 'esai' and options is null and correct_index is null)
    or (
      type = 'pg'
      and jsonb_typeof(options) = 'array'
      and jsonb_array_length(options) between 2 and 6
      and correct_index is not null
      and correct_index >= 0
      and correct_index < jsonb_array_length(options)
    )
  )
);
create index quiz_questions_quiz_idx on public.quiz_questions (quiz_id, position);

create table public.quiz_attempts (
  id            uuid primary key default gen_random_uuid(),
  quiz_id       uuid not null references public.quizzes (id) on delete cascade,
  student_id    uuid not null references public.profiles (id) on delete cascade,
  started_at    timestamptz not null default now(),
  deadline_at   timestamptz not null,
  submitted_at  timestamptz,
  auto_score    numeric(7, 2),   -- poin PG
  essay_score   numeric(7, 2),   -- poin esai
  max_points    numeric(7, 2),
  total_score   numeric(5, 2),   -- skala 0-100
  is_final      boolean not null default false,
  unique (quiz_id, student_id)   -- R-05: sekali kerja
);
create index quiz_attempts_student_idx on public.quiz_attempts (student_id);

create table public.quiz_answers (
  attempt_id    uuid not null references public.quiz_attempts (id) on delete cascade,
  question_id   uuid not null references public.quiz_questions (id) on delete cascade,
  choice_index  integer,
  essay_text    text,
  is_correct    boolean,
  score         numeric(5, 2),
  graded_at     timestamptz,
  graded_by     uuid references public.profiles (id),
  updated_at    timestamptz not null default now(),
  primary key (attempt_id, question_id)
);

create table public.meetings (
  id            uuid primary key default gen_random_uuid(),
  ta_id         uuid not null references public.teaching_assignments (id) on delete cascade,
  number        integer not null check (number > 0),
  meeting_date  date not null default current_date,
  topic         text,
  created_by    uuid references public.profiles (id) default auth.uid(),
  created_at    timestamptz not null default now(),
  unique (ta_id, number)
);

create table public.attendance (
  meeting_id   uuid not null references public.meetings (id) on delete cascade,
  student_id   uuid not null references public.profiles (id) on delete cascade,
  status       public.attendance_status not null,
  note         text,
  recorded_by  uuid references public.profiles (id) default auth.uid(),
  updated_at   timestamptz not null default now(),
  primary key (meeting_id, student_id)
);
create index attendance_student_idx on public.attendance (student_id);
create trigger attendance_touch before update on public.attendance
  for each row execute function public.touch_updated_at();

-- -------------------------------------------------------------
-- Log audit (TR-04, UU PDP Pasal 31)
-- -------------------------------------------------------------
create table public.audit_logs (
  id          bigint generated always as identity primary key,
  table_name  text not null,
  record_id   text,
  action      text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  old_data    jsonb,
  new_data    jsonb,
  actor_id    uuid,
  actor_role  public.user_role,
  created_at  timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_table_idx on public.audit_logs (table_name, created_at desc);
