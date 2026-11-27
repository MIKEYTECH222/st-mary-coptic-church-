-- شبابنا: الجمعة الأسبوعية حتى نهاية 2027 + إدارة Super Admin
begin;

-- إنشاء لقاء لكل جمعة لكل مجموعة موجودة، وإظهاره في صفحة الحضور عند حلول تاريخه فقط.
create or replace function public.ensure_friday_sessions_for_group(p_group_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer := 0;
begin
  insert into public.attendance_sessions
    (group_id, title, session_date, created_by, is_open)
  select
    p_group_id,
    'اجتماع الجمعة',
    friday_date::date,
    'd21bc153-bb7f-4683-85a6-ee623b304be4'::uuid,
    true
  from generate_series(date '2026-11-27', date '2027-12-31', interval '7 days') as dates(friday_date)
  where extract(dow from friday_date) = 5
    and not exists (
      select 1
      from public.attendance_sessions s
      where s.group_id = p_group_id
        and s.session_date = friday_date::date
    );

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- توليد الجمعات للمجموعات الحالية.
do $$
declare
  g record;
begin
  for g in select id from public.ministry_groups loop
    perform public.ensure_friday_sessions_for_group(g.id);
  end loop;
end;
$$;

-- أي مجموعة جديدة تُضاف لاحقًا تحصل تلقائيًا على مواعيد الجمعات المتبقية.
create or replace function public.create_group_friday_sessions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.ensure_friday_sessions_for_group(new.id);
  return new;
end;
$$;

drop trigger if exists create_group_friday_sessions on public.ministry_groups;
create trigger create_group_friday_sessions
after insert on public.ministry_groups
for each row execute function public.create_group_friday_sessions();

revoke all on function public.ensure_friday_sessions_for_group(uuid) from public, anon, authenticated;
revoke all on function public.create_group_friday_sessions() from public, anon, authenticated;

-- مكافأة القداس تُضاف فقط لمن حضر الاجتماع (حاضر أو متأخر)، وليس للغائب أو المعتذر.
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

-- RPC خاص بحساب Super Admin لتغيير صلاحيات أي عضو، بما في ذلك الأدمن الآخرين.
create or replace function public.super_admin_update_member(
  p_member_id uuid,
  p_approval_status text,
  p_role text,
  p_group_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_super_admin constant uuid := 'd21bc153-bb7f-4683-85a6-ee623b304be4'::uuid;
  v_updated_id uuid;
begin
  if auth.uid() is distinct from v_super_admin then
    raise exception 'هذه العملية متاحة للـ Super Admin فقط.';
  end if;

  if p_role is null or p_role not in ('member', 'servant', 'admin') then
    raise exception 'الدور المحدد غير صحيح.';
  end if;

  if p_approval_status is null or p_approval_status not in ('pending', 'approved', 'rejected') then
    raise exception 'حالة الحساب غير صحيحة.';
  end if;

  if p_member_id = v_super_admin then
    raise exception 'لا يمكن تغيير صلاحيات حساب Super Admin الأساسي.';
  end if;

  update public.profiles
  set role = p_role,
      approval_status = p_approval_status,
      group_id = p_group_id
  where id = p_member_id
  returning id into v_updated_id;

  if v_updated_id is null then
    raise exception 'الحساب المطلوب غير موجود.';
  end if;

  return jsonb_build_object('success', true, 'member_id', v_updated_id);
end;
$$;

revoke all on function public.super_admin_update_member(uuid, text, text, uuid) from public, anon;
grant execute on function public.super_admin_update_member(uuid, text, text, uuid) to authenticated;

commit;
