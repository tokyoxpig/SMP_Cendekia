-- =============================================================
-- 19. Pencatatan hafalan tahfiz (US-21, US-22, R-27)
--     Bukan mata pelajaran: tidak punya materi, tugas, atau presensi.
--     Admin menugaskan ustadz (akun guru) ke kelas; semua siswa kelas
--     itu ikut. Ustadz hanya mengubah entri miliknya; wali kelas dan
--     admin hanya membaca; siswa tidak punya akses.
-- =============================================================

create table public.surah (
  nomor        smallint primary key check (nomor between 1 and 114),
  nama_latin   text not null,
  jumlah_ayat  smallint not null check (jumlah_ayat > 0)
);
alter table public.surah enable row level security;
revoke all on public.surah from anon;
create policy surah_select on public.surah for select to authenticated using (true);

insert into public.surah (nomor, nama_latin, jumlah_ayat) values
  (1, 'Al-Fatihah', 7), (2, 'Al-Baqarah', 286), (3, 'Ali ''Imran', 200), (4, 'An-Nisa''', 176),
  (5, 'Al-Ma''idah', 120), (6, 'Al-An''am', 165), (7, 'Al-A''raf', 206), (8, 'Al-Anfal', 75),
  (9, 'At-Taubah', 129), (10, 'Yunus', 109), (11, 'Hud', 123), (12, 'Yusuf', 111),
  (13, 'Ar-Ra''d', 43), (14, 'Ibrahim', 52), (15, 'Al-Hijr', 99), (16, 'An-Nahl', 128),
  (17, 'Al-Isra''', 111), (18, 'Al-Kahf', 110), (19, 'Maryam', 98), (20, 'Taha', 135),
  (21, 'Al-Anbiya''', 112), (22, 'Al-Hajj', 78), (23, 'Al-Mu''minun', 118), (24, 'An-Nur', 64),
  (25, 'Al-Furqan', 77), (26, 'Asy-Syu''ara''', 227), (27, 'An-Naml', 93), (28, 'Al-Qasas', 88),
  (29, 'Al-''Ankabut', 69), (30, 'Ar-Rum', 60), (31, 'Luqman', 34), (32, 'As-Sajdah', 30),
  (33, 'Al-Ahzab', 73), (34, 'Saba''', 54), (35, 'Fatir', 45), (36, 'Yasin', 83),
  (37, 'As-Saffat', 182), (38, 'Sad', 88), (39, 'Az-Zumar', 75), (40, 'Gafir', 85),
  (41, 'Fussilat', 54), (42, 'Asy-Syura', 53), (43, 'Az-Zukhruf', 89), (44, 'Ad-Dukhan', 59),
  (45, 'Al-Jasiyah', 37), (46, 'Al-Ahqaf', 35), (47, 'Muhammad', 38), (48, 'Al-Fath', 29),
  (49, 'Al-Hujurat', 18), (50, 'Qaf', 45), (51, 'Az-Zariyat', 60), (52, 'At-Tur', 49),
  (53, 'An-Najm', 62), (54, 'Al-Qamar', 55), (55, 'Ar-Rahman', 78), (56, 'Al-Waqi''ah', 96),
  (57, 'Al-Hadid', 29), (58, 'Al-Mujadilah', 22), (59, 'Al-Hasyr', 24), (60, 'Al-Mumtahanah', 13),
  (61, 'As-Saff', 14), (62, 'Al-Jumu''ah', 11), (63, 'Al-Munafiqun', 11), (64, 'At-Tagabun', 18),
  (65, 'At-Talaq', 12), (66, 'At-Tahrim', 12), (67, 'Al-Mulk', 30), (68, 'Al-Qalam', 52),
  (69, 'Al-Haqqah', 52), (70, 'Al-Ma''arij', 44), (71, 'Nuh', 28), (72, 'Al-Jinn', 28),
  (73, 'Al-Muzzammil', 20), (74, 'Al-Muddassir', 56), (75, 'Al-Qiyamah', 40), (76, 'Al-Insan', 31),
  (77, 'Al-Mursalat', 50), (78, 'An-Naba''', 40), (79, 'An-Nazi''at', 46), (80, '''Abasa', 42),
  (81, 'At-Takwir', 29), (82, 'Al-Infitar', 19), (83, 'Al-Mutaffifin', 36), (84, 'Al-Insyiqaq', 25),
  (85, 'Al-Buruj', 22), (86, 'At-Tariq', 17), (87, 'Al-A''la', 19), (88, 'Al-Gasyiyah', 26),
  (89, 'Al-Fajr', 30), (90, 'Al-Balad', 20), (91, 'Asy-Syams', 15), (92, 'Al-Lail', 21),
  (93, 'Ad-Duha', 11), (94, 'Asy-Syarh', 8), (95, 'At-Tin', 8), (96, 'Al-''Alaq', 19),
  (97, 'Al-Qadr', 5), (98, 'Al-Bayyinah', 8), (99, 'Az-Zalzalah', 8), (100, 'Al-''Adiyat', 11),
  (101, 'Al-Qari''ah', 11), (102, 'At-Takasur', 8), (103, 'Al-''Asr', 3), (104, 'Al-Humazah', 9),
  (105, 'Al-Fil', 5), (106, 'Quraisy', 4), (107, 'Al-Ma''un', 7), (108, 'Al-Kausar', 3),
  (109, 'Al-Kafirun', 6), (110, 'An-Nasr', 3), (111, 'Al-Lahab', 5), (112, 'Al-Ikhlas', 4),
  (113, 'Al-Falaq', 5), (114, 'An-Nas', 6);

-- -------------------------------------------------------------
-- Penugasan ustadz ke kelas (satu kelas boleh lebih dari satu ustadz)
-- -------------------------------------------------------------
create table public.tahfiz_assignments (
  class_id    uuid not null references public.classes (id) on delete cascade,
  ustadz_id   uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (class_id, ustadz_id)
);
create index tahfiz_assignments_ustadz_idx on public.tahfiz_assignments (ustadz_id);

create or replace function public.check_tahfiz_ustadz()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles where id = new.ustadz_id and role = 'guru' and deleted_at is null) then
    raise exception 'Ustadz tahfiz harus akun guru yang aktif';
  end if;
  return new;
end;
$$;
create trigger tahfiz_assignments_check before insert or update on public.tahfiz_assignments
  for each row execute function public.check_tahfiz_ustadz();

-- Ustadz yang ditugaskan di kelas ini pada semester aktif
create or replace function public.is_ustadz_of(p_class uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.auth_role() = 'guru' and exists (
    select 1
    from public.tahfiz_assignments t
    join public.classes c on c.id = t.class_id
    where t.class_id = p_class
      and t.ustadz_id = auth.uid()
      and c.deleted_at is null
      and c.semester_id = public.active_semester_id()
  )
$$;

alter table public.tahfiz_assignments enable row level security;
revoke all on public.tahfiz_assignments from anon;
create policy tahfiz_assignments_select on public.tahfiz_assignments for select to authenticated
  using (public.is_admin() or ustadz_id = auth.uid() or public.is_wali_kelas(class_id));
create policy tahfiz_assignments_admin_all on public.tahfiz_assignments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Ustadz perlu melihat nama siswa kelas yang ditugaskan kepadanya
create or replace function public.ustadz_of_student(p_student uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.auth_role() = 'guru' and exists (
    select 1
    from public.class_students cs
    join public.tahfiz_assignments t on t.class_id = cs.class_id
    join public.classes c on c.id = cs.class_id
    where cs.student_id = p_student
      and t.ustadz_id = auth.uid()
      and c.deleted_at is null
      and c.semester_id = public.active_semester_id()
  )
$$;

drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or public.is_admin()
    or public.teaches_student(id)
    or public.wali_of_student(id)
    or public.ustadz_of_student(id)
  );

drop policy class_students_select on public.class_students;
create policy class_students_select on public.class_students for select to authenticated
  using (
    public.is_admin()
    or student_id = auth.uid()
    or public.teaches_student(student_id)
    or public.is_wali_kelas(class_id)
    or public.is_ustadz_of(class_id)
  );

-- -------------------------------------------------------------
-- Entri hafalan
-- -------------------------------------------------------------
create table public.hafalan (
  id            uuid primary key default gen_random_uuid(),
  class_id      uuid not null references public.classes (id) on delete cascade,
  student_id    uuid not null references public.profiles (id) on delete cascade,
  ustadz_id     uuid not null references public.profiles (id) default auth.uid(),
  tanggal       date not null,
  jenis         text not null check (jenis in ('setoran', 'murajaah')),
  surah         smallint not null references public.surah (nomor),
  ayat_mulai    smallint not null check (ayat_mulai >= 1),
  ayat_selesai  smallint not null,
  -- Usulan tim (R-27 berstatus Default); dikonfirmasi sekolah saat Sprint Review
  predikat      text not null check (predikat in ('Mumtaz', 'Jayyid Jiddan', 'Jayyid', 'Maqbul')),
  catatan       text check (catatan is null or length(catatan) <= 500),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint hafalan_ayat_urut check (ayat_selesai >= ayat_mulai)
);
create index hafalan_class_idx on public.hafalan (class_id, tanggal desc);
create index hafalan_student_idx on public.hafalan (student_id, tanggal desc);

create or replace function public.hafalan_validate()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_surah public.surah%rowtype;
begin
  select * into v_surah from public.surah where nomor = new.surah;
  if not found then
    raise exception 'Surah tidak ditemukan';
  end if;
  if new.ayat_selesai > v_surah.jumlah_ayat then
    raise exception 'Surah % hanya memiliki % ayat', v_surah.nama_latin, v_surah.jumlah_ayat;
  end if;
  -- WIB = UTC+7, tanpa musim panas
  if new.tanggal > (now() + interval '7 hours')::date then
    raise exception 'Tanggal setoran tidak boleh di masa depan';
  end if;
  if not exists (select 1 from public.class_students where class_id = new.class_id and student_id = new.student_id) then
    raise exception 'Siswa ini bukan anggota kelas tersebut';
  end if;
  -- Entri selalu milik ustadz yang mencatatnya
  if auth.uid() is not null then
    new.ustadz_id := case when tg_op = 'INSERT' then auth.uid() else old.ustadz_id end;
  end if;
  if tg_op = 'UPDATE' then
    new.class_id := old.class_id;
    new.updated_at := now();
  end if;
  return new;
end;
$$;
create trigger hafalan_validate before insert or update on public.hafalan
  for each row execute function public.hafalan_validate();

alter table public.hafalan enable row level security;
revoke all on public.hafalan from anon;
create policy hafalan_select on public.hafalan for select to authenticated
  using (public.is_admin() or public.is_ustadz_of(class_id) or public.is_wali_kelas(class_id));
create policy hafalan_insert on public.hafalan for insert to authenticated
  with check (public.is_ustadz_of(class_id) and ustadz_id = auth.uid());
create policy hafalan_update on public.hafalan for update to authenticated
  using (ustadz_id = auth.uid() and public.is_ustadz_of(class_id))
  with check (ustadz_id = auth.uid() and public.is_ustadz_of(class_id));
create policy hafalan_delete on public.hafalan for delete to authenticated
  using (ustadz_id = auth.uid() and public.is_ustadz_of(class_id));

-- Perubahan hafalan dan penugasan ustadz dicatat di log (R-28)
create trigger hafalan_audit after insert or update or delete on public.hafalan
  for each row execute function public.audit_trigger();
create trigger tahfiz_assignments_audit after insert or update or delete on public.tahfiz_assignments
  for each row execute function public.audit_trigger();
