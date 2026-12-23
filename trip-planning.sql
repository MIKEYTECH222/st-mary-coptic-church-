-- Initial trip planning workspace (additive; does not alter payments, seats, or existing trip programs).
create table if not exists public.trip_plan_items (
  id uuid primary key default gen_random_uuid(),
  event_id bigint not null references public.events(id) on delete cascade,
  item_type text not null default 'agenda' check (item_type in ('agenda','task')),
  category text not null default 'عام',
  title text not null,
  details text not null default '',
  starts_at timestamptz,
  ends_at timestamptz,
  location text not null default '',
  assigned_to uuid references public.profiles(id) on delete set null,
  status text not null default 'todo' check (status in ('todo','doing','done')),
  visible_to_members boolean not null default false,
  sort_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists trip_plan_items_event_time_idx on public.trip_plan_items(event_id, starts_at, sort_order);
alter table public.trip_plan_items enable row level security;
grant select, insert, update, delete on public.trip_plan_items to authenticated;

drop policy if exists "trip plan read for staff and visible members" on public.trip_plan_items;
create policy "trip plan read for staff and visible members" on public.trip_plan_items for select to authenticated using (
  (public.is_approved_member() and public."current_role"() in ('admin','super_admin'))
  or (public.is_approved_member() and public."current_role"()='servant' and exists (
    select 1 from public.events e left join public.servant_group_assignments s on s.group_id=e.group_id and s.servant_id=(select auth.uid())
    where e.id=trip_plan_items.event_id and (e.group_id is null or s.servant_id is not null)
  ))
  or (public.is_approved_member() and visible_to_members and exists (
    select 1 from public.events e join public.profiles p on p.id=(select auth.uid())
    where e.id=trip_plan_items.event_id and (e.group_id is null or e.group_id=p.group_id)
  ))
);

drop policy if exists "trip plan staff insert" on public.trip_plan_items;
create policy "trip plan staff insert" on public.trip_plan_items for insert to authenticated with check (
  (public.is_approved_member() and public."current_role"() in ('admin','super_admin'))
  or (public.is_approved_member() and public."current_role"()='servant' and exists (
    select 1 from public.events e left join public.servant_group_assignments s on s.group_id=e.group_id and s.servant_id=(select auth.uid())
    where e.id=trip_plan_items.event_id and (e.group_id is null or s.servant_id is not null)
  ))
);

drop policy if exists "trip plan staff update" on public.trip_plan_items;
create policy "trip plan staff update" on public.trip_plan_items for update to authenticated
using (
  (public.is_approved_member() and public."current_role"() in ('admin','super_admin'))
  or (public.is_approved_member() and public."current_role"()='servant' and exists (
    select 1 from public.events e left join public.servant_group_assignments s on s.group_id=e.group_id and s.servant_id=(select auth.uid())
    where e.id=trip_plan_items.event_id and (e.group_id is null or s.servant_id is not null)
  ))
)
with check (
  (public.is_approved_member() and public."current_role"() in ('admin','super_admin'))
  or (public.is_approved_member() and public."current_role"()='servant' and exists (
    select 1 from public.events e left join public.servant_group_assignments s on s.group_id=e.group_id and s.servant_id=(select auth.uid())
    where e.id=trip_plan_items.event_id and (e.group_id is null or s.servant_id is not null)
  ))
);

drop policy if exists "trip plan staff delete" on public.trip_plan_items;
create policy "trip plan staff delete" on public.trip_plan_items for delete to authenticated using (
  (public.is_approved_member() and public."current_role"() in ('admin','super_admin'))
  or (public.is_approved_member() and public."current_role"()='servant' and exists (
    select 1 from public.events e left join public.servant_group_assignments s on s.group_id=e.group_id and s.servant_id=(select auth.uid())
    where e.id=trip_plan_items.event_id and (e.group_id is null or s.servant_id is not null)
  ))
);
