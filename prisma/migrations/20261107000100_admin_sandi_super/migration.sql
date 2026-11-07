-- Admin biasa tidak mengganti kata sandinya sendiri. Lupa atau ingin ganti,
-- Super Admin yang mereset lewat menu Akun Admin. Super Admin, guru, dan siswa
-- tetap bisa mengganti kata sandinya sendiri.
create or replace function private.set_password(p_user uuid, p_hash text)
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare
  t      public.profiles;
  v_self boolean;
  v_at   timestamptz := date_trunc('second', now());
begin
  select * into t from public.profiles where id = p_user and deleted_at is null;
  if not found then
    raise exception 'Pengguna tidak ditemukan';
  end if;
  v_self := p_user = public.current_uid() and public.auth_role() is not null;
  if v_self and t.role = 'admin' and not public.is_super_admin() then
    raise exception 'Kata sandi akun Admin hanya bisa direset oleh Super Admin';
  end if;
  if public.current_uid() is not null and not v_self and not (
    public.is_admin() and (t.role in ('guru', 'siswa') or (t.role = 'admin' and public.is_super_admin()))
  ) then
    raise exception 'Kamu tidak memiliki izin untuk mengubah kata sandi ini';
  end if;

  insert into private.user_credentials as c (user_id, password_hash, password_changed_at, sessions_valid_after)
  values (p_user, p_hash, case when v_self then now() end, v_at)
  on conflict (user_id) do update set
    password_hash        = excluded.password_hash,
    password_changed_at  = excluded.password_changed_at,
    sessions_valid_after = excluded.sessions_valid_after,
    updated_at           = now();
  return v_at;
end;
$$;
