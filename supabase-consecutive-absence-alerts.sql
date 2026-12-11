-- Consecutive absence alerts for assigned servants and all administrators.
-- The immediately preceding meeting in the same group must have an explicit absent record.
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

  SELECT s.group_id, s.session_date, s.created_at, g.name
    INTO v_group_id, v_session_date, v_session_created_at, v_group_name
    FROM public.attendance_sessions s
    JOIN public.ministry_groups g ON g.id = s.group_id
   WHERE s.id = NEW.session_id;

  IF v_group_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT ar.status
    INTO v_previous_status
    FROM public.attendance_sessions s
    LEFT JOIN public.attendance_records ar
      ON ar.session_id = s.id
     AND ar.member_id = NEW.member_id
   WHERE s.group_id = v_group_id
     AND (s.session_date, s.created_at, s.id)
         < (v_session_date, v_session_created_at, NEW.session_id)
   ORDER BY s.session_date DESC, s.created_at DESC, s.id DESC
   LIMIT 1;

  IF v_previous_status IS DISTINCT FROM 'absent' THEN
    RETURN NEW;
  END IF;

  SELECT p.full_name
    INTO v_member_name
    FROM public.profiles p
   WHERE p.id = NEW.member_id;

  v_message :=
    'تنبيه غياب متتالي: ' || COALESCE(v_member_name, 'أحد المخدومين') ||
    ' غاب في اجتماعين متتاليين بمجموعة ' || COALESCE(v_group_name, 'المجموعة') || '.';

  INSERT INTO public.servant_notifications
    (servant_id, member_id, message, notification_type)
  SELECT p.id, NEW.member_id, v_message, 'attendance'
    FROM public.profiles p
   WHERE p.role = 'admin'
      OR (
        p.role = 'servant'
        AND p.approval_status = 'approved'
        AND EXISTS (
          SELECT 1
            FROM public.servant_group_assignments a
           WHERE a.servant_id = p.id
             AND a.group_id = v_group_id
        )
      );

  RETURN NEW;
END;
$function$;

DROP POLICY IF EXISTS "Admins read all notifications" ON public.servant_notifications;
CREATE POLICY "Admins read all notifications"
ON public.servant_notifications
FOR SELECT
TO authenticated
USING (public.is_admin());

DROP POLICY IF EXISTS "Admins update all notifications" ON public.servant_notifications;
CREATE POLICY "Admins update all notifications"
ON public.servant_notifications
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());