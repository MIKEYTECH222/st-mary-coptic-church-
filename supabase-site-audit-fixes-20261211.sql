-- Focused repair from the full-site audit.
-- Keeps the existing default ministry group for new and newly approved
-- non-admin accounts when no group was selected.
-- Existing records are not deleted; only approved member profiles with no
-- group are attached to the established default group.
--
-- Also keeps TEST attendance sessions out of consecutive-absence detection.
-- This file intentionally does not rerun the historical notification backfill.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.profiles (id, full_name, group_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    (
      SELECT g.id
      FROM public.ministry_groups AS g
      WHERE g.id = '46a36ce3-6570-4d96-a17f-400acae5e19d'::uuid
    )
  );
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_update_member(
  p_member_id uuid,
  p_approval_status text,
  p_role text,
  p_group_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_group_id uuid;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'غير مسموح: هذه العملية للأدمن فقط';
  END IF;

  IF p_approval_status NOT IN ('pending','approved','rejected') THEN
    RAISE EXCEPTION 'حالة الحساب غير صحيحة';
  END IF;

  IF p_role NOT IN ('member','servant','admin') THEN
    RAISE EXCEPTION 'نوع الحساب غير صحيح';
  END IF;

  IF p_member_id = auth.uid() AND p_role <> 'admin' THEN
    RAISE EXCEPTION 'لا يمكنك تغيير دور حسابك من هنا';
  END IF;

  v_group_id := CASE
    WHEN p_role IN ('member','servant') THEN COALESCE(
      p_group_id,
      '46a36ce3-6570-4d96-a17f-400acae5e19d'::uuid
    )
    ELSE p_group_id
  END;

  UPDATE public.profiles
  SET approval_status = p_approval_status,
      role = p_role,
      group_id = v_group_id
  WHERE id = p_member_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'الحساب غير موجود';
  END IF;

  IF p_role = 'servant' THEN
    INSERT INTO public.servant_group_assignments(servant_id, group_id, assigned_by)
    VALUES (p_member_id, v_group_id, auth.uid())
    ON CONFLICT (servant_id, group_id) DO NOTHING;

    DELETE FROM public.servant_group_assignments
    WHERE servant_id = p_member_id
      AND group_id <> v_group_id;
  ELSE
    DELETE FROM public.servant_group_assignments
    WHERE servant_id = p_member_id;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.super_admin_update_member(
  p_member_id uuid,
  p_approval_status text,
  p_role text,
  p_group_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_super_admin constant uuid := 'd21bc153-bb7f-4683-85a6-ee623b304be4'::uuid;
  v_group_id uuid;
  v_updated_id uuid;
BEGIN
  IF auth.uid() IS DISTINCT FROM v_super_admin THEN
    RAISE EXCEPTION 'هذه العملية متاحة للـ Super Admin فقط.';
  END IF;

  IF p_role IS NULL OR p_role NOT IN ('member', 'servant', 'admin') THEN
    RAISE EXCEPTION 'الدور المحدد غير صحيح.';
  END IF;

  IF p_approval_status IS NULL OR p_approval_status NOT IN ('pending', 'approved', 'rejected') THEN
    RAISE EXCEPTION 'حالة الحساب غير صحيحة.';
  END IF;

  IF p_member_id = v_super_admin THEN
    RAISE EXCEPTION 'لا يمكن تغيير صلاحيات حساب Super Admin الأساسي.';
  END IF;

  v_group_id := CASE
    WHEN p_role IN ('member','servant') THEN COALESCE(
      p_group_id,
      '46a36ce3-6570-4d96-a17f-400acae5e19d'::uuid
    )
    ELSE p_group_id
  END;

  UPDATE public.profiles
  SET role = p_role,
      approval_status = p_approval_status,
      group_id = v_group_id
  WHERE id = p_member_id
  RETURNING id INTO v_updated_id;

  IF v_updated_id IS NULL THEN
    RAISE EXCEPTION 'الحساب المطلوب غير موجود.';
  END IF;

  IF p_role = 'servant' THEN
    INSERT INTO public.servant_group_assignments(servant_id, group_id, assigned_by)
    VALUES (p_member_id, v_group_id, auth.uid())
    ON CONFLICT (servant_id, group_id) DO NOTHING;

    DELETE FROM public.servant_group_assignments
    WHERE servant_id = p_member_id
      AND group_id <> v_group_id;
  ELSE
    DELETE FROM public.servant_group_assignments
    WHERE servant_id = p_member_id;
  END IF;

  RETURN jsonb_build_object('success', true, 'member_id', v_updated_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_attendance_absence_alert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_group_id uuid;
  v_group_name text;
  v_session_date date;
  v_session_created_at timestamptz;
  v_session_title text;
  v_member_name text;
  v_previous_status text;
  v_message text;
BEGIN
  IF NEW.status IS DISTINCT FROM 'absent' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status = 'absent' THEN
    RETURN NEW;
  END IF;

  SELECT s.group_id, s.session_date, s.created_at, s.title, g.name
    INTO v_group_id, v_session_date, v_session_created_at, v_session_title, v_group_name
    FROM public.attendance_sessions AS s
    JOIN public.ministry_groups AS g ON g.id = s.group_id
   WHERE s.id = NEW.session_id;

  IF v_group_id IS NULL OR v_session_title ILIKE 'TEST%' THEN
    RETURN NEW;
  END IF;

  SELECT ar.status
    INTO v_previous_status
    FROM public.attendance_sessions AS s
    LEFT JOIN public.attendance_records AS ar
      ON ar.session_id = s.id
     AND ar.member_id = NEW.member_id
   WHERE s.group_id = v_group_id
     AND s.title NOT ILIKE 'TEST%'
     AND (s.session_date, s.created_at, s.id)
         < (v_session_date, v_session_created_at, NEW.session_id)
   ORDER BY s.session_date DESC, s.created_at DESC, s.id DESC
   LIMIT 1;

  IF v_previous_status IS DISTINCT FROM 'absent' THEN
    RETURN NEW;
  END IF;

  SELECT p.full_name
    INTO v_member_name
    FROM public.profiles AS p
   WHERE p.id = NEW.member_id;

  v_message :=
    'تنبيه غياب متتالي: ' || COALESCE(v_member_name, 'أحد المخدومين') ||
    ' غاب في اجتماعين متتاليين بمجموعة ' || COALESCE(v_group_name, 'المجموعة') || '.';

  INSERT INTO public.servant_notifications
    (servant_id, member_id, message, notification_type)
  SELECT p.id, NEW.member_id, v_message, 'attendance'
    FROM public.profiles AS p
   WHERE p.role = 'admin'
      OR (
        p.role = 'servant'
        AND p.approval_status = 'approved'
        AND EXISTS (
          SELECT 1
            FROM public.servant_group_assignments AS a
           WHERE a.servant_id = p.id
             AND a.group_id = v_group_id
        )
      );

  RETURN NEW;
END;
$function$;

UPDATE public.profiles
SET group_id = '46a36ce3-6570-4d96-a17f-400acae5e19d'::uuid
WHERE role = 'member'
  AND approval_status = 'approved'
  AND group_id IS NULL;


-- Extend the sanitized activity audit to newer staff-managed content tables.
-- The sanitizer removes private profile fields, contact data, and free text.
DROP TRIGGER IF EXISTS audit_liturgy_schedule_lists ON public.liturgy_schedule_lists;
CREATE TRIGGER audit_liturgy_schedule_lists
AFTER INSERT OR UPDATE OR DELETE ON public.liturgy_schedule_lists
FOR EACH ROW EXECUTE FUNCTION public.capture_activity_log();

DROP TRIGGER IF EXISTS audit_seasonal_appearance_settings ON public.seasonal_appearance_settings;
CREATE TRIGGER audit_seasonal_appearance_settings
AFTER INSERT OR UPDATE OR DELETE ON public.seasonal_appearance_settings
FOR EACH ROW EXECUTE FUNCTION public.capture_activity_log();

DROP TRIGGER IF EXISTS audit_seasonal_appearance_audience ON public.seasonal_appearance_audience;
CREATE TRIGGER audit_seasonal_appearance_audience
AFTER INSERT OR UPDATE OR DELETE ON public.seasonal_appearance_audience
FOR EACH ROW EXECUTE FUNCTION public.capture_activity_log();


-- Enforce member-only permissions at the database boundary for student-facing
-- quizzes and ministry goals. The front-end role redirect is supplementary.
-- This block is idempotent: it patches an old definition, or accepts the guard
-- if this fix has already been applied.

DO $member_role_guards$
DECLARE
  v_def text;
  v_old text;
  v_new text;
BEGIN
  v_def := pg_catalog.pg_get_functiondef('public.get_member_quizzes()'::regprocedure);
  v_old := 'if auth.uid() is null or not public.is_approved_member() then';
  v_new := 'if auth.uid() is null or not public.is_approved_member() or not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = ''member'') then';
  IF position(v_old in v_def) > 0 THEN
    EXECUTE replace(v_def, v_old, v_new);
  ELSIF position('p.role = ''member''' in v_def) = 0 THEN
    RAISE EXCEPTION 'Missing member guard in get_member_quizzes';
  END IF;

  v_def := pg_catalog.pg_get_functiondef('public.get_member_quiz(uuid)'::regprocedure);
  v_old := 'if auth.uid() is null or not public.is_approved_member() then';
  v_new := 'if auth.uid() is null or not public.is_approved_member() or not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = ''member'') then';
  IF position(v_old in v_def) > 0 THEN
    EXECUTE replace(v_def, v_old, v_new);
  ELSIF position('p.role = ''member''' in v_def) = 0 THEN
    RAISE EXCEPTION 'Missing member guard in get_member_quiz';
  END IF;

  v_def := pg_catalog.pg_get_functiondef('public.submit_quiz(uuid,jsonb)'::regprocedure);
  v_old := 'IF NOT public.is_approved_member() THEN';
  v_new := 'IF NOT public.is_approved_member() OR NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = v_member_id AND p.role = ''member'') THEN';
  IF position(v_old in v_def) > 0 THEN
    EXECUTE replace(v_def, v_old, v_new);
  ELSIF position('p.role = ''member''' in v_def) = 0 THEN
    RAISE EXCEPTION 'Missing member guard in submit_quiz';
  END IF;

  v_def := pg_catalog.pg_get_functiondef('public.submit_quiz_with_essays(uuid,jsonb)'::regprocedure);
  v_old := 'IF v_member IS NULL OR NOT public.is_approved_member() THEN';
  v_new := 'IF v_member IS NULL OR NOT public.is_approved_member() OR NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = v_member AND p.role = ''member'') THEN';
  IF position(v_old in v_def) > 0 THEN
    EXECUTE replace(v_def, v_old, v_new);
  ELSIF position('p.role = ''member''' in v_def) = 0 THEN
    RAISE EXCEPTION 'Missing member guard in submit_quiz_with_essays';
  END IF;

  v_def := pg_catalog.pg_get_functiondef('public.quiz_presence_ping(uuid,text)'::regprocedure);
  v_old := 'v_approval text;';
  IF position(v_old in v_def) > 0 THEN
    v_def := replace(v_def, v_old, 'v_approval text; v_role text;');
    v_def := replace(v_def, 'select p.group_id, p.approval_status', 'select p.group_id, p.approval_status, p.role');
    v_def := replace(v_def, 'into v_member_group, v_approval', 'into v_member_group, v_approval, v_role');
    v_def := replace(v_def, 'if v_approval is distinct from ''approved'' then',
                            'if v_approval is distinct from ''approved'' or v_role is distinct from ''member'' then');
    IF position('v_role is distinct from ''member''' in v_def) = 0 THEN
      RAISE EXCEPTION 'Could not add member guard to quiz_presence_ping(uuid,text)';
    END IF;
    EXECUTE v_def;
  ELSIF position('v_role is distinct from ''member''' in v_def) = 0 THEN
    RAISE EXCEPTION 'Missing member guard in quiz_presence_ping(uuid,text)';
  END IF;

  v_def := pg_catalog.pg_get_functiondef('public.quiz_presence_ping(uuid,text,text)'::regprocedure);
  v_old := 'approved text;';
  IF position(v_old in v_def) > 0 THEN
    v_def := replace(v_def, v_old, 'approved text; account_role text;');
    v_def := replace(v_def, 'select group_id,approval_status into member_group,approved',
                            'select group_id,approval_status,role into member_group,approved,account_role');
    v_def := replace(v_def, 'if approved<>''approved'' then',
                            'if approved<>''approved'' or account_role<>''member'' then');
    IF position('account_role<>''member''' in v_def) = 0 THEN
      RAISE EXCEPTION 'Could not add member guard to quiz_presence_ping(uuid,text,text)';
    END IF;
    EXECUTE v_def;
  ELSIF position('account_role<>''member''' in v_def) = 0 THEN
    RAISE EXCEPTION 'Missing member guard in quiz_presence_ping(uuid,text,text)';
  END IF;

  v_def := pg_catalog.pg_get_functiondef('public.start_ministry_goal_read(uuid)'::regprocedure);
  v_old := 'v_group UUID;';
  IF position(v_old in v_def) > 0 THEN
    v_def := replace(v_def, v_old, 'v_group UUID; v_role text;');
    v_def := replace(v_def, 'SELECT group_id INTO v_group', 'SELECT group_id, role INTO v_group, v_role');
    v_def := replace(v_def, 'IF v_group IS NULL THEN',
                            'IF v_group IS NULL OR v_role IS DISTINCT FROM ''member'' THEN');
    IF position('v_role IS DISTINCT FROM ''member''' in v_def) = 0 THEN
      RAISE EXCEPTION 'Could not add member guard to start_ministry_goal_read';
    END IF;
    EXECUTE v_def;
  ELSIF position('v_role IS DISTINCT FROM ''member''' in v_def) = 0 THEN
    RAISE EXCEPTION 'Missing member guard in start_ministry_goal_read';
  END IF;

  v_def := pg_catalog.pg_get_functiondef('public.finish_ministry_goal_read(uuid)'::regprocedure);
  v_old := 'WHERE id = v_user AND approval_status = ''approved''';
  IF position(v_old in v_def) > 0 THEN
    EXECUTE replace(v_def, v_old, v_old || ' AND role = ''member''');
  ELSIF position('AND role = ''member''' in v_def) = 0 THEN
    RAISE EXCEPTION 'Missing member guard in finish_ministry_goal_read';
  END IF;

  v_def := pg_catalog.pg_get_functiondef('public.get_my_goal_tasks()'::regprocedure);
  v_old := 'AND approval_status = ''approved'';';
  IF position(v_old in v_def) > 0 THEN
    EXECUTE replace(v_def, v_old, 'AND approval_status = ''approved'' AND role = ''member'';');
  ELSIF position('AND role = ''member''' in v_def) = 0 THEN
    RAISE EXCEPTION 'Missing member guard in get_my_goal_tasks';
  END IF;
END;
$member_role_guards$;
