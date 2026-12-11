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
    FROM public.attendance_sessions s
    JOIN public.ministry_groups g ON g.id = s.group_id
   WHERE s.id = NEW.session_id;

  IF v_group_id IS NULL OR v_session_title ILIKE 'TEST%' THEN
    RETURN NEW;
  END IF;

  SELECT ar.status
    INTO v_previous_status
    FROM public.attendance_sessions s
    LEFT JOIN public.attendance_records ar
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

-- One-time historical backfill: notify about the latest confirmed consecutive
-- absence pair for each member/group. LEFT JOIN is intentional: a meeting with
-- no attendance row breaks the consecutive sequence rather than being skipped.
WITH members AS (
  SELECT DISTINCT s.group_id, ar.member_id
    FROM public.attendance_sessions s
    JOIN public.attendance_records ar ON ar.session_id = s.id
   WHERE ar.member_id IS NOT NULL
),
session_status AS (
  SELECT s.id AS session_id, s.group_id, s.session_date, s.created_at,
         m.member_id, ar.status,
         LAG(ar.status) OVER (
           PARTITION BY s.group_id, m.member_id
           ORDER BY s.session_date, s.created_at, s.id
         ) AS previous_status
    FROM public.attendance_sessions s
    JOIN members m ON m.group_id = s.group_id
   WHERE s.title NOT ILIKE 'TEST%'
    LEFT JOIN public.attendance_records ar
      ON ar.session_id = s.id AND ar.member_id = m.member_id
),
latest_consecutive_pairs AS (
  SELECT DISTINCT ON (member_id, group_id)
         member_id, group_id, session_date
    FROM session_status
   WHERE status = 'absent' AND previous_status = 'absent'
   ORDER BY member_id, group_id, session_date DESC
),
notification_targets AS (
  SELECT pair.member_id, pair.group_id, pair.session_date,
         p.full_name AS member_name, g.name AS group_name,
         recipients.recipient_id
    FROM latest_consecutive_pairs pair
    JOIN public.profiles p ON p.id = pair.member_id
    JOIN public.ministry_groups g ON g.id = pair.group_id
    CROSS JOIN LATERAL (
      SELECT admin.id AS recipient_id
        FROM public.profiles admin
       WHERE admin.role = 'admin'
      UNION
      SELECT a.servant_id
        FROM public.servant_group_assignments a
        JOIN public.profiles servant
          ON servant.id = a.servant_id
         AND servant.role = 'servant'
         AND servant.approval_status = 'approved'
       WHERE a.group_id = pair.group_id
    ) recipients
)
INSERT INTO public.servant_notifications
  (servant_id, member_id, message, notification_type)
SELECT target.recipient_id, target.member_id,
       'تنبيه غياب متتالي (سجل سابق): ' ||
       COALESCE(target.member_name, 'أحد المخدومين') ||
       ' غاب في اجتماعين متتاليين بمجموعة ' ||
       COALESCE(target.group_name, 'المجموعة') ||
       '. آخر غياب متتالي بتاريخ ' || to_char(target.session_date, 'YYYY-MM-DD') || '.',
       'attendance'
  FROM notification_targets target
 WHERE NOT EXISTS (
   SELECT 1
     FROM public.servant_notifications old
    WHERE old.servant_id = target.recipient_id
      AND old.member_id = target.member_id
      AND old.notification_type = 'attendance'
      AND old.message LIKE 'تنبيه غياب متتالي (سجل سابق)%'
      AND old.message LIKE '%' || target.group_name || '%'
 );
