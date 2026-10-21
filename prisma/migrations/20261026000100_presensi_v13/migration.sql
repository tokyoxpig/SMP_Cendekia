-- Presensi PRD v1.3 (US-10, US-11, US-12, US-20, R-22, R-23)
--  1. Tanggal pertemuan hanya hari ini atau sebelumnya (WIB)
--  2. Rekap presensi per ruang mapel per siswa: Hadir, Sakit, Izin, Alpa, dan
--     persentase kehadiran = Hadir dibagi total pertemuan. Pertemuan sebelum
--     siswa masuk kelas tidak dihitung untuknya.

-- -------------------------------------------------------------
-- 1. Tanggal pertemuan
-- -------------------------------------------------------------
create or replace function public.meetings_date_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Skrip seed / CLI tidak dibatasi
  if public.current_uid() is null then
    return new;
  end if;
  if new.meeting_date > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Tanggal presensi hanya boleh hari ini atau sebelumnya';
  end if;
  return new;
end;
$$;

drop trigger if exists meetings_date_guard on public.meetings;
create trigger meetings_date_guard
  before insert or update of meeting_date on public.meetings
  for each row execute function public.meetings_date_guard();

-- -------------------------------------------------------------
-- 2. Rekap presensi
-- Berjalan dengan hak pemilik; barisnya dibatasi seperti RLS (siswa sendiri,
-- guru pengampu, wali kelas, Admin).
-- -------------------------------------------------------------
drop view if exists public.v_rekap_presensi;
create view public.v_rekap_presensi with (security_barrier = true) as
select ta.id as ta_id,
       ta.class_id,
       ta.subject_id,
       cs.student_id,
       count(m.id) as total,
       count(a.meeting_id) filter (where a.status = 'hadir') as hadir,
       count(a.meeting_id) filter (where a.status = 'sakit') as sakit,
       count(a.meeting_id) filter (where a.status = 'izin') as izin,
       count(a.meeting_id) filter (where a.status = 'alpa') as alpa,
       round(100.0 * count(a.meeting_id) filter (where a.status = 'hadir') / nullif(count(m.id), 0), 1) as persen
from public.teaching_assignments ta
join public.class_students cs on cs.class_id = ta.class_id
left join public.meetings m
  on m.ta_id = ta.id
 and m.meeting_date >= (cs.created_at at time zone 'Asia/Jakarta')::date
left join public.attendance a on a.meeting_id = m.id and a.student_id = cs.student_id
where ta.deleted_at is null
  and (cs.student_id = public.current_uid() or public.teaches(ta.id) or public.is_admin() or public.wali_of_ta(ta.id))
group by ta.id, ta.class_id, ta.subject_id, cs.student_id;

revoke all on public.v_rekap_presensi from public, anon;
grant select on public.v_rekap_presensi to authenticated;
