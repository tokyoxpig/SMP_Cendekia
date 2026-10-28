-- Tugas dan pengumpulan PRD v1.3 (US-06, US-07, T-05, T-06, T-07)
--  1. Setelan per tugas: tanggal buka, batas jumlah dan ukuran berkas, visibilitas
--     nilai, jenis pengumpulan teks; perubahan setelan tercatat di log
--  2. Pengumpulan: banyak berkas (tabel submission_files), jawaban teks, waktu
--     pertama kali dikumpulkan, dikembalikan untuk revisi
--  3. Pembebasan siswa dari tugas (task_exemptions)
--  4. Siswa menulis jawaban hanya lewat submit_task() dan membaca lewat view
--     v_pengumpulan_siswa yang mengosongkan nilai tersembunyi (R-18, TR-10)
--  5. Rekap: tugas tersembunyi tidak dihitung untuk siswa, siswa yang dibebaskan
--     dan tugas bertenggat sebelum siswa masuk kelas tidak dihitung
-- Kolom lama submissions.file_* dan is_late dibiarkan (tidak dipakai lagi) agar
-- cabang lain yang belum pindah tidak langsung rusak.

-- -------------------------------------------------------------
-- 1. Setelan tugas
-- -------------------------------------------------------------
alter table public.tasks
  add column if not exists opens_at timestamptz,
  add column if not exists max_files smallint not null default 3,
  add column if not exists max_file_mb smallint not null default 5,
  add column if not exists nilai_tampil boolean not null default false;

-- Tugas lama: dibuka sejak dibuat, batas berkas 10 MB seperti sebelumnya, nilai tetap tampil
update public.tasks set opens_at = least(created_at, due_at) where opens_at is null;
update public.tasks set max_file_mb = 10, nilai_tampil = true
where created_at < now();

-- Tugas tanpa tanggal buka (mis. hasil salinan) dibuka sejak dibuat, paling lambat saat tenggat
create or replace function public.tasks_default_opens()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.opens_at := coalesce(new.opens_at, least(now(), new.due_at));
  return new;
end;
$$;
drop trigger if exists tasks_default_opens on public.tasks;
create trigger tasks_default_opens before insert on public.tasks
  for each row execute function public.tasks_default_opens();

alter table public.tasks
  alter column opens_at set not null,
  add constraint tasks_max_files_range check (max_files between 1 and 10),
  add constraint tasks_max_file_mb_range check (max_file_mb between 1 and 10),
  add constraint tasks_opens_before_due check (opens_at <= due_at);

alter table public.tasks drop constraint if exists tasks_submission_types_valid;
alter table public.tasks add constraint tasks_submission_types_valid
  check (cardinality(submission_types) > 0
         and submission_types <@ array['pdf', 'word', 'ppt', 'gambar', 'tautan', 'teks']);

-- Setelan penilaian tercatat di log (T-05). Isi petunjuk tidak ikut dicatat.
drop trigger if exists tasks_audit on public.tasks;
create trigger tasks_audit
  after insert or update or delete on public.tasks
  for each row execute function public.audit_trigger(
    'id', 'ta_id', 'title', 'opens_at', 'due_at', 'allow_late', 'max_files', 'max_file_mb',
    'nilai_tampil', 'submission_types', 'is_published');

-- -------------------------------------------------------------
-- 2. Pengumpulan
-- -------------------------------------------------------------
alter table public.submissions
  add column if not exists text_answer text,
  add column if not exists first_submitted_at timestamptz,
  add column if not exists returned_at timestamptz;

update public.submissions set first_submitted_at = submitted_at where first_submitted_at is null;

-- Jawaban boleh berupa berkas (tabel terpisah), tautan, atau teks; submit_task() yang memeriksa
alter table public.submissions drop constraint if exists submissions_check;
alter table public.submissions add constraint submissions_text_length check (text_answer is null or length(text_answer) <= 20000);

create table if not exists public.submission_files (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions (id) on delete cascade,
  file_path text not null,
  file_name text not null,
  file_size integer not null check (file_size > 0 and file_size <= 10485760),
  created_at timestamptz not null default now(),
  unique (submission_id, file_path)
);
create index if not exists submission_files_submission_idx on public.submission_files (submission_id);

insert into public.submission_files (submission_id, file_path, file_name, file_size)
select id, file_path, coalesce(file_name, 'Berkas'), coalesce(nullif(file_size, 0), 1)
from public.submissions
where file_path is not null
on conflict do nothing;

-- Log pengumpulan hanya mencatat penilaian dan statusnya, bukan isi jawaban (T-05, TR-06)
drop trigger if exists submissions_audit on public.submissions;
create trigger submissions_audit
  after insert or update or delete on public.submissions
  for each row execute function public.audit_trigger(
    'id', 'task_id', 'student_id', 'score', 'feedback', 'graded_at', 'returned_at', 'first_submitted_at');

-- Pemilik pengumpulan, dipakai policy tanpa membuka tabel submissions bagi siswa
create or replace function public.my_submission(p_submission uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.submissions where id = p_submission and student_id = public.current_uid())
$$;

create or replace function public.submission_ta(p_submission uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select t.ta_id from public.submissions s join public.tasks t on t.id = s.task_id where s.id = p_submission
$$;

revoke execute on function public.my_submission(uuid), public.submission_ta(uuid) from public, anon;
grant execute on function public.my_submission(uuid), public.submission_ta(uuid) to authenticated;

alter table public.submission_files enable row level security;
grant select on public.submission_files to authenticated;
drop policy if exists submission_files_select on public.submission_files;
create policy submission_files_select on public.submission_files for select to authenticated
  using (public.my_submission(submission_id)
         or public.teaches(public.submission_ta(submission_id))
         or public.is_admin()
         or public.wali_of_ta(public.submission_ta(submission_id)));

-- Siswa tidak lagi membaca atau menulis tabel submissions langsung
drop policy if exists submissions_select on public.submissions;
create policy submissions_select on public.submissions for select to authenticated
  using (public.teaches(public.task_ta(task_id)) or public.is_admin() or public.wali_of_ta(public.task_ta(task_id)));
drop policy if exists submissions_student_insert on public.submissions;
drop policy if exists submissions_student_update on public.submissions;

-- -------------------------------------------------------------
-- 3. Pembebasan siswa dari tugas (US-06)
-- -------------------------------------------------------------
create table if not exists public.task_exemptions (
  task_id uuid not null references public.tasks (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  created_by uuid default public.current_uid() references public.profiles (id),
  created_at timestamptz not null default now(),
  primary key (task_id, student_id)
);
alter table public.task_exemptions enable row level security;
grant select, insert, delete on public.task_exemptions to authenticated;
drop policy if exists task_exemptions_select on public.task_exemptions;
create policy task_exemptions_select on public.task_exemptions for select to authenticated
  using (student_id = public.current_uid() or public.teaches(public.task_ta(task_id))
         or public.is_admin() or public.wali_of_ta(public.task_ta(task_id)));
drop policy if exists task_exemptions_teacher_insert on public.task_exemptions;
create policy task_exemptions_teacher_insert on public.task_exemptions for insert to authenticated
  with check (public.teaches(public.task_ta(task_id)) and public.teaches_student(student_id));
drop policy if exists task_exemptions_teacher_delete on public.task_exemptions;
create policy task_exemptions_teacher_delete on public.task_exemptions for delete to authenticated
  using (public.teaches(public.task_ta(task_id)));

drop trigger if exists task_exemptions_audit on public.task_exemptions;
create trigger task_exemptions_audit
  after insert or delete on public.task_exemptions
  for each row execute function public.audit_trigger('task_id', 'student_id');

-- -------------------------------------------------------------
-- 4a. Trigger penjaga: siswa (lewat submit_task) dan guru (menilai/mengembalikan)
-- -------------------------------------------------------------
create or replace function public.submissions_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.user_role := public.auth_role();
begin
  -- Skrip seed / CLI tidak membawa pengguna
  if public.current_uid() is null then
    return new;
  end if;

  if v_role = 'siswa' then
    if tg_op = 'UPDATE' then
      if old.graded_at is not null then
        raise exception 'Tugas ini sudah dinilai, jawaban tidak bisa diganti lagi';
      end if;
      if new.task_id <> old.task_id or new.student_id <> old.student_id then
        raise exception 'Data pengumpulan tidak valid';
      end if;
      new.returned_at := old.returned_at;
    end if;
    new.submitted_at       := now();
    new.first_submitted_at := coalesce(old.first_submitted_at, now());
    new.is_late            := new.first_submitted_at > (select due_at from public.tasks where id = new.task_id);
    new.score              := null;
    new.feedback           := case when tg_op = 'UPDATE' then old.feedback end;
    new.graded_at          := null;
    new.graded_by          := null;
    return new;
  end if;

  if v_role = 'guru' and tg_op = 'UPDATE' then
    new.task_id            := old.task_id;
    new.student_id         := old.student_id;
    new.file_path          := old.file_path;
    new.file_name          := old.file_name;
    new.file_size          := old.file_size;
    new.link_url           := old.link_url;
    new.text_answer        := old.text_answer;
    new.note               := old.note;
    new.submitted_at       := old.submitted_at;
    new.first_submitted_at := old.first_submitted_at;
    new.is_late            := old.is_late;
    if new.returned_at is distinct from old.returned_at and new.returned_at is not null then
      new.returned_at := now();
    end if;
    if new.score is distinct from old.score or new.feedback is distinct from old.feedback then
      new.graded_at := case when new.score is null then null else now() end;
      new.graded_by := case when new.score is null then null else public.current_uid() end;
    else
      new.graded_at := old.graded_at;
      new.graded_by := old.graded_by;
    end if;
    return new;
  end if;

  raise exception 'Kamu tidak memiliki izin untuk mengubah pengumpulan ini';
end;
$$;

-- -------------------------------------------------------------
-- 4b. Mengumpulkan / mengganti jawaban (US-07)
-- p_files: daftar lengkap berkas setelah perubahan [{path, name, size}];
-- berkas lama yang tidak ada di daftar dikembalikan di "removed" agar server
-- menghapusnya dari penyimpanan.
-- -------------------------------------------------------------
create or replace function public.submit_task(p_task uuid, p_files jsonb, p_link text, p_text text, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.current_uid();
  v_task public.tasks;
  v_sub public.submissions;
  v_now timestamptz := now();
  v_files jsonb := coalesce(p_files, '[]'::jsonb);
  v_link text := nullif(btrim(coalesce(p_link, '')), '');
  v_text text := nullif(btrim(coalesce(p_text, '')), '');
  v_file jsonb;
  v_removed jsonb;
  v_revision boolean;
begin
  if v_uid is null or public.auth_role() is distinct from 'siswa' then
    raise exception 'Hanya siswa yang bisa mengumpulkan tugas';
  end if;
  select * into v_task from public.tasks where id = p_task;
  if not found or not v_task.is_published or not public.enrolled(v_task.ta_id) then
    raise exception 'Tugas tidak ditemukan';
  end if;
  if exists (select 1 from public.task_exemptions where task_id = p_task and student_id = v_uid) then
    raise exception 'Kamu dibebaskan dari tugas ini';
  end if;
  if v_now < v_task.opens_at then
    raise exception 'Tugas ini belum dibuka';
  end if;

  select * into v_sub from public.submissions where task_id = p_task and student_id = v_uid for update;
  if found and v_sub.graded_at is not null then
    raise exception 'Tugas ini sudah dinilai, jawaban tidak bisa diganti lagi';
  end if;
  -- Jawaban yang dikembalikan untuk revisi boleh dikirim ulang walau tenggat lewat
  v_revision := found and v_sub.returned_at is not null and v_sub.returned_at > v_sub.submitted_at;
  if v_now > v_task.due_at and not v_task.allow_late and not v_revision then
    raise exception 'Tenggat sudah lewat dan tugas ini tidak menerima pengumpulan terlambat';
  end if;

  if jsonb_typeof(v_files) <> 'array' then
    raise exception 'Data berkas tidak valid';
  end if;
  if jsonb_array_length(v_files) = 0 and v_link is null and v_text is null then
    raise exception 'Lampirkan berkas, kirim tautan, atau tulis jawaban terlebih dahulu';
  end if;
  if jsonb_array_length(v_files) > v_task.max_files then
    raise exception 'Tugas ini menerima paling banyak % berkas', v_task.max_files;
  end if;
  for v_file in select * from jsonb_array_elements(v_files) loop
    if (v_file ->> 'path') is null or (v_file ->> 'path') not like p_task || '/' || v_uid || '/%' then
      raise exception 'Berkas tidak valid. Unggah ulang berkasnya';
    end if;
    if public.file_kind(v_file ->> 'name') is null or not (public.file_kind(v_file ->> 'name') = any (v_task.submission_types)) then
      raise exception 'Format berkas % tidak diterima untuk tugas ini', v_file ->> 'name';
    end if;
    if coalesce((v_file ->> 'size')::bigint, 0) > v_task.max_file_mb::bigint * 1048576 then
      raise exception 'Berkas % melebihi batas % MB', v_file ->> 'name', v_task.max_file_mb;
    end if;
  end loop;
  if v_link is not null then
    if not ('tautan' = any (v_task.submission_types)) then
      raise exception 'Tugas ini tidak menerima pengumpulan berupa tautan';
    end if;
    if v_link !~* '^https?://' then
      raise exception 'Tautan harus diawali https://';
    end if;
  end if;
  if v_text is not null and not ('teks' = any (v_task.submission_types)) then
    raise exception 'Tugas ini tidak menerima jawaban berupa teks';
  end if;

  if v_sub.id is null then
    insert into public.submissions (task_id, student_id, link_url, text_answer, note)
    values (p_task, v_uid, v_link, v_text, nullif(btrim(coalesce(p_note, '')), ''))
    returning * into v_sub;
  else
    update public.submissions
       set link_url = v_link, text_answer = v_text, note = nullif(btrim(coalesce(p_note, '')), ''),
           file_path = null, file_name = null, file_size = null
     where id = v_sub.id
    returning * into v_sub;
  end if;

  select coalesce(jsonb_agg(f.file_path), '[]'::jsonb) into v_removed
  from public.submission_files f
  where f.submission_id = v_sub.id
    and f.file_path not in (select e ->> 'path' from jsonb_array_elements(v_files) e);
  delete from public.submission_files f
  where f.submission_id = v_sub.id
    and f.file_path not in (select e ->> 'path' from jsonb_array_elements(v_files) e);
  insert into public.submission_files (submission_id, file_path, file_name, file_size)
  select v_sub.id, e ->> 'path', left(e ->> 'name', 200), (e ->> 'size')::int
  from jsonb_array_elements(v_files) e
  on conflict (submission_id, file_path) do nothing;

  return jsonb_build_object('id', v_sub.id, 'removed', v_removed, 'late', v_sub.first_submitted_at > v_task.due_at);
end;
$$;

revoke execute on function public.submit_task(uuid, jsonb, text, text, text) from public, anon;
grant execute on function public.submit_task(uuid, jsonb, text, text, text) to authenticated;

-- -------------------------------------------------------------
-- 4c. Bacaan siswa: nilai dan komentar kosong bila guru belum menampilkannya
-- View berjalan dengan hak pemilik, jadi barisnya dibatasi ke siswa itu sendiri.
-- -------------------------------------------------------------
drop view if exists public.v_pengumpulan_siswa;
create view public.v_pengumpulan_siswa with (security_barrier = true) as
select s.id,
       s.task_id,
       s.student_id,
       s.link_url,
       s.text_answer,
       s.note,
       s.first_submitted_at,
       s.submitted_at,
       s.returned_at,
       s.graded_at is not null as dinilai,
       case when t.nilai_tampil then s.graded_at end as graded_at,
       case when t.nilai_tampil then s.score end as score,
       case when t.nilai_tampil or s.graded_at is null then s.feedback end as feedback,
       coalesce((select jsonb_agg(jsonb_build_object('path', f.file_path, 'name', f.file_name, 'size', f.file_size) order by f.created_at)
                 from public.submission_files f where f.submission_id = s.id), '[]'::jsonb) as files
from public.submissions s
join public.tasks t on t.id = s.task_id
where s.student_id = public.current_uid();

revoke all on public.v_pengumpulan_siswa from public, anon;
grant select on public.v_pengumpulan_siswa to authenticated;

-- -------------------------------------------------------------
-- 5. Rekap nilai (R-17, R-18, R-24)
-- Berjalan dengan hak pemilik agar siswa tetap bisa membaca rekapnya walau
-- tidak membaca tabel submissions; barisnya dibatasi seperti RLS.
-- -------------------------------------------------------------
-- Siswa lama dianggap masuk kelas sejak awal semester
alter table public.class_students disable trigger class_students_audit;
update public.class_students cs
   set created_at = least(cs.created_at, coalesce(se.starts_on::timestamp at time zone 'Asia/Jakarta', se.created_at))
  from public.classes c join public.semesters se on se.id = c.semester_id
 where c.id = cs.class_id and cs.created_at > coalesce(se.starts_on::timestamp at time zone 'Asia/Jakarta', se.created_at);
alter table public.class_students enable trigger class_students_audit;

drop view if exists public.v_rekap_nilai;
create view public.v_rekap_nilai with (security_barrier = true) as
with roster as (
  select ta.id as ta_id, ta.class_id, ta.subject_id, cs.student_id, cs.created_at as joined_at
  from public.teaching_assignments ta
  join public.class_students cs on cs.class_id = ta.class_id
  where ta.deleted_at is null
    and (cs.student_id = public.current_uid() or public.teaches(ta.id) or public.is_admin() or public.wali_of_ta(ta.id))
), viewer as (
  select public.auth_role() = 'siswa' as is_student
), tugas as (
  select r.ta_id, r.student_id,
         avg(x.nilai) as nilai_tugas,
         sum(x.nilai) as jumlah,
         count(x.nilai) as dihitung,
         count(t.id) as tugas_total,
         count(s.id) as tugas_dikumpulkan,
         count(s.graded_at) as tugas_dinilai
  from roster r
  cross join viewer v
  join public.tasks t on t.ta_id = r.ta_id and t.is_published
       -- tugas yang tenggatnya sebelum siswa masuk kelas tidak dihitung
       and t.due_at >= r.joined_at
       -- nilai tersembunyi tidak ikut rekap yang dibaca siswa
       and (t.nilai_tampil or not v.is_student)
  left join public.task_exemptions e on e.task_id = t.id and e.student_id = r.student_id
  left join public.submissions s on s.task_id = t.id and s.student_id = r.student_id
  cross join lateral (
    select case
             when s.graded_at is not null then s.score
             when s.id is null and t.due_at < now() then 0::numeric
             else null::numeric
           end as nilai
  ) x
  where e.task_id is null
  group by r.ta_id, r.student_id
), kuis as (
  select r.ta_id, r.student_id,
         avg(x.nilai) as nilai_kuis,
         sum(x.nilai) as jumlah,
         count(x.nilai) as dihitung,
         count(q.id) as kuis_total,
         count(a.id) filter (where a.submitted_at is not null) as kuis_dikerjakan
  from roster r
  join public.quizzes q on q.ta_id = r.ta_id and q.is_published
  left join public.quiz_attempts a on a.quiz_id = q.id and a.student_id = r.student_id
  cross join lateral (
    select case
             when a.is_final then a.total_score
             when a.id is null and q.closes_at is not null and q.closes_at < now() then 0::numeric
             else null::numeric
           end as nilai
  ) x
  group by r.ta_id, r.student_id
)
select r.ta_id, r.class_id, r.subject_id, r.student_id,
       round(tg.nilai_tugas, 1) as nilai_tugas,
       round(kz.nilai_kuis, 1) as nilai_kuis,
       round((coalesce(tg.jumlah, 0) + coalesce(kz.jumlah, 0))
             / nullif(coalesce(tg.dihitung, 0) + coalesce(kz.dihitung, 0), 0)::numeric, 1) as rata_rata,
       coalesce(tg.tugas_total, 0) as tugas_total,
       coalesce(tg.tugas_dikumpulkan, 0) as tugas_dikumpulkan,
       coalesce(tg.tugas_dinilai, 0) as tugas_dinilai,
       coalesce(kz.kuis_total, 0) as kuis_total,
       coalesce(kz.kuis_dikerjakan, 0) as kuis_dikerjakan
from roster r
left join tugas tg on tg.ta_id = r.ta_id and tg.student_id = r.student_id
left join kuis kz on kz.ta_id = r.ta_id and kz.student_id = r.student_id;

revoke all on public.v_rekap_nilai from public, anon;
grant select on public.v_rekap_nilai to authenticated;
