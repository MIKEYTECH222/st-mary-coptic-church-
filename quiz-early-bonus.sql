-- مكافأة التسليم المبكر للامتحانات
-- يتم احتساب المكافأة من وقت التسليم الفعلي، وليس وقت مراجعة المقالي.
begin;

alter table public.quizzes
  add column if not exists early_bonus_enabled boolean not null default false,
  add column if not exists early_bonus_type text not null default 'fixed',
  add column if not exists early_bonus_value integer not null default 0,
  add column if not exists early_bonus_days integer not null default 0,
  add column if not exists published_at timestamptz;

update public.quizzes set published_at=created_at
where is_published=true and published_at is null;

alter table public.quizzes drop constraint if exists quizzes_early_bonus_type_check;
alter table public.quizzes add constraint quizzes_early_bonus_type_check check (early_bonus_type in ('fixed','percentage'));
alter table public.quizzes drop constraint if exists quizzes_early_bonus_value_check;
alter table public.quizzes add constraint quizzes_early_bonus_value_check check (early_bonus_value between 0 and 10000);
alter table public.quizzes drop constraint if exists quizzes_early_bonus_days_check;
alter table public.quizzes add constraint quizzes_early_bonus_days_check check (early_bonus_days between 0 and 365);

create or replace function public.set_quiz_published_timestamp()
returns trigger language plpgsql set search_path=''
as $$
begin
  if coalesce(new.is_published,false)
     and (tg_op='INSERT' or not coalesce(old.is_published,false)) then
    new.published_at:=coalesce(new.published_at,now());
  end if;
  return new;
end;
$$;
drop trigger if exists trg_set_quiz_published_timestamp on public.quizzes;
create trigger trg_set_quiz_published_timestamp
before insert or update of is_published on public.quizzes
for each row execute function public.set_quiz_published_timestamp();

create or replace function public.set_quiz_early_bonus_settings(
  p_quiz_id uuid,p_enabled boolean,p_type text,p_value integer,p_days integer
)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_quiz public.quizzes%rowtype;
  v_role text:=public.current_role();
begin
  if auth.uid() is null or not public.is_approved_member()
     or not (public.is_admin() or v_role='servant') then
    raise exception 'غير مصرح بتعديل إعدادات المكافأة';
  end if;
  if coalesce(p_type,'fixed') not in ('fixed','percentage') then raise exception 'نوع المكافأة غير صحيح'; end if;
  if coalesce(p_value,0)<0 or coalesce(p_value,0)>10000 then raise exception 'قيمة المكافأة غير صحيحة'; end if;
  if coalesce(p_days,0)<0 or coalesce(p_days,0)>365 then raise exception 'مدة المكافأة غير صحيحة'; end if;
  if coalesce(p_enabled,false) and (coalesce(p_value,0)<=0 or coalesce(p_days,0)<=0) then
    raise exception 'حدد قيمة المكافأة والمدة أولًا';
  end if;
  if p_type='percentage' and coalesce(p_value,0)>500 then raise exception 'النسبة لا يمكن أن تتجاوز 500٪'; end if;

  select * into v_quiz from public.quizzes where id=p_quiz_id for update;
  if not found then raise exception 'الامتحان غير موجود'; end if;
  if not public.is_admin() and (
    v_quiz.group_id is null or not exists (
      select 1 from public.servant_group_assignments s
      where s.servant_id=auth.uid() and s.group_id=v_quiz.group_id
    )
  ) then raise exception 'لا يمكنك تعديل إعدادات امتحان هذه المجموعة'; end if;

  update public.quizzes
  set early_bonus_enabled=coalesce(p_enabled,false),
      early_bonus_type=coalesce(p_type,'fixed'),
      early_bonus_value=greatest(coalesce(p_value,0),0),
      early_bonus_days=greatest(coalesce(p_days,0),0),
      published_at=case
        when coalesce(p_enabled,false) and not coalesce(v_quiz.early_bonus_enabled,false)
             and coalesce(v_quiz.is_published,false) then now()
        else v_quiz.published_at end
  where id=p_quiz_id;

  return jsonb_build_object('success',true,'early_bonus_enabled',coalesce(p_enabled,false),
    'early_bonus_type',coalesce(p_type,'fixed'),'early_bonus_value',greatest(coalesce(p_value,0),0),
    'early_bonus_days',greatest(coalesce(p_days,0),0));
end;
$$;
revoke all on function public.set_quiz_early_bonus_settings(uuid,boolean,text,integer,integer) from public,anon;
grant execute on function public.set_quiz_early_bonus_settings(uuid,boolean,text,integer,integer) to authenticated;

create or replace function public.admin_list_quizzes_for_management()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_result jsonb;
begin
  if auth.uid() is null or not public.is_approved_member() or not public.is_admin() then
    raise exception 'هذه العملية للأدمن فقط';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',q.id,'title',q.title,'description',q.description,'group_id',q.group_id,
    'group_name',g.name,'published',q.published,'is_published',q.is_published,
    'points_reward',q.points_reward,'early_bonus_enabled',q.early_bonus_enabled,
    'early_bonus_type',q.early_bonus_type,'early_bonus_value',q.early_bonus_value,
    'early_bonus_days',q.early_bonus_days,'published_at',q.published_at,
    'question_count',(select count(*) from public.quiz_questions qq where qq.quiz_id=q.id),
    'created_at',q.created_at
  ) order by q.created_at desc),'[]'::jsonb) into v_result
  from public.quizzes q left join public.ministry_groups g on g.id=q.group_id;
  return v_result;
end;
$$;

create or replace function public.admin_set_quiz_visibility(p_quiz_id uuid,p_is_published boolean)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_result jsonb;
begin
  if auth.uid() is null or not public.is_approved_member() or not public.is_admin() then
    raise exception 'هذه العملية للأدمن فقط';
  end if;
  update public.quizzes
  set published=coalesce(p_is_published,false),is_published=coalesce(p_is_published,false),
      published_at=case when coalesce(p_is_published,false) then coalesce(published_at,now()) else published_at end
  where id=p_quiz_id;
  if not found then raise exception 'الامتحان غير موجود'; end if;
  select jsonb_build_object('id',id,'title',title,'published',published,'is_published',is_published)
  into v_result from public.quizzes where id=p_quiz_id;
  return v_result;
end;
$$;

create or replace function public.award_quiz_reward_before_attempt()
returns trigger language plpgsql security definer set search_path=''
as $$
declare
  v_reward integer:=0; v_quiz_title text; v_quiz_owner uuid;
  v_enabled boolean:=false; v_bonus_type text:='fixed'; v_bonus_value integer:=0;
  v_bonus_days integer:=0; v_published_at timestamptz;
  v_base_award integer:=0; v_bonus_award integer:=0; v_award integer:=0;
begin
  new.points_awarded:=0;
  if coalesce(new.is_invalidated,false) or coalesce(new.max_score,0)<=0
     or coalesce(new.essay_review_status,'not_required')='pending' then return new; end if;

  select coalesce(q.points_reward,0),q.title,q.created_by,coalesce(q.early_bonus_enabled,false),
    coalesce(q.early_bonus_type,'fixed'),coalesce(q.early_bonus_value,0),
    coalesce(q.early_bonus_days,0),q.published_at
  into v_reward,v_quiz_title,v_quiz_owner,v_enabled,v_bonus_type,v_bonus_value,v_bonus_days,v_published_at
  from public.quizzes q where q.id=new.quiz_id;
  if not found then raise exception 'الامتحان غير موجود.'; end if;

  if v_reward>0 then
    v_base_award:=floor(v_reward::numeric*
      greatest(0,least(coalesce(new.score,0),new.max_score))::numeric/new.max_score::numeric)::integer;
  end if;

  if v_enabled and v_bonus_value>0 and v_bonus_days>0 and v_published_at is not null
     and new.submitted_at<=v_published_at+make_interval(days=>v_bonus_days) then
    if v_bonus_type='fixed' then v_bonus_award:=v_bonus_value;
    elsif v_bonus_type='percentage' then
      v_bonus_award:=floor(v_base_award::numeric*v_bonus_value::numeric/100)::integer;
    end if;
  end if;

  v_award:=v_base_award+v_bonus_award;
  if v_award>0 then
    perform public.apply_points_change(new.member_id,v_award,
      case when v_bonus_award>0 then 'مكافأة امتحان: '||coalesce(v_quiz_title,'امتحان')||' (تشجيع التسليم المبكر)'
      else 'مكافأة امتحان: '||coalesce(v_quiz_title,'امتحان') end,
      coalesce(v_quiz_owner,new.member_id));
  end if;
  new.points_awarded:=v_award;
  return new;
end;
$$;

create or replace function public.finalize_essay_review(p_attempt_id uuid,p_scores jsonb)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_attempt public.quiz_attempts%rowtype; v_quiz public.quizzes%rowtype; v_question record;
  v_final_score integer:=0; v_essay_score integer:=0; v_points_total integer:=0;
  v_base_points integer:=0; v_bonus_points integer:=0; v_points_delta integer:=0;
  v_already_awarded integer:=0; v_value text;
begin
  if auth.uid() is null or not public.is_approved_member() then raise exception 'الحساب غير معتمد'; end if;
  if not (public.is_admin() or public.current_role()='servant') then raise exception 'غير مسموح لك بمراجعة الامتحانات'; end if;
  if jsonb_typeof(p_scores)<>'object' then raise exception 'درجات المراجعة غير صحيحة'; end if;

  select * into v_attempt from public.quiz_attempts where id=p_attempt_id for update;
  if not found then raise exception 'المحاولة غير موجودة'; end if;
  if coalesce(v_attempt.is_invalidated,false) then raise exception 'هذه المحاولة تم إلغاؤها عند إعادة ضبط الامتحان'; end if;
  if v_attempt.essay_review_status<>'pending' then raise exception 'تمت مراجعة هذه المحاولة بالفعل'; end if;

  select * into v_quiz from public.quizzes where id=v_attempt.quiz_id;
  if not found then raise exception 'الامتحان غير موجود'; end if;
  if public.current_role()='servant' and not public.is_admin() and not exists (
    select 1 from public.servant_group_assignments s
    where s.servant_id=auth.uid() and s.group_id=v_quiz.group_id
  ) then raise exception 'لا يمكنك مراجعة امتحان هذه المجموعة'; end if;

  for v_question in select qq.id,qq.max_points from public.quiz_questions qq
    where qq.quiz_id=v_attempt.quiz_id and qq.question_type='essay'
  loop
    v_value:=p_scores->>v_question.id::text;
    if v_value is null or v_value !~ '^[0-9]+$' then raise exception 'يجب إدخال درجة لكل سؤال مقالي'; end if;
    if v_value::integer>v_question.max_points then raise exception 'الدرجة أكبر من الدرجة النهائية للسؤال'; end if;
    v_essay_score:=v_essay_score+v_value::integer;
  end loop;

  v_final_score:=coalesce(v_attempt.score,0)+v_essay_score;
  v_already_awarded:=greatest(coalesce(v_attempt.points_awarded,0),0);
  if v_attempt.max_score>0 and v_quiz.points_reward>0 then
    v_base_points:=floor((v_final_score::numeric/v_attempt.max_score::numeric)*v_quiz.points_reward)::integer;
  end if;
  if coalesce(v_quiz.early_bonus_enabled,false) and coalesce(v_quiz.early_bonus_value,0)>0
     and coalesce(v_quiz.early_bonus_days,0)>0 and v_quiz.published_at is not null
     and v_attempt.submitted_at<=v_quiz.published_at+make_interval(days=>v_quiz.early_bonus_days) then
    if v_quiz.early_bonus_type='fixed' then v_bonus_points:=v_quiz.early_bonus_value;
    elsif v_quiz.early_bonus_type='percentage' then
      v_bonus_points:=floor(v_base_points::numeric*v_quiz.early_bonus_value::numeric/100)::integer;
    end if;
  end if;
  v_points_total:=v_base_points+v_bonus_points;
  v_points_delta:=greatest(0,v_points_total-v_already_awarded);

  update public.quiz_attempts set score=v_final_score,essay_review_status='reviewed',
    essay_reviewed_by=auth.uid(),essay_reviewed_at=now(),points_awarded=v_already_awarded+v_points_delta
  where id=p_attempt_id;

  if v_points_delta>0 then
    perform public.apply_points_change(v_attempt.member_id,v_points_delta,
      case when v_bonus_points>0 then 'نقاط امتحان بعد مراجعة المقالي (تشجيع التسليم المبكر)'
      else 'نقاط امتحان بعد مراجعة الأسئلة المقالية' end,auth.uid());
  end if;
  return jsonb_build_object('success',true,'score',v_final_score,'final_score',v_final_score,
    'max_score',v_attempt.max_score,'points_awarded',v_already_awarded+v_points_delta,
    'points_delta',v_points_delta,'early_bonus_points',v_bonus_points,
    'message','تم اعتماد الدرجة ومكافأة المخدوم');
end;
$$;

commit;
