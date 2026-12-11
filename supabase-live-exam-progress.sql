-- Source SQL for the live exam-progress feature and exam-review repair.
create table if not exists public.quiz_live_progress (
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  question_order jsonb not null default '[]'::jsonb,
  current_question_id uuid references public.quiz_questions(id) on delete set null,
  current_question_number integer not null default 1 check (current_question_number > 0),
  current_question_index integer not null default 0 check (current_question_index >= 0),
  current_question_text text,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (quiz_id, member_id),
  check (jsonb_typeof(answers) = 'object'),
  check (jsonb_typeof(question_order) = 'array')
);
alter table public.quiz_live_progress enable row level security;
revoke all on public.quiz_live_progress from anon, authenticated, public;

CREATE OR REPLACE FUNCTION public.clear_quiz_live_progress_after_submission()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  delete from public.quiz_live_progress
  where quiz_id = new.quiz_id and member_id = new.member_id;
  return new;
end;
$function$


CREATE OR REPLACE FUNCTION public.get_quiz_review_data(p_quiz_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_role text := public.current_role();
  v_quiz public.quizzes%rowtype;
  v_result jsonb;
begin
  if v_uid is null or not public.is_approved_member()
     or not (public.is_admin() or v_role = 'servant') then
    raise exception 'غير مصرح لك';
  end if;

  select * into v_quiz from public.quizzes q where q.id = p_quiz_id;
  if not found then raise exception 'الامتحان غير موجود'; end if;

  if not public.is_admin() and (
    v_role <> 'servant'
    or v_quiz.group_id is null
    or not exists (
      select 1 from public.servant_group_assignments s
      where s.servant_id = v_uid and s.group_id = v_quiz.group_id
    )
  ) then
    raise exception 'هذا الامتحان ليس ضمن مجموعاتك';
  end if;

  select jsonb_build_object(
    'quiz', jsonb_build_object(
      'id', v_quiz.id, 'title', v_quiz.title,
      'group_id', v_quiz.group_id,
      'points_reward', coalesce(v_quiz.points_reward, 0)
    ),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'question_text', q.question_text,
        'options', q.options, 'position', q.position,
        'correct_option', k.correct_option,
        'question_type', q.question_type,
        'image_url', q.image_url,
        'max_points', q.max_points
      ) order by q.position)
      from public.quiz_questions q
      left join public.quiz_answer_keys k on k.question_id = q.id
      where q.quiz_id = v_quiz.id
    ), '[]'::jsonb),
    'attempts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'member_id', a.member_id,
        'member_name', coalesce(p.full_name, 'عضو بدون اسم'),
        'score', a.score, 'max_score', a.max_score,
        'answers', a.answers, 'submitted_at', a.submitted_at,
        'points_awarded', a.points_awarded,
        'reviews', coalesce((
          select jsonb_object_agg(r.question_id::text, r.is_correct)
          from public.quiz_answer_reviews r where r.attempt_id = a.id
        ), '{}'::jsonb),
        'presence', (
          select jsonb_build_object(
            'status', s.status, 'started_at', s.started_at,
            'last_seen_at', s.last_seen_at, 'left_at', s.left_at,
            'total_away_seconds', s.total_away_seconds,
            'leave_count', s.leave_count,
            'current_question_text', s.current_question_text
          )
          from public.quiz_presence_state s
          where s.quiz_id = a.quiz_id and s.member_id = a.member_id
        ),
        'presence_events', coalesce((
          select jsonb_agg(jsonb_build_object(
            'event_type', e.event_type,
            'occurred_at', e.occurred_at,
            'duration_seconds', e.duration_seconds,
            'current_question_text', e.current_question_text
          ) order by e.occurred_at)
          from public.quiz_presence_events e
          where e.quiz_id = a.quiz_id and e.member_id = a.member_id
        ), '[]'::jsonb)
      ) order by a.submitted_at desc)
      from public.quiz_attempts a
      left join public.profiles p on p.id = a.member_id
      where a.quiz_id = v_quiz.id
        and not coalesce(a.is_invalidated, false)
        and (public.is_admin() or exists (
          select 1 from public.profiles mp
          join public.servant_group_assignments sg on sg.group_id = mp.group_id
          where mp.id = a.member_id and sg.servant_id = v_uid
        ))
    ), '[]'::jsonb),
    'live_attempts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'member_id', lp.member_id,
        'member_name', coalesce(p.full_name, 'عضو بدون اسم'),
        'answers', lp.answers,
        'question_order', lp.question_order,
        'current_question_index', lp.current_question_index,
        'current_question_id', lp.current_question_id,
        'current_question_text', lp.current_question_text,
        'started_at', lp.started_at,
        'updated_at', lp.updated_at,
        'presence', (
          select jsonb_build_object(
            'status', ps.status, 'left_at', ps.left_at,
            'last_seen_at', ps.last_seen_at,
            'leave_count', ps.leave_count,
            'total_away_seconds', ps.total_away_seconds
          )
          from public.quiz_presence_state ps
          where ps.quiz_id = lp.quiz_id and ps.member_id = lp.member_id
        ),
        'presence_events', coalesce((
          select jsonb_agg(jsonb_build_object(
            'event_type', pe.event_type,
            'occurred_at', pe.occurred_at,
            'duration_seconds', pe.duration_seconds,
            'current_question_text', pe.current_question_text
          ) order by pe.occurred_at)
          from public.quiz_presence_events pe
          where pe.quiz_id = lp.quiz_id and pe.member_id = lp.member_id
        ), '[]'::jsonb)
      ) order by lp.updated_at desc)
      from public.quiz_live_progress lp
      join public.profiles p on p.id = lp.member_id
      where lp.quiz_id = v_quiz.id
        and not exists (
          select 1 from public.quiz_attempts a
          where a.quiz_id = lp.quiz_id and a.member_id = lp.member_id
            and not coalesce(a.is_invalidated, false)
        )
        and (public.is_admin() or exists (
          select 1 from public.profiles mp
          join public.servant_group_assignments sg on sg.group_id = mp.group_id
          where mp.id = lp.member_id and sg.servant_id = v_uid
        ))
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$function$


CREATE OR REPLACE FUNCTION public.save_quiz_live_progress(p_quiz_id uuid, p_answers jsonb, p_question_order jsonb, p_current_question_index integer, p_current_question_id uuid, p_current_question_text text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_group uuid;
  v_member_group uuid;
  v_approval text;
  v_role text;
  v_index integer := greatest(coalesce(p_current_question_index, 0), 0);
begin
  if v_uid is null then raise exception 'يجب تسجيل الدخول'; end if;

  if jsonb_typeof(p_answers) is distinct from 'object'
     or jsonb_typeof(p_question_order) is distinct from 'array' then
    raise exception 'بيانات التقدم غير صالحة';
  end if;

  if pg_column_size(p_answers) > 200000
     or jsonb_array_length(p_question_order) > 200 then
    raise exception 'بيانات التقدم أكبر من المسموح';
  end if;

  select group_id, approval_status, role
    into v_member_group, v_approval, v_role
  from public.profiles where id = v_uid;

  if v_approval is distinct from 'approved' or v_role <> 'member' then
    raise exception 'حفظ التقدم متاح للمخدوم المعتمد فقط';
  end if;

  select group_id into v_group
  from public.quizzes
  where id = p_quiz_id and is_published = true;

  if not found then raise exception 'الامتحان غير منشور أو غير موجود'; end if;
  if v_group is not null and v_group is distinct from v_member_group then
    raise exception 'هذا الامتحان ليس ضمن مجموعتك';
  end if;

  if exists (
    select 1 from public.quiz_attempts a
    where a.quiz_id = p_quiz_id and a.member_id = v_uid
      and not coalesce(a.is_invalidated, false)
  ) then
    delete from public.quiz_live_progress
    where quiz_id = p_quiz_id and member_id = v_uid;
    return;
  end if;

  if p_current_question_id is not null and not exists (
    select 1 from public.quiz_questions q
    where q.id = p_current_question_id and q.quiz_id = p_quiz_id
  ) then
    raise exception 'السؤال الحالي لا يتبع هذا الامتحان';
  end if;

  insert into public.quiz_live_progress (
    quiz_id, member_id, answers, question_order,
    current_question_index, current_question_number,
    current_question_id, current_question_text, updated_at
  )
  values (
    p_quiz_id, v_uid, p_answers, p_question_order,
    v_index, v_index + 1,
    p_current_question_id, left(coalesce(p_current_question_text, ''), 1000), now()
  )
  on conflict (quiz_id, member_id) do update set
    answers = excluded.answers,
    question_order = excluded.question_order,
    current_question_index = excluded.current_question_index,
    current_question_number = excluded.current_question_number,
    current_question_id = excluded.current_question_id,
    current_question_text = excluded.current_question_text,
    updated_at = now();
end;
$function$

revoke all on function public.save_quiz_live_progress(uuid,jsonb,jsonb,integer,uuid,text) from public, anon;
grant execute on function public.save_quiz_live_progress(uuid,jsonb,jsonb,integer,uuid,text) to authenticated;
revoke all on function public.get_quiz_review_data(uuid) from public, anon;
grant execute on function public.get_quiz_review_data(uuid) to authenticated;
revoke all on function public.clear_quiz_live_progress_after_submission() from public, anon, authenticated;
drop trigger if exists clear_quiz_live_progress_after_submission on public.quiz_attempts;
create trigger clear_quiz_live_progress_after_submission after insert on public.quiz_attempts
for each row execute function public.clear_quiz_live_progress_after_submission();
