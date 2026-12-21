-- Partial trip payments: staff records each installment and issues a one-time code.
-- The member redeems the code to confirm that specific installment.
begin;

drop index if exists public.trip_payments_one_active_per_member;
drop function if exists public.issue_trip_cash_code(bigint,uuid,integer);

create or replace function public.issue_trip_payment_code(
  p_event_id bigint, p_member_id uuid, p_amount numeric, p_payment_method text
) returns jsonb
language plpgsql security definer set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_event public.events%rowtype;
  v_member public.profiles%rowtype;
  v_paid numeric(12,2);
  v_reserved numeric(12,2);
  v_remaining numeric(12,2);
  v_code text;
  v_payment_id uuid;
begin
  if v_uid is null then raise exception 'يجب تسجيل الدخول'; end if;
  select p.role into v_role from public.profiles p
   where p.id=v_uid and p.approval_status='approved';
  if v_role is null or not (public.is_admin() or v_role='servant') then
    raise exception 'غير مصرح لك بتسجيل مدفوعات الرحلة';
  end if;

  select * into v_event from public.events e where e.id=p_event_id for update;
  if not found then raise exception 'الرحلة غير موجودة'; end if;
  if v_role='servant' and v_event.group_id is not null and not exists (
    select 1 from public.servant_group_assignments a
    where a.servant_id=v_uid and a.group_id=v_event.group_id
  ) then raise exception 'هذه الرحلة ليست ضمن مجموعاتك'; end if;

  select * into v_member from public.profiles p
   where p.id=p_member_id and p.role='member' and p.approval_status='approved';
  if not found then raise exception 'المخدوم غير موجود أو غير معتمد'; end if;
  if v_event.group_id is not null and v_member.group_id is distinct from v_event.group_id then
    raise exception 'المخدوم ليس ضمن المجموعة المحددة للرحلة'; end if;
  if coalesce(v_event.price,0)<=0 then raise exception 'لم يتم تحديد سعر للرحلة'; end if;
  if p_payment_method is null or p_payment_method not in ('cash','instapay') then
    raise exception 'طريقة الدفع غير صحيحة'; end if;
  if p_amount is null or p_amount<=0 then raise exception 'اكتب مبلغًا صحيحًا أكبر من صفر'; end if;

  select coalesce(sum(p.amount),0) into v_paid
    from public.trip_payments p
   where p.event_id=p_event_id and p.member_id=p_member_id and p.status='approved';
  select coalesce(sum(p.amount),0) into v_reserved
    from public.trip_payments p
   where p.event_id=p_event_id and p.member_id=p_member_id
     and p.status in ('pending','matched','needs_review');
  v_remaining := greatest(0,coalesce(v_event.price,0)-v_paid-v_reserved);
  if p_amount>v_remaining then
    raise exception 'المبلغ أكبر من المتبقي. المتبقي بعد احتساب الدفعات الحالية: % جنيه',v_remaining;
  end if;

  v_payment_id := gen_random_uuid();
  insert into public.trip_payments
    (id,event_id,member_id,sender_name,amount,reference_number,transfer_at,
     receipt_path,status,review_note,reviewed_by,reviewed_at,payment_method)
  values
    (v_payment_id,p_event_id,p_member_id,
     case when p_payment_method='cash' then 'دفعة كاش مسجلة بواسطة الخادم' else 'دفعة InstaPay مسجلة بواسطة الخادم' end,
     p_amount,'STAFF-'||replace(v_payment_id::text,'-',''),
     now(),'staff-code://manual-payment','needs_review',
     'دفعة مسجلة بواسطة الخادم/الأدمن، في انتظار تأكيد المخدوم بالكود.',
     v_uid,now(),p_payment_method);

  v_code := upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  insert into public.trip_cash_payment_codes
    (event_id,member_id,payment_id,code_hash,seat_number,created_by)
  values
    (p_event_id,p_member_id,v_payment_id,
     encode(pg_catalog.sha256(pg_catalog.convert_to(v_code,'UTF8')),'hex'),
     null,v_uid);

  return jsonb_build_object(
    'code',v_code,'member_name',v_member.full_name,
    'amount',p_amount,'payment_method',p_payment_method,
    'paid_before',v_paid,'remaining_after',v_remaining-p_amount,
    'expires_at',now()+interval '14 days'
  );
end;
$function$;

create or replace function public.redeem_trip_cash_code(p_event_id bigint, p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_code public.trip_cash_payment_codes%rowtype;
  v_payment public.trip_payments%rowtype;
  v_paid numeric(12,2);
  v_price numeric(12,2);
begin
  if v_uid is null then raise exception 'يجب تسجيل الدخول'; end if;
  if length(trim(coalesce(p_code,''))) < 8 then raise exception 'الكود غير صحيح'; end if;

  select * into v_code from public.trip_cash_payment_codes c
   where c.event_id=p_event_id and c.member_id=v_uid
     and c.code_hash=encode(pg_catalog.sha256(pg_catalog.convert_to(upper(trim(p_code)),'UTF8')),'hex')
     and c.redeemed_at is null and c.revoked_at is null and c.expires_at>now()
   for update;
  if not found then raise exception 'الكود غير صحيح أو مستخدم من قبل أو منتهي الصلاحية'; end if;

  select * into v_payment from public.trip_payments p
   where p.id=v_code.payment_id and p.event_id=p_event_id and p.member_id=v_uid
     and p.payment_method in ('cash','instapay') and p.status='needs_review' for update;
  if not found then raise exception 'تعذر تأكيد الدفعة؛ تواصل مع الخادم'; end if;

  update public.trip_payments
     set status='approved',
         review_note='تم تأكيد الدفعة باستخدام كود خاص بالمخدوم.',
         reviewed_at=now()
   where id=v_payment.id;
  update public.trip_cash_payment_codes set redeemed_at=now() where id=v_code.id;

  select coalesce(sum(p.amount),0) into v_paid from public.trip_payments p
   where p.event_id=p_event_id and p.member_id=v_uid and p.status='approved';
  select e.price into v_price from public.events e where e.id=p_event_id;

  return jsonb_build_object(
    'success',true,'amount',v_payment.amount,'payment_method',v_payment.payment_method,
    'paid_total',v_paid,'remaining',greatest(0,coalesce(v_price,0)-v_paid),
    'message','تم تأكيد الدفعة بنجاح، وتحديث إجمالي المدفوع والمتبقي.'
  );
end;
$function$;

revoke all on function public.issue_trip_payment_code(bigint,uuid,numeric,text) from public,anon;
grant execute on function public.issue_trip_payment_code(bigint,uuid,numeric,text) to authenticated;
revoke all on function public.redeem_trip_cash_code(bigint,text) from public,anon;
grant execute on function public.redeem_trip_cash_code(bigint,text) to authenticated;

commit;
