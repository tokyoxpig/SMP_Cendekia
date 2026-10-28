-- =============================================================
-- 13. Kelas yang baru diakses (blok "Recently accessed courses" ala EMAS)
--     Tabel course_visits tidak bisa dibaca langsung, jadi lewat fungsi ini:
--     hanya kunjungan milik pengguna yang login, di kelas yang masih bisa ia buka.
-- =============================================================

create or replace function public.my_recent_courses(p_limit integer default 6)
returns table (ta_id uuid, last_seen_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select v.ta_id, v.last_seen_at
  from public.course_visits v
  where v.user_id = auth.uid()
    and public.can_view_ta(v.ta_id)
  order by v.last_seen_at desc
  limit least(greatest(coalesce(p_limit, 6), 1), 20)
$$;

revoke execute on function public.my_recent_courses(integer) from public, anon;
grant execute on function public.my_recent_courses(integer) to authenticated;
