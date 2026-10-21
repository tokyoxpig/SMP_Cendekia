-- =============================================================
-- 23. Log audit sesuai PRD v1.3 (R-28, TR-06)
--     - Presensi hanya dicatat id dan statusnya, tanpa catatan bebas.
--     - Autosave jawaban kuis tidak dicatat; yang dicatat hanya nilai
--       yang diberikan guru.
--     - Event baru: reset kata sandi guru/siswa dan pembuatan PDF
--       daftar akun (tanpa kata sandi).
--     - Sisa peran orang tua dibuang dari trigger audit.
-- =============================================================

-- Sama dengan versi 04, ditambah:
--   * argumen trigger opsional = daftar kolom yang boleh dicatat. Kolom lain
--     tidak disimpan, dan UPDATE yang hanya mengubah kolom lain diabaikan.
--   * id baris dihitung dari data lengkap sebelum kolom disaring.
--   * parent_id dibuang (parent_students dihapus di migrasi 10); ustadz_id
--     ditambahkan (penugasan tahfiz, migrasi 19).
create or replace function public.audit_trigger()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_old  jsonb;
  v_new  jsonb;
  v_id   text;
  v_keys text[] := tg_argv;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    v_old := to_jsonb(old);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    v_new := to_jsonb(new);
  end if;

  v_id := coalesce(
    v_new ->> 'id', v_old ->> 'id',
    -- tabel dengan primary key gabungan
    concat_ws(':',
      coalesce(v_new ->> 'class_id', v_old ->> 'class_id',
               v_new ->> 'meeting_id', v_old ->> 'meeting_id',
               v_new ->> 'attempt_id', v_old ->> 'attempt_id'),
      coalesce(v_new ->> 'student_id', v_old ->> 'student_id',
               v_new ->> 'question_id', v_old ->> 'question_id',
               v_new ->> 'ustadz_id', v_old ->> 'ustadz_id'))
  );

  -- Hanya kolom yang disebut di argumen trigger yang dicatat (R-28)
  if tg_nargs > 0 then
    select jsonb_object_agg(e.key, e.value) into v_old from jsonb_each(v_old) e where e.key = any (v_keys);
    select jsonb_object_agg(e.key, e.value) into v_new from jsonb_each(v_new) e where e.key = any (v_keys);
  end if;

  -- Abaikan UPDATE yang tidak mengubah apa pun selain updated_at
  if tg_op = 'UPDATE' and (v_old - 'updated_at') = (v_new - 'updated_at') then
    return null;
  end if;

  insert into public.audit_logs (table_name, record_id, action, old_data, new_data, actor_id, actor_role)
  values (tg_table_name, v_id, tg_op, v_old, v_new, auth.uid(), public.auth_role());

  return null;
end;
$$;

-- Presensi: hanya id dan status (R-28). Perubahan yang hanya mengenai
-- catatan tidak menghasilkan log.
drop trigger attendance_audit on public.attendance;
create trigger attendance_audit
  after insert or update or delete on public.attendance
  for each row execute function public.audit_trigger('meeting_id', 'student_id', 'status');

-- Log presensi lama disamakan bentuknya: catatan bebas (bisa berisi alasan
-- sakit/izin) dibuang dari riwayat. Pelaku, waktu, aksi, dan status tetap utuh.
update public.audit_logs
set old_data = (select jsonb_object_agg(e.key, e.value) from jsonb_each(old_data) e where e.key in ('meeting_id', 'student_id', 'status')),
    new_data = (select jsonb_object_agg(e.key, e.value) from jsonb_each(new_data) e where e.key in ('meeting_id', 'student_id', 'status'))
where table_name = 'attendance';

-- Jawaban kuis: autosave dan pengiriman siswa tidak dicatat (TR-06).
-- Yang dicatat hanya nilai dari guru (esai), tanpa teks jawaban. Jalur INSERT
-- ikut dijaga karena grade_essay memakai upsert. Total nilai tetap tercatat
-- lewat quiz_attempts.
drop trigger quiz_answers_audit on public.quiz_answers;
create trigger quiz_answers_audit
  after insert or update of score on public.quiz_answers
  for each row
  when (public.auth_role() = 'guru')
  execute function public.audit_trigger('attempt_id', 'question_id', 'score');

-- Event aplikasi. Sama dengan versi 16, ditambah:
--   akun        = reset kata sandi guru/siswa oleh Admin (R-05)
--   daftar_akun = pembuatan PDF daftar akun baru (R-03)
-- Kegiatan akun hanya untuk Admin; guru (wali kelas) hanya mencatat laporan.
-- Rincian tidak boleh memuat kata sandi.
create or replace function public.log_event(p_entity text, p_record text default null, p_data jsonb default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_role public.user_role := public.auth_role();
begin
  if v_role is null or v_role not in ('admin', 'guru') then
    raise exception 'Kamu tidak memiliki izin untuk mencatat kegiatan ini';
  end if;
  if p_entity not in ('laporan', 'akun_admin', 'akun', 'daftar_akun') then
    raise exception 'Jenis kegiatan tidak dikenal';
  end if;
  if p_entity <> 'laporan' and v_role <> 'admin' then
    raise exception 'Kamu tidak memiliki izin untuk mencatat kegiatan ini';
  end if;
  if p_data ?| array['password', 'kata_sandi', 'kataSandi'] then
    raise exception 'Rincian kegiatan tidak boleh memuat kata sandi';
  end if;
  insert into public.audit_logs (table_name, record_id, action, new_data, actor_id, actor_role)
  values (p_entity, p_record, 'EVENT', p_data, auth.uid(), v_role);
end;
$$;

revoke execute on function public.log_event(text, text, jsonb) from public, anon;
grant execute on function public.log_event(text, text, jsonb) to authenticated;

-- Nilai 'ortu' pada enum user_role sengaja dibiarkan. Postgres tidak bisa
-- mencabut nilai enum, dan membuat ulang tipenya berarti mengubah profiles.role,
-- audit_logs.actor_role, auth_role(), view people, serta puluhan policy.
-- Akun orang tua tetap dicegah constraint profiles_no_parent_role (migrasi 10).
