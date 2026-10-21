-- =============================================================
-- 24. Identitas pengguna dari session variable (PRD v1.3, TR-04)
--     Aplikasi mengisi app.user_id per transaksi lewat satu fungsi
--     pembungkus, lalu menjalankan query sebagai role authenticated
--     (bukan pemilik tabel, tanpa BYPASSRLS). Semua policy dan fungsi
--     membaca pengguna dari public.current_uid(), bukan auth.uid()
--     milik Supabase, sehingga skema bisa dipindah ke VPS.
-- =============================================================

-- Masa transisi: klaim JWT Supabase masih diterima agar aplikasi lama
-- (supabase-js) tetap berjalan. Dibuang setelah login Supabase dilepas.
create or replace function public.current_uid()
returns uuid
language sql stable set search_path = ''
as $$
  select coalesce(
    nullif(current_setting('app.user_id', true), ''),
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
  )::uuid
$$;
revoke execute on function public.current_uid() from public, anon;
grant execute on function public.current_uid() to authenticated;

-- -------------------------------------------------------------
-- Ganti auth.uid() menjadi public.current_uid() di semua policy, fungsi,
-- dan nilai bawaan kolom skema public. Polanya identik di 27 fungsi dan
-- puluhan policy (hanya satu token yang berubah), jadi dilakukan dari
-- katalog daripada menyalin ulang setiap badan fungsi. Hak akses fungsi
-- (GRANT/REVOKE) tetap karena memakai CREATE OR REPLACE.
-- Migrasi berikutnya wajib memakai public.current_uid().
-- -------------------------------------------------------------
do $$
declare
  r    record;
  v    text;
  sisa integer;
begin
  for r in
    select * from pg_policies
    where schemaname = 'public' and concat(qual, with_check) like '%auth.uid()%'
  loop
    v := format('alter policy %I on public.%I', r.policyname, r.tablename);
    if r.qual is not null then
      v := v || format(' using (%s)', replace(r.qual, 'auth.uid()', 'public.current_uid()'));
    end if;
    if r.with_check is not null then
      v := v || format(' with check (%s)', replace(r.with_check, 'auth.uid()', 'public.current_uid()'));
    end if;
    execute v;
  end loop;

  for r in
    select p.oid
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f' and pg_get_functiondef(p.oid) like '%auth.uid()%'
  loop
    execute replace(pg_get_functiondef(r.oid), 'auth.uid()', 'public.current_uid()');
  end loop;

  for r in
    select table_name, column_name
    from information_schema.columns
    where table_schema = 'public' and column_default like '%auth.uid()%'
  loop
    execute format('alter table public.%I alter column %I set default public.current_uid()', r.table_name, r.column_name);
  end loop;

  -- Pastikan tidak ada yang terlewat
  select
    (select count(*) from pg_policies where schemaname = 'public' and concat(qual, with_check) like '%auth.uid()%')
    + (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.prokind = 'f' and pg_get_functiondef(p.oid) like '%auth.uid()%')
    + (select count(*) from information_schema.columns
       where table_schema = 'public' and column_default like '%auth.uid()%')
  into sisa;
  if sisa > 0 then
    raise exception 'Masih ada % rujukan auth.uid() di skema public', sisa;
  end if;
end;
$$;

-- -------------------------------------------------------------
-- Profil menjadi sumber identitas sendiri, tidak lagi bergantung pada
-- tabel pengguna Supabase Auth.
-- -------------------------------------------------------------
do $$
declare
  v_fk text;
begin
  select c.conname into v_fk
  from pg_constraint c
  where c.conrelid = 'public.profiles'::regclass
    and c.contype = 'f'
    and c.confrelid = 'auth.users'::regclass;
  if v_fk is not null then
    execute format('alter table public.profiles drop constraint %I', v_fk);
  end if;
end;
$$;
alter table public.profiles alter column id set default gen_random_uuid();

-- Skema privat untuk data login (kata sandi, percobaan login).
-- Tidak diekspos Data API Supabase dan tidak bisa dibaca pengguna mana pun;
-- hanya diakses lewat fungsi SECURITY DEFINER (migrasi 26).
create schema if not exists private;
revoke all on schema private from public;
