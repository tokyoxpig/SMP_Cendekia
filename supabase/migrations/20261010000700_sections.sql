-- =============================================================
-- LMS SMP Cendekia Darussalam Aceh
-- 07. Bagian per minggu (outline mapel)
-- Guru membagi isi kelas-mapel menjadi minggu/topik berisi tujuan
-- pembelajaran, lalu menaruh materi, tugas, dan kuis di dalamnya.
-- =============================================================

create table public.course_sections (
  id            uuid primary key default gen_random_uuid(),
  ta_id         uuid not null references public.teaching_assignments (id) on delete cascade,
  position      integer not null default 0,
  title         text not null check (length(trim(title)) > 0),
  description   text,             -- tujuan pembelajaran, capaian, indikator
  is_published  boolean not null default true,
  created_by    uuid references public.profiles (id) default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index course_sections_ta_idx on public.course_sections (ta_id, position);
create trigger course_sections_touch before update on public.course_sections
  for each row execute function public.touch_updated_at();

-- Item tanpa minggu tetap sah (tampil di bagian "Umum")
alter table public.materials add column section_id uuid references public.course_sections (id) on delete set null;
alter table public.tasks     add column section_id uuid references public.course_sections (id) on delete set null;
alter table public.quizzes   add column section_id uuid references public.course_sections (id) on delete set null;
create index materials_section_idx on public.materials (section_id);
create index tasks_section_idx     on public.tasks (section_id);
create index quizzes_section_idx   on public.quizzes (section_id);

-- Minggu harus milik kelas-mapel yang sama dengan itemnya
create or replace function public.check_section_same_ta()
returns trigger
language plpgsql
as $$
begin
  if new.section_id is not null and not exists (
    select 1 from public.course_sections s where s.id = new.section_id and s.ta_id = new.ta_id
  ) then
    raise exception 'Minggu tidak ditemukan di kelas-mapel ini' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger materials_section_check before insert or update of section_id, ta_id on public.materials
  for each row execute function public.check_section_same_ta();
create trigger tasks_section_check before insert or update of section_id, ta_id on public.tasks
  for each row execute function public.check_section_same_ta();
create trigger quizzes_section_check before insert or update of section_id, ta_id on public.quizzes
  for each row execute function public.check_section_same_ta();

-- RLS: sama dengan materi. Admin hanya membaca (R-09)
alter table public.course_sections enable row level security;

create policy course_sections_select on public.course_sections for select to authenticated
  using (public.teaches(ta_id) or public.is_admin() or (is_published and public.can_view_ta(ta_id)));
create policy course_sections_teacher_insert on public.course_sections for insert to authenticated
  with check (public.teaches(ta_id));
create policy course_sections_teacher_update on public.course_sections for update to authenticated
  using (public.teaches(ta_id)) with check (public.teaches(ta_id));
create policy course_sections_teacher_delete on public.course_sections for delete to authenticated
  using (public.teaches(ta_id));

revoke all on public.course_sections from anon;
