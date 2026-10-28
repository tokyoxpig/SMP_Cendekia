-- =============================================================
-- 04. Log audit (TR-04)
-- Mencatat setiap perubahan data master, nilai, dan presensi
-- beserta pengguna yang mengubah dan waktunya.
-- =============================================================

create or replace function public.audit_trigger()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_id  text;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    v_old := to_jsonb(old);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    v_new := to_jsonb(new);
  end if;

  -- Abaikan UPDATE yang tidak mengubah apa pun selain updated_at
  if tg_op = 'UPDATE' and (v_old - 'updated_at') = (v_new - 'updated_at') then
    return null;
  end if;

  v_id := coalesce(
    v_new ->> 'id', v_old ->> 'id',
    -- tabel dengan primary key gabungan
    concat_ws(':',
      coalesce(v_new ->> 'class_id', v_old ->> 'class_id',
               v_new ->> 'parent_id', v_old ->> 'parent_id',
               v_new ->> 'meeting_id', v_old ->> 'meeting_id',
               v_new ->> 'attempt_id', v_old ->> 'attempt_id'),
      coalesce(v_new ->> 'student_id', v_old ->> 'student_id',
               v_new ->> 'question_id', v_old ->> 'question_id'))
  );

  insert into public.audit_logs (table_name, record_id, action, old_data, new_data, actor_id, actor_role)
  values (tg_table_name, v_id, tg_op, v_old, v_new, auth.uid(), public.auth_role());

  return null;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'semesters', 'subjects', 'classes', 'class_students',
    'parent_students', 'teaching_assignments',
    'submissions', 'quiz_attempts', 'quiz_answers', 'attendance'
  ] loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I
         for each row execute function public.audit_trigger()',
      t || '_audit', t
    );
  end loop;
end;
$$;
