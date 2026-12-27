-- Families and classes extension for the existing ministry_groups system.
-- Safe additive migration: does not delete or rewrite existing profiles, classes, points, or groups.
create table if not exists public.ministry_families (
 id uuid primary key default gen_random_uuid(), name text not null unique, slug text not null unique,
 theme_mode text not null default 'cartoon' check(theme_mode in ('cartoon','modern')),
 join_token uuid not null default gen_random_uuid() unique, created_at timestamptz not null default now()
);
alter table public.ministry_groups add column if not exists family_id uuid references public.ministry_families(id) on delete set null;
create table if not exists public.family_servant_assignments(
 family_id uuid not null references public.ministry_families(id) on delete cascade,
 servant_id uuid not null references public.profiles(id) on delete cascade,
 assigned_by uuid references public.profiles(id) on delete set null, created_at timestamptz not null default now(),
 primary key(family_id,servant_id)
);
create table if not exists public.family_join_requests(
 id uuid primary key default gen_random_uuid(),
 family_id uuid not null references public.ministry_families(id) on delete cascade,
 member_id uuid not null references public.profiles(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 requested_at timestamptz not null default now(), reviewed_at timestamptz,
 reviewed_by uuid references public.profiles(id) on delete set null,
 assigned_class_id uuid references public.ministry_groups(id) on delete set null
);
create unique index if not exists family_join_one_pending_per_member on public.family_join_requests(member_id) where status='pending';
create index if not exists family_join_requests_family_status_idx on public.family_join_requests(family_id,status,requested_at desc);
insert into public.ministry_families(name,slug,theme_mode) values
 ('حضانه','nursery','cartoon'),('1,2 ابتدائي','primary-1-2','cartoon'),('3-4 ابتدائي','primary-3-4','cartoon'),
 ('5-6 ابتدائي','primary-5-6','cartoon'),('1-2-3 إعدادي','preparatory','modern'),
 ('1-2-3 ثانوي','secondary','modern'),('جامعة','university','modern')
on conflict(slug) do nothing;
update public.ministry_groups g set family_id=f.id from public.ministry_families f
where f.slug='secondary' and g.name ilike '%2 ثانوي%' and g.family_id is null;

alter table public.ministry_families enable row level security;
alter table public.family_servant_assignments enable row level security;
alter table public.family_join_requests enable row level security;

drop policy if exists "family read own or assigned" on public.ministry_families;
create policy "family read own or assigned" on public.ministry_families for select to authenticated using(
 auth.uid()='d21bc153-bb7f-4683-85a6-ee623b304be4'::uuid
 or exists(select 1 from public.family_servant_assignments a where a.family_id=ministry_families.id and a.servant_id=auth.uid())
 or exists(select 1 from public.ministry_groups g join public.profiles p on p.group_id=g.id where g.family_id=ministry_families.id and p.id=auth.uid())
);
drop policy if exists "owner manages families" on public.ministry_families;
create policy "owner manages families" on public.ministry_families for all to authenticated
using(auth.uid()='d21bc153-bb7f-4683-85a6-ee623b304be4'::uuid)
with check(auth.uid()='d21bc153-bb7f-4683-85a6-ee623b304be4'::uuid);

drop policy if exists "servants read own family assignments" on public.family_servant_assignments;
create policy "servants read own family assignments" on public.family_servant_assignments for select to authenticated
using(servant_id=auth.uid() or auth.uid()='d21bc153-bb7f-4683-85a6-ee623b304be4'::uuid);
drop policy if exists "owner manages family servant assignments" on public.family_servant_assignments;
create policy "owner manages family servant assignments" on public.family_servant_assignments for all to authenticated
using(auth.uid()='d21bc153-bb7f-4683-85a6-ee623b304be4'::uuid)
with check(auth.uid()='d21bc153-bb7f-4683-85a6-ee623b304be4'::uuid);

drop policy if exists "assigned servants and owner read family requests" on public.family_join_requests;
create policy "assigned servants and owner read family requests" on public.family_join_requests for select to authenticated
using(auth.uid()='d21bc153-bb7f-4683-85a6-ee623b304be4'::uuid or
 exists(select 1 from public.family_servant_assignments a where a.family_id=family_join_requests.family_id and a.servant_id=auth.uid()) or member_id=auth.uid());

drop policy if exists "family servants read classes" on public.ministry_groups;
create policy "family servants read classes" on public.ministry_groups for select to authenticated using(
 family_id is not null and exists(select 1 from public.family_servant_assignments a where a.family_id=ministry_groups.family_id and a.servant_id=auth.uid())
);
drop policy if exists "owner manages family classes" on public.ministry_groups;
create policy "owner manages family classes" on public.ministry_groups for all to authenticated
using(auth.uid()='d21bc153-bb7f-4683-85a6-ee623b304be4'::uuid)
with check(auth.uid()='d21bc153-bb7f-4683-85a6-ee623b304be4'::uuid);

drop policy if exists "family servants read pending applicants" on public.profiles;
create policy "family servants read pending applicants" on public.profiles for select to authenticated using(
 exists(select 1 from public.family_join_requests r join public.family_servant_assignments a on a.family_id=r.family_id
 where r.member_id=profiles.id and r.status='pending' and a.servant_id=auth.uid())
);

create or replace function public.submit_family_join_request(p_join_token uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_family uuid; v_request uuid; v_role text;
begin
 if v_user is null then raise exception 'سجل الدخول أولاً لإرسال طلب الانضمام.'; end if;
 select p.role into v_role from public.profiles p where p.id=v_user;
 if v_role is distinct from 'member' then raise exception 'طلب الانضمام متاح لحسابات المخدومين فقط.'; end if;
 select f.id into v_family from public.ministry_families f where f.join_token=p_join_token;
 if v_family is null then raise exception 'رابط الأسرة غير صحيح أو تم إيقافه.'; end if;
 if exists(select 1 from public.family_join_requests r where r.member_id=v_user and r.status='pending') then raise exception 'لديك طلب انضمام قيد المراجعة بالفعل.'; end if;
 insert into public.family_join_requests(family_id,member_id) values(v_family,v_user) returning id into v_request;
 return v_request;
end; $$;

create or replace function public.review_family_join_request(p_request_id uuid,p_class_id uuid,p_decision text)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_family uuid; v_member uuid;
begin
 if v_user is null then raise exception 'يجب تسجيل الدخول.'; end if;
 select r.family_id,r.member_id into v_family,v_member from public.family_join_requests r
 where r.id=p_request_id and r.status='pending' for update;
 if v_family is null then raise exception 'الطلب غير موجود أو تمت مراجعته.'; end if;
 if v_user<>'d21bc153-bb7f-4683-85a6-ee623b304be4'::uuid and not exists(
  select 1 from public.family_servant_assignments a join public.profiles p on p.id=a.servant_id
  where a.family_id=v_family and a.servant_id=v_user and p.role='servant' and p.approval_status='approved'
 ) then raise exception 'أنت غير مخول بمراجعة طلبات الأسرة دي.'; end if;
 if p_decision not in ('approved','rejected') then raise exception 'قرار المراجعة غير صحيح.'; end if;
 if p_decision='approved' then
  if p_class_id is null or not exists(select 1 from public.ministry_groups g where g.id=p_class_id and g.family_id=v_family)
  then raise exception 'اختار فصل تابع لنفس الأسرة.'; end if;
  update public.profiles set approval_status='approved',group_id=p_class_id where id=v_member and role='member';
  if not found then raise exception 'تعذر اعتماد حساب المخدوم.'; end if;
 end if;
 update public.family_join_requests set status=p_decision,reviewed_at=now(),reviewed_by=v_user,
 assigned_class_id=case when p_decision='approved' then p_class_id else null end where id=p_request_id;
 return true;
end; $$;

create or replace function public.list_family_admin_servants()
returns table(id uuid,full_name text,email text) language sql stable security definer set search_path='' as $$
 select p.id,p.full_name,u.email from public.profiles p join auth.users u on u.id=p.id
 where auth.uid()='d21bc153-bb7f-4683-85a6-ee623b304be4'::uuid and p.role='servant' and p.approval_status='approved'
 order by p.full_name;
$$;
create or replace function public.set_family_servant(p_family_id uuid,p_servant_id uuid,p_enabled boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is distinct from 'd21bc153-bb7f-4683-85a6-ee623b304be4'::uuid then raise exception 'إدارة خدام الأسر متاحة لحساب الإدارة الأساسي فقط.'; end if;
 if not exists(select 1 from public.ministry_families f where f.id=p_family_id) then raise exception 'الأسرة غير موجودة.'; end if;
 if not exists(select 1 from public.profiles p where p.id=p_servant_id and p.role='servant' and p.approval_status='approved') then raise exception 'اختار حساب خادم معتمد.'; end if;
 if p_enabled then insert into public.family_servant_assignments(family_id,servant_id,assigned_by)
 values(p_family_id,p_servant_id,auth.uid()) on conflict(family_id,servant_id) do nothing;
 else delete from public.family_servant_assignments where family_id=p_family_id and servant_id=p_servant_id; end if;
 return true;
end; $$;
create or replace function public.get_family_by_join_token(p_join_token uuid)
returns table(id uuid,name text,slug text) language sql stable security definer set search_path='' as $$
 select f.id,f.name,f.slug from public.ministry_families f where f.join_token=p_join_token and auth.uid() is not null;
$$;

revoke all on function public.submit_family_join_request(uuid) from public,anon;
grant execute on function public.submit_family_join_request(uuid) to authenticated;
revoke all on function public.review_family_join_request(uuid,uuid,text) from public,anon;
grant execute on function public.review_family_join_request(uuid,uuid,text) to authenticated;
revoke all on function public.list_family_admin_servants() from public,anon;
grant execute on function public.list_family_admin_servants() to authenticated;
revoke all on function public.set_family_servant(uuid,uuid,boolean) from public,anon;
grant execute on function public.set_family_servant(uuid,uuid,boolean) to authenticated;
revoke all on function public.get_family_by_join_token(uuid) from public,anon;
grant execute on function public.get_family_by_join_token(uuid) to authenticated;
grant select,insert,update,delete on public.ministry_families to authenticated;
grant select,insert,update,delete on public.family_servant_assignments to authenticated;
grant select on public.family_join_requests to authenticated;
