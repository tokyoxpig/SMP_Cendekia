-- =============================================================
-- 05. Penyimpanan berkas (R-03, TR-05)
-- Bucket privat, maksimal 10 MB, hanya PDF/DOCX/PPTX/JPG/PNG.
--   materi : {ta_id}/{acak}/{nama-berkas}            (materi & lampiran tugas dari guru)
--   tugas  : {task_id}/{student_id}/{nama-berkas}    (jawaban siswa)
-- =============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('materi', 'materi', false, 10485760, array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/jpeg',
    'image/png'
  ]),
  ('tugas', 'tugas', false, 10485760, array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/jpeg',
    'image/png'
  ])
on conflict (id) do update
set file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types,
    public = false;

create or replace function public.try_uuid(p text)
returns uuid
language plpgsql immutable
as $$
begin
  return p::uuid;
exception when others then
  return null;
end;
$$;

-- materi -------------------------------------------------------
create policy materi_select on storage.objects for select to authenticated
  using (
    bucket_id = 'materi'
    and public.can_view_ta(public.try_uuid((storage.foldername(name))[1]))
  );
create policy materi_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'materi'
    and public.teaches(public.try_uuid((storage.foldername(name))[1]))
  );
create policy materi_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'materi'
    and public.teaches(public.try_uuid((storage.foldername(name))[1]))
  );

-- tugas --------------------------------------------------------
create policy tugas_select on storage.objects for select to authenticated
  using (
    bucket_id = 'tugas'
    and (
      public.try_uuid((storage.foldername(name))[2]) = auth.uid()
      or public.is_parent_of(public.try_uuid((storage.foldername(name))[2]))
      or public.teaches(public.task_ta(public.try_uuid((storage.foldername(name))[1])))
    )
  );
create policy tugas_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'tugas'
    and public.try_uuid((storage.foldername(name))[2]) = auth.uid()
    and public.enrolled(public.task_ta(public.try_uuid((storage.foldername(name))[1])))
  );
-- Siswa boleh menghapus berkas lamanya selama tugas belum dinilai (R-04)
create policy tugas_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'tugas'
    and public.try_uuid((storage.foldername(name))[2]) = auth.uid()
    and not exists (
      select 1 from public.submissions s
      where s.task_id = public.try_uuid((storage.foldername(name))[1])
        and s.student_id = auth.uid()
        and s.graded_at is not null
    )
  );
