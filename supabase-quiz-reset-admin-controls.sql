
-- ============================================================
-- Shababna quiz reset, review pipeline and admin controls
-- Generated: 2026-11-29
--
-- NOTE:
--   This file records the live database change for the exam
--   "سفر التكوين اصحاح 7-8-9".
--   The final RESET block is intentional and should only be
--   rerun when you explicitly want to reset that exam again.
--
-- Effects:
--   * Preserve old attempts as invalidated history.
--   * Permit one new active attempt per member and quiz.
--   * Clear old presence timeline and version browser drafts.
--   * Queue essay/fill/matching answers for manual review.
--   * Award points only after manual review for mixed exams.
--   * Provide admin-only quiz publishing and question creation.
-- ============================================================

begin;

alter table public.quizzes
  add column if not exists attempt_version integer not null default 1
  check (attempt_version >= 1);

alter table public.quiz_attempts
  drop constraint if exists quiz_attempts_quiz_id_member_id_key;

create unique index if not exists quiz_attempts_one_active_per_member
  on public.quiz_attempts (quiz_id, member_id)
  where coalesce(is_invalidated, false) = false;

CREATE OR REPLACE FUNCTION public.get_member_quiz(p_quiz_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_group_id uuid;
 v_result jsonb;
begin
 if auth.uid() is null or not public.is_approved_member() then
  raise exception 'الحساب غير معتمد';
 end if;
 select group_id into v_group_id from public.profiles where id=auth.uid();
 if not exists(
  select 1 from public.quizzes q
  where q.id=p_quiz_id and q.is_published=true
   and (q.group_id is null or q.group_id=v_group_id)
 ) then raise exception 'الامتحان غير متاح'; end if;
 select jsonb_build_object(
  'id',q.id,'title',q.title,'description',q.description,'points_reward',q.points_reward,'attempt_version',q.attempt_version,
  'questions',(
   select coalesce(jsonb_agg(jsonb_build_object(
    'id',qq.id,'question_text',qq.question_text,'question_type',qq.question_type,
    'options',qq.options,'max_points',qq.max_points,'position',qq.position,
    'image_url',qq.image_url
   ) order by qq.position),'[]'::jsonb)
   from public.quiz_questions qq where qq.quiz_id=q.id
  )
 ) into v_result
 from public.quizzes q where q.id=p_quiz_id;
 return v_result;
end;
$function$

CREATE OR REPLACE FUNCTION public.submit_quiz_with_essays(p_quiz_id uuid, p_answers jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_group_id uuid;
    v_question record;
    v_answer text;
    v_expected text;
    v_words text[];
    v_expected_words text[];
    v_matches integer;
    v_total_expected integer;
    v_similarity numeric;
    v_suggested integer;
    v_mcq_score integer := 0;
    v_max_score integer := 0;
    v_has_essay boolean := false;
    v_essay_data jsonb := '[]'::jsonb;
    v_attempt_id uuid;
    v_reward integer := 0;
    v_quiz_title text;
    v_member uuid := auth.uid();
BEGIN
    IF v_member IS NULL OR NOT public.is_approved_member() THEN
        RAISE EXCEPTION 'الحساب غير معتمد';
    END IF;

    SELECT group_id
    INTO v_group_id
    FROM public.profiles
    WHERE id = v_member;

    SELECT points_reward, title
    INTO v_reward, v_quiz_title
    FROM public.quizzes
    WHERE id = p_quiz_id
      AND is_published = true
      AND (group_id IS NULL OR group_id = v_group_id);

    IF NOT FOUND THEN
        RAISE EXCEPTION 'الامتحان غير متاح';
    END IF;

    IF jsonb_typeof(p_answers) <> 'object' THEN
        RAISE EXCEPTION 'الإجابات غير صحيحة';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.quiz_attempts
        WHERE quiz_id = p_quiz_id
          AND member_id = v_member AND COALESCE(is_invalidated,false) = false
    ) THEN
        RAISE EXCEPTION 'لقد أديت هذا الامتحان بالفعل';
    END IF;

    FOR v_question IN
        SELECT
            qq.id,
            qq.question_text,
            qq.question_type,
            qq.max_points,
            ak.correct_option,
            ek.expected_answer
        FROM public.quiz_questions qq
        LEFT JOIN public.quiz_answer_keys ak
            ON ak.question_id = qq.id
        LEFT JOIN public.quiz_essay_answer_keys ek
            ON ek.question_id = qq.id
        WHERE qq.quiz_id = p_quiz_id
        ORDER BY qq.position
    LOOP
        v_max_score := v_max_score + v_question.max_points;
        v_answer := p_answers->>v_question.id::text;

        IF v_question.question_type = 'mcq' THEN
            IF v_question.correct_option IS NOT NULL
               AND v_answer ~ '^[0-9]+$'
               AND v_answer::integer = v_question.correct_option THEN
                v_mcq_score := v_mcq_score + v_question.max_points;
            END IF;
        ELSE
            v_has_essay := true;
            v_expected := coalesce(v_question.expected_answer, '');

            SELECT coalesce(array_agg(DISTINCT word), '{}')
            INTO v_expected_words
            FROM regexp_split_to_table(
                lower(v_expected),
                '[^[:alnum:]ء-ي]+'
            ) AS word
            WHERE length(word) > 1;

            SELECT coalesce(array_agg(DISTINCT word), '{}')
            INTO v_words
            FROM regexp_split_to_table(
                lower(coalesce(v_answer, '')),
                '[^[:alnum:]ء-ي]+'
            ) AS word
            WHERE length(word) > 1;

            SELECT count(*)
            INTO v_matches
            FROM unnest(v_words) w
            WHERE w = ANY(v_expected_words);

            v_total_expected := coalesce(
                array_length(v_expected_words, 1), 0
            );

            IF v_total_expected = 0 THEN
                v_similarity := 0;
            ELSE
                v_similarity := round(
                    (v_matches::numeric / v_total_expected::numeric) * 100,
                    1
                );
            END IF;

            v_suggested := round(
                v_question.max_points * v_similarity / 100
            );

            v_essay_data := v_essay_data || jsonb_build_array(
                jsonb_build_object(
                    'question_id', v_question.id,
                    'answer', coalesce(v_answer, ''),
                    'similarity', v_similarity,
                    'suggested_score', v_suggested,
                    'max_points', v_question.max_points
                )
            );
        END IF;
    END LOOP;

    IF v_max_score <= 0 THEN
        RAISE EXCEPTION 'الامتحان لا يحتوي على درجات صالحة';
    END IF;

    INSERT INTO public.quiz_attempts (
        quiz_id,
        member_id,
        answers,
        score,
        max_score,
        points_awarded,
        essay_review_status,
        essay_suggestions,
        submitted_at
    )
    VALUES (
        p_quiz_id,
        v_member,
        p_answers,
        v_mcq_score,
        v_max_score,
        0,
        CASE WHEN v_has_essay THEN 'pending' ELSE 'not_required' END,
        v_essay_data,
        now()
    )
    RETURNING id INTO v_attempt_id;

    -- الـ Trigger الحالي هو المسؤول عن مكافأة امتحان الاختيار من متعدد.
    -- لا نستدعي award_points هنا حتى لا يحدث رفض أو تكرار للنقاط.

    RETURN jsonb_build_object(
        'attempt_id', v_attempt_id,
        'score', CASE WHEN v_has_essay THEN NULL ELSE v_mcq_score END,
        'max_score', v_max_score,
        'essay_review_status',
            CASE WHEN v_has_essay THEN 'pending' ELSE 'not_required' END,
        'message',
            CASE
                WHEN v_has_essay THEN 'تم تسليم الامتحان وهو في انتظار مراجعة الخادم'
                ELSE 'تم تصحيح الامتحان'
            END
    );
END;
$function$

CREATE OR REPLACE FUNCTION public.quiz_presence_ping(p_quiz_id uuid, p_event text)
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
  v_status text;
  v_left timestamptz;
  v_last_seen timestamptz;
  v_duration integer := null;
  v_is_stale boolean := false;
begin
  if v_uid is null then
    raise exception 'يجب تسجيل الدخول';
  end if;

  if p_event not in (
    'start','heartbeat','leave','return','finish'
  ) then
    raise exception 'حدث غير صالح';
  end if;

  select q.group_id
  into v_group
  from public.quizzes q
  where q.id = p_quiz_id
    and q.is_published = true;

  if not found then
    raise exception 'الامتحان غير منشور أو غير موجود';
  end if;

  select p.group_id, p.approval_status
  into v_member_group, v_approval
  from public.profiles p
  where p.id = v_uid;

  if v_approval is distinct from 'approved' then
    raise exception 'الحساب غير معتمد';
  end if;

  if v_group is not null
     and v_group is distinct from v_member_group then
    raise exception 'هذا الامتحان ليس ضمن مجموعتك';
  end if;

  if exists (
    select 1
    from public.quiz_attempts a
    where a.quiz_id = p_quiz_id
      and a.member_id = v_uid and not coalesce(a.is_invalidated,false)
  ) and p_event <> 'finish' then
    raise exception 'تم تسليم هذا الامتحان بالفعل';
  end if;

  insert into public.quiz_presence_state (
    quiz_id, member_id, status, started_at, last_seen_at
  )
  values (
    p_quiz_id, v_uid, 'active', now(), now()
  )
  on conflict (quiz_id, member_id) do nothing;

  select s.status, s.left_at, s.last_seen_at
  into v_status, v_left, v_last_seen
  from public.quiz_presence_state s
  where s.quiz_id = p_quiz_id
    and s.member_id = v_uid
  for update;

  -- خروج صريح من التاب أو التطبيق
  if p_event = 'leave' then
    if v_status <> 'away' and v_status <> 'finished' then
      update public.quiz_presence_state
      set
        status = 'away',
        left_at = now(),
        last_seen_at = now(),
        leave_count = leave_count + 1,
        updated_at = now()
      where quiz_id = p_quiz_id
        and member_id = v_uid;

      insert into public.quiz_presence_events (
        quiz_id, member_id, event_type, occurred_at
      )
      values (
        p_quiz_id, v_uid, 'leave', now()
      );
    end if;

  -- انتهاء الامتحان
  elsif p_event = 'finish' then
    if v_status <> 'finished' then

      if v_status = 'away' and v_left is not null then
        v_duration := greatest(
          0,
          floor(extract(epoch from (now() - v_left)))::integer
        );

      elsif v_status = 'active'
        and v_last_seen < now() - interval '30 seconds' then

        v_is_stale := true;

        v_duration := greatest(
          0,
          floor(extract(epoch from (now() - v_last_seen)))::integer
        );

        insert into public.quiz_presence_events (
          quiz_id, member_id, event_type, occurred_at
        )
        values (
          p_quiz_id, v_uid, 'leave', v_last_seen
        );

        update public.quiz_presence_state
        set leave_count = leave_count + 1
        where quiz_id = p_quiz_id
          and member_id = v_uid;
      end if;

      update public.quiz_presence_state
      set
        status = 'finished',
        left_at = null,
        last_seen_at = now(),
        total_away_seconds =
          total_away_seconds + coalesce(v_duration, 0),
        updated_at = now()
      where quiz_id = p_quiz_id
        and member_id = v_uid;

      insert into public.quiz_presence_events (
        quiz_id, member_id, event_type, occurred_at, duration_seconds
      )
      values (
        p_quiz_id, v_uid, 'finish', now(), v_duration
      );
    end if;

  -- العودة أو بدء الصفحة أو استئناف الاتصال
  elsif p_event in ('start','return','heartbeat') then

    if v_status = 'away' and v_left is not null then

      v_duration := greatest(
        0,
        floor(extract(epoch from (now() - v_left)))::integer
      );

      update public.quiz_presence_state
      set
        status = 'active',
        left_at = null,
        last_seen_at = now(),
        total_away_seconds =
          total_away_seconds + v_duration,
        updated_at = now()
      where quiz_id = p_quiz_id
        and member_id = v_uid;

      insert into public.quiz_presence_events (
        quiz_id, member_id, event_type, occurred_at, duration_seconds
      )
      values (
        p_quiz_id, v_uid, 'return', now(), v_duration
      );

    elsif v_status = 'active'
      and v_last_seen < now() - interval '30 seconds' then

      -- اكتشاف الخروج الذي لم يستطع المتصفح إرساله
      v_duration := greatest(
        0,
        floor(extract(epoch from (now() - v_last_seen)))::integer
      );

      update public.quiz_presence_state
      set
        status = 'active',
        left_at = null,
        last_seen_at = now(),
        leave_count = leave_count + 1,
        total_away_seconds =
          total_away_seconds + v_duration,
        updated_at = now()
      where quiz_id = p_quiz_id
        and member_id = v_uid;

      insert into public.quiz_presence_events (
        quiz_id, member_id, event_type, occurred_at
      )
      values (
        p_quiz_id, v_uid, 'leave', v_last_seen
      );

      insert into public.quiz_presence_events (
        quiz_id, member_id, event_type, occurred_at, duration_seconds
      )
      values (
        p_quiz_id, v_uid, 'return', now(), v_duration
      );

    else

      update public.quiz_presence_state
      set
        status = 'active',
        last_seen_at = now(),
        updated_at = now()
      where quiz_id = p_quiz_id
        and member_id = v_uid;

    end if;

    if p_event = 'start' then
      insert into public.quiz_presence_events (
        quiz_id, member_id, event_type, occurred_at
      )
      values (
        p_quiz_id, v_uid, 'start', now()
      );
    end if;

  end if;
end;
$function$

CREATE OR REPLACE FUNCTION public.quiz_presence_ping(p_quiz_id uuid, p_event text, p_question_text text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid(); g uuid; member_group uuid; approved text; st text; lefttime timestamptz; seen timestamptz; duration int:=0; question text;
begin
 if uid is null then raise exception 'يجب تسجيل الدخول'; end if;
 if p_event not in ('start','heartbeat','leave','return','finish') then raise exception 'حدث غير صالح'; end if;
 select group_id into g from public.quizzes where id=p_quiz_id and is_published=true;
 if not found then raise exception 'الامتحان غير منشور أو غير موجود'; end if;
 select group_id,approval_status into member_group,approved from public.profiles where id=uid;
 if approved<>'approved' then raise exception 'الحساب غير معتمد'; end if;
 if g is not null and g is distinct from member_group then raise exception 'هذا الامتحان ليس ضمن مجموعتك'; end if;
 if exists(select 1 from public.quiz_attempts where quiz_id=p_quiz_id and member_id=uid and not coalesce(is_invalidated,false)) and p_event<>'finish' then raise exception 'تم تسليم الامتحان بالفعل'; end if;
 insert into public.quiz_presence_state(quiz_id,member_id,status,started_at,last_seen_at,current_question_text)
 values(p_quiz_id,uid,'active',now(),now(),p_question_text) on conflict(quiz_id,member_id) do nothing;
 select status,left_at,last_seen_at,current_question_text into st,lefttime,seen,question from public.quiz_presence_state where quiz_id=p_quiz_id and member_id=uid for update;
 if p_event='leave' then
  if st not in ('away','finished') then
   update public.quiz_presence_state set status='away',left_at=now(),last_seen_at=now(),current_question_text=coalesce(p_question_text,question),leave_count=leave_count+1,updated_at=now() where quiz_id=p_quiz_id and member_id=uid;
   insert into public.quiz_presence_events(quiz_id,member_id,event_type,occurred_at,current_question_text) values(p_quiz_id,uid,'leave',now(),coalesce(p_question_text,question));
  end if;
 elsif p_event='finish' then
  if st<>'finished' then
   if st='away' and lefttime is not null then duration:=greatest(0,floor(extract(epoch from(now()-lefttime)))::int); end if;
   update public.quiz_presence_state set status='finished',left_at=null,last_seen_at=now(),total_away_seconds=total_away_seconds+duration,updated_at=now() where quiz_id=p_quiz_id and member_id=uid;
   insert into public.quiz_presence_events(quiz_id,member_id,event_type,occurred_at,duration_seconds,current_question_text) values(p_quiz_id,uid,'finish',now(),duration,coalesce(p_question_text,question));
  end if;
 else
  if st='away' and lefttime is not null then
   duration:=greatest(0,floor(extract(epoch from(now()-lefttime)))::int);
   update public.quiz_presence_state set status='active',left_at=null,last_seen_at=now(),total_away_seconds=total_away_seconds+duration,current_question_text=coalesce(p_question_text,question),updated_at=now() where quiz_id=p_quiz_id and member_id=uid;
   insert into public.quiz_presence_events(quiz_id,member_id,event_type,occurred_at,duration_seconds,current_question_text) values(p_quiz_id,uid,'return',now(),duration,coalesce(p_question_text,question));
  else
   update public.quiz_presence_state set status='active',last_seen_at=now(),current_question_text=coalesce(p_question_text,question),updated_at=now() where quiz_id=p_quiz_id and member_id=uid;
  end if;
  if p_event='start' then insert into public.quiz_presence_events(quiz_id,member_id,event_type,occurred_at,current_question_text) values(p_quiz_id,uid,'start',now(),p_question_text); end if;
 end if;
end $function$

CREATE OR REPLACE FUNCTION public.get_quiz_review_data(p_quiz_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid(); role text:=public.current_role(); vq public.quizzes%rowtype; result jsonb;
begin
 if uid is null or not public.is_approved_member() or not (public.is_admin() or role='servant') then raise exception 'غير مصرح لك'; end if;
 select * into vq from public.quizzes where id=p_quiz_id;
 if not found then raise exception 'الامتحان غير موجود'; end if;
 if not public.is_admin() and role='servant' and vq.group_id is not null and not exists(select 1 from public.servant_group_assignments s where s.servant_id=uid and s.group_id=vq.group_id) then raise exception 'هذا الامتحان ليس ضمن مجموعاتك'; end if;
 select jsonb_build_object(
 'quiz',jsonb_build_object('id',vq.id,'title',vq.title,'group_id',vq.group_id,'points_reward',coalesce(vq.points_reward,0)),
 'questions',coalesce((select jsonb_agg(jsonb_build_object('id',qq.id,'question_text',qq.question_text,'options',qq.options,'position',qq.position,'correct_option',k.correct_option,'question_type',qq.question_type,'image_url',qq.image_url) order by qq.position) from public.quiz_questions qq left join public.quiz_answer_keys k on k.question_id=qq.id where qq.quiz_id=vq.id),'[]'::jsonb),
 'attempts',coalesce((select jsonb_agg(jsonb_build_object(
 'id',a.id,'member_id',a.member_id,'member_name',coalesce(p.full_name,'عضو بدون اسم'),'score',a.score,'max_score',a.max_score,'answers',a.answers,'submitted_at',a.submitted_at,'points_awarded',a.points_awarded,
 'reviews',coalesce((select jsonb_object_agg(r.question_id::text,r.is_correct) from public.quiz_answer_reviews r where r.attempt_id=a.id),'{}'::jsonb),
 'presence',(select jsonb_build_object('status',st.status,'started_at',st.started_at,'last_seen_at',st.last_seen_at,'left_at',st.left_at,'total_away_seconds',st.total_away_seconds,'leave_count',st.leave_count,'current_question_text',st.current_question_text) from public.quiz_presence_state st where st.quiz_id=a.quiz_id and st.member_id=a.member_id),
 'presence_events',coalesce((select jsonb_agg(jsonb_build_object('event_type',e.event_type,'current_question_text',e.current_question_text,'occurred_at',e.occurred_at,'duration_seconds',e.duration_seconds) order by e.occurred_at) from public.quiz_presence_events e where e.quiz_id=a.quiz_id and e.member_id=a.member_id),'[]'::jsonb)
 ) order by a.submitted_at desc) from public.quiz_attempts a left join public.profiles p on p.id=a.member_id where a.quiz_id=vq.id and not coalesce(a.is_invalidated,false) and (public.is_admin() or exists(select 1 from public.profiles mp join public.servant_group_assignments sg on sg.group_id=mp.group_id where mp.id=a.member_id and sg.servant_id=uid))),'[]'::jsonb)
 ) into result;
 return result;
end $function$

CREATE OR REPLACE FUNCTION public.get_quiz_presence_for_quiz(p_quiz_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_role text := public.current_role();
  v_group uuid;
begin
  select q.group_id
  into v_group
  from public.quizzes q
  where q.id = p_quiz_id;

  if not found then
    raise exception 'الامتحان غير موجود';
  end if;

  if
    v_uid is null
    or not public.is_approved_member()
    or not (
      public.is_admin()
      or (
        v_role = 'servant'
        and v_group is not null
        and exists (
          select 1
          from public.servant_group_assignments s
          where s.servant_id = v_uid
            and s.group_id = v_group
        )
      )
    )
  then
    raise exception 'غير مصرح لك';
  end if;

  -- اكتشاف الخروج حتى لو التطبيق اتقفل بالقوة
  -- آخر اتصال أقدم من 30 ثانية = الطالب خارج الامتحان
  with stale as (
    update public.quiz_presence_state s
    set
      status = 'away',
      left_at = s.last_seen_at,
      leave_count = s.leave_count + 1,
      updated_at = now()
    where
      s.quiz_id = p_quiz_id
      and s.status = 'active'
      and s.last_seen_at < now() - interval '30 seconds'
    returning s.quiz_id, s.member_id, s.left_at
  )
  insert into public.quiz_presence_events (
    quiz_id,
    member_id,
    event_type,
    occurred_at
  )
  select
    quiz_id,
    member_id,
    'leave',
    left_at
  from stale;

  return coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'attempt_id', a.id,
          'member_id', a.member_id,
          'status', s.status,
          'left_at', s.left_at,
          'last_seen_at', s.last_seen_at,
          'total_away_seconds', s.total_away_seconds,
          'leave_count', s.leave_count,
          'last_return_seconds',
          (
            select e.duration_seconds
            from public.quiz_presence_events e
            where e.quiz_id = a.quiz_id
              and e.member_id = a.member_id
              and e.event_type = 'return'
            order by e.occurred_at desc
            limit 1
          )
        )
      )
      from public.quiz_attempts a
      left join public.quiz_presence_state s
        on s.quiz_id = a.quiz_id
        and s.member_id = a.member_id
      where a.quiz_id = p_quiz_id and not coalesce(a.is_invalidated,false)
    ),
    '[]'::jsonb
  );
end;
$function$

CREATE OR REPLACE FUNCTION public.get_essay_review_data(p_quiz_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_result jsonb;
  v_group_id uuid;
begin
  if auth.uid() is null or not public.is_approved_member() then
    raise exception 'الحساب غير معتمد';
  end if;
  if not (public.is_admin() or public.current_role()='servant') then
    raise exception 'غير مسموح بمراجعة الإجابات';
  end if;

  select q.group_id into v_group_id
  from public.quizzes q where q.id=p_quiz_id;
  if not found then raise exception 'الامتحان غير موجود'; end if;

  if public.current_role()='servant'
     and not public.is_admin()
     and not exists (
       select 1 from public.servant_group_assignments s
       where s.servant_id=auth.uid() and s.group_id=v_group_id
     ) then
    raise exception 'لا يمكنك مراجعة امتحان هذه المجموعة';
  end if;

  select jsonb_build_object(
    'quiz',(
      select jsonb_build_object(
        'id',q.id,'title',q.title,'group_id',q.group_id,
        'points_reward',coalesce(q.points_reward,0)
      ) from public.quizzes q where q.id=p_quiz_id
    ),
    'questions',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',qq.id,
        'question_text',qq.question_text,
        'expected_answer',ek.expected_answer,
        'max_points',qq.max_points,
        'options',qq.options,
        'image_url',qq.image_url,
        'section_title',qq.section_title
      ) order by qq.position)
      from public.quiz_questions qq
      join public.quiz_essay_answer_keys ek on ek.question_id=qq.id
      where qq.quiz_id=p_quiz_id and qq.question_type='essay'
    ),'[]'::jsonb),
    'attempts',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',a.id,
        'attempt_id',a.id,
        'member_id',a.member_id,
        'member_name',coalesce(p.full_name,'عضو بدون اسم'),
        'submitted_at',a.submitted_at,
        'score',a.score,
        'max_score',a.max_score,
        'answers',a.answers,
        'essay_suggestions',coalesce((
          select jsonb_object_agg(
            s.value->>'question_id',
            jsonb_build_object(
              'match_percent',s.value->'similarity',
              'suggested_score',s.value->'suggested_score',
              'max_points',s.value->'max_points'
            )
          )
          from jsonb_array_elements(
            case when jsonb_typeof(a.essay_suggestions)='array'
              then a.essay_suggestions else '[]'::jsonb end
          ) as s(value)
        ),'{}'::jsonb)
      ) order by a.submitted_at)
      from public.quiz_attempts a
      join public.profiles p on p.id=a.member_id
      where a.quiz_id=p_quiz_id
        and a.essay_review_status='pending'
        and not coalesce(a.is_invalidated,false)
        and (
          public.is_admin()
          or exists (
            select 1
            from public.profiles mp
            join public.servant_group_assignments sg on sg.group_id=mp.group_id
            where mp.id=a.member_id and sg.servant_id=auth.uid()
          )
        )
    ),'[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$function$

CREATE OR REPLACE FUNCTION public.finalize_essay_review(p_attempt_id uuid, p_scores jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_attempt public.quiz_attempts%rowtype;
  v_quiz_group uuid;
  v_question record;
  v_final_score integer := 0;
  v_essay_score integer := 0;
  v_points_total integer := 0;
  v_points_delta integer := 0;
  v_already_awarded integer := 0;
  v_reward integer := 0;
  v_value text;
begin
  if auth.uid() is null or not public.is_approved_member() then
    raise exception 'الحساب غير معتمد';
  end if;
  if not (public.is_admin() or public.current_role()='servant') then
    raise exception 'غير مسموح لك بمراجعة الامتحانات';
  end if;
  if jsonb_typeof(p_scores)<>'object' then
    raise exception 'درجات المراجعة غير صحيحة';
  end if;

  select * into v_attempt
  from public.quiz_attempts
  where id=p_attempt_id
  for update;

  if not found then raise exception 'المحاولة غير موجودة'; end if;
  if coalesce(v_attempt.is_invalidated,false) then
    raise exception 'هذه المحاولة تم إلغاؤها عند إعادة ضبط الامتحان';
  end if;
  if v_attempt.essay_review_status<>'pending' then
    raise exception 'تمت مراجعة هذه المحاولة بالفعل';
  end if;

  select group_id,points_reward into v_quiz_group,v_reward
  from public.quizzes where id=v_attempt.quiz_id;

  if public.current_role()='servant'
     and not public.is_admin()
     and not exists (
       select 1 from public.servant_group_assignments s
       where s.servant_id=auth.uid() and s.group_id=v_quiz_group
     ) then
    raise exception 'لا يمكنك مراجعة امتحان هذه المجموعة';
  end if;

  for v_question in
    select qq.id,qq.max_points
    from public.quiz_questions qq
    where qq.quiz_id=v_attempt.quiz_id and qq.question_type='essay'
  loop
    v_value:=p_scores->>v_question.id::text;
    if v_value is null or v_value !~ '^[0-9]+$' then
      raise exception 'يجب إدخال درجة لكل سؤال مقالي';
    end if;
    if v_value::integer>v_question.max_points then
      raise exception 'الدرجة أكبر من الدرجة النهائية للسؤال';
    end if;
    v_essay_score:=v_essay_score+v_value::integer;
  end loop;

  v_final_score:=coalesce(v_attempt.score,0)+v_essay_score;
  v_already_awarded:=greatest(coalesce(v_attempt.points_awarded,0),0);

  if v_attempt.max_score>0 and v_reward>0 then
    v_points_total:=floor(
      (v_final_score::numeric/v_attempt.max_score::numeric)*v_reward
    )::integer;
  end if;
  v_points_delta:=greatest(0,v_points_total-v_already_awarded);

  update public.quiz_attempts
  set score=v_final_score,
      essay_review_status='reviewed',
      essay_reviewed_by=auth.uid(),
      essay_reviewed_at=now(),
      points_awarded=v_already_awarded+v_points_delta
  where id=p_attempt_id;

  if v_points_delta>0 then
    perform public.apply_points_change(
      v_attempt.member_id,
      v_points_delta,
      'نقاط امتحان بعد مراجعة الأسئلة المقالية',
      auth.uid()
    );
  end if;

  return jsonb_build_object(
    'success',true,
    'score',v_final_score,
    'final_score',v_final_score,
    'max_score',v_attempt.max_score,
    'points_awarded',v_already_awarded+v_points_delta,
    'points_delta',v_points_delta,
    'message','تم اعتماد الدرجة ومكافأة المخدوم'
  );
end;
$function$

CREATE OR REPLACE FUNCTION public.award_quiz_reward_before_attempt()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_reward integer := 0;
  v_quiz_title text;
  v_quiz_owner uuid;
  v_award integer := 0;
begin
  new.points_awarded := 0;
  if coalesce(new.is_invalidated,false)
     or coalesce(new.max_score,0) <= 0
     or coalesce(new.essay_review_status,'not_required') = 'pending' then
    return new;
  end if;

  select coalesce(q.points_reward,0),q.title,q.created_by
    into v_reward,v_quiz_title,v_quiz_owner
  from public.quizzes q where q.id=new.quiz_id;

  if not found then raise exception 'الامتحان غير موجود.'; end if;
  if v_reward <= 0 then return new; end if;

  v_award := floor(
    v_reward::numeric *
    greatest(0,least(coalesce(new.score,0),new.max_score))::numeric /
    new.max_score::numeric
  )::integer;

  if v_award > 0 then
    perform public.apply_points_change(
      new.member_id,
      v_award,
      'مكافأة امتحان: ' || coalesce(v_quiz_title,'امتحان'),
      coalesce(v_quiz_owner,new.member_id)
    );
  end if;

  new.points_awarded := v_award;
  return new;
end;
$function$

CREATE OR REPLACE FUNCTION public.admin_list_quizzes_for_management()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_result jsonb;
begin
  if auth.uid() is null or not public.is_approved_member() or not public.is_admin() then
    raise exception 'هذه العملية للأدمن فقط';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id',q.id,
    'title',q.title,
    'description',q.description,
    'group_id',q.group_id,
    'group_name',g.name,
    'published',q.published,
    'is_published',q.is_published,
    'points_reward',q.points_reward,
    'question_count',(select count(*) from public.quiz_questions qq where qq.quiz_id=q.id),
    'created_at',q.created_at
  ) order by q.created_at desc),'[]'::jsonb)
  into v_result
  from public.quizzes q
  left join public.ministry_groups g on g.id=q.group_id;

  return v_result;
end;
$function$

CREATE OR REPLACE FUNCTION public.admin_set_quiz_visibility(p_quiz_id uuid, p_is_published boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_result jsonb;
begin
  if auth.uid() is null or not public.is_approved_member() or not public.is_admin() then
    raise exception 'هذه العملية للأدمن فقط';
  end if;
  update public.quizzes
  set published=coalesce(p_is_published,false),
      is_published=coalesce(p_is_published,false)
  where id=p_quiz_id;
  if not found then raise exception 'الامتحان غير موجود'; end if;

  select jsonb_build_object(
    'id',id,'title',title,'published',published,'is_published',is_published
  ) into v_result
  from public.quizzes where id=p_quiz_id;
  return v_result;
end;
$function$

CREATE OR REPLACE FUNCTION public.admin_add_quiz_question(p_quiz_id uuid, p_question jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_type text;
  v_options jsonb;
  v_text text;
  v_expected text;
  v_image text;
  v_correct integer;
  v_question_id uuid;
  v_position integer;
  v_points integer;
begin
  if auth.uid() is null or not public.is_approved_member() or not public.is_admin() then
    raise exception 'إضافة الأسئلة متاحة للأدمن فقط';
  end if;
  if jsonb_typeof(p_question)<>'object' then
    raise exception 'بيانات السؤال غير صحيحة';
  end if;
  if not exists(select 1 from public.quizzes q where q.id=p_quiz_id) then
    raise exception 'الامتحان غير موجود';
  end if;

  v_type:=coalesce(p_question->>'question_type','mcq');
  v_options:=coalesce(p_question->'options','[]'::jsonb);
  v_text:=nullif(trim(p_question->>'question_text'),'');
  v_expected:=nullif(trim(p_question->>'expected_answer'),'');
  v_image:=nullif(trim(p_question->>'image_url'),'');
  v_points:=greatest(coalesce((p_question->>'max_points')::integer,1),1);

  if v_type not in ('mcq','essay') then
    raise exception 'نوع السؤال غير صحيح';
  end if;
  if v_text is null and v_image is null then
    raise exception 'اكتب نص السؤال أو أرفق صورة';
  end if;

  if v_type='mcq' then
    if jsonb_typeof(v_options)<>'array' or jsonb_array_length(v_options)<2 then
      raise exception 'سؤال الاختيار يحتاج اختيارين على الأقل';
    end if;
    if coalesce(p_question->>'correct_option','') !~ '^[0-9]+$' then
      raise exception 'حدد الإجابة الصحيحة';
    end if;
    v_correct:=(p_question->>'correct_option')::integer;
    if v_correct<0 or v_correct>=jsonb_array_length(v_options) then
      raise exception 'رقم الإجابة الصحيحة غير صحيح';
    end if;
  else
    if v_expected is null then raise exception 'اكتب الإجابة النموذجية'; end if;
    if jsonb_typeof(v_options)='array' and jsonb_array_length(v_options)<2 then
      v_options:='["",""]'::jsonb;
    end if;
    if jsonb_typeof(v_options)='object'
       and coalesce(v_options->>'subtype','') not in ('fill','matching') then
      raise exception 'نوع السؤال المقالي غير صحيح';
    end if;
  end if;

  select coalesce(max(position),0)+1 into v_position
  from public.quiz_questions where quiz_id=p_quiz_id;

  insert into public.quiz_questions(
    quiz_id,question_text,options,position,question_type,max_points,image_url,section_title
  )
  values(
    p_quiz_id,coalesce(v_text,'سؤال بالصورة'),v_options,v_position,v_type,v_points,
    v_image,nullif(trim(p_question->>'section_title'),'')
  )
  returning id into v_question_id;

  if v_type='mcq' then
    insert into public.quiz_answer_keys(question_id,correct_option)
    values(v_question_id,v_correct);
  else
    insert into public.quiz_essay_answer_keys(question_id,expected_answer)
    values(v_question_id,v_expected);
  end if;

  update public.quizzes set quiz_type='mixed' where id=p_quiz_id;
  return v_question_id;
end;
$function$

-- Presence endpoints are only available to authenticated users.
revoke all on function public.quiz_presence_ping(uuid,text) from public, anon;
revoke all on function public.quiz_presence_ping(uuid,text,text) from public, anon;
grant execute on function public.quiz_presence_ping(uuid,text) to authenticated;
grant execute on function public.quiz_presence_ping(uuid,text,text) to authenticated;

-- Quiz administration functions are available through the API only to
-- authenticated sessions; each function independently verifies admin role.
revoke all on function public.admin_list_quizzes_for_management() from public, anon;
revoke all on function public.admin_set_quiz_visibility(uuid,boolean) from public, anon;
revoke all on function public.admin_add_quiz_question(uuid,jsonb) from public, anon;
grant execute on function public.admin_list_quizzes_for_management() to authenticated;
grant execute on function public.admin_set_quiz_visibility(uuid,boolean) to authenticated;
grant execute on function public.admin_add_quiz_question(uuid,jsonb) to authenticated;

-- ============================================================
-- One-time reset for "سفر التكوين اصحاح 7-8-9"
-- ============================================================
do $reset$
declare
  v_exam_id uuid := 'eaf0b727-192b-45ca-8972-1986e9612dc1';
  v_actor uuid;
  v_attempt record;
begin
  select created_by into v_actor
  from public.quizzes
  where id=v_exam_id;

  if v_actor is null then
    raise exception 'لم يتم العثور على منشئ الامتحان';
  end if;

  for v_attempt in
    select id,member_id,coalesce(points_awarded,0) as points_awarded
    from public.quiz_attempts
    where quiz_id=v_exam_id
      and not coalesce(is_invalidated,false)
    for update
  loop
    if v_attempt.points_awarded>0 then
      perform public.apply_points_change(
        v_attempt.member_id,
        -v_attempt.points_awarded,
        'عكس نقاط محاولة ملغاة عند إعادة ضبط امتحان سفر التكوين',
        v_actor
      );
    end if;

    update public.quiz_attempts
    set is_invalidated=true
    where id=v_attempt.id;
  end loop;

  delete from public.quiz_presence_events where quiz_id=v_exam_id;
  delete from public.quiz_presence_state where quiz_id=v_exam_id;

  update public.quizzes
  set attempt_version=attempt_version+1
  where id=v_exam_id;
end
$reset$;

commit;
