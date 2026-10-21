-- =============================================================
-- LMS SMP Cendekia Darussalam Aceh
-- 10. Hapus peran Orang Tua/Wali
-- Orang tua memantau anak lewat akun siswa, jadi peran 'ortu',
-- tautan orang tua-anak, dan aturan akses khususnya dihapus.
-- =============================================================

-- 1. Hapus akun orang tua. profiles dan parent_students ikut terhapus (on delete cascade).
delete from auth.users
where id in (select id from public.profiles where role = 'ortu');

-- 2. Tulis ulang aturan akses tanpa jalur orang tua
create or replace function public.can_view_ta(p_ta uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_admin() or public.teaches(p_ta) or public.enrolled(p_ta)
$$;

drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin() or public.teaches_student(id));

drop policy class_students_select on public.class_students;
create policy class_students_select on public.class_students for select to authenticated
  using (public.is_admin() or student_id = auth.uid() or public.teaches_student(student_id));

drop policy submissions_select on public.submissions;
create policy submissions_select on public.submissions for select to authenticated
  using (student_id = auth.uid() or public.teaches(public.task_ta(task_id)) or public.is_admin());

drop policy quiz_attempts_select on public.quiz_attempts;
create policy quiz_attempts_select on public.quiz_attempts for select to authenticated
  using (student_id = auth.uid() or public.teaches(public.quiz_ta(quiz_id)) or public.is_admin());

drop policy attendance_select on public.attendance;
create policy attendance_select on public.attendance for select to authenticated
  using (student_id = auth.uid() or public.teaches(public.meeting_ta(meeting_id)) or public.is_admin());

drop policy tugas_select on storage.objects;
create policy tugas_select on storage.objects for select to authenticated
  using (
    bucket_id = 'tugas'
    and (
      public.try_uuid((storage.foldername(name))[2]) = auth.uid()
      or public.teaches(public.task_ta(public.try_uuid((storage.foldername(name))[1])))
    )
  );

-- 3. Buang tabel dan fungsi yang tidak dipakai lagi
drop table public.parent_students;
drop function public.child_enrolled(uuid);
drop function public.is_parent_of(uuid);

-- 4. Nilai 'ortu' tidak bisa dicabut dari enum tanpa membuat ulang tipe,
--    jadi cegah lewat constraint agar tidak ada akun ortu baru.
alter table public.profiles add constraint profiles_no_parent_role check (role <> 'ortu');
