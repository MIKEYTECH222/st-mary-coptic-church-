-- Activity Log coverage, deduplication, and privacy hardening.
-- Applied as migration 20261202120000_activity_log_coverage_privacy.
-- Safe to re-run: policies/triggers are discovered and replaced idempotently.

create or replace function public.sanitize_activity_jsonb(p_value jsonb)
returns jsonb
language plpgsql
immutable
set search_path = pg_catalog
as $$
declare
  v_result jsonb;
  v_item record;
begin
  if p_value is null then
    return null;
  elsif jsonb_typeof(p_value) = 'object' then
    v_result := '{}'::jsonb;
    for v_item in select key, value from jsonb_each(p_value)
    loop
      if lower(v_item.key) ~ '(password|passwd|secret|token|otp|mfa|email|phone|address|birth|confessor|father|mother|school|full_name|avatar_url|photo|receipt|reference|answer|response|reflection|journal|\mnotes?\M|\mbody\M|\mdescription\M|\mcontent\M|\mtext\M)' then
        continue;
      end if;
      v_result := v_result || jsonb_build_object(v_item.key, public.sanitize_activity_jsonb(v_item.value));
    end loop;
    return v_result;
  elsif jsonb_typeof(p_value) = 'array' then
    select coalesce(jsonb_agg(public.sanitize_activity_jsonb(value) order by ordinality), '[]'::jsonb)
      into v_result
      from jsonb_array_elements(p_value) with ordinality;
    return v_result;
  end if;
  return p_value;
end;
$$;

create or replace function public.capture_activity_log()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_old jsonb := null;
  v_new jsonb := null;
  v_actor uuid := auth.uid();
  v_record_id text;
begin
  if tg_op in ('UPDATE','DELETE') then
    v_old := public.sanitize_activity_jsonb(to_jsonb(old));
  end if;
  if tg_op in ('INSERT','UPDATE') then
    v_new := public.sanitize_activity_jsonb(to_jsonb(new));
  end if;

  v_record_id := coalesce(v_new->>'id', v_old->>'id',
                          v_new->>'user_id', v_old->>'user_id',
                          v_new->>'member_id', v_old->>'member_id');
  insert into public.activity_logs(actor_id, action, table_name, record_id, old_data, new_data)
  values (v_actor, upper(tg_op), tg_table_name, v_record_id, v_old, v_new);

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

-- Keep exactly one audit trigger per covered table. Previous migrations could
-- install both write_activity_log and capture_activity_log, doubling entries.
do $$
declare
  r record;
  v_trigger text;
begin
  for r in
    select distinct c.oid as table_oid, n.nspname as schema_name, c.relname as table_name
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_proc f on f.oid = t.tgfoid
    where not t.tgisinternal
      and n.nspname = 'public'
      and t.tgname = 'shababna_activity_log'
      and f.proname = 'write_activity_log'
  loop
    execute format('drop trigger if exists %I on %I.%I',
                   'shababna_activity_log', r.schema_name, r.table_name);
    if not exists (
      select 1 from pg_trigger t
      join pg_proc f on f.oid = t.tgfoid
      where t.tgrelid = r.table_oid and not t.tgisinternal
        and f.proname = 'capture_activity_log'
    ) then
      v_trigger := 'audit_' || r.table_name;
      execute format('create trigger %I after insert or update or delete on %I.%I for each row execute function public.capture_activity_log()',
                     v_trigger, r.schema_name, r.table_name);
    end if;
  end loop;
end;
$$;

-- Remove sensitive values already present in older audit rows.
update public.activity_logs
set old_data = public.sanitize_activity_jsonb(old_data),
    new_data = public.sanitize_activity_jsonb(new_data)
where old_data is not null or new_data is not null;

alter table public.activity_logs enable row level security;
drop policy if exists "activity logs admins read" on public.activity_logs;
create policy "activity logs admins read"
on public.activity_logs for select to authenticated
using (public.is_admin());

drop policy if exists "activity logs users insert own client events" on public.activity_logs;
create policy "activity logs users insert own client events"
on public.activity_logs for insert to authenticated
with check (
  actor_id = (select auth.uid())
  and (
    (action = 'PAGE_VIEW' and table_name = 'page_views')
    or (action in ('LOGIN','LOGOUT','SIGNUP') and table_name = 'auth_events')
  )
);

revoke all on public.activity_logs from anon, authenticated;
grant select, insert on public.activity_logs to authenticated;
revoke update, delete on public.activity_logs from authenticated;
revoke all on sequence public.activity_logs_id_seq from anon, authenticated;
grant usage on sequence public.activity_logs_id_seq to authenticated;
revoke all on function public.sanitize_activity_jsonb(jsonb) from public, anon, authenticated;
revoke all on function public.capture_activity_log() from public, anon, authenticated;
