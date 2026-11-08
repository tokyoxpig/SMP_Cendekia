-- Rekap presensi: pertemuan yang sudah punya catatan presensi untuk siswa itu selalu dihitung.
-- Sebelumnya hanya pertemuan sejak class_students.created_at. Tanggal itu ikut berubah bila
-- keanggotaan kelas disimpan ulang, sehingga pertemuan yang sudah dicatat (termasuk alpa)
-- hilang dari rekap guru, wali kelas, dan siswa, padahal tetap tampil di daftar dan ringkasan.
-- Siswa pindahan tetap tidak dihitung pada pertemuan sebelum ia masuk yang tidak ia ikuti.
create or replace view public.v_rekap_presensi with (security_barrier = true) as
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
 and (
   m.meeting_date >= (cs.created_at at time zone 'Asia/Jakarta')::date
   or exists (select 1 from public.attendance x where x.meeting_id = m.id and x.student_id = cs.student_id)
 )
left join public.attendance a on a.meeting_id = m.id and a.student_id = cs.student_id
where ta.deleted_at is null
  and (cs.student_id = public.current_uid() or public.teaches(ta.id) or public.is_admin() or public.wali_of_ta(ta.id))
group by ta.id, ta.class_id, ta.subject_id, cs.student_id;
