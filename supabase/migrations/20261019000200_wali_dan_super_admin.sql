-- =============================================================
-- 17. Super Admin, wali kelas, data wali siswa, catatan wali kelas
--     (PRD v1.3: R-06, R-10, R-26, US-16, US-20, US-24)
-- =============================================================

-- -------------------------------------------------------------
-- Super Admin: satu akun admin dengan penanda khusus (R-06).
-- Tetap memakai peran 'admin' dan area /admin; bedanya hanya
-- Super Admin yang boleh membuat dan mengubah akun Admin.
-- -------------------------------------------------------------
alter table public.profiles
  add column is_super_admin boolean not null default false,
  add constraint profiles_super_admin_is_admin check (not is_super_admin or role = 'admin');
create unique index profiles_one_super_admin on public.profiles ((true)) where is_super_admin;

create or replace function public.is_super_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select p.is_super_admin
    from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.is_active and p.deleted_at is null
  ), false)
$$;

-- Penanda hanya bisa diubah lewat SQL langsung atau skrip seed (tanpa sesi pengguna),
-- sehingga Super Admin kedua tidak bisa dibuat dari aplikasi.
create or replace function public.profiles_guard_super()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'INSERT' and new.is_super_admin then
    raise exception 'Penanda Super Admin tidak bisa diubah dari aplikasi';
  end if;
  if tg_op = 'UPDATE' and new.is_super_admin is distinct from old.is_super_admin then
    raise exception 'Penanda Super Admin tidak bisa diubah dari aplikasi';
  end if;
  return new;
end;
$$;
create trigger profiles_guard_super before insert or update on public.profiles
  for each row execute function public.profiles_guard_super();

-- Akun ber-peran admin hanya boleh dibuat/diubah Super Admin (kecuali akunnya sendiri)
drop policy profiles_admin_insert on public.profiles;
create policy profiles_admin_insert on public.profiles for insert to authenticated
  with check (public.is_admin() and (role <> 'admin' or public.is_super_admin()));

drop policy profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles for update to authenticated
  using (public.is_admin() and (role <> 'admin' or id = auth.uid() or public.is_super_admin()))
  with check (public.is_admin() and (role <> 'admin' or id = auth.uid() or public.is_super_admin()));

-- -------------------------------------------------------------
-- Wali kelas: penanda pada kelas, bukan peran (R-10).
-- Wali membaca nilai dan presensi semua mapel di kelasnya pada
-- semester aktif. Policy tulis tidak diubah, jadi tetap baca saja.
-- -------------------------------------------------------------
create or replace function public.is_wali_kelas(p_class uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.auth_role() = 'guru' and exists (
    select 1
    from public.classes c
    where c.id = p_class
      and c.wali_kelas_id = auth.uid()
      and c.deleted_at is null
      and c.semester_id = public.active_semester_id()
  )
$$;

create or replace function public.wali_of_ta(p_ta uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.auth_role() = 'guru' and exists (
    select 1
    from public.teaching_assignments ta
    join public.classes c on c.id = ta.class_id
    where ta.id = p_ta
      and ta.deleted_at is null
      and c.wali_kelas_id = auth.uid()
      and c.deleted_at is null
      and c.semester_id = public.active_semester_id()
  )
$$;

create or replace function public.wali_of_student(p_student uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.auth_role() = 'guru' and exists (
    select 1
    from public.class_students cs
    join public.classes c on c.id = cs.class_id
    where cs.student_id = p_student
      and c.wali_kelas_id = auth.uid()
      and c.deleted_at is null
      and c.semester_id = public.active_semester_id()
  )
$$;

drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin() or public.teaches_student(id) or public.wali_of_student(id));

drop policy class_students_select on public.class_students;
create policy class_students_select on public.class_students for select to authenticated
  using (
    public.is_admin()
    or student_id = auth.uid()
    or public.teaches_student(student_id)
    or public.is_wali_kelas(class_id)
  );

drop policy teaching_assignments_select on public.teaching_assignments;
create policy teaching_assignments_select on public.teaching_assignments for select to authenticated
  using (public.can_view_ta(id) or public.wali_of_ta(id));

drop policy tasks_select on public.tasks;
create policy tasks_select on public.tasks for select to authenticated
  using (
    public.teaches(ta_id)
    or public.is_admin()
    or (is_published and (public.can_view_ta(ta_id) or public.wali_of_ta(ta_id)))
  );

drop policy quizzes_select on public.quizzes;
create policy quizzes_select on public.quizzes for select to authenticated
  using (
    public.teaches(ta_id)
    or public.is_admin()
    or (is_published and (public.can_view_ta(ta_id) or public.wali_of_ta(ta_id)))
  );

drop policy meetings_select on public.meetings;
create policy meetings_select on public.meetings for select to authenticated
  using (public.can_view_ta(ta_id) or public.wali_of_ta(ta_id));

drop policy submissions_select on public.submissions;
create policy submissions_select on public.submissions for select to authenticated
  using (
    student_id = auth.uid()
    or public.teaches(public.task_ta(task_id))
    or public.is_admin()
    or public.wali_of_ta(public.task_ta(task_id))
  );

drop policy quiz_attempts_select on public.quiz_attempts;
create policy quiz_attempts_select on public.quiz_attempts for select to authenticated
  using (
    student_id = auth.uid()
    or public.teaches(public.quiz_ta(quiz_id))
    or public.is_admin()
    or public.wali_of_ta(public.quiz_ta(quiz_id))
  );

drop policy attendance_select on public.attendance;
create policy attendance_select on public.attendance for select to authenticated
  using (
    student_id = auth.uid()
    or public.teaches(public.meeting_ta(meeting_id))
    or public.is_admin()
    or public.wali_of_ta(public.meeting_ta(meeting_id))
  );

-- -------------------------------------------------------------
-- Data wali siswa (R-26, TR-13). Tabel terpisah dari profiles
-- karena siswa boleh membaca profilnya sendiri, sedangkan nomor
-- WhatsApp wali tidak boleh sampai ke siswa.
-- -------------------------------------------------------------
create table public.student_guardians (
  student_id  uuid primary key references public.profiles (id) on delete cascade,
  nama_wali   text check (nama_wali is null or length(trim(nama_wali)) > 0),
  wa_wali     text check (wa_wali is null or wa_wali ~ '^62[0-9]{8,13}$'),  -- dinormalisasi ke 62...
  updated_at  timestamptz not null default now()
);
create trigger student_guardians_touch before update on public.student_guardians
  for each row execute function public.touch_updated_at();
create trigger student_guardians_audit after insert or update or delete on public.student_guardians
  for each row execute function public.audit_trigger();

alter table public.student_guardians enable row level security;
revoke all on public.student_guardians from anon;
create policy student_guardians_select on public.student_guardians for select to authenticated
  using (public.is_admin() or public.wali_of_student(student_id));
create policy student_guardians_admin_all on public.student_guardians for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- -------------------------------------------------------------
-- Catatan wali kelas untuk ringkasan laporan (R-25)
-- -------------------------------------------------------------
create table public.catatan_wali (
  class_id    uuid not null references public.classes (id) on delete cascade,
  student_id  uuid not null references public.profiles (id) on delete cascade,
  catatan     text not null check (length(catatan) <= 2000),
  updated_by  uuid references public.profiles (id) default auth.uid(),
  updated_at  timestamptz not null default now(),
  primary key (class_id, student_id)
);

create or replace function public.catatan_wali_stamp()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null then
    new.updated_by := auth.uid();
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger catatan_wali_stamp before insert or update on public.catatan_wali
  for each row execute function public.catatan_wali_stamp();

alter table public.catatan_wali enable row level security;
revoke all on public.catatan_wali from anon;
create policy catatan_wali_select on public.catatan_wali for select to authenticated
  using (public.is_admin() or public.is_wali_kelas(class_id));
create policy catatan_wali_insert on public.catatan_wali for insert to authenticated
  with check (
    public.is_wali_kelas(class_id)
    and exists (select 1 from public.class_students cs where cs.class_id = catatan_wali.class_id and cs.student_id = catatan_wali.student_id)
  );
create policy catatan_wali_update on public.catatan_wali for update to authenticated
  using (public.is_wali_kelas(class_id)) with check (public.is_wali_kelas(class_id));
create policy catatan_wali_delete on public.catatan_wali for delete to authenticated
  using (public.is_wali_kelas(class_id));
