-- =============================================================
-- 03. Aturan bisnis: pengumpulan tugas, kuis, presensi, rekap nilai
-- =============================================================

-- -------------------------------------------------------------
-- Pengumpulan tugas (R-02, R-04, R-11)
-- Siswa hanya boleh mengubah berkas/tautan/catatan; guru hanya nilai/umpan balik.
-- -------------------------------------------------------------
create or replace function public.submissions_guard()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_role public.user_role := public.auth_role();
  v_task public.tasks%rowtype;
begin
  -- Skrip seed / service role tidak membawa auth.uid()
  if auth.uid() is null then
    return new;
  end if;

  select * into v_task from public.tasks where id = new.task_id;

  if v_role = 'siswa' then
    if tg_op = 'UPDATE' then
      if old.graded_at is not null then
        raise exception 'Tugas ini sudah dinilai, jawaban tidak bisa diganti lagi';
      end if;
      if new.task_id <> old.task_id or new.student_id <> old.student_id then
        raise exception 'Data pengumpulan tidak valid';
      end if;
    end if;
    if now() > v_task.due_at and not v_task.allow_late then
      raise exception 'Tenggat sudah lewat dan tugas ini tidak menerima pengumpulan terlambat';
    end if;
    new.submitted_at := now();
    new.is_late      := now() > v_task.due_at;
    new.score        := null;
    new.feedback     := null;
    new.graded_at    := null;
    new.graded_by    := null;
    return new;
  end if;

  if v_role = 'guru' and tg_op = 'UPDATE' then
    new.task_id      := old.task_id;
    new.student_id   := old.student_id;
    new.file_path    := old.file_path;
    new.file_name    := old.file_name;
    new.file_size    := old.file_size;
    new.link_url     := old.link_url;
    new.note         := old.note;
    new.submitted_at := old.submitted_at;
    new.is_late      := old.is_late;
    if new.score is distinct from old.score or new.feedback is distinct from old.feedback then
      new.graded_at := case when new.score is null then null else now() end;
      new.graded_by := case when new.score is null then null else auth.uid() end;
    else
      new.graded_at := old.graded_at;
      new.graded_by := old.graded_by;
    end if;
    return new;
  end if;

  raise exception 'Kamu tidak memiliki izin untuk mengubah pengumpulan ini';
end;
$$;

create trigger submissions_guard
  before insert or update on public.submissions
  for each row execute function public.submissions_guard();

-- Presensi selalu mencatat siapa yang mengisi
create or replace function public.attendance_stamp()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null then
    new.recorded_by := auth.uid();
  end if;
  return new;
end;
$$;
create trigger attendance_stamp
  before insert or update on public.attendance
  for each row execute function public.attendance_stamp();

-- -------------------------------------------------------------
-- Kuis (R-05, R-06, US-6, US-7)
-- -------------------------------------------------------------
-- Hitung ulang skor sebuah pengerjaan
create or replace function public._recompute_attempt(p_attempt uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_quiz    uuid;
  v_max     numeric;
  v_auto    numeric;
  v_essay   numeric;
  v_pending integer;
begin
  select quiz_id into v_quiz from public.quiz_attempts where id = p_attempt;

  select coalesce(sum(points), 0) into v_max
  from public.quiz_questions where quiz_id = v_quiz;

  select
    coalesce(sum(a.score) filter (where q.type = 'pg'), 0),
    coalesce(sum(a.score) filter (where q.type = 'esai'), 0)
  into v_auto, v_essay
  from public.quiz_answers a
  join public.quiz_questions q on q.id = a.question_id
  where a.attempt_id = p_attempt;

  select count(*) into v_pending
  from public.quiz_answers a
  join public.quiz_questions q on q.id = a.question_id
  where a.attempt_id = p_attempt
    and q.type = 'esai'
    and a.graded_at is null;

  update public.quiz_attempts
  set auto_score  = v_auto,
      essay_score = v_essay,
      max_points  = v_max,
      total_score = case when v_max > 0 then round(100 * (v_auto + v_essay) / v_max, 2) else 0 end,
      is_final    = submitted_at is not null and v_pending = 0
  where id = p_attempt;
end;
$$;

-- Tutup pengerjaan: nilai PG otomatis, esai kosong otomatis 0
create or replace function public._finalize_attempt(p_attempt uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.quiz_attempts
  set submitted_at = least(now(), deadline_at)
  where id = p_attempt and submitted_at is null;

  -- Pilihan ganda dinilai otomatis
  update public.quiz_answers a
  set is_correct = (a.choice_index is not distinct from q.correct_index),
      score      = case when a.choice_index is not distinct from q.correct_index then q.points else 0 end,
      graded_at  = now()
  from public.quiz_questions q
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

-- Mulai atau lanjutkan kuis. Mengembalikan id pengerjaan.
create or replace function public.start_quiz(p_quiz uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_quiz    public.quizzes%rowtype;
  v_attempt public.quiz_attempts%rowtype;
  v_new_id  uuid;
begin
  select * into v_quiz from public.quizzes where id = p_quiz;
  if not found or not v_quiz.is_published or not public.enrolled(v_quiz.ta_id) then
    raise exception 'Kuis tidak ditemukan';
  end if;

  select * into v_attempt
  from public.quiz_attempts
  where quiz_id = p_quiz and student_id = auth.uid();

  if found then
    if v_attempt.submitted_at is null and now() > v_attempt.deadline_at then
      perform public._finalize_attempt(v_attempt.id);
    end if;
    return v_attempt.id;
  end if;

  if v_quiz.opens_at is not null and now() < v_quiz.opens_at then
    raise exception 'Kuis belum dibuka';
  end if;
  if v_quiz.closes_at is not null and now() >= v_quiz.closes_at then
    raise exception 'Kuis sudah ditutup';
  end if;
  if not exists (select 1 from public.quiz_questions where quiz_id = p_quiz) then
    raise exception 'Kuis belum memiliki soal';
  end if;

  insert into public.quiz_attempts (quiz_id, student_id, deadline_at)
  values (
    p_quiz,
    auth.uid(),
    least(now() + make_interval(mins => v_quiz.duration_minutes), coalesce(v_quiz.closes_at, 'infinity'::timestamptz))
  )
  returning id into v_new_id;

  return v_new_id;
end;
$$;

-- Lembar soal untuk siswa (tanpa kunci jawaban)
create or replace function public.get_quiz_paper(p_attempt uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_attempt public.quiz_attempts%rowtype;
  v_quiz    public.quizzes%rowtype;
begin
  select * into v_attempt
  from public.quiz_attempts
  where id = p_attempt and student_id = auth.uid();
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
    'total_score',  v_attempt.total_score,
    'is_final',     v_attempt.is_final,
    'questions', case
      when v_attempt.submitted_at is not null then '[]'::jsonb
      else coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'id', q.id,
            'type', q.type,
            'prompt', q.prompt,
            'options', q.options,
            'points', q.points,
            'choice_index', ans.choice_index,
            'essay_text', ans.essay_text
          ) order by q.position, q.created_at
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

-- Simpan satu jawaban (autosave)
create or replace function public.save_answer(
  p_attempt uuid,
  p_question uuid,
  p_choice integer default null,
  p_text text default null
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_attempt public.quiz_attempts%rowtype;
begin
  select * into v_attempt
  from public.quiz_attempts
  where id = p_attempt and student_id = auth.uid();
  if not found then
    raise exception 'Data pengerjaan tidak ditemukan';
  end if;
  if v_attempt.submitted_at is not null or now() > v_attempt.deadline_at + interval '30 seconds' then
    raise exception 'Waktu pengerjaan sudah habis';
  end if;
  if not exists (
    select 1 from public.quiz_questions
    where id = p_question and quiz_id = v_attempt.quiz_id
  ) then
    raise exception 'Soal tidak ditemukan';
  end if;

  insert into public.quiz_answers (attempt_id, question_id, choice_index, essay_text, updated_at)
  values (p_attempt, p_question, p_choice, p_text, now())
  on conflict (attempt_id, question_id)
  do update set choice_index = excluded.choice_index,
                essay_text   = excluded.essay_text,
                updated_at   = now();
end;
$$;

-- Kumpulkan kuis. p_answers: [{"question_id": "...", "choice_index": 0, "essay_text": "..."}]
create or replace function public.submit_quiz(p_attempt uuid, p_answers jsonb default '[]'::jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_attempt public.quiz_attempts%rowtype;
  v_item    jsonb;
begin
  select * into v_attempt
  from public.quiz_attempts
  where id = p_attempt and student_id = auth.uid();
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
          values (
            p_attempt,
            (v_item ->> 'question_id')::uuid,
            (v_item ->> 'choice_index')::integer,
            v_item ->> 'essay_text',
            now()
          )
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
  return jsonb_build_object(
    'total_score', v_attempt.total_score,
    'is_final', v_attempt.is_final
  );
end;
$$;

-- Guru menilai jawaban esai (R-06)
create or replace function public.grade_essay(p_attempt uuid, p_question uuid, p_score numeric)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_attempt  public.quiz_attempts%rowtype;
  v_question public.quiz_questions%rowtype;
begin
  select * into v_attempt from public.quiz_attempts where id = p_attempt;
  if not found or not public.teaches(public.quiz_ta(v_attempt.quiz_id)) then
    raise exception 'Data pengerjaan tidak ditemukan';
  end if;
  if v_attempt.submitted_at is null then
    raise exception 'Siswa belum selesai mengerjakan kuis ini';
  end if;

  select * into v_question
  from public.quiz_questions
  where id = p_question and quiz_id = v_attempt.quiz_id;
  if not found or v_question.type <> 'esai' then
    raise exception 'Soal esai tidak ditemukan';
  end if;
  if p_score is null or p_score < 0 or p_score > v_question.points then
    raise exception 'Nilai harus antara 0 dan %', v_question.points;
  end if;

  insert into public.quiz_answers (attempt_id, question_id, score, graded_at, graded_by)
  values (p_attempt, p_question, p_score, now(), auth.uid())
  on conflict (attempt_id, question_id)
  do update set score = excluded.score,
                graded_at = now(),
                graded_by = auth.uid();

  perform public._recompute_attempt(p_attempt);
end;
$$;

-- Guru menutup pengerjaan yang waktunya sudah habis tetapi belum dikumpulkan
create or replace function public.close_expired_attempts(p_quiz uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_id    uuid;
  v_count integer := 0;
begin
  if not public.teaches(public.quiz_ta(p_quiz)) then
    raise exception 'Kuis tidak ditemukan';
  end if;
  for v_id in
    select id from public.quiz_attempts
    where quiz_id = p_quiz
      and submitted_at is null
      and now() > deadline_at + interval '30 seconds'
  loop
    perform public._finalize_attempt(v_id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke execute on function public._recompute_attempt(uuid) from public, anon, authenticated;
revoke execute on function public._finalize_attempt(uuid) from public, anon, authenticated;
revoke execute on function public.start_quiz(uuid) from public, anon;
revoke execute on function public.get_quiz_paper(uuid) from public, anon;
revoke execute on function public.save_answer(uuid, uuid, integer, text) from public, anon;
revoke execute on function public.submit_quiz(uuid, jsonb) from public, anon;
revoke execute on function public.grade_essay(uuid, uuid, numeric) from public, anon;
revoke execute on function public.close_expired_attempts(uuid) from public, anon;
grant execute on function public.start_quiz(uuid) to authenticated;
grant execute on function public.get_quiz_paper(uuid) to authenticated;
grant execute on function public.save_answer(uuid, uuid, integer, text) to authenticated;
grant execute on function public.submit_quiz(uuid, jsonb) to authenticated;
grant execute on function public.grade_essay(uuid, uuid, numeric) to authenticated;
grant execute on function public.close_expired_attempts(uuid) to authenticated;

-- -------------------------------------------------------------
-- Rekap nilai (fitur Rekapitulasi Nilai, US-9)
-- security_invoker: hasil tetap tunduk pada RLS pemanggil,
-- sehingga siswa hanya melihat baris miliknya (R-08).
--
-- Aturan hitung:
--   nilai tugas = rata-rata tugas yang sudah dinilai; tugas lewat tenggat
--                 yang tidak dikumpulkan dihitung 0
--   nilai kuis  = rata-rata kuis final; kuis yang sudah ditutup dan tidak
--                 dikerjakan dihitung 0
--   nilai akhir = bobot_tugas% x tugas + (100 - bobot_tugas)% x kuis
-- -------------------------------------------------------------
create or replace view public.v_rekap_nilai
with (security_invoker = true)
as
with roster as (
  select ta.id as ta_id, ta.class_id, ta.subject_id, ta.bobot_tugas, cs.student_id
  from public.teaching_assignments ta
  join public.class_students cs on cs.class_id = ta.class_id
  where ta.deleted_at is null
),
tugas as (
  select
    r.ta_id,
    r.student_id,
    avg(
      case
        when s.graded_at is not null then s.score
        when s.id is null and t.due_at < now() then 0
      end
    ) as nilai_tugas,
    count(t.id) as tugas_total,
    count(s.id) as tugas_dikumpulkan,
    count(s.graded_at) as tugas_dinilai
  from roster r
  join public.tasks t on t.ta_id = r.ta_id and t.is_published
  left join public.submissions s on s.task_id = t.id and s.student_id = r.student_id
  group by r.ta_id, r.student_id
),
kuis as (
  select
    r.ta_id,
    r.student_id,
    avg(
      case
        when a.is_final then a.total_score
        when a.id is null and q.closes_at is not null and q.closes_at < now() then 0
      end
    ) as nilai_kuis,
    count(q.id) as kuis_total,
    count(a.id) filter (where a.submitted_at is not null) as kuis_dikerjakan
  from roster r
  join public.quizzes q on q.ta_id = r.ta_id and q.is_published
  left join public.quiz_attempts a on a.quiz_id = q.id and a.student_id = r.student_id
  group by r.ta_id, r.student_id
)
select
  r.ta_id,
  r.class_id,
  r.subject_id,
  r.student_id,
  r.bobot_tugas,
  round(tg.nilai_tugas, 1) as nilai_tugas,
  round(kz.nilai_kuis, 1) as nilai_kuis,
  coalesce(tg.tugas_total, 0) as tugas_total,
  coalesce(tg.tugas_dikumpulkan, 0) as tugas_dikumpulkan,
  coalesce(tg.tugas_dinilai, 0) as tugas_dinilai,
  coalesce(kz.kuis_total, 0) as kuis_total,
  coalesce(kz.kuis_dikerjakan, 0) as kuis_dikerjakan,
  case
    when tg.nilai_tugas is null and kz.nilai_kuis is null then null
    when tg.nilai_tugas is null then round(kz.nilai_kuis, 1)
    when kz.nilai_kuis is null then round(tg.nilai_tugas, 1)
    else round((tg.nilai_tugas * r.bobot_tugas + kz.nilai_kuis * (100 - r.bobot_tugas)) / 100, 1)
  end as nilai_akhir
from roster r
left join tugas tg on tg.ta_id = r.ta_id and tg.student_id = r.student_id
left join kuis kz on kz.ta_id = r.ta_id and kz.student_id = r.student_id;

revoke all on public.v_rekap_nilai from anon;
grant select on public.v_rekap_nilai to authenticated;
