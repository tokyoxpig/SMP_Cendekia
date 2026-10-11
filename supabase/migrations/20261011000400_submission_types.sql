-- =============================================================
-- 14. Format pengumpulan tugas
--     Guru memilih format yang diterima: pdf, word (.docx), ppt (.pptx),
--     gambar (.jpg/.jpeg/.png), tautan. Bawaan: semua.
-- =============================================================

alter table public.tasks
  add column submission_types text[] not null default '{pdf,word,ppt,gambar,tautan}',
  add constraint tasks_submission_types_valid check (
    cardinality(submission_types) > 0
    and submission_types <@ array['pdf', 'word', 'ppt', 'gambar', 'tautan']
  );

-- Jenis format dari nama berkas
create or replace function public.file_kind(p_name text)
returns text
language sql immutable set search_path = ''
as $$
  select case lower(substring(coalesce(p_name, '') from '\.([A-Za-z0-9]+)$'))
    when 'pdf'  then 'pdf'
    when 'docx' then 'word'
    when 'pptx' then 'ppt'
    when 'jpg'  then 'gambar'
    when 'jpeg' then 'gambar'
    when 'png'  then 'gambar'
  end
$$;

-- Sama dengan versi 03, ditambah pemeriksaan format pengumpulan untuk siswa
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
    if new.file_path is not null
       and not (public.file_kind(coalesce(new.file_name, new.file_path)) = any(v_task.submission_types)) then
      raise exception 'Format berkas ini tidak diterima untuk tugas ini';
    end if;
    if new.link_url is not null and not ('tautan' = any(v_task.submission_types)) then
      raise exception 'Tugas ini tidak menerima pengumpulan berupa tautan';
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

-- Salin konten (migrasi 12) kini ikut membawa format pengumpulan tugas
create or replace function public.copy_course_content(
  p_from uuid,
  p_to uuid,
  p_sections uuid[] default '{}',
  p_materials uuid[] default '{}',
  p_tasks uuid[] default '{}',
  p_quizzes uuid[] default '{}'
)
returns jsonb
language plpgsql security definer set search_path = ''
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

  for v_row in
    select * from public.tasks
    where ta_id = p_from and id = any(coalesce(p_tasks, '{}'))
    order by due_at
  loop
    v_path := case when v_row.file_path is not null
      then p_to::text || '/' || gen_random_uuid()::text || '/' || regexp_replace(v_row.file_path, '^.*/', '')
    end;
    insert into public.tasks (ta_id, section_id, title, instructions, due_at, allow_late, submission_types, file_path, file_name, link_url, is_published)
    values (p_to, (v_map ->> v_row.section_id::text)::uuid, v_row.title, v_row.instructions, v_row.due_at, v_row.allow_late, v_row.submission_types, v_path, v_row.file_name, v_row.link_url, false);
    if v_path is not null then
      v_files := v_files || jsonb_build_object('from', v_row.file_path, 'to', v_path);
    end if;
    v_count := v_count + 1;
  end loop;

  for v_row in
    select * from public.quizzes
    where ta_id = p_from and id = any(coalesce(p_quizzes, '{}'))
    order by created_at
  loop
    insert into public.quizzes (
      ta_id, section_id, title, description, duration_minutes, opens_at, closes_at,
      shuffle_questions, shuffle_options, review_mode, is_published
    )
    values (
      p_to, (v_map ->> v_row.section_id::text)::uuid, v_row.title, v_row.description, v_row.duration_minutes,
      v_row.opens_at, v_row.closes_at, v_row.shuffle_questions, v_row.shuffle_options, v_row.review_mode, false
    )
    returning id into v_new_id;
    insert into public.quiz_questions (quiz_id, position, type, prompt, options, correct_index, points)
    select v_new_id, position, type, prompt, options, correct_index, points
    from public.quiz_questions where quiz_id = v_row.id;
    v_count := v_count + 1;
  end loop;

  return jsonb_build_object('count', v_count, 'files', v_files);
end;
$$;
