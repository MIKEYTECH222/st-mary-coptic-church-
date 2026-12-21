-- Trip cash payment codes and manual payment tracking
-- Applied directly to Supabase on 2026-12-21; retained here as the source migration.

alter table public.trip_payments
  add column if not exists payment_method text not null default 'instapay';

create table if not exists public.trip_cash_payment_codes (
  id uuid primary key default gen_random_uuid(),
  event_id bigint not null references public.events(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  payment_id uuid not null references public.trip_payments(id) on delete cascade,
  code_hash text not null unique,
  seat_number integer,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '14 days'),
  redeemed_at timestamptz,
  revoked_at timestamptz
);
create index if not exists trip_cash_codes_event_member_idx
  on public.trip_cash_payment_codes(event_id, member_id);

alter table public.trip_cash_payment_codes enable row level security;
revoke all on public.trip_cash_payment_codes from anon, authenticated;
revoke all on public.trip_cash_payment_codes from public;

create or replace function public.issue_trip_cash_code(
  p_event_id bigint,
  p_member_id uuid,
  p_seat_number integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_event public.events%rowtype;
  v_member public.profiles%rowtype;
  v_code text;
  v_payment_id uuid;
begin
  if v_uid is null then raise exception 'يجب تسجيل الدخول'; end if;
  select p.role into v_role from public.profiles p
   where p.id=v_uid and p.approval_status='approved';
  if v_role is null or not (public.is_admin() or v_role='servant') then
    raise exception 'غير مصرح لك بتسجيل مدفوعات الكاش';
  end if;

  select * into v_event from public.events e where e.id=p_event_id for update;
  if not found then raise exception 'الرحلة غير موجودة'; end if;
  if v_role='servant' and not exists (
    select 1 from public.servant_group_assignments a
    where a.servant_id=v_uid and a.group_id=v_event.group_id
  ) then raise exception 'هذه الرحلة ليست ضمن مجموعاتك'; end if;

  select * into v_member from public.profiles p
   where p.id=p_member_id and p.role='member' and p.approval_status='approved';
  if not found then raise exception 'المخدوم غير موجود أو غير معتمد'; end if;
  if v_event.group_id is not null and v_member.group_id is distinct from v_event.group_id then
    raise exception 'المخدوم ليس ضمن المجموعة المحددة للرحلة';
  end if;
  if coalesce(v_event.price,0)<=0 then raise exception 'لم يتم تحديد سعر للرحلة'; end if;

  if exists(select 1 from public.trip_payments p
    where p.event_id=p_event_id and p.member_id=p_member_id and p.status='approved') then
    raise exception 'تم اعتماد دفع هذا المخدوم بالفعل';
  end if;
  if exists(select 1 from public.trip_payments p
    where p.event_id=p_event_id and p.member_id=p_member_id
      and p.payment_method<>'cash' and p.status in ('pending','matched','needs_review')) then
    raise exception 'يوجد تحويل بنكي قيد المراجعة لهذا المخدوم؛ راجع التحويل أولًا قبل تسجيل الكاش';
  end if;

  if p_seat_number is not null then
    if not v_event.seat_booking_enabled or p_seat_number<1 or p_seat_number>v_event.bus_seat_count then
      raise exception 'رقم الكرسي غير صالح أو حجز الكراسي غير مفعل';
    end if;
    if exists(select 1 from public.trip_seat_reservations s
      where s.event_id=p_event_id and (s.seat_number=p_seat_number or s.member_id=p_member_id)) then
      raise exception 'الكرسي محجوز بالفعل أو للمخدوم كرسي آخر';
    end if;
  end if;

  update public.trip_cash_payment_codes
     set revoked_at=now()
   where event_id=p_event_id and member_id=p_member_id
     and redeemed_at is null and revoked_at is null;

  update public.trip_payments
     set status='rejected', review_note='تم استبدال كود الدفع النقدي بكود أحدث.'
   where event_id=p_event_id and member_id=p_member_id
     and payment_method='cash' and status='needs_review';

  v_payment_id := gen_random_uuid();
  insert into public.trip_payments
    (id,event_id,member_id,sender_name,amount,reference_number,transfer_at,
     receipt_path,status,review_note,reviewed_by,reviewed_at,payment_method)
  values
    (v_payment_id,p_event_id,p_member_id,'دفع نقدي - في انتظار تأكيد الكود',
     v_event.price,'CASH-'||replace(v_payment_id::text,'-',''),
     now(),'cash://manual-entry','needs_review',
     'تم تسجيل المبلغ نقدًا بواسطة الخادم/الأدمن، في انتظار إدخال كود التأكيد.',
     v_uid,now(),'cash');

  if p_seat_number is not null then
    insert into public.trip_seat_reservations(event_id,member_id,seat_number)
    values(p_event_id,p_member_id,p_seat_number);
  end if;

  v_code := upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  insert into public.trip_cash_payment_codes
    (event_id,member_id,payment_id,code_hash,seat_number,created_by)
  values
    (p_event_id,p_member_id,v_payment_id,
     encode(pg_catalog.sha256(pg_catalog.convert_to(v_code,'UTF8')),'hex'),
     p_seat_number,v_uid);

  return jsonb_build_object('code',v_code,'member_name',v_member.full_name,
    'seat_number',p_seat_number,'expires_at',now()+interval '14 days');
end;
$$;

create or replace function public.redeem_trip_cash_code(p_event_id bigint,p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_code public.trip_cash_payment_codes%rowtype;
begin
  if v_uid is null then raise exception 'يجب تسجيل الدخول'; end if;
  if length(trim(coalesce(p_code,''))) < 8 then raise exception 'الكود غير صحيح'; end if;

  select * into v_code
    from public.trip_cash_payment_codes c
   where c.event_id=p_event_id
     and c.member_id=v_uid
     and c.code_hash=encode(pg_catalog.sha256(pg_catalog.convert_to(upper(trim(p_code)),'UTF8')),'hex')
     and c.redeemed_at is null and c.revoked_at is null
     and c.expires_at>now()
   for update;

  if not found then raise exception 'الكود غير صحيح أو مستخدم من قبل أو منتهي الصلاحية'; end if;

  update public.trip_payments
     set status='approved',
         sender_name='دفع نقدي',
         review_note='تم تأكيد الدفع النقدي باستخدام كود صالح.',
         reviewed_at=now()
   where id=v_code.payment_id and event_id=p_event_id
     and member_id=v_uid and payment_method='cash' and status='needs_review';

  if not found then raise exception 'تعذر تأكيد الدفع؛ تواصل مع الخادم'; end if;

  update public.trip_cash_payment_codes set redeemed_at=now() where id=v_code.id;
  return jsonb_build_object('success',true,'seat_number',v_code.seat_number,
    'message','تم تأكيد دفعك نقدًا بنجاح.');
end;
$$;

revoke all on function public.issue_trip_cash_code(bigint,uuid,integer) from public, anon;
revoke all on function public.redeem_trip_cash_code(bigint,text) from public, anon;
grant execute on function public.issue_trip_cash_code(bigint,uuid,integer) to authenticated;
grant execute on function public.redeem_trip_cash_code(bigint,text) to authenticated;
