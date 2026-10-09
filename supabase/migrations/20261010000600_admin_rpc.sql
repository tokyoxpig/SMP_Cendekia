-- =============================================================
-- 06. RPC untuk Admin
-- =============================================================

-- Mengaktifkan satu semester dan menonaktifkan yang lain dalam satu transaksi (US-3)
create or replace function public.activate_semester(p_semester uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat mengaktifkan semester';
  end if;
  if not exists (select 1 from public.semesters where id = p_semester) then
    raise exception 'Semester tidak ditemukan';
  end if;
  update public.semesters set is_active = false where is_active and id <> p_semester;
  update public.semesters set is_active = true where id = p_semester;
end;
$$;

revoke execute on function public.activate_semester(uuid) from public, anon;
grant execute on function public.activate_semester(uuid) to authenticated;
