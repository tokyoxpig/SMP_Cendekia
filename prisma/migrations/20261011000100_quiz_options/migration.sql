-- =============================================================
-- 11. Pengaturan kuis ala EMAS: acak soal/opsi dan pembahasan
-- =============================================================

alter table public.quizzes
  add column shuffle_questions boolean not null default false,
  add column shuffle_options   boolean not null default false,
  -- Yang dilihat siswa setelah mengerjakan:
  --   nilai         = hanya nilai (perilaku awal)
  --   setelah_tutup = nilai + pembahasan setelah kuis ditutup (closes_at wajib)
  --   langsung      = nilai + pembahasan begitu jawaban dikirim
  add column review_mode text not null default 'nilai'
    check (review_mode in ('nilai', 'setelah_tutup', 'langsung')),
  add constraint quizzes_review_needs_close check (review_mode <> 'setelah_tutup' or closes_at is not null);

-- Lembar soal untuk siswa (tanpa kunci jawaban).
-- Urutan acak dihitung dari id pengerjaan, jadi tiap siswa mendapat urutan
-- berbeda tetapi tetap sama saat halaman dimuat ulang. choice_index yang
-- disimpan selalu indeks asli, sehingga penilaian otomatis tidak berubah.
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
            'option_order', case
              when v_quiz.shuffle_options and q.type = 'pg' then (
                select jsonb_agg(i order by md5(v_attempt.id::text || q.id::text || i::text))
                from generate_series(0, jsonb_array_length(q.options) - 1) as i
              )
            end,
            'points', q.points,
            'choice_index', ans.choice_index,
            'essay_text', ans.essay_text
          ) order by
            case when v_quiz.shuffle_questions then md5(v_attempt.id::text || q.id::text) end,
            q.position,
            q.created_at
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

-- Pembahasan untuk siswa: jawabannya, kunci, dan skor per soal.
-- Hanya untuk pengerjaan miliknya yang sudah dikirim, dan hanya bila guru
-- mengizinkan lewat review_mode.
create or replace function public.get_quiz_review(p_attempt uuid)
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
  if not found or v_attempt.submitted_at is null then
    raise exception 'Data pengerjaan tidak ditemukan';
  end if;

  select * into v_quiz from public.quizzes where id = v_attempt.quiz_id;
  if not (
    v_quiz.review_mode = 'langsung'
    or (v_quiz.review_mode = 'setelah_tutup' and v_quiz.closes_at is not null and now() >= v_quiz.closes_at)
  ) then
    raise exception 'Pembahasan kuis ini belum tersedia';
  end if;

  return jsonb_build_object(
    'quiz_id',     v_quiz.id,
    'title',       v_quiz.title,
    'total_score', v_attempt.total_score,
    'is_final',    v_attempt.is_final,
    'questions', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', q.id,
          'type', q.type,
          'prompt', q.prompt,
          'options', q.options,
          'correct_index', q.correct_index,
          'points', q.points,
          'choice_index', ans.choice_index,
          'essay_text', ans.essay_text,
          'score', ans.score,
          'graded', ans.graded_at is not null
        ) order by q.position, q.created_at
      )
      from public.quiz_questions q
      left join public.quiz_answers ans
        on ans.question_id = q.id and ans.attempt_id = v_attempt.id
      where q.quiz_id = v_quiz.id
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.get_quiz_review(uuid) from public, anon;
grant execute on function public.get_quiz_review(uuid) to authenticated;
