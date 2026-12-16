-- Birthday greetings: private per-user delivery, once per Cairo calendar year.
begin;
create table if not exists public.birthday_notification_deliveries (
  user_id uuid not null references public.profiles(id) on delete cascade,
  birthday_year integer not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, birthday_year)
);
alter table public.birthday_notification_deliveries enable row level security;
revoke all on public.birthday_notification_deliveries from anon, authenticated;
create or replace function public.send_own_birthday_greeting()
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_name text;
  v_birth_date date;
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_year integer;
  v_claimed uuid;
  v_message text;
  v_is_birthday boolean := false;
begin
  if v_user_id is null then return false; end if;
  select full_name, birth_date into v_name, v_birth_date
  from public.profiles where id = v_user_id;
  if v_birth_date is null then return false; end if;
  v_year := extract(year from v_today)::integer;
  v_is_birthday :=
    extract(month from v_birth_date)::integer = extract(month from v_today)::integer
    and extract(day from v_birth_date)::integer = extract(day from v_today)::integer;
  if not v_is_birthday
     and extract(month from v_birth_date)::integer = 2
     and extract(day from v_birth_date)::integer = 29
     and extract(month from v_today)::integer = 2
     and extract(day from v_today)::integer = 28
     and not (mod(v_year, 400) = 0 or (mod(v_year, 4) = 0 and mod(v_year, 100) <> 0)) then
    v_is_birthday := true;
  end if;
  if not v_is_birthday then return false; end if;
  insert into public.birthday_notification_deliveries(user_id, birthday_year)
  values (v_user_id, v_year)
  on conflict (user_id, birthday_year) do nothing
  returning user_id into v_claimed;
  if v_claimed is null then return false; end if;
  v_message := '🎂 كل سنة وأنت طيب يا '
    || coalesce(nullif(btrim(v_name), ''), 'صديقنا')
    || '! ربنا يبارك حياتك ويفرح قلبك، ويملأ سنتك الجديدة سلام ونعمة ومحبة. بنصلي إن ربنا يحققلك كل خير ويقربك منه أكتر. عيد ميلاد سعيد من أسرة كنيسة العذراء مريم والبابا كيرلس السادس – باغخان ❤️';
  insert into public.servant_notifications
    (id, servant_id, member_id, message, notification_type, created_at)
  values
    (nextval('public.servant_notifications_id_seq'), v_user_id, v_user_id, v_message, 'birthday', now());
  return true;
end;
$$;
revoke all on function public.send_own_birthday_greeting() from public, anon;
grant execute on function public.send_own_birthday_greeting() to authenticated;
commit;

create or replace function public.dispatch_birthday_greetings()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_year integer := extract(year from (now() at time zone 'Africa/Cairo'))::integer;
  v_profile record;
  v_is_birthday boolean;
  v_claimed uuid;
  v_message text;
  v_sent integer := 0;
begin
  for v_profile in
    select id, full_name, birth_date
    from public.profiles
    where birth_date is not null
  loop
    v_is_birthday :=
      extract(month from v_profile.birth_date)::integer = extract(month from v_today)::integer
      and extract(day from v_profile.birth_date)::integer = extract(day from v_today)::integer;

    if not v_is_birthday
       and extract(month from v_profile.birth_date)::integer = 2
       and extract(day from v_profile.birth_date)::integer = 29
       and extract(month from v_today)::integer = 2
       and extract(day from v_today)::integer = 28
       and not (mod(v_year, 400) = 0 or (mod(v_year, 4) = 0 and mod(v_year, 100) <> 0)) then
      v_is_birthday := true;
    end if;

    if v_is_birthday then
      v_claimed := null;
      insert into public.birthday_notification_deliveries(user_id, birthday_year)
      values (v_profile.id, v_year)
      on conflict (user_id, birthday_year) do nothing
      returning user_id into v_claimed;

      if v_claimed is not null then
        v_message := '🎂 كل سنة وأنت طيب يا '
          || coalesce(nullif(btrim(v_profile.full_name), ''), 'صديقنا')
          || '! ربنا يبارك حياتك ويفرح قلبك، ويملأ سنتك الجديدة سلام ونعمة ومحبة. بنصلي إن ربنا يحققلك كل خير ويقربك منه أكتر. عيد ميلاد سعيد من أسرة كنيسة العذراء مريم والبابا كيرلس السادس – باغخان ❤️';

        insert into public.servant_notifications
          (id, servant_id, member_id, message, notification_type, created_at)
        values
          (nextval('public.servant_notifications_id_seq'), v_profile.id, v_profile.id, v_message, 'birthday', now());

        v_sent := v_sent + 1;
      end if;
    end if;
  end loop;

  return v_sent;
end;
$$;

revoke all on function public.dispatch_birthday_greetings() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'birthday-greetings-hourly';
select cron.schedule('birthday-greetings-hourly', '0 * * * *', 'select public.dispatch_birthday_greetings();');
