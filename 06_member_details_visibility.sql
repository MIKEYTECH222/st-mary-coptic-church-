-- Let assigned servants and admins view profile details for all member accounts,
-- including accounts that have not been approved yet. Group scoping remains enforced.
drop policy if exists "Servants read assigned member profiles" on public.profiles;
create policy "Servants read assigned member profiles"
on public.profiles for select to authenticated
using (
  public.current_role() = 'servant'
  and role = 'member'
  and exists (
    select 1 from public.servant_group_assignments a
    where a.servant_id = (select auth.uid())
      and a.group_id = profiles.group_id
  )
);

drop policy if exists "Admins and assigned servants read member family details" on public.member_family_details;
create policy "Admins and assigned servants read member family details"
on public.member_family_details for select to authenticated
using (
  public.is_admin()
  or (
    public.current_role() = 'servant'
    and exists (
      select 1
      from public.profiles p
      join public.servant_group_assignments a on a.group_id = p.group_id
      where p.id = member_family_details.member_id
        and p.role = 'member'
        and a.servant_id = (select auth.uid())
    )
  )
);

drop policy if exists "Admins and assigned servants insert member family details" on public.member_family_details;
create policy "Admins and assigned servants insert member family details"
on public.member_family_details for insert to authenticated
with check (
  updated_by = (select auth.uid())
  and (
    public.is_admin()
    or (
      public.current_role() = 'servant'
      and exists (
        select 1
        from public.profiles p
        join public.servant_group_assignments a on a.group_id = p.group_id
        where p.id = member_family_details.member_id
          and p.role = 'member'
          and a.servant_id = (select auth.uid())
      )
    )
  )
);

drop policy if exists "Admins and assigned servants update member family details" on public.member_family_details;
create policy "Admins and assigned servants update member family details"
on public.member_family_details for update to authenticated
using (
  public.is_admin()
  or (
    public.current_role() = 'servant'
    and exists (
      select 1
      from public.profiles p
      join public.servant_group_assignments a on a.group_id = p.group_id
      where p.id = member_family_details.member_id
        and p.role = 'member'
        and a.servant_id = (select auth.uid())
    )
  )
)
with check (
  updated_by = (select auth.uid())
  and (
    public.is_admin()
    or (
      public.current_role() = 'servant'
      and exists (
        select 1
        from public.profiles p
        join public.servant_group_assignments a on a.group_id = p.group_id
        where p.id = member_family_details.member_id
          and p.role = 'member'
          and a.servant_id = (select auth.uid())
      )
    )
  )
);
