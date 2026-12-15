-- PEGASUSPVP staff announcements and unified private notification feed.
-- Requires 001_staff_system.sql. This migration adds a separate table and RPCs;
-- it does not modify the existing social/notification tables.

DO $$
BEGIN
  IF to_regclass('public.staff_members') IS NULL
     OR to_regclass('public.staff_application_notifications') IS NULL THEN
    RAISE EXCEPTION 'Run supabase/001_staff_system.sql before installing staff announcements.';
  END IF;
  IF to_regclass('public.staff_broadcast_notifications') IS NOT NULL THEN
    RAISE EXCEPTION 'staff_broadcast_notifications already exists. Compare its schema before applying this migration.';
  END IF;
END
$$;

CREATE TABLE public.staff_broadcast_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  type text NOT NULL DEFAULT 'staff_announcement' CHECK (type = 'staff_announcement'),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 100),
  message text NOT NULL CHECK (char_length(trim(message)) BETWEEN 5 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  is_read boolean NOT NULL DEFAULT false
);
CREATE INDEX staff_broadcast_notifications_recipient_created_idx
  ON public.staff_broadcast_notifications (recipient_user_id, created_at DESC);

ALTER TABLE public.staff_broadcast_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.staff_broadcast_notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.staff_broadcast_notifications TO authenticated;
CREATE POLICY staff_broadcast_notifications_read_recipient
  ON public.staff_broadcast_notifications FOR SELECT TO authenticated
  USING (recipient_user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.get_my_staff_notifications()
RETURNS TABLE (
  id uuid,
  type text,
  title text,
  message text,
  status text,
  "staffResponse" text,
  "createdAt" timestamptz,
  "read" boolean,
  "caseId" uuid
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT n.id, n.type, n.title, n.message, n.status, n.staff_response,
         n.created_at, n.is_read, n.case_id
  FROM public.staff_application_notifications n
  WHERE n.recipient_user_id = auth.uid()
  UNION ALL
  SELECT n.id, n.type, n.title, n.message, NULL::text, NULL::text,
         n.created_at, n.is_read, NULL::uuid
  FROM public.staff_broadcast_notifications n
  WHERE n.recipient_user_id = auth.uid()
  ORDER BY 7 DESC;
$$;

CREATE OR REPLACE FUNCTION public.mark_staff_notification_read(p_notification_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to update notifications.'; END IF;
  UPDATE public.staff_application_notifications
    SET is_read = true
    WHERE id = p_notification_id AND recipient_user_id = auth.uid();
  UPDATE public.staff_broadcast_notifications
    SET is_read = true
    WHERE id = p_notification_id AND recipient_user_id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_all_staff_notifications_read()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to update notifications.'; END IF;
  UPDATE public.staff_application_notifications SET is_read = true
    WHERE recipient_user_id = auth.uid() AND is_read = false;
  UPDATE public.staff_broadcast_notifications SET is_read = true
    WHERE recipient_user_id = auth.uid() AND is_read = false;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_staff_announcement(p_title text, p_message text)
RETURNS TABLE (recipient_count integer)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pegasus_staff_private, pg_temp
AS $$
DECLARE v_count integer;
BEGIN
  IF auth.uid() IS NULL OR NOT pegasus_staff_private.has_staff_permission('staff.manage') THEN
    RAISE EXCEPTION 'Only authorized network management can publish staff announcements.';
  END IF;
  IF char_length(trim(coalesce(p_title,''))) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Announcement title must contain 1–100 characters.';
  END IF;
  IF char_length(trim(coalesce(p_message,''))) NOT BETWEEN 5 AND 2000 THEN
    RAISE EXCEPTION 'Announcement message must contain 5–2,000 characters.';
  END IF;

  INSERT INTO public.staff_broadcast_notifications(recipient_user_id, actor_user_id, title, message)
  SELECT u.id, auth.uid(), trim(p_title), trim(p_message)
  FROM auth.users u
  WHERE u.id <> auth.uid();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN QUERY SELECT v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_staff_notifications() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_staff_notification_read(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_all_staff_notifications_read() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_staff_announcement(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_staff_notifications() TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_staff_notification_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_all_staff_notifications_read() TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_staff_announcement(text,text) TO authenticated;

COMMENT ON TABLE public.staff_broadcast_notifications IS
  'Private recipient-scoped staff announcements. A row is materialized per recipient so each player owns their read state.';
