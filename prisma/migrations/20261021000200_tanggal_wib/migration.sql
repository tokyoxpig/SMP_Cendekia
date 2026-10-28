-- =============================================================
-- 25. Tanggal WIB tidak bergantung zona waktu server (R-29)
--     (now() + 7 jam)::date hanya benar bila zona waktu sesi UTC.
--     Di server ber-zona lain, tanggal besok bisa lolos setelah 17.00 WIB.
-- =============================================================

-- Sama dengan versi 19, tanggal "hari ini" dihitung di zona Asia/Jakarta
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
  if new.tanggal > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Tanggal setoran tidak boleh di masa depan';
  end if;
  if not exists (select 1 from public.class_students where class_id = new.class_id and student_id = new.student_id) then
    raise exception 'Siswa ini bukan anggota kelas tersebut';
  end if;
  -- Entri selalu milik ustadz yang mencatatnya
  if public.current_uid() is not null then
    new.ustadz_id := case when tg_op = 'INSERT' then public.current_uid() else old.ustadz_id end;
  end if;
  if tg_op = 'UPDATE' then
    new.class_id := old.class_id;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

-- Pertemuan baru bertanggal hari ini menurut WIB, bukan zona server
alter table public.meetings alter column meeting_date set default (now() at time zone 'Asia/Jakarta')::date;
