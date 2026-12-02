-- Fix Super Admin UUID typo in the deployed RPC.
-- Correct owner account: d21bc153-bb7f-4683-85a6-ee623b304be4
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
  set role = p_role, approval_status = p_approval_status, group_id = p_group_id
  where id = p_member_id
  returning id into v_updated_id;
  if v_updated_id is null then
    raise exception 'الحساب المطلوب غير موجود.';
  end if;

  if p_role = 'servant' and p_group_id is not null then
    delete from public.servant_group_assignments
    where servant_id = p_member_id and group_id <> p_group_id;
    insert into public.servant_group_assignments(servant_id, group_id, assigned_by)
    values (p_member_id, p_group_id, auth.uid())
    on conflict (servant_id, group_id) do nothing;
  else
    delete from public.servant_group_assignments where servant_id = p_member_id;
  end if;

  return jsonb_build_object('success', true, 'member_id', v_updated_id);
end;
$$;

revoke all on function public.super_admin_update_member(uuid, text, text, uuid) from public, anon;
grant execute on function public.super_admin_update_member(uuid, text, text, uuid) to authenticated;
