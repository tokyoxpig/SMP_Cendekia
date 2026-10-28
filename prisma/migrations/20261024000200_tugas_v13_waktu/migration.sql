-- Waktu pertama dikumpulkan selalu terisi, termasuk baris dari skrip seed yang
-- tidak melewati trigger penjaga (dipakai menghitung Terlambat saat dibaca)
update public.submissions set first_submitted_at = submitted_at where first_submitted_at is null;
alter table public.submissions
  alter column first_submitted_at set default now(),
  alter column first_submitted_at set not null;
