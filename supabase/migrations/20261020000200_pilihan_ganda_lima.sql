-- =============================================================
-- 21. Soal pilihan ganda 2 sampai 5 pilihan (PRD v1.3, R-20)
-- =============================================================

-- Sama dengan versi 01, batas atas pilihan 6 menjadi 5.
-- NOT VALID: soal lama yang terlanjur punya 6 pilihan tidak ikut diperiksa
-- (jawaban dan nilainya tetap sah); soal baru tetap diperiksa.
alter table public.quiz_questions drop constraint quiz_questions_pg_valid;
alter table public.quiz_questions add constraint quiz_questions_pg_valid check (
  (type = 'esai' and options is null and correct_index is null)
  or (
    type = 'pg'
    and jsonb_typeof(options) = 'array'
    and jsonb_array_length(options) between 2 and 5
    and correct_index is not null
    and correct_index >= 0
    and correct_index < jsonb_array_length(options)
  )
) not valid;

-- Bila tidak ada soal lama dengan 6 pilihan, constraint langsung divalidasi penuh
do $$
begin
  if not exists (
    select 1 from public.quiz_questions
    where type = 'pg' and jsonb_array_length(options) > 5
  ) then
    alter table public.quiz_questions validate constraint quiz_questions_pg_valid;
  end if;
end;
$$;
