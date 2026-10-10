-- =============================================================
-- LMS SMP Cendekia Darussalam Aceh
-- 08. Peserta kelas-mapel
-- Siswa tidak boleh membaca profiles teman sekelas (R-08), jadi daftar
-- peserta disediakan lewat RPC yang hanya mengembalikan nama dan peran.
-- =============================================================

create or replace function public.course_participants(p_ta uuid)
returns table (id uuid, full_name text, role public.user_role)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.full_name, p.role
  from public.teaching_assignments ta
  join public.profiles p on p.id = ta.teacher_id
  where ta.id = p_ta and ta.deleted_at is null and public.can_view_ta(p_ta)
  union all
  select p.id, p.full_name, p.role
  from public.teaching_assignments ta
  join public.class_students cs on cs.class_id = ta.class_id
  join public.profiles p on p.id = cs.student_id
  where ta.id = p_ta
    and ta.deleted_at is null
    and p.is_active
    and p.deleted_at is null
    and public.can_view_ta(p_ta)
$$;

revoke execute on function public.course_participants(uuid) from public, anon;
grant execute on function public.course_participants(uuid) to authenticated;
