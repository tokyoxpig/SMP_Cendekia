-- =============================================================
-- 16. Event aplikasi di log audit (R-28, TR-06)
--     Trigger hanya mencatat perubahan baris. Kegiatan yang tidak
--     mengubah tabel (membuat laporan PDF, reset kata sandi lewat
--     Supabase Auth) dicatat lewat log_event() dengan aksi 'EVENT'.
-- =============================================================

alter table public.audit_logs drop constraint audit_logs_action_check;
alter table public.audit_logs add constraint audit_logs_action_check
  check (action in ('INSERT', 'UPDATE', 'DELETE', 'EVENT'));

-- p_entity: jenis kegiatan, p_record: id yang terkait, p_data: rincian (tanpa kata sandi)
create or replace function public.log_event(p_entity text, p_record text default null, p_data jsonb default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_role public.user_role := public.auth_role();
begin
  if v_role is null or v_role not in ('admin', 'guru') then
    raise exception 'Kamu tidak memiliki izin untuk mencatat kegiatan ini';
  end if;
  if p_entity not in ('laporan', 'akun_admin') then
    raise exception 'Jenis kegiatan tidak dikenal';
  end if;
  insert into public.audit_logs (table_name, record_id, action, new_data, actor_id, actor_role)
  values (p_entity, p_record, 'EVENT', p_data, auth.uid(), v_role);
end;
$$;

revoke execute on function public.log_event(text, text, jsonb) from public, anon;
grant execute on function public.log_event(text, text, jsonb) to authenticated;
