-- =============================================================
-- 12. Salin konten antar kelas-mapel milik guru yang sama
--     (seperti fitur Import di EMAS). Sumber boleh dari semester
--     lama, jadi pemeriksaan kepemilikan memakai teacher_id langsung,
--     bukan teaches() yang hanya berlaku di semester aktif.
-- =============================================================

-- Kelas-mapel yang pernah/sedang diampu guru yang login, semua semester
create or replace function public.my_teaching_history()
returns table (
  id uuid,
  class_nama text,
  subject_kode text,
  subject_nama text,
  tahun_ajaran text,
  periode text,
  is_active boolean
)
language sql stable security definer set search_path = ''
as $$
  select ta.id, c.nama, s.kode, s.nama, sm.tahun_ajaran, sm.periode::text, sm.is_active
  from public.teaching_assignments ta
  join public.classes c on c.id = ta.class_id
  join public.subjects s on s.id = ta.subject_id
  join public.semesters sm on sm.id = c.semester_id
  where public.auth_role() = 'guru'
    and ta.teacher_id = auth.uid()
    and ta.deleted_at is null
    and c.deleted_at is null
  order by sm.is_active desc, sm.tahun_ajaran desc, sm.periode desc, c.nama, s.nama
$$;

create or replace function public._owns_ta(p_ta uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.auth_role() = 'guru' and exists (
    select 1 from public.teaching_assignments ta
    where ta.id = p_ta and ta.teacher_id = auth.uid() and ta.deleted_at is null
  )
$$;

-- Isi kelas-mapel sumber untuk dipilih (tanpa data siswa)
create or replace function public.course_content_for_copy(p_ta uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public._owns_ta(p_ta) then
    raise exception 'Kelas sumber tidak ditemukan';
  end if;
  return jsonb_build_object(
    'sections', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'title', title) order by position, created_at)
      from public.course_sections where ta_id = p_ta
    ), '[]'::jsonb),
    'materials', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'section_id', section_id, 'has_file', file_path is not null) order by created_at)
      from public.materials where ta_id = p_ta
    ), '[]'::jsonb),
    'tasks', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'section_id', section_id, 'due_at', due_at) order by due_at)
      from public.tasks where ta_id = p_ta
    ), '[]'::jsonb),
    'quizzes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'title', q.title, 'section_id', q.section_id,
        'question_count', (select count(*) from public.quiz_questions qq where qq.quiz_id = q.id)
      ) order by q.created_at)
      from public.quizzes q where q.ta_id = p_ta
    ), '[]'::jsonb)
  );
end;
$$;

-- Salin minggu/materi/tugas/kuis terpilih dari p_from ke p_to.
-- Semua salinan berstatus draf. Pengumpulan, nilai, dan presensi tidak ikut.
-- Item yang minggunya tidak ikut disalin masuk ke bagian "Umum".
-- Mengembalikan jumlah item dan daftar berkas yang harus disalin di storage
-- (path baru sudah tercatat di baris salinan).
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
    insert into public.tasks (ta_id, section_id, title, instructions, due_at, allow_late, file_path, file_name, link_url, is_published)
    values (p_to, (v_map ->> v_row.section_id::text)::uuid, v_row.title, v_row.instructions, v_row.due_at, v_row.allow_late, v_path, v_row.file_name, v_row.link_url, false);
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

revoke execute on function public._owns_ta(uuid) from public, anon, authenticated;
revoke execute on function public.my_teaching_history() from public, anon;
revoke execute on function public.course_content_for_copy(uuid) from public, anon;
revoke execute on function public.copy_course_content(uuid, uuid, uuid[], uuid[], uuid[], uuid[]) from public, anon;
grant execute on function public.my_teaching_history() to authenticated;
grant execute on function public.course_content_for_copy(uuid) to authenticated;
grant execute on function public.copy_course_content(uuid, uuid, uuid[], uuid[], uuid[], uuid[]) to authenticated;
