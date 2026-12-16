-- Background Web Push delivery for every new in-app notification.
-- VAPID keys and the cron token already live in Supabase Vault; never place them in this file.

create table if not exists public.push_notification_queue (
  id bigint generated always as identity primary key,
  notification_id bigint not null unique references public.servant_notifications(id) on delete cascade,
  created_at timestamptz not null default now(),
  processing_at timestamptz,
  sent_at timestamptz,
  attempts integer not null default 0,
  last_error text,
  delivered_subscription_ids uuid[] not null default '{}'::uuid[]
);

alter table public.push_notification_queue enable row level security;
revoke all on public.push_notification_queue from anon, authenticated;
grant all on public.push_notification_queue to service_role;

create or replace function public.enqueue_servant_notification_push()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  insert into public.push_notification_queue(notification_id)
  values (new.id)
  on conflict (notification_id) do nothing;
  return new;
end;
$$;
revoke all on function public.enqueue_servant_notification_push() from public, anon, authenticated;

drop trigger if exists enqueue_servant_notification_push on public.servant_notifications;
create trigger enqueue_servant_notification_push
after insert on public.servant_notifications
for each row execute function public.enqueue_servant_notification_push();

create index if not exists push_notification_queue_pending_idx
on public.push_notification_queue (created_at)
where sent_at is null;

-- Every minute, call the protected Edge Function using the existing Vault cron token.
select cron.unschedule(jobid)
from cron.job
where jobname = 'notification-push-every-minute';

select cron.schedule(
  'notification-push-every-minute',
  '* * * * *',
  $job$
    select net.http_post(
      url := 'https://gqbtgkshqjvohezbedcz.supabase.co/functions/v1/notification-push',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'X-Liturgy-Cron-Token',
        (select decrypted_secret from vault.decrypted_secrets where name = 'liturgy_cron_token')
      ),
      body := '{}'::jsonb
    ) as request_id;
  $job$
);
