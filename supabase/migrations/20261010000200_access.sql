-- =============================================================
-- 02. Fungsi hak akses + Row Level Security (R-08, R-09, R-12, TR-06)
-- =============================================================
-- Semua helper bersifat SECURITY DEFINER supaya bisa dipakai di dalam
-- policy tanpa memicu rekursi RLS. search_path dikosongkan demi keamanan.

create or replace function public.auth_role()
returns public.user_role
language sql stable security definer set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = auth.uid()
    and p.is_active
    and p.deleted_at is null
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(public.auth_role() = 'admin', false)
$$;

create or replace function public.active_semester_id()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select s.id from public.semesters s where s.is_active limit 1
$$;

-- Guru mengampu kelas-mapel ini pada semester aktif
create or replace function public.teaches(p_ta uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.auth_role() = 'guru' and exists (
    select 1
    from public.teaching_assignments ta
    join public.classes c on c.id = ta.class_id
    where ta.id = p_ta
      and ta.teacher_id = auth.uid()
      and ta.deleted_at is null
      and c.deleted_at is null
      and c.semester_id = public.active_semester_id()
  )
$$;

-- Siswa terdaftar di kelas dari kelas-mapel ini pada semester aktif
create or replace function public.enrolled(p_ta uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.auth_role() = 'siswa' and exists (
    select 1
    from public.teaching_assignments ta
    join public.classes c on c.id = ta.class_id
    join public.class_students cs on cs.class_id = ta.class_id
    where ta.id = p_ta
      and cs.student_id = auth.uid()
      and ta.deleted_at is null
      and c.deleted_at is null
      and c.semester_id = public.active_semester_id()
  )
$$;

create or replace function public.is_parent_of(p_student uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.auth_role() = 'ortu' and exists (
    select 1 from public.parent_students ps
    where ps.parent_id = auth.uid() and ps.student_id = p_student
  )
$$;

-- Orang tua yang anaknya terdaftar di kelas-mapel ini
create or replace function public.child_enrolled(p_ta uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.auth_role() = 'ortu' and exists (
    select 1
    from public.teaching_assignments ta
    join public.classes c on c.id = ta.class_id
    join public.class_students cs on cs.class_id = ta.class_id
    join public.parent_students ps on ps.student_id = cs.student_id
    where ta.id = p_ta
      and ps.parent_id = auth.uid()
      and ta.deleted_at is null
      and c.semester_id = public.active_semester_id()
  )
$$;

create or replace function public.can_view_ta(p_ta uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_admin() or public.teaches(p_ta) or public.enrolled(p_ta) or public.child_enrolled(p_ta)
$$;

-- Guru boleh melihat data siswa yang diajarnya
create or replace function public.teaches_student(p_student uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.auth_role() = 'guru' and exists (
    select 1
    from public.teaching_assignments ta
    join public.classes c on c.id = ta.class_id
    join public.class_students cs on cs.class_id = ta.class_id
    where ta.teacher_id = auth.uid()
      and cs.student_id = p_student
      and ta.deleted_at is null
      and c.semester_id = public.active_semester_id()
  )
$$;

create or replace function public.task_ta(p_task uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$ select t.ta_id from public.tasks t where t.id = p_task $$;

create or replace function public.quiz_ta(p_quiz uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$ select q.ta_id from public.quizzes q where q.id = p_quiz $$;

create or replace function public.meeting_ta(p_meeting uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$ select m.ta_id from public.meetings m where m.id = p_meeting $$;

-- Nama pengguna untuk ditampilkan (tanpa data pribadi lain).
-- Dipakai untuk menampilkan nama guru/siswa tanpa membuka tabel profiles.
create or replace view public.people
with (security_invoker = false)
as
  select p.id, p.full_name, p.role
  from public.profiles p
  where p.deleted_at is null;
revoke all on public.people from anon;
grant select on public.people to authenticated;

-- -------------------------------------------------------------
-- Aktifkan RLS di semua tabel
-- -------------------------------------------------------------
alter table public.profiles             enable row level security;
alter table public.semesters            enable row level security;
alter table public.subjects             enable row level security;
alter table public.classes              enable row level security;
alter table public.class_students       enable row level security;
alter table public.parent_students      enable row level security;
alter table public.teaching_assignments enable row level security;
alter table public.materials            enable row level security;
alter table public.tasks                enable row level security;
alter table public.submissions          enable row level security;
alter table public.quizzes              enable row level security;
alter table public.quiz_questions       enable row level security;
alter table public.quiz_attempts        enable row level security;
alter table public.quiz_answers         enable row level security;
alter table public.meetings             enable row level security;
alter table public.attendance           enable row level security;
alter table public.audit_logs           enable row level security;

-- -------------------------------------------------------------
-- profiles
-- -------------------------------------------------------------
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or public.is_admin()
    or public.teaches_student(id)
    or public.is_parent_of(id)
  );
create policy profiles_admin_insert on public.profiles for insert to authenticated
  with check (public.is_admin());
create policy profiles_admin_update on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- -------------------------------------------------------------
-- Master: semester, mapel, kelas (nama tidak sensitif)
-- -------------------------------------------------------------
create policy semesters_select on public.semesters for select to authenticated using (true);
create policy semesters_admin_all on public.semesters for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy subjects_select on public.subjects for select to authenticated
  using (deleted_at is null or public.is_admin());
create policy subjects_admin_all on public.subjects for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy classes_select on public.classes for select to authenticated
  using (deleted_at is null or public.is_admin());
create policy classes_admin_all on public.classes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy class_students_select on public.class_students for select to authenticated
  using (
    public.is_admin()
    or student_id = auth.uid()
    or public.is_parent_of(student_id)
    or public.teaches_student(student_id)
  );
create policy class_students_admin_all on public.class_students for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy parent_students_select on public.parent_students for select to authenticated
  using (public.is_admin() or parent_id = auth.uid() or student_id = auth.uid());
create policy parent_students_admin_all on public.parent_students for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy teaching_assignments_select on public.teaching_assignments for select to authenticated
  using (public.can_view_ta(id));
create policy teaching_assignments_admin_all on public.teaching_assignments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- -------------------------------------------------------------
-- Materi, tugas, kuis, pertemuan
-- Admin hanya membaca, tidak mengubah (R-09)
-- -------------------------------------------------------------
create policy materials_select on public.materials for select to authenticated
  using (public.teaches(ta_id) or public.is_admin() or (is_published and public.can_view_ta(ta_id)));
create policy materials_teacher_insert on public.materials for insert to authenticated
  with check (public.teaches(ta_id));
create policy materials_teacher_update on public.materials for update to authenticated
  using (public.teaches(ta_id)) with check (public.teaches(ta_id));
create policy materials_teacher_delete on public.materials for delete to authenticated
  using (public.teaches(ta_id));

create policy tasks_select on public.tasks for select to authenticated
  using (public.teaches(ta_id) or public.is_admin() or (is_published and public.can_view_ta(ta_id)));
create policy tasks_teacher_insert on public.tasks for insert to authenticated
  with check (public.teaches(ta_id));
create policy tasks_teacher_update on public.tasks for update to authenticated
  using (public.teaches(ta_id)) with check (public.teaches(ta_id));
create policy tasks_teacher_delete on public.tasks for delete to authenticated
  using (public.teaches(ta_id));

create policy quizzes_select on public.quizzes for select to authenticated
  using (public.teaches(ta_id) or public.is_admin() or (is_published and public.can_view_ta(ta_id)));
create policy quizzes_teacher_insert on public.quizzes for insert to authenticated
  with check (public.teaches(ta_id));
create policy quizzes_teacher_update on public.quizzes for update to authenticated
  using (public.teaches(ta_id)) with check (public.teaches(ta_id));
create policy quizzes_teacher_delete on public.quizzes for delete to authenticated
  using (public.teaches(ta_id));

-- Soal + kunci hanya untuk guru pengampu. Siswa membaca soal lewat RPC get_quiz_paper.
create policy quiz_questions_teacher_all on public.quiz_questions for all to authenticated
  using (public.teaches(public.quiz_ta(quiz_id)))
  with check (public.teaches(public.quiz_ta(quiz_id)));

create policy meetings_select on public.meetings for select to authenticated
  using (public.can_view_ta(ta_id));
create policy meetings_teacher_insert on public.meetings for insert to authenticated
  with check (public.teaches(ta_id));
create policy meetings_teacher_update on public.meetings for update to authenticated
  using (public.teaches(ta_id)) with check (public.teaches(ta_id));
create policy meetings_teacher_delete on public.meetings for delete to authenticated
  using (public.teaches(ta_id));

-- -------------------------------------------------------------
-- Pengumpulan tugas. Aturan kolom dijaga trigger submissions_guard.
-- -------------------------------------------------------------
create policy submissions_select on public.submissions for select to authenticated
  using (
    student_id = auth.uid()
    or public.is_parent_of(student_id)
    or public.teaches(public.task_ta(task_id))
    or public.is_admin()
  );
create policy submissions_student_insert on public.submissions for insert to authenticated
  with check (student_id = auth.uid() and public.enrolled(public.task_ta(task_id)));
create policy submissions_student_update on public.submissions for update to authenticated
  using (student_id = auth.uid() and graded_at is null and public.enrolled(public.task_ta(task_id)))
  with check (student_id = auth.uid());
create policy submissions_teacher_update on public.submissions for update to authenticated
  using (public.teaches(public.task_ta(task_id)))
  with check (public.teaches(public.task_ta(task_id)));

-- -------------------------------------------------------------
-- Hasil kuis: hanya baca. Semua penulisan lewat RPC.
-- -------------------------------------------------------------
create policy quiz_attempts_select on public.quiz_attempts for select to authenticated
  using (
    student_id = auth.uid()
    or public.is_parent_of(student_id)
    or public.teaches(public.quiz_ta(quiz_id))
    or public.is_admin()
  );

create policy quiz_answers_select on public.quiz_answers for select to authenticated
  using (
    exists (
      select 1 from public.quiz_attempts a
      where a.id = attempt_id
        and (
          (a.student_id = auth.uid() and a.submitted_at is not null)
          or public.teaches(public.quiz_ta(a.quiz_id))
        )
    )
  );

-- -------------------------------------------------------------
-- Presensi (R-07)
-- -------------------------------------------------------------
create policy attendance_select on public.attendance for select to authenticated
  using (
    student_id = auth.uid()
    or public.is_parent_of(student_id)
    or public.teaches(public.meeting_ta(meeting_id))
    or public.is_admin()
  );
create policy attendance_teacher_insert on public.attendance for insert to authenticated
  with check (public.teaches(public.meeting_ta(meeting_id)));
create policy attendance_teacher_update on public.attendance for update to authenticated
  using (public.teaches(public.meeting_ta(meeting_id)))
  with check (public.teaches(public.meeting_ta(meeting_id)));
create policy attendance_teacher_delete on public.attendance for delete to authenticated
  using (public.teaches(public.meeting_ta(meeting_id)));

-- -------------------------------------------------------------
-- Log audit: hanya admin membaca, tidak ada yang bisa mengubah
-- -------------------------------------------------------------
create policy audit_logs_admin_select on public.audit_logs for select to authenticated
  using (public.is_admin());

-- Pengguna anonim tidak memiliki akses apa pun
revoke all on all tables in schema public from anon;
