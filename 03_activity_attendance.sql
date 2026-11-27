-- شبابنا: سجل النشاطات + مكافآت الحضور والقداس
-- شغّل هذا الملف مرة واحدة في Supabase SQL Editor.

-- 1) سجل النشاطات
create table if not exists public.activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  table_name text not null,
  record_id text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

alter table public.activity_logs enable row level security;
drop policy if exists "activity logs admins read" on public.activity_logs;
create policy "activity logs admins read"
on public.activity_logs for select to authenticated
using (public.is_admin());

revoke all on public.activity_logs from anon, authenticated;
grant select on public.activity_logs to authenticated;
grant usage, select on sequence public.activity_logs_id_seq to authenticated;

create or replace function public.write_activity_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_record_id text;
  v_action text := lower(TG_OP);
begin
  if TG_OP = 'INSERT' then
    v_new := to_jsonb(NEW);
  elsif TG_OP = 'UPDATE' then
    v_old := to_jsonb(OLD);
    v_new := to_jsonb(NEW);
  else
    v_old := to_jsonb(OLD);
  end if;

  v_record_id := coalesce(
    v_new->>'id', v_new->>'member_id', v_new->>'session_id',
    v_old->>'id', v_old->>'member_id', v_old->>'session_id'
  );

  insert into public.activity_logs(actor_id, action, table_name, record_id, old_data, new_data)
  values (auth.uid(), v_action, TG_TABLE_NAME, v_record_id, v_old, v_new);

  if TG_OP = 'DELETE' then return OLD; end if;
  return NEW;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles','attendance_sessions','attendance_records',
    'point_transactions','quizzes','quiz_questions',
    'ministry_goals','events','lessons'
  ]
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists shababna_activity_log on public.%I', t);
      execute format(
        'create trigger shababna_activity_log after insert or update or delete on public.%I for each row execute function public.write_activity_log()',
        t
      );
    end if;
  end loop;
end;
$$;

-- 2) تمييز حضور القداس في سجل الحضور
alter table public.attendance_records
  add column if not exists attended_liturgy boolean not null default false;

-- 3) احتساب النقاط تلقائيًا عند تسجيل أو تعديل أو حذف الحضور
create or replace function public.attendance_points_value(
  p_status text,
  p_attended_liturgy boolean
)
returns integer
language sql
immutable
set search_path = ''
as $$
  select
    case p_status
      when 'present' then 20
      when 'late' then 10
      when 'absent' then -20
      when 'excused' then 0
      else 0
    end
    + case
        when coalesce(p_attended_liturgy, false)
         and p_status in ('present', 'late') then 10
        else 0
      end;
$$;

create or replace function public.apply_attendance_points()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member_id uuid;
  v_old_points integer := 0;
  v_new_points integer := 0;
  v_delta integer := 0;
  v_actor uuid := auth.uid();
  v_reason text;
begin
  if TG_OP in ('UPDATE','DELETE') then
    v_old_points := public.attendance_points_value(
      OLD.status, coalesce(OLD.attended_liturgy, false)
    );
    v_member_id := OLD.member_id;
  end if;

  if TG_OP in ('INSERT','UPDATE') then
    v_new_points := public.attendance_points_value(
      NEW.status, coalesce(NEW.attended_liturgy, false)
    );
    v_member_id := NEW.member_id;
    v_actor := coalesce(v_actor, NEW.marked_by);
  end if;

  v_delta := v_new_points - v_old_points;

  if v_delta <> 0 then
    update public.profiles
      set points = coalesce(points, 0) + v_delta
      where id = v_member_id;

    v_reason := case
      when TG_OP = 'INSERT' then 'تسجيل حضور'
      when TG_OP = 'DELETE' then 'إلغاء سجل حضور'
      else 'تعديل سجل الحضور'
    end;

    insert into public.point_transactions(member_id, amount, reason, awarded_by)
    values (v_member_id, v_delta, v_reason, v_actor);
  end if;

  if TG_OP = 'DELETE' then return OLD; end if;
  return NEW;
end;
$$;

drop trigger if exists shababna_attendance_points on public.attendance_records;
create trigger shababna_attendance_points
after insert or update or delete on public.attendance_records
for each row execute function public.apply_attendance_points();

-- حماية الدوال وعدم إتاحتها للاستدعاء المباشر من المستخدمين
revoke all on function public.write_activity_log() from public, anon, authenticated;
revoke all on function public.apply_attendance_points() from public, anon, authenticated;
