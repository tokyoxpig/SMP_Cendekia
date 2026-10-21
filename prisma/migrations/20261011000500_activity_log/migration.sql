-- =============================================================
-- 15. Log aktivitas pengguna (blok "Aktivitas terakhir" siswa)
--     Mencatat yang dilakukan pengguna sendiri: membuka mapel/materi/
--     tugas/kuis/nilai/presensi, mengirim tugas, mengerjakan kuis.
--     Ditulis hanya lewat log_activity() agar judul diambil dari data
--     yang memang boleh dibuka pengguna, bukan dari isian browser.
-- =============================================================

create table public.activity_log (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in (
                'buka_mapel', 'buka_materi', 'buka_tugas', 'buka_kuis',
                'buka_nilai', 'buka_presensi', 'kirim_tugas', 'kerjakan_kuis'
              )),
  ref_id      uuid,
  ta_id       uuid references public.teaching_assignments (id) on delete cascade,
  title       text,
  created_at  timestamptz not null default now()
);
create index activity_log_user_idx on public.activity_log (user_id, created_at desc);

alter table public.activity_log enable row level security;
revoke all on public.activity_log from anon, authenticated;
grant select on public.activity_log to authenticated;
create policy activity_log_select_own on public.activity_log for select to authenticated
  using (user_id = auth.uid());

create or replace function public.log_activity(p_kind text, p_ref uuid default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_ta    uuid;
  v_title text;
begin
  if auth.uid() is null then
    return;
  end if;

  case p_kind
    when 'buka_mapel' then
      select ta.id, s.nama into v_ta, v_title
      from public.teaching_assignments ta join public.subjects s on s.id = ta.subject_id
      where ta.id = p_ref;
    when 'buka_materi' then
      select ta_id, title into v_ta, v_title from public.materials where id = p_ref;
    when 'buka_tugas', 'kirim_tugas' then
      select ta_id, title into v_ta, v_title from public.tasks where id = p_ref;
    when 'buka_kuis', 'kerjakan_kuis' then
      select ta_id, title into v_ta, v_title from public.quizzes where id = p_ref;
    when 'buka_nilai', 'buka_presensi' then
      null;
    else
      raise exception 'Jenis aktivitas tidak dikenal';
  end case;

  -- Hanya isi kelas yang memang bisa dibuka pengguna
  if p_kind not in ('buka_nilai', 'buka_presensi') and (v_ta is null or not public.can_view_ta(v_ta)) then
    return;
  end if;

  -- Membuka halaman yang sama berkali-kali dalam 5 menit cukup dicatat sekali
  if p_kind like 'buka_%' and exists (
    select 1 from public.activity_log
    where user_id = auth.uid() and kind = p_kind and ref_id is not distinct from p_ref
      and created_at > now() - interval '5 minutes'
  ) then
    return;
  end if;

  insert into public.activity_log (user_id, kind, ref_id, ta_id, title)
  values (auth.uid(), p_kind, p_ref, v_ta, v_title);
end;
$$;

revoke execute on function public.log_activity(text, uuid) from public, anon;
grant execute on function public.log_activity(text, uuid) to authenticated;
