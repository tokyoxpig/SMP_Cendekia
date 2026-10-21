-- =============================================================
-- 20. Rekap nilai tanpa bobot (PRD v1.3, R-24)
--     Bobot tugas/kuis per kelas-mapel dan "nilai akhir" dihapus.
--     Rekap memakai rata-rata biasa dan bersifat indikatif, bukan
--     nilai rapor (nilai akhir diolah guru di aplikasi rapor).
-- =============================================================

-- View lama membaca bobot_tugas, dan kolom view tidak bisa dibuang lewat
-- create or replace, jadi view dibuang lalu dibuat ulang.
drop view public.v_rekap_nilai;

alter table public.teaching_assignments drop column bobot_tugas;

-- -------------------------------------------------------------
-- Rekap nilai. Sama dengan versi 03, tanpa bobot_tugas dan nilai_akhir,
-- ditambah rata_rata.
-- security_invoker: hasil tetap tunduk pada RLS pemanggil,
-- sehingga siswa hanya melihat baris miliknya.
--
-- Aturan hitung:
--   nilai tugas = rata-rata tugas yang sudah dinilai; tugas lewat tenggat
--                 yang tidak dikumpulkan dihitung 0
--   nilai kuis  = rata-rata kuis final; kuis yang sudah ditutup dan tidak
--                 dikerjakan dihitung 0
--   rata-rata   = rata-rata biasa semua tugas dan kuis di atas, masing-masing
--                 dihitung satu kali, tanpa bobot. Yang belum dinilai tidak ikut.
-- -------------------------------------------------------------
create view public.v_rekap_nilai
with (security_invoker = true)
as
with roster as (
  select ta.id as ta_id, ta.class_id, ta.subject_id, cs.student_id
  from public.teaching_assignments ta
  join public.class_students cs on cs.class_id = ta.class_id
  where ta.deleted_at is null
),
tugas as (
  select
    r.ta_id,
    r.student_id,
    avg(x.nilai) as nilai_tugas,
    sum(x.nilai) as jumlah,
    count(x.nilai) as dihitung,
    count(t.id) as tugas_total,
    count(s.id) as tugas_dikumpulkan,
    count(s.graded_at) as tugas_dinilai
  from roster r
  join public.tasks t on t.ta_id = r.ta_id and t.is_published
  left join public.submissions s on s.task_id = t.id and s.student_id = r.student_id
  cross join lateral (
    select case
      when s.graded_at is not null then s.score
      when s.id is null and t.due_at < now() then 0
    end as nilai
  ) x
  group by r.ta_id, r.student_id
),
kuis as (
  select
    r.ta_id,
    r.student_id,
    avg(x.nilai) as nilai_kuis,
    sum(x.nilai) as jumlah,
    count(x.nilai) as dihitung,
    count(q.id) as kuis_total,
    count(a.id) filter (where a.submitted_at is not null) as kuis_dikerjakan
  from roster r
  join public.quizzes q on q.ta_id = r.ta_id and q.is_published
  left join public.quiz_attempts a on a.quiz_id = q.id and a.student_id = r.student_id
  cross join lateral (
    select case
      when a.is_final then a.total_score
      when a.id is null and q.closes_at is not null and q.closes_at < now() then 0
    end as nilai
  ) x
  group by r.ta_id, r.student_id
)
select
  r.ta_id,
  r.class_id,
  r.subject_id,
  r.student_id,
  round(tg.nilai_tugas, 1) as nilai_tugas,
  round(kz.nilai_kuis, 1) as nilai_kuis,
  round(
    (coalesce(tg.jumlah, 0) + coalesce(kz.jumlah, 0))
      / nullif(coalesce(tg.dihitung, 0) + coalesce(kz.dihitung, 0), 0),
    1
  ) as rata_rata,
  coalesce(tg.tugas_total, 0) as tugas_total,
  coalesce(tg.tugas_dikumpulkan, 0) as tugas_dikumpulkan,
  coalesce(tg.tugas_dinilai, 0) as tugas_dinilai,
  coalesce(kz.kuis_total, 0) as kuis_total,
  coalesce(kz.kuis_dikerjakan, 0) as kuis_dikerjakan
from roster r
left join tugas tg on tg.ta_id = r.ta_id and tg.student_id = r.student_id
left join kuis kz on kz.ta_id = r.ta_id and kz.student_id = r.student_id;

revoke all on public.v_rekap_nilai from anon;
grant select on public.v_rekap_nilai to authenticated;

-- -------------------------------------------------------------
-- Salin data semester. Sama dengan versi 18, tanpa bobot_tugas.
-- -------------------------------------------------------------
create or replace function public.copy_semester_setup(p_from uuid, p_with_students boolean default false)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_to       uuid := public.active_semester_id();
  v_class    public.classes%rowtype;
  v_target   public.classes%rowtype;
  v_classes  integer := 0;
  v_tas      integer := 0;
  v_students integer := 0;
  v_skipped  integer := 0;
  v_n        integer;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat menyalin data semester';
  end if;
  if v_to is null then
    raise exception 'Aktifkan semester tujuan terlebih dahulu';
  end if;
  if p_from is null or p_from = v_to or not exists (select 1 from public.semesters where id = p_from) then
    raise exception 'Pilih semester sumber selain semester aktif';
  end if;

  for v_class in
    select * from public.classes where semester_id = p_from and deleted_at is null order by nama
  loop
    select * into v_target from public.classes where semester_id = v_to and nama = v_class.nama;
    if not found then
      insert into public.classes (semester_id, nama, tingkat, wali_kelas_id)
      values (v_to, v_class.nama, v_class.tingkat, v_class.wali_kelas_id)
      returning * into v_target;
      v_classes := v_classes + 1;
    elsif v_target.deleted_at is not null then
      -- Nama kelas pernah dipakai lalu dihapus di semester aktif: lewati
      v_skipped := v_skipped + 1;
      continue;
    end if;

    insert into public.teaching_assignments (class_id, subject_id, teacher_id)
    select v_target.id, ta.subject_id, ta.teacher_id
    from public.teaching_assignments ta
    join public.subjects s on s.id = ta.subject_id and s.deleted_at is null
    join public.profiles p on p.id = ta.teacher_id and p.is_active and p.deleted_at is null
    where ta.class_id = v_class.id
      and ta.deleted_at is null
      and not exists (
        select 1 from public.teaching_assignments x
        where x.class_id = v_target.id and x.subject_id = ta.subject_id and x.deleted_at is null
      );
    get diagnostics v_n = row_count;
    v_tas := v_tas + v_n;

    if p_with_students then
      insert into public.class_students (class_id, student_id)
      select v_target.id, cs.student_id
      from public.class_students cs
      join public.profiles p on p.id = cs.student_id and p.is_active and p.deleted_at is null
      where cs.class_id = v_class.id
        and not exists (
          select 1 from public.class_students x
          join public.classes c on c.id = x.class_id
          where x.student_id = cs.student_id and c.semester_id = v_to
        );
      get diagnostics v_n = row_count;
      v_students := v_students + v_n;
    end if;
  end loop;

  return jsonb_build_object('kelas', v_classes, 'pengampu', v_tas, 'siswa', v_students, 'dilewati', v_skipped);
end;
$$;

revoke execute on function public.copy_semester_setup(uuid, boolean) from public, anon;
grant execute on function public.copy_semester_setup(uuid, boolean) to authenticated;
