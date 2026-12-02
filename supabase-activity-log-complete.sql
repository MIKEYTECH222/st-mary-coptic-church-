-- Comprehensive activity log client-event permissions.
-- Existing row triggers already audit every current public application table.
-- This migration adds authenticated page/control/form event capture while
-- keeping SELECT restricted to approved administrators and blocking edits.
drop policy if exists "activity logs users insert own client events" on public.activity_logs;

create policy "activity logs users insert own client events"
on public.activity_logs
for insert
to authenticated
with check (
  actor_id = (select auth.uid())
  and (
    (action = 'PAGE_VIEW' and table_name = 'page_views')
    or (action in ('LOGIN','LOGOUT','SIGNUP') and table_name = 'auth_events')
    or (action = 'UI_ACTION' and table_name = 'page_actions')
    or (action = 'FORM_SUBMIT' and table_name = 'page_forms')
    or (action in ('PAGE_VISIBLE','PAGE_HIDDEN') and table_name = 'page_events')
  )
);

alter table public.activity_logs enable row level security;
revoke all on public.activity_logs from anon, authenticated;
grant select, insert on public.activity_logs to authenticated;
revoke update, delete on public.activity_logs from authenticated;
revoke all on sequence public.activity_logs_id_seq from anon, authenticated;
grant usage on sequence public.activity_logs_id_seq to authenticated;
