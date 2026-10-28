-- Kuis PRD v1.3 (US-08, US-09, US-19, T-05, T-06)
--  1. Jadwal buka dan tutup wajib untuk kuis yang terbit; urutan soal dan opsi
--     selalu diacak per siswa; nilai kuis bisa disembunyikan (bawaan tampil)
--  2. Kunci jawaban pilihan ganda di tabel terpisah yang hanya terbaca guru pengampu
--  3. Kuis terkunci (soal, kunci, durasi, jadwal) setelah ada siswa yang mulai
--  4. Siswa membaca percobaannya lewat view yang mengosongkan nilai tersembunyi;
--     percobaan yang waktunya habis difinalkan otomatis saat dibaca
--  5. Reset percobaan oleh guru pengampu (tercatat lewat trigger audit)
--  6. Salin kuis menjadi draf tanpa jadwal; salinan tugas ikut membawa setelannya
--  7. Perubahan setelan kuis tercatat di log

-- -------------------------------------------------------------
-- 1. Setelan kuis
-- -------------------------------------------------------------
alter table public.quizzes add column if not exists nilai_tampil boolean not null default true;

-- Acak selalu aktif (R-19); kolom lama dibiarkan agar cabang lain tidak rusak
alter table public.quizzes alter column shuffle_questions set default true, alter column shuffle_options set default true;
update public.quizzes set shuffle_questions = true, shuffle_options = true where not (shuffle_questions and shuffle_options);

-- Kuis terbit tanpa jadwal: dibuka sejak dibuat, ditutup 14 hari lagi
update public.quizzes
   set opens_at = coalesce(opens_at, least(created_at, coalesce(closes_at, created_at))),
       closes_at = coalesce(closes_at, greatest(now(), coalesce(opens_at, created_at)) + interval '14 days')
 where is_published and (opens_at is null or closes_at is null);

alter table public.quizzes add constraint quizzes_published_scheduled
  check (not is_published or (opens_at is not null and closes_at is not null));

drop trigger if exists quizzes_audit on public.quizzes;
create trigger quizzes_audit
  after insert or update or delete on public.quizzes
  for each row execute function public.audit_trigger(
    'id', 'ta_id', 'title', 'duration_minutes', 'opens_at', 'closes_at', 'is_published', 'nilai_tampil');

-- Log percobaan cukup status dan nilainya
drop trigger if exists quiz_attempts_audit on public.quiz_attempts;
create trigger quiz_attempts_audit
  after insert or update or delete on public.quiz_attempts
  for each row execute function public.audit_trigger(
    'id', 'quiz_id', 'student_id', 'submitted_at', 'total_score', 'is_final');

-- -------------------------------------------------------------
-- 2. Kunci jawaban terpisah (T-06)
-- -------------------------------------------------------------
create or replace function public.question_quiz(p_question uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$ select quiz_id from public.quiz_questions where id = p_question $$;
revoke execute on function public.question_quiz(uuid) from public, anon;
grant execute on function public.question_quiz(uuid) to authenticated;

create table if not exists public.quiz_answer_keys (
  question_id uuid primary key references public.quiz_questions (id) on delete cascade,
  correct_index smallint not null check (correct_index >= 0)
);
alter table public.quiz_answer_keys enable row level security;
grant select, insert, update, delete on public.quiz_answer_keys to authenticated;
drop policy if exists quiz_answer_keys_teacher on public.quiz_answer_keys;
create policy quiz_answer_keys_teacher on public.quiz_answer_keys for all to authenticated
  using (public.teaches(public.quiz_ta(public.question_quiz(question_id))))
  with check (public.teaches(public.quiz_ta(public.question_quiz(question_id))));

insert into public.quiz_answer_keys (question_id, correct_index)
select id, correct_index from public.quiz_questions
where type = 'pg' and correct_index is not null
on conflict do nothing;

alter table public.quiz_questions drop constraint if exists quiz_questions_pg_valid;
alter table public.quiz_questions drop column if exists correct_index;
alter table public.quiz_questions add constraint quiz_questions_options_valid check (
  (type = 'esai' and options is null)
  or (type = 'pg' and jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 5)
);

-- Soal pilihan ganda wajib punya kunci yang menunjuk opsi yang ada; esai tanpa kunci.
-- Diperiksa di akhir transaksi agar soal dan kuncinya bisa disimpan berurutan.
create or replace function public.quiz_key_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_question uuid;
  v_q public.quiz_questions;
  v_key smallint;
begin
  -- Kolom tiap tabel dirujuk di cabang terpisah (PL/pgSQL memeriksa nama kolom saat dijalankan)
  if tg_table_name = 'quiz_questions' then
    v_question := new.id;
  elsif tg_op = 'DELETE' then
    v_question := old.question_id;
  else
    v_question := new.question_id;
  end if;
  select * into v_q from public.quiz_questions where id = v_question;
  if not found then
    return null;
  end if;
  select correct_index into v_key from public.quiz_answer_keys where question_id = v_question;
  if v_q.type = 'pg' and (v_key is null or v_key >= jsonb_array_length(v_q.options)) then
    raise exception 'Soal pilihan ganda wajib punya kunci jawaban pada salah satu pilihan';
  end if;
  if v_q.type = 'esai' and v_key is not null then
    raise exception 'Soal esai tidak memakai kunci jawaban';
  end if;
  return null;
end;
$$;

drop trigger if exists quiz_questions_key_check on public.quiz_questions;
create constraint trigger quiz_questions_key_check
  after insert or update on public.quiz_questions
  deferrable initially deferred
  for each row execute function public.quiz_key_check();
drop trigger if exists quiz_answer_keys_check on public.quiz_answer_keys;
create constraint trigger quiz_answer_keys_check
  after insert or update or delete on public.quiz_answer_keys
  deferrable initially deferred
  for each row execute function public.quiz_key_check();

-- -------------------------------------------------------------
-- 3. Kuis terkunci setelah ada percobaan (US-08)
-- -------------------------------------------------------------
create or replace function public.quiz_lock_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quiz uuid;
begin
  -- Skrip seed / CLI dan penghapusan berantai dari kuis tidak dibatasi
  if public.current_uid() is null then
    return coalesce(new, old);
  end if;
  if tg_table_name = 'quizzes' then
    -- Judul, deskripsi, minggu, terbit, dan visibilitas nilai tetap boleh diubah
    if new.duration_minutes is not distinct from old.duration_minutes
       and new.opens_at is not distinct from old.opens_at
       and new.closes_at is not distinct from old.closes_at then
      return new;
    end if;
    v_quiz := old.id;
  elsif tg_table_name = 'quiz_questions' then
    if tg_op = 'DELETE' then v_quiz := old.quiz_id; else v_quiz := new.quiz_id; end if;
  else
    if tg_op = 'DELETE' then v_quiz := public.question_quiz(old.question_id); else v_quiz := public.question_quiz(new.question_id); end if;
  end if;
  if exists (select 1 from public.quiz_attempts where quiz_id = v_quiz) then
    raise exception 'Kuis ini sudah dikerjakan siswa sehingga soal, durasi, dan jadwalnya terkunci. Pakai Salin Kuis untuk membuat versi baru.';
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists quizzes_lock on public.quizzes;
create trigger quizzes_lock before update on public.quizzes
  for each row execute function public.quiz_lock_guard();
drop trigger if exists quiz_questions_lock on public.quiz_questions;
create trigger quiz_questions_lock before insert or update or delete on public.quiz_questions
  for each row execute function public.quiz_lock_guard();
drop trigger if exists quiz_answer_keys_lock on public.quiz_answer_keys;
create trigger quiz_answer_keys_lock before insert or update or delete on public.quiz_answer_keys
  for each row execute function public.quiz_lock_guard();

-- -------------------------------------------------------------
-- 4a. Penilaian otomatis memakai tabel kunci
-- -------------------------------------------------------------
create or replace function public._finalize_attempt(p_attempt uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.quiz_attempts
  set submitted_at = least(now(), deadline_at)
  where id = p_attempt and submitted_at is null;

  -- Pilihan ganda dinilai otomatis
  update public.quiz_answers a
  set is_correct = (a.choice_index is not distinct from k.correct_index),
      score      = case when a.choice_index is not distinct from k.correct_index then q.points else 0 end,
      graded_at  = now()
  from public.quiz_questions q
  left join public.quiz_answer_keys k on k.question_id = q.id
  where q.id = a.question_id
    and a.attempt_id = p_attempt
    and q.type = 'pg';

  -- Esai yang tidak dijawab langsung bernilai 0 (tidak perlu dinilai guru)
  update public.quiz_answers a
  set score = 0, graded_at = now()
  from public.quiz_questions q
  where q.id = a.question_id
    and a.attempt_id = p_attempt
    and q.type = 'esai'
    and coalesce(trim(a.essay_text), '') = ''
    and a.graded_at is null;

  perform public._recompute_attempt(p_attempt);
end;
$$;

-- -------------------------------------------------------------
-- 4b. Lembar soal: selalu diacak; nilai kosong bila disembunyikan
-- -------------------------------------------------------------
create or replace function public.get_quiz_paper(p_attempt uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.quiz_attempts%rowtype;
  v_quiz    public.quizzes%rowtype;
begin
  select * into v_attempt
  from public.quiz_attempts
  where id = p_attempt and student_id = public.current_uid();
  if not found then
    raise exception 'Data pengerjaan tidak ditemukan';
  end if;

  if v_attempt.submitted_at is null and now() > v_attempt.deadline_at + interval '30 seconds' then
    perform public._finalize_attempt(p_attempt);
    select * into v_attempt from public.quiz_attempts where id = p_attempt;
  end if;

  select * into v_quiz from public.quizzes where id = v_attempt.quiz_id;

  return jsonb_build_object(
    'attempt_id',   v_attempt.id,
    'quiz_id',      v_quiz.id,
    'ta_id',        v_quiz.ta_id,
    'title',        v_quiz.title,
    'description',  v_quiz.description,
    'deadline_at',  v_attempt.deadline_at,
    'submitted_at', v_attempt.submitted_at,
    'server_now',   now(),
    'total_score',  case when v_quiz.nilai_tampil then v_attempt.total_score end,
    'is_final',     v_attempt.is_final,
    'nilai_tampil', v_quiz.nilai_tampil,
    'questions', case
      when v_attempt.submitted_at is not null then '[]'::jsonb
      else coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'id', q.id,
            'type', q.type,
            'prompt', q.prompt,
            'options', q.options,
            'option_order', case
              when q.type = 'pg' then (
                select jsonb_agg(i order by md5(v_attempt.id::text || q.id::text || i::text))
                from generate_series(0, jsonb_array_length(q.options) - 1) as i
              )
            end,
            'points', q.points,
            'choice_index', ans.choice_index,
            'essay_text', ans.essay_text
          ) order by md5(v_attempt.id::text || q.id::text)
        )
        from public.quiz_questions q
        left join public.quiz_answers ans
          on ans.question_id = q.id and ans.attempt_id = v_attempt.id
        where q.quiz_id = v_quiz.id
      ), '[]'::jsonb)
    end
  );
end;
$$;

create or replace function public.submit_quiz(p_attempt uuid, p_answers jsonb default '[]'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.quiz_attempts%rowtype;
  v_item    jsonb;
  v_show    boolean;
begin
  select * into v_attempt
  from public.quiz_attempts
  where id = p_attempt and student_id = public.current_uid();
  if not found then
    raise exception 'Data pengerjaan tidak ditemukan';
  end if;

  if v_attempt.submitted_at is null then
    -- Jawaban terakhir hanya diterima sampai batas waktu + toleransi jaringan 30 detik
    if now() <= v_attempt.deadline_at + interval '30 seconds' then
      for v_item in select * from jsonb_array_elements(coalesce(p_answers, '[]'::jsonb)) loop
        if exists (
          select 1 from public.quiz_questions
          where id = (v_item ->> 'question_id')::uuid and quiz_id = v_attempt.quiz_id
        ) then
          insert into public.quiz_answers (attempt_id, question_id, choice_index, essay_text, updated_at)
          values (p_attempt, (v_item ->> 'question_id')::uuid, (v_item ->> 'choice_index')::integer, v_item ->> 'essay_text', now())
          on conflict (attempt_id, question_id)
          do update set choice_index = excluded.choice_index,
                        essay_text   = excluded.essay_text,
                        updated_at   = now();
        end if;
      end loop;
    end if;
    perform public._finalize_attempt(p_attempt);
  end if;

  select * into v_attempt from public.quiz_attempts where id = p_attempt;
  select nilai_tampil into v_show from public.quizzes where id = v_attempt.quiz_id;
  return jsonb_build_object(
    'total_score', case when v_show then v_attempt.total_score end,
    'is_final', v_attempt.is_final
  );
end;
$$;

-- -------------------------------------------------------------
-- 4c. Finalisasi otomatis saat dibaca (US-09): percobaan yang waktunya habis
-- difinalkan walau halaman siswa sudah tertutup. Siswa memfinalkan miliknya,
-- guru pengampu dan wali kelas yang ada di ruang mapelnya, Admin semuanya.
-- -------------------------------------------------------------
create or replace function public.finalize_expired_attempts()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_count integer := 0;
begin
  if public.current_uid() is null then
    return 0;
  end if;
  for v_id in
    select a.id
    from public.quiz_attempts a
    join public.quizzes q on q.id = a.quiz_id
    where a.submitted_at is null
      and now() > a.deadline_at + interval '30 seconds'
      and (a.student_id = public.current_uid() or public.teaches(q.ta_id) or public.wali_of_ta(q.ta_id) or public.is_admin())
  loop
    perform public._finalize_attempt(v_id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke execute on function public.finalize_expired_attempts() from public, anon;
grant execute on function public.finalize_expired_attempts() to authenticated;

-- Siswa tidak lagi membaca quiz_attempts langsung (nilai tersembunyi, T-06)
drop policy if exists quiz_attempts_select on public.quiz_attempts;
create policy quiz_attempts_select on public.quiz_attempts for select to authenticated
  using (public.teaches(public.quiz_ta(quiz_id)) or public.is_admin() or public.wali_of_ta(public.quiz_ta(quiz_id)));

drop view if exists public.v_percobaan_siswa;
create view public.v_percobaan_siswa with (security_barrier = true) as
select a.id,
       a.quiz_id,
       a.student_id,
       a.started_at,
       a.deadline_at,
       a.submitted_at,
       a.is_final,
       case when q.nilai_tampil then a.total_score end as total_score
from public.quiz_attempts a
join public.quizzes q on q.id = a.quiz_id
where a.student_id = public.current_uid();
revoke all on public.v_percobaan_siswa from public, anon;
grant select on public.v_percobaan_siswa to authenticated;

-- -------------------------------------------------------------
-- 5. Reset percobaan (US-19): hanya guru pengampu, bukan wali kelas
-- -------------------------------------------------------------
create or replace function public.reset_quiz_attempt(p_attempt uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quiz uuid;
begin
  select quiz_id into v_quiz from public.quiz_attempts where id = p_attempt;
  if v_quiz is null or not public.teaches(public.quiz_ta(v_quiz)) then
    raise exception 'Hanya guru pengampu yang bisa mereset percobaan kuis';
  end if;
  -- Jawaban ikut terhapus (on delete cascade); penghapusan tercatat trigger audit
  delete from public.quiz_attempts where id = p_attempt;
end;
$$;
revoke execute on function public.reset_quiz_attempt(uuid) from public, anon;
grant execute on function public.reset_quiz_attempt(uuid) to authenticated;

-- -------------------------------------------------------------
-- 6. Salin kuis dan konten
-- -------------------------------------------------------------
-- Salin satu kuis ke ruang mapel yang diampu (boleh sama): jadi draf tanpa jadwal
create or replace function public.duplicate_quiz(p_quiz uuid, p_to uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.quizzes;
  v_new uuid;
begin
  select * into v_row from public.quizzes where id = p_quiz;
  if not found or not public._owns_ta(v_row.ta_id) or not public.teaches(p_to) then
    raise exception 'Kuis tidak ditemukan';
  end if;
  insert into public.quizzes (ta_id, section_id, title, description, duration_minutes, nilai_tampil, is_published)
  values (p_to, case when p_to = v_row.ta_id then v_row.section_id end,
          left('Salinan ' || v_row.title, 200), v_row.description, v_row.duration_minutes, v_row.nilai_tampil, false)
  returning id into v_new;
  perform public._copy_questions(p_quiz, v_new);
  return v_new;
end;
$$;

create or replace function public._copy_questions(p_from uuid, p_to uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_q public.quiz_questions;
  v_new uuid;
begin
  if exists (select 1 from public.quiz_questions where quiz_id = p_from and type = 'pg' and jsonb_array_length(options) > 5) then
    raise exception 'Kuis ini punya soal dengan lebih dari 5 pilihan, jadi tidak bisa disalin';
  end if;
  for v_q in select * from public.quiz_questions where quiz_id = p_from order by position, created_at loop
    insert into public.quiz_questions (quiz_id, position, type, prompt, options, points)
    values (p_to, v_q.position, v_q.type, v_q.prompt, v_q.options, v_q.points)
    returning id into v_new;
    insert into public.quiz_answer_keys (question_id, correct_index)
    select v_new, correct_index from public.quiz_answer_keys where question_id = v_q.id;
  end loop;
end;
$$;
revoke execute on function public._copy_questions(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.duplicate_quiz(uuid, uuid) from public, anon;
grant execute on function public.duplicate_quiz(uuid, uuid) to authenticated;

create or replace function public.copy_course_content(
  p_from uuid, p_to uuid,
  p_sections uuid[] default '{}', p_materials uuid[] default '{}', p_tasks uuid[] default '{}', p_quizzes uuid[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pos     integer;
  v_map     jsonb := '{}'::jsonb;   -- id minggu lama -> id minggu baru
  v_files   jsonb := '[]'::jsonb;   -- [{from, to}]
  v_count   integer := 0;
  v_row     record;
  v_new_id  uuid;
  v_path    text;
begin
  if p_from = p_to or not public._owns_ta(p_from) or not public.teaches(p_to) then
    raise exception 'Kelas tidak ditemukan';
  end if;

  select coalesce(max(position), 0) into v_pos from public.course_sections where ta_id = p_to;

  for v_row in
    select * from public.course_sections
    where ta_id = p_from and id = any(coalesce(p_sections, '{}'))
    order by position, created_at
  loop
    v_pos := v_pos + 1;
    insert into public.course_sections (ta_id, position, title, description, is_published)
    values (p_to, v_pos, v_row.title, v_row.description, false)
    returning id into v_new_id;
    v_map := v_map || jsonb_build_object(v_row.id::text, v_new_id);
    v_count := v_count + 1;
  end loop;

  for v_row in
    select * from public.materials
    where ta_id = p_from and id = any(coalesce(p_materials, '{}'))
    order by created_at
  loop
    v_path := case when v_row.file_path is not null
      then p_to::text || '/' || gen_random_uuid()::text || '/' || regexp_replace(v_row.file_path, '^.*/', '')
    end;
    insert into public.materials (ta_id, section_id, title, body, file_path, file_name, file_size, link_url, is_published)
    values (p_to, (v_map ->> v_row.section_id::text)::uuid, v_row.title, v_row.body, v_path, v_row.file_name, v_row.file_size, v_row.link_url, false);
    if v_path is not null then
      v_files := v_files || jsonb_build_object('from', v_row.file_path, 'to', v_path);
    end if;
    v_count := v_count + 1;
  end loop;

  -- Tugas: setelan pengumpulan dan penilaian ikut tersalin, tetap sebagai draf
  for v_row in
    select * from public.tasks
    where ta_id = p_from and id = any(coalesce(p_tasks, '{}'))
    order by due_at
  loop
    v_path := case when v_row.file_path is not null
      then p_to::text || '/' || gen_random_uuid()::text || '/' || regexp_replace(v_row.file_path, '^.*/', '')
    end;
    insert into public.tasks (ta_id, section_id, title, instructions, opens_at, due_at, allow_late, submission_types,
                              max_files, max_file_mb, nilai_tampil, file_path, file_name, link_url, is_published)
    values (p_to, (v_map ->> v_row.section_id::text)::uuid, v_row.title, v_row.instructions, v_row.opens_at, v_row.due_at,
            v_row.allow_late, v_row.submission_types, v_row.max_files, v_row.max_file_mb, v_row.nilai_tampil,
            v_path, v_row.file_name, v_row.link_url, false);
    if v_path is not null then
      v_files := v_files || jsonb_build_object('from', v_row.file_path, 'to', v_path);
    end if;
    v_count := v_count + 1;
  end loop;

  -- Kuis: soal dan kunci tersalin; jadwal harus diisi ulang (US-08)
  for v_row in
    select * from public.quizzes
    where ta_id = p_from and id = any(coalesce(p_quizzes, '{}'))
    order by created_at
  loop
    insert into public.quizzes (ta_id, section_id, title, description, duration_minutes, nilai_tampil, is_published)
    values (p_to, (v_map ->> v_row.section_id::text)::uuid, v_row.title, v_row.description, v_row.duration_minutes, v_row.nilai_tampil, false)
    returning id into v_new_id;
    perform public._copy_questions(v_row.id, v_new_id);
    v_count := v_count + 1;
  end loop;

  return jsonb_build_object('count', v_count, 'files', v_files);
end;
$$;

-- -------------------------------------------------------------
-- 7. Rekap: kuis bernilai tersembunyi tidak dihitung bagi siswa
-- -------------------------------------------------------------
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
       and t.due_at >= r.joined_at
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
  cross join viewer v
  join public.quizzes q on q.ta_id = r.ta_id and q.is_published
       and coalesce(q.closes_at, 'infinity') >= r.joined_at
       and (q.nilai_tampil or not v.is_student)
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
