-- Super Admin protection for Shababna
-- Protected account UUID supplied by the project owner.
begin;

create or replace function public.protect_super_admin_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_super_admin constant uuid := 'd21bc153-bb7f-4683-85a6-ee623b304be4'::uuid;
  v_actor uuid := auth.uid();
begin
  if TG_OP = 'DELETE' then
    if OLD.id = v_super_admin then
      raise exception 'لا يمكن حذف حساب Super Admin الأساسي.';
    end if;
    if OLD.role = 'admin' and v_actor is distinct from v_super_admin then
      raise exception 'فقط Super Admin يمكنه إلغاء صلاحيات أدمن آخر.';
    end if;
    return OLD;
  end if;

  if NEW.id = v_super_admin then
    if NEW.role <> 'admin' or NEW.approval_status <> 'approved' then
      raise exception 'لا يمكن إلغاء أو تخفيض صلاحيات حساب Super Admin الأساسي.';
    end if;
  end if;

  if OLD.role = 'admin'
     and (NEW.role <> 'admin' or NEW.approval_status <> 'approved')
     and v_actor is distinct from v_super_admin then
    raise exception 'فقط Super Admin يمكنه تخفيض رتبة الأدمن أو إلغاء اعتماده.';
  end if;

  return NEW;
end;
$$;

drop trigger if exists protect_super_admin_account on public.profiles;
create trigger protect_super_admin_account
before update or delete on public.profiles
for each row execute function public.protect_super_admin_account();

revoke all on function public.protect_super_admin_account() from public, anon, authenticated;

commit;
