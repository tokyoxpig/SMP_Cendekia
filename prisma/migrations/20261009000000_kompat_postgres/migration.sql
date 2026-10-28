-- =============================================================
-- 00. Kompatibilitas Postgres biasa (TR-01: dapat pindah ke VPS)
--     Migrasi awal ditulis untuk Supabase dan memakai skema auth,
--     storage, serta role anon/authenticated/service_role. Di Supabase
--     semuanya sudah ada, jadi berkas ini tidak melakukan apa pun.
--     Di Postgres biasa (VPS, PGlite untuk uji) bagian itu dibuat di
--     sini dengan bentuk minimal yang sama.
-- =============================================================

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'auth') then
    return; -- Supabase: sudah lengkap
  end if;

  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;

  create schema auth;
  create table auth.users (
    id                 uuid primary key,
    email              text,
    encrypted_password text
  );
  -- Sama perilakunya dengan Supabase; setelah migrasi 24 tidak lagi dipakai
  -- policy maupun fungsi aplikasi (diganti public.current_uid()).
  create function auth.uid() returns uuid language sql stable as $f$
    select coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
    )::uuid
  $f$;

  create schema storage;
  create table storage.buckets (
    id text primary key,
    name text,
    public boolean,
    file_size_limit bigint,
    allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text,
    name text,
    owner uuid
  );
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $f$
    select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
  $f$;

  -- Hak bawaan yang di Supabase sudah diberikan sejak awal
  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated;
  grant all on storage.objects to authenticated;
  grant execute on function storage.foldername(text) to authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
end;
$$;
