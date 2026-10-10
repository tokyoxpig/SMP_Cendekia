-- =============================================================
-- LMS SMP Cendekia Darussalam Aceh
-- 09. Akses terakhir peserta ke kelas-mapel
-- Dicatat saat guru/siswa membuka halaman mapel, lalu ditampilkan
-- di daftar peserta. Tabel hanya bisa diakses lewat fungsi di bawah.
-- =============================================================

create table public.course_visits (
  ta_id         uuid not null references public.teaching_assignments (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  last_seen_at  timestamptz not null default now(),
  primary key (ta_id, user_id)
);
alter table public.course_visits enable row level security;
revoke all on public.course_visits from anon, authenticated;

-- Catat kunjungan. Ditulis paling sering sekali per 5 menit agar ringan.
create or replace function public.touch_course(p_ta uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not (public.teaches(p_ta) or public.enrolled(p_ta)) then
    return;
  end if;
  insert into public.course_visits (ta_id, user_id, last_seen_at)
  values (p_ta, auth.uid(), now())
  on conflict (ta_id, user_id) do update
    set last_seen_at = excluded.last_seen_at
    where public.course_visits.last_seen_at < now() - interval '5 minutes';
end;
$$;

-- Daftar peserta kini ikut membawa akses terakhir
drop function if exists public.course_participants(uuid);
create function public.course_participants(p_ta uuid)
returns table (id uuid, full_name text, role public.user_role, last_seen_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.full_name, p.role, v.last_seen_at
  from public.teaching_assignments ta
  join public.profiles p on p.id = ta.teacher_id
  left join public.course_visits v on v.ta_id = ta.id and v.user_id = p.id
  where ta.id = p_ta and ta.deleted_at is null and public.can_view_ta(p_ta)
  union all
  select p.id, p.full_name, p.role, v.last_seen_at
  from public.teaching_assignments ta
  join public.class_students cs on cs.class_id = ta.class_id
  join public.profiles p on p.id = cs.student_id
  left join public.course_visits v on v.ta_id = ta.id and v.user_id = p.id
  where ta.id = p_ta
    and ta.deleted_at is null
    and p.is_active
    and p.deleted_at is null
    and public.can_view_ta(p_ta)
$$;

revoke execute on function public.touch_course(uuid) from public, anon;
revoke execute on function public.course_participants(uuid) from public, anon;
grant execute on function public.touch_course(uuid) to authenticated;
grant execute on function public.course_participants(uuid) to authenticated;
