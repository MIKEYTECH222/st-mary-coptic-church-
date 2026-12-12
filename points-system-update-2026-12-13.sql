-- نظام النقاط وربط النوتة الروحية — 2026-12-13
-- تم تطبيق هذا التعديل على قاعدة البيانات الحية.
-- النقاط تُضاف كفرق عند INSERT/UPDATE/DELETE حتى لا تتكرر عند حفظ النوتة أكثر من مرة.

begin;

alter table public.spiritual_journal_daily
  add column if not exists alhan boolean not null default false,
  add column if not exists confession boolean not null default false,
  add column if not exists morning_prayer boolean not null default false,
  add column if not exists evening_prayer boolean not null default false,
  add column if not exists bible_reading boolean not null default false;

create or replace function public.spiritual_journal_points_value(
  p_communion boolean,p_alhan boolean,p_confession boolean,
  p_morning_prayer boolean,p_evening_prayer boolean,p_bible_reading boolean
)
returns integer language sql immutable set search_path = ''
as $function$
  select
    case when coalesce(p_communion,false) then 10 else 0 end +
    case when coalesce(p_alhan,false) then 10 else 0 end +
    case when coalesce(p_confession,false) then 15 else 0 end +
    case when coalesce(p_morning_prayer,false) then 10 else 0 end +
    case when coalesce(p_evening_prayer,false) then 10 else 0 end +
    case when coalesce(p_bible_reading,false) then 15 else 0 end;
$function$;

create or replace function public.apply_spiritual_journal_points()
returns trigger language plpgsql security definer set search_path = ''
as $function$
declare
  v_old_points integer := 0;
  v_new_points integer := 0;
  v_actor uuid;
  v_delta integer := 0;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null and auth.uid() <> new.user_id then
      raise exception 'لا يمكن تسجيل نقاط لحساب آخر من النوتة الروحية';
    end if;
    v_new_points := public.spiritual_journal_points_value(
      new.communion,new.alhan,new.confession,
      new.morning_prayer,new.evening_prayer,new.bible_reading
    );
    v_actor := coalesce(auth.uid(),new.user_id);
    if v_new_points <> 0 then
      perform public.apply_points_change(
        new.user_id,v_new_points,
        'نقاط النوتة الروحية - ' || new.journal_date::text,v_actor
      );
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if auth.uid() is not null and auth.uid() <> old.user_id then
      raise exception 'لا يمكن إلغاء نقاط نوتة حساب آخر';
    end if;
    v_old_points := public.spiritual_journal_points_value(
      old.communion,old.alhan,old.confession,
      old.morning_prayer,old.evening_prayer,old.bible_reading
    );
    v_actor := coalesce(auth.uid(),old.user_id);
    if v_old_points <> 0 then
      perform public.apply_points_change(
        old.user_id,-v_old_points,
        'إلغاء نقاط النوتة الروحية - ' || old.journal_date::text,v_actor
      );
    end if;
    return old;
  else
    if auth.uid() is not null and auth.uid() <> new.user_id then
      raise exception 'لا يمكن تعديل نقاط نوتة حساب آخر';
    end if;
    v_old_points := public.spiritual_journal_points_value(
      old.communion,old.alhan,old.confession,
      old.morning_prayer,old.evening_prayer,old.bible_reading
    );
    v_new_points := public.spiritual_journal_points_value(
      new.communion,new.alhan,new.confession,
      new.morning_prayer,new.evening_prayer,new.bible_reading
    );
    v_actor := coalesce(auth.uid(),new.user_id);
    if old.user_id is distinct from new.user_id then
      if v_old_points <> 0 then
        perform public.apply_points_change(
          old.user_id,-v_old_points,
          'نقل نقاط النوتة الروحية - ' || old.journal_date::text,v_actor
        );
      end if;
      if v_new_points <> 0 then
        perform public.apply_points_change(
          new.user_id,v_new_points,
          'نقاط النوتة الروحية - ' || new.journal_date::text,v_actor
        );
      end if;
    else
      v_delta := v_new_points-v_old_points;
      if v_delta <> 0 then
        perform public.apply_points_change(
          new.user_id,v_delta,
          'تعديل نقاط النوتة الروحية - ' || new.journal_date::text,v_actor
        );
      end if;
    end if;
    return new;
  end if;
end;
$function$;

drop trigger if exists spiritual_journal_points_trigger on public.spiritual_journal_daily;
create trigger spiritual_journal_points_trigger
after insert or update or delete on public.spiritual_journal_daily
for each row execute function public.apply_spiritual_journal_points();

revoke all on function public.apply_spiritual_journal_points() from public, anon, authenticated;

-- احتفظ بقيمة النقاط القديمة لكل سجل حضور حتى لا تتغير أرصدة الماضي عند تعديل سجل قديم.
alter table public.attendance_records add column if not exists points_awarded integer;

update public.attendance_records
set points_awarded =
  case status when 'present' then 20 when 'late' then 10
    when 'absent' then -20 when 'excused' then 0 else 0 end
  + case when coalesce(attended_liturgy,false) and status='present' then 10 else 0 end
where points_awarded is null;

alter table public.attendance_records
  alter column points_awarded set default 0,
  alter column points_awarded set not null;

create or replace function public.attendance_points_value(p_status text,p_attended_liturgy boolean)
returns integer language sql immutable set search_path = ''
as $function$
  select case p_status
    when 'present' then 10
    when 'late' then 5
    when 'absent' then -20
    when 'excused' then 0
    else 0
  end;
$function$;

create or replace function public.set_attendance_points_awarded()
returns trigger language plpgsql set search_path = ''
as $function$
begin
  new.points_awarded := public.attendance_points_value(
    new.status::text,coalesce(new.attended_liturgy,false)
  );
  return new;
end;
$function$;

drop trigger if exists set_attendance_points_awarded on public.attendance_records;
create trigger set_attendance_points_awarded
before insert or update on public.attendance_records
for each row execute function public.set_attendance_points_awarded();

create or replace function public.apply_attendance_points()
returns trigger language plpgsql security definer set search_path = ''
as $function$
declare
  v_actor uuid;
  v_old_points integer := 0;
  v_new_points integer := 0;
  v_delta integer := 0;
begin
  if tg_op = 'INSERT' then
    v_actor := coalesce(auth.uid(),new.marked_by);
    v_new_points := coalesce(new.points_awarded,0);
    if v_new_points <> 0 then
      perform public.apply_points_change(new.member_id,v_new_points,'تسجيل حضور',v_actor);
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    v_actor := coalesce(auth.uid(),old.marked_by);
    v_old_points := coalesce(old.points_awarded,0);
    if v_old_points <> 0 then
      perform public.apply_points_change(old.member_id,-v_old_points,'إلغاء سجل حضور',v_actor);
    end if;
    return old;
  else
    v_actor := coalesce(auth.uid(),new.marked_by,old.marked_by);
    v_old_points := coalesce(old.points_awarded,0);
    v_new_points := coalesce(new.points_awarded,0);
    if old.member_id is distinct from new.member_id then
      if v_old_points <> 0 then
        perform public.apply_points_change(old.member_id,-v_old_points,'نقل سجل حضور إلى عضو آخر',v_actor);
      end if;
      if v_new_points <> 0 then
        perform public.apply_points_change(new.member_id,v_new_points,'استلام سجل حضور من عضو آخر',v_actor);
      end if;
    else
      v_delta := v_new_points-v_old_points;
      if v_delta <> 0 then
        perform public.apply_points_change(new.member_id,v_delta,'تعديل سجل الحضور',v_actor);
      end if;
    end if;
    return new;
  end if;
end;
$function$;

commit;
