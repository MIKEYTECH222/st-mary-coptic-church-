-- تصحيح نقاط الحضور والسماح بالرصيد السالب
-- شغّل هذا الملف مرة واحدة من Supabase SQL Editor.
begin;

-- صحّح السجلات القديمة: إزالة مكافأة القداس التي أُضيفت للمتأخرين.
-- يتم ذلك قبل تعديل دالة النقاط حتى يقوم التريجر الحالي بخصم الـ10 الزائدة
-- من رصيد العضو وتسجيل عملية التصحيح في point_transactions.
update public.attendance_records
set attended_liturgy = false
where status <> 'present'
  and attended_liturgy is true;

-- القواعد النهائية:
-- حاضر = 20، حاضر + قداس = 30، متأخر = 10، غائب = -20، معتذر = 0.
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
         and p_status = 'present' then 10
        else 0
      end;
$$;

-- إزالة أي CHECK constraint مستقل يمنع أن يصبح رصيد النقاط أقل من صفر.
do $$
declare
  v_points_attnum smallint;
  v_constraint record;
begin
  select a.attnum::smallint
    into v_points_attnum
  from pg_attribute a
  where a.attrelid = 'public.profiles'::regclass
    and a.attname = 'points'
    and not a.attisdropped;

  if v_points_attnum is not null then
    for v_constraint in
      select c.conname
      from pg_constraint c
      where c.conrelid = 'public.profiles'::regclass
        and c.contype = 'c'
        and cardinality(c.conkey) = 1
        and c.conkey[1] = v_points_attnum
    loop
      execute format(
        'alter table public.profiles drop constraint %I',
        v_constraint.conname
      );
    end loop;
  end if;
end;
$$;

commit;
