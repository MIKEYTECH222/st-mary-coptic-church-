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

-- Birthday reminders for assigned servants and all approved admins.
create table if not exists public.birthday_reminder_deliveries (
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  birthday_year integer not null,
  days_before integer not null check (days_before in (7, 3)),
  sent_at timestamptz not null default now(),
  primary key (recipient_id, member_id, birthday_year, days_before)
);
alter table public.birthday_reminder_deliveries enable row level security;
revoke all on public.birthday_reminder_deliveries from anon, authenticated;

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
  v_month integer;
  v_day integer;
  v_birthday_date date;
  v_birthday_year integer;
  v_days_until integer;
  v_claimed uuid;
  v_message text;
  v_sent integer := 0;
  v_recipient record;
begin
  for v_profile in
    select id, full_name, birth_date, group_id
    from public.profiles
    where birth_date is not null
      and role = 'member'
      and approval_status = 'approved'
  loop
    v_month := extract(month from v_profile.birth_date)::integer;
    v_day := extract(day from v_profile.birth_date)::integer;
    v_birthday_date := make_date(
      v_year, v_month,
      least(v_day, extract(day from (make_date(v_year, v_month, 1) + interval '1 month - 1 day'))::integer)
    );
    v_birthday_year := v_year;

    if v_birthday_date < v_today then
      v_birthday_year := v_year + 1;
      v_birthday_date := make_date(
        v_birthday_year, v_month,
        least(v_day, extract(day from (make_date(v_birthday_year, v_month, 1) + interval '1 month - 1 day'))::integer)
      );
    end if;

    v_days_until := v_birthday_date - v_today;

    if v_days_until in (7, 3) then
      v_message := '🎂 تذكير: عيد ميلاد '
        || coalesce(nullif(btrim(v_profile.full_name), ''), 'أحد أعضاء الخدمة')
        || ' يوم ' || to_char(v_birthday_date, 'DD/MM/YYYY')
        || '. متبقي ' || case when v_days_until = 7 then 'أسبوع واحد' else '3 أيام' end
        || ' على عيد ميلاده.';

      for v_recipient in
        select p.id
        from public.profiles p
        where p.role = 'admin' and p.approval_status = 'approved'
        union
        select a.servant_id as id
        from public.servant_group_assignments a
        join public.profiles s
          on s.id = a.servant_id
         and s.role = 'servant'
         and s.approval_status = 'approved'
        where v_profile.group_id is not null
          and a.group_id = v_profile.group_id
      loop
        v_claimed := null;
        insert into public.birthday_reminder_deliveries
          (recipient_id, member_id, birthday_year, days_before)
        values (v_recipient.id, v_profile.id, v_birthday_year, v_days_until)
        on conflict (recipient_id, member_id, birthday_year, days_before) do nothing
        returning recipient_id into v_claimed;

        if v_claimed is not null then
          insert into public.servant_notifications
            (id, servant_id, member_id, message, notification_type, created_at)
          values (
            nextval('public.servant_notifications_id_seq'),
            v_recipient.id,
            v_profile.id,
            v_message,
            case when v_days_until = 7 then 'birthday_reminder_7' else 'birthday_reminder_3' end,
            now()
          );
          v_sent := v_sent + 1;
        end if;
      end loop;
    end if;

    if v_days_until = 0 then
      v_claimed := null;
      insert into public.birthday_notification_deliveries(user_id, birthday_year)
      values (v_profile.id, v_birthday_year)
      on conflict (user_id, birthday_year) do nothing
      returning user_id into v_claimed;

      if v_claimed is not null then
        v_message := '🎂 كل سنة وأنت طيب يا '
          || coalesce(nullif(btrim(v_profile.full_name), ''), 'صديقنا')
          || '! ربنا يبارك حياتك ويفرح قلبك، ويملأ سنتك الجديدة سلام ونعمة ومحبة. بنصلي إن ربنا يحققلك كل خير ويقربك منه أكتر. عيد ميلاد سعيد من أسرة كنيسة العذراء مريم والبابا كيرلس السادس – باغخان ❤️';
        insert into public.servant_notifications
          (id, servant_id, member_id, message, notification_type, created_at)
        values (nextval('public.servant_notifications_id_seq'), v_profile.id, v_profile.id, v_message, 'birthday', now());
        v_sent := v_sent + 1;
      end if;
    end if;
  end loop;
  return v_sent;
end;
$$;
revoke all on function public.dispatch_birthday_greetings() from public, anon, authenticated;
