-- Akun dan data master PRD v1.3 (US-02, US-03, US-17)
--  1. NISN siswa unik, disimpan sebagai teks, boleh kosong (R-02, TR-15)
--  2. Hapus permanen hanya untuk akun di daftar Terhapus tanpa data akademik (R-07)

-- -------------------------------------------------------------
-- 1. NISN unik
-- Bila masih ada NISN ganda, migrasi berhenti dan menyebutkan NISN-nya
-- agar Admin bisa membetulkannya dulu.
-- -------------------------------------------------------------
do $$
declare
  v_dupes text;
begin
  select string_agg(nomor_induk, ', ' order by nomor_induk) into v_dupes
  from (
    select nomor_induk from public.profiles
    where role = 'siswa' and nomor_induk is not null
    group by nomor_induk having count(*) > 1
  ) d;
  if v_dupes is not null then
    raise exception 'NISN ganda harus dibetulkan sebelum migrasi: %', v_dupes;
  end if;
end;
$$;

-- Termasuk akun di daftar Terhapus, agar memulihkan akun tidak menimbulkan NISN ganda
create unique index if not exists profiles_nisn_key
  on public.profiles (nomor_induk)
  where role = 'siswa' and nomor_induk is not null;

-- -------------------------------------------------------------
-- 2. Hapus permanen (US-17)
-- Akun harus sudah dihapus sementara dan tidak punya jejak akademik:
-- pengumpulan, nilai, kuis, presensi, materi, tugas, hafalan, catatan wali,
-- atau riwayat mengajar/perwalian. Selain itu ditolak dan disarankan nonaktif.
-- Baris yang hanya milik akun (kata sandi, keanggotaan kelas, data wali,
-- kunjungan) ikut terhapus lewat ON DELETE CASCADE. Penghapusan tercatat
-- oleh trigger audit profiles.
-- -------------------------------------------------------------
create or replace function public.hard_delete_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target public.profiles;
  v_used boolean;
begin
  if not public.is_admin() then
    raise exception 'Hanya Admin yang bisa menghapus akun permanen';
  end if;
  select * into v_target from public.profiles where id = p_user for update;
  if not found then
    raise exception 'Akun tidak ditemukan';
  end if;
  if v_target.id = public.current_uid() then
    raise exception 'Kamu tidak bisa menghapus akunmu sendiri';
  end if;
  if v_target.is_super_admin then
    raise exception 'Akun Super Admin tidak bisa dihapus dari aplikasi';
  end if;
  if v_target.role = 'admin' and not public.is_super_admin() then
    raise exception 'Akun Admin hanya bisa dikelola Super Admin';
  end if;
  if v_target.deleted_at is null then
    raise exception 'Hapus akun ini dulu (pindahkan ke daftar Terhapus) sebelum menghapus permanen';
  end if;

  v_used :=
       exists (select 1 from public.submissions where student_id = p_user or graded_by = p_user)
    or exists (select 1 from public.quiz_attempts where student_id = p_user)
    or exists (select 1 from public.quiz_answers where graded_by = p_user)
    or exists (select 1 from public.attendance where student_id = p_user or recorded_by = p_user)
    or exists (select 1 from public.materials where created_by = p_user)
    or exists (select 1 from public.tasks where created_by = p_user)
    or exists (select 1 from public.quizzes where created_by = p_user)
    or exists (select 1 from public.meetings where created_by = p_user)
    or exists (select 1 from public.course_sections where created_by = p_user)
    or exists (select 1 from public.hafalan where student_id = p_user or ustadz_id = p_user)
    or exists (select 1 from public.catatan_wali where student_id = p_user or updated_by = p_user)
    or exists (select 1 from public.teaching_assignments where teacher_id = p_user)
    or exists (select 1 from public.classes where wali_kelas_id = p_user);
  if v_used then
    raise exception 'Akun ini sudah punya data akademik sehingga tidak bisa dihapus permanen. Biarkan di daftar Terhapus atau nonaktifkan saja.';
  end if;

  delete from public.profiles where id = p_user;
end;
$$;

revoke execute on function public.hard_delete_user(uuid) from public, anon;
grant execute on function public.hard_delete_user(uuid) to authenticated;
