-- =============================================================
-- 18. Salin data semester dan kenaikan kelas (US-18, R-12)
--     Keduanya hanya menulis ke semester aktif. Data semester lama
--     tidak diubah, sehingga tetap tersimpan walau tidak tampil.
--     security invoker: RLS admin tetap berlaku dan log audit
--     mencatat admin yang menjalankannya.
-- =============================================================

-- Salin kelas, wali kelas, dan guru pengampu dari semester lain ke semester aktif.
-- Kelas dicocokkan berdasarkan nama (VII-A ke VII-A). Yang sudah ada tidak ditimpa.
-- p_with_students: ikut salin anggota kelas (dipakai untuk Ganjil -> Genap).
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

    insert into public.teaching_assignments (class_id, subject_id, teacher_id, bobot_tugas)
    select v_target.id, ta.subject_id, ta.teacher_id, ta.bobot_tugas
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

-- Kenaikan kelas: siswa aktif kelas asal (semester lama) masuk ke kelas tujuan di
-- semester aktif. Siswa di p_stay (tidak naik) masuk ke p_stay_class.
-- p_to boleh kosong untuk kelas akhir (lulus): siswa yang naik tidak dipindahkan.
-- Siswa yang sudah punya kelas di semester aktif dilewati.
create or replace function public.promote_class(
  p_from uuid,
  p_to uuid,
  p_stay_class uuid default null,
  p_stay uuid[] default '{}'
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_active  uuid := public.active_semester_id();
  v_from    public.classes%rowtype;
  v_student uuid;
  v_moved   integer := 0;
  v_stayed  integer := 0;
  v_skipped integer := 0;
  v_left    integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat menjalankan kenaikan kelas';
  end if;
  if v_active is null then
    raise exception 'Aktifkan semester tahun ajaran baru terlebih dahulu';
  end if;

  select * into v_from from public.classes where id = p_from;
  if not found then
    raise exception 'Kelas asal tidak ditemukan';
  end if;
  if v_from.semester_id = v_active then
    raise exception 'Kelas asal harus dari semester sebelumnya';
  end if;
  if p_to is not null and not exists (
    select 1 from public.classes where id = p_to and semester_id = v_active and deleted_at is null
  ) then
    raise exception 'Kelas tujuan harus berada di semester aktif';
  end if;
  if coalesce(cardinality(p_stay), 0) > 0 and not exists (
    select 1 from public.classes where id = p_stay_class and semester_id = v_active and deleted_at is null
  ) then
    raise exception 'Pilih kelas di semester aktif untuk siswa yang tidak naik';
  end if;

  for v_student in
    select cs.student_id
    from public.class_students cs
    join public.profiles p on p.id = cs.student_id
    where cs.class_id = p_from and p.is_active and p.deleted_at is null
  loop
    if exists (
      select 1 from public.class_students x
      join public.classes c on c.id = x.class_id
      where x.student_id = v_student and c.semester_id = v_active
    ) then
      v_skipped := v_skipped + 1;
    elsif v_student = any(coalesce(p_stay, '{}')) then
      insert into public.class_students (class_id, student_id) values (p_stay_class, v_student);
      v_stayed := v_stayed + 1;
    elsif p_to is not null then
      insert into public.class_students (class_id, student_id) values (p_to, v_student);
      v_moved := v_moved + 1;
    else
      v_left := v_left + 1;
    end if;
  end loop;

  return jsonb_build_object('naik', v_moved, 'tinggal', v_stayed, 'dilewati', v_skipped, 'lulus', v_left);
end;
$$;

revoke execute on function public.copy_semester_setup(uuid, boolean) from public, anon;
revoke execute on function public.promote_class(uuid, uuid, uuid, uuid[]) from public, anon;
grant execute on function public.copy_semester_setup(uuid, boolean) to authenticated;
grant execute on function public.promote_class(uuid, uuid, uuid, uuid[]) to authenticated;
