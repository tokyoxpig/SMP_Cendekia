-- =============================================================
-- 26. Login tanpa Supabase Auth (PRD v1.3, TR-03, R-08)
--     Hash kata sandi (bcrypt) dan percobaan login disimpan di skema
--     private yang tidak bisa dibaca pengguna mana pun. Aplikasi hanya
--     memakai fungsi SECURITY DEFINER di bawah ini.
-- =============================================================

create table private.user_credentials (
  user_id              uuid primary key references public.profiles (id) on delete cascade,
  password_hash        text not null check (password_hash ~ '^\$2[aby]\$'),
  -- null = masih kata sandi awal dari Admin (banner pengingat, US-15)
  password_changed_at  timestamptz,
  -- token sesi yang terbit sebelum waktu ini ditolak (ganti/reset kata sandi)
  sessions_valid_after timestamptz not null default date_trunc('second', now()),
  updated_at           timestamptz not null default now()
);

-- R-08: 5 percobaan gagal per username dan IP -> login ditunda 10 menit
create table private.login_attempts (
  username     text not null,
  ip           text not null,
  failed_count integer not null default 1,
  window_start timestamptz not null default now(),
  locked_until timestamptz,
  primary key (username, ip)
);

alter table private.user_credentials enable row level security;
alter table private.login_attempts enable row level security;
revoke all on private.user_credentials, private.login_attempts from public, anon, authenticated;

-- Fungsi dipanggil aplikasi sebagai role authenticated; tabelnya tetap tertutup
grant usage on schema private to authenticated;

-- -------------------------------------------------------------
-- Pencarian akun saat login. Hanya untuk konteks sistem (belum ada
-- pengguna di sesi). Selalu mengembalikan satu baris agar waktu respons
-- sama untuk username yang ada maupun tidak.
-- -------------------------------------------------------------
create or replace function private.login_lookup(p_username text, p_ip text)
returns table (
  user_id        uuid,
  password_hash  text,
  role           public.user_role,
  is_super_admin boolean,
  is_active      boolean,
  locked_until   timestamptz
)
language plpgsql security definer set search_path = ''
as $$
begin
  if public.current_uid() is not null then
    raise exception 'Fungsi login hanya untuk konteks sistem';
  end if;
  return query
  select p.id, c.password_hash, p.role, coalesce(p.is_super_admin, false), coalesce(p.is_active and p.deleted_at is null, false),
         (select a.locked_until from private.login_attempts a
          where a.username = lower(p_username) and a.ip = p_ip and a.locked_until > now())
  from (select 1) x
  left join public.profiles p on p.username = lower(p_username) and p.deleted_at is null
  left join private.user_credentials c on c.user_id = p.id;
end;
$$;

-- Satu kegagalan login. Mengembalikan waktu akhir penundaan bila akun kini terkunci.
create or replace function private.login_failed(p_username text, p_ip text)
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare
  v private.login_attempts;
begin
  if public.current_uid() is not null then
    raise exception 'Fungsi login hanya untuk konteks sistem';
  end if;
  insert into private.login_attempts as a (username, ip) values (lower(p_username), p_ip)
  on conflict (username, ip) do update set
    failed_count = case when a.window_start < now() - interval '10 minutes' or a.locked_until <= now() then 1 else a.failed_count + 1 end,
    window_start = case when a.window_start < now() - interval '10 minutes' or a.locked_until <= now() then now() else a.window_start end,
    locked_until = case when a.locked_until > now() then a.locked_until end
  returning * into v;

  if v.failed_count >= 5 and v.locked_until is null then
    update private.login_attempts set locked_until = now() + interval '10 minutes'
    where username = v.username and ip = v.ip
    returning * into v;
    -- Penguncian dicatat di log aktivitas (R-28)
    insert into public.audit_logs (table_name, record_id, action, new_data)
    values ('penguncian', v.username, 'EVENT', jsonb_build_object('username', v.username, 'ip', v.ip, 'sampai', v.locked_until));
  end if;
  return v.locked_until;
end;
$$;

-- Login berhasil: hitungan gagal dihapus; login Admin/Super Admin dicatat (R-28)
create or replace function private.login_succeeded(p_user uuid, p_username text, p_ip text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_role public.user_role;
begin
  if public.current_uid() is not null then
    raise exception 'Fungsi login hanya untuk konteks sistem';
  end if;
  delete from private.login_attempts where username = lower(p_username) and ip = p_ip;
  select role into v_role from public.profiles where id = p_user;
  if v_role = 'admin' then
    insert into public.audit_logs (table_name, record_id, action, new_data, actor_id, actor_role)
    values ('login', p_user::text, 'EVENT', jsonb_build_object('username', lower(p_username), 'ip', p_ip), p_user, v_role);
  end if;
end;
$$;

-- Data sesi untuk setiap permintaan: akun masih aktif? token masih berlaku?
create or replace function private.session_lookup(p_user uuid)
returns table (
  role                 public.user_role,
  full_name            text,
  username             text,
  is_super_admin       boolean,
  is_active            boolean,
  password_changed_at  timestamptz,
  sessions_valid_after timestamptz
)
language plpgsql security definer set search_path = ''
as $$
begin
  if public.current_uid() is not null then
    raise exception 'Fungsi sesi hanya untuk konteks sistem';
  end if;
  return query
  select p.role, p.full_name, p.username, coalesce(p.is_super_admin, false),
         p.is_active and p.deleted_at is null, c.password_changed_at, c.sessions_valid_after
  from public.profiles p
  left join private.user_credentials c on c.user_id = p.id
  where p.id = p_user;
end;
$$;

-- -------------------------------------------------------------
-- Menyimpan hash kata sandi baru (R-04, R-05). Hash dibuat aplikasi.
--   * pengguna mengganti kata sandinya sendiri
--   * Admin membuat/mereset akun guru dan siswa
--   * Super Admin membuat/mereset akun Admin
-- Token sesi lama tidak berlaku lagi setelahnya. Mengembalikan waktu itu
-- agar aplikasi bisa menerbitkan ulang sesi pengguna yang mengganti sendiri.
-- -------------------------------------------------------------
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

-- -------------------------------------------------------------
-- Menyalin hash bcrypt dari Supabase Auth agar pengguna tetap memakai
-- kata sandi lamanya. Aman dijalankan ulang; p_overwrite = true menimpa
-- hash yang sudah ada (dipakai saat cut-over bila ada yang mengganti sandi
-- lewat aplikasi lama selama masa transisi).
-- -------------------------------------------------------------
create or replace function private.import_supabase_hashes(p_overwrite boolean default false)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_n integer;
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'auth' and table_name = 'users' and column_name = 'encrypted_password'
  ) then
    return 0;
  end if;
  execute $sql$
    insert into private.user_credentials as c (user_id, password_hash)
    select u.id, u.encrypted_password
    from auth.users u
    join public.profiles p on p.id = u.id
    where u.encrypted_password ~ '^\$2[aby]\$'
    on conflict (user_id) do update set password_hash = excluded.password_hash, updated_at = now()
    where $1 and c.password_hash is distinct from excluded.password_hash
  $sql$ using p_overwrite;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on function private.login_lookup(text, text) to authenticated;
grant execute on function private.login_failed(text, text) to authenticated;
grant execute on function private.login_succeeded(uuid, text, text) to authenticated;
grant execute on function private.session_lookup(uuid) to authenticated;
grant execute on function private.set_password(uuid, text) to authenticated;

select private.import_supabase_hashes();
