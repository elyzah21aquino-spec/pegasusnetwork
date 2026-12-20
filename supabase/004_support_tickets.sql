-- PEGASUSPVP private support tickets.
-- Requires 001_staff_system.sql. Uses the existing Supabase Auth project.
-- No existing notification, social, or account tables are altered.

DO $$
BEGIN
  IF to_regclass('public.staff_members') IS NULL THEN
    RAISE EXCEPTION 'Run supabase/001_staff_system.sql before installing support tickets.';
  END IF;
  IF to_regclass('public.support_tickets') IS NOT NULL
     OR to_regclass('public.support_ticket_decisions') IS NOT NULL
     OR to_regclass('public.support_ticket_notifications') IS NOT NULL THEN
    RAISE EXCEPTION 'A support-ticket table already exists. Compare its schema before applying this migration.';
  END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS pegasus_support_private;
REVOKE ALL ON SCHEMA pegasus_support_private FROM PUBLIC;
GRANT USAGE ON SCHEMA pegasus_support_private TO authenticated;

CREATE TABLE public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  issue_type text NOT NULL CHECK (issue_type IN ('Account access','Gameplay issue','Technical problem','Bug report','Other')),
  subject text NOT NULL CHECK (char_length(trim(subject)) BETWEEN 4 AND 120),
  details text NOT NULL CHECK (char_length(trim(details)) BETWEEN 10 AND 6000),
  status text NOT NULL DEFAULT 'Open' CHECK (status IN ('Open','Under Review','Awaiting Player','Resolved','Closed')),
  staff_response text CHECK (char_length(staff_response) <= 2000),
  reviewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_activity_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_tickets_user_created_idx ON public.support_tickets(user_id, created_at DESC);
CREATE INDEX support_tickets_status_activity_idx ON public.support_tickets(status, last_activity_at DESC);

CREATE TABLE public.support_ticket_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  reviewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  previous_status text NOT NULL CHECK (previous_status IN ('Open','Under Review','Awaiting Player','Resolved','Closed')),
  new_status text NOT NULL CHECK (new_status IN ('Open','Under Review','Awaiting Player','Resolved','Closed')),
  staff_response text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_ticket_decisions_ticket_idx ON public.support_ticket_decisions(ticket_id, created_at DESC);

CREATE TABLE public.support_ticket_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'support_update' CHECK (type = 'support_update'),
  title text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  is_read boolean NOT NULL DEFAULT false
);
CREATE INDEX support_ticket_notifications_recipient_idx
  ON public.support_ticket_notifications(recipient_user_id, created_at DESC);

CREATE OR REPLACE FUNCTION pegasus_support_private.is_support_agent()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth, pegasus_staff_private, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    pegasus_staff_private.has_staff_permission('staff.manage')
    OR pegasus_staff_private.has_staff_permission('applications.review')
    OR EXISTS (
      SELECT 1 FROM public.staff_members sm
      WHERE sm.auth_user_id = auth.uid() AND sm.is_active
        AND sm.role IN ('owner','developer','manager','administrator','moderator')
    )
  );
$$;
REVOKE ALL ON FUNCTION pegasus_support_private.is_support_agent() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pegasus_support_private.is_support_agent() TO authenticated;

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.support_tickets, public.support_ticket_decisions, public.support_ticket_notifications FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.support_tickets TO authenticated;
GRANT INSERT (user_id, issue_type, subject, details) ON public.support_tickets TO authenticated;
CREATE POLICY support_tickets_read_owner_or_agent
  ON public.support_tickets FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR pegasus_support_private.is_support_agent());
CREATE POLICY support_tickets_insert_own
  ON public.support_tickets FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'Open'
    AND staff_response IS NULL
    AND reviewer_id IS NULL
    AND reviewed_at IS NULL
  );

GRANT SELECT ON public.support_ticket_decisions TO authenticated;
CREATE POLICY support_ticket_decisions_read_agent
  ON public.support_ticket_decisions FOR SELECT TO authenticated
  USING (pegasus_support_private.is_support_agent());

GRANT SELECT ON public.support_ticket_notifications TO authenticated;
CREATE POLICY support_ticket_notifications_read_recipient
  ON public.support_ticket_notifications FOR SELECT TO authenticated
  USING (recipient_user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.get_my_support_permissions()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth, pegasus_support_private, pg_temp
AS $$
  SELECT jsonb_build_object('isSupportAgent', pegasus_support_private.is_support_agent());
$$;

CREATE OR REPLACE FUNCTION public.list_support_queue(p_status text DEFAULT NULL)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  username text,
  issue_type text,
  subject text,
  details text,
  status text,
  staff_response text,
  reviewer_id uuid,
  created_at timestamptz,
  updated_at timestamptz,
  last_activity_at timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, auth, pegasus_support_private, pg_temp
AS $$
BEGIN
  IF NOT pegasus_support_private.is_support_agent() THEN RAISE EXCEPTION 'Support reviewer permission required.'; END IF;
  IF p_status IS NOT NULL AND p_status NOT IN ('Open','Under Review','Awaiting Player','Resolved','Closed') THEN
    RAISE EXCEPTION 'Invalid support status filter.';
  END IF;
  RETURN QUERY
    SELECT t.id, t.user_id,
      coalesce(u.raw_user_meta_data->>'minecraft_username', u.raw_user_meta_data->>'username', 'Player'),
      t.issue_type, t.subject, t.details, t.status, t.staff_response, t.reviewer_id,
      t.created_at, t.updated_at, t.last_activity_at
    FROM public.support_tickets t
    JOIN auth.users u ON u.id = t.user_id
    WHERE p_status IS NULL OR t.status = p_status
    ORDER BY t.last_activity_at DESC
    LIMIT 300;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_support_ticket(
  p_ticket_id uuid,
  p_status text,
  p_staff_response text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pegasus_support_private, pg_temp
AS $$
DECLARE v_old public.support_tickets%ROWTYPE;
BEGIN
  IF NOT pegasus_support_private.is_support_agent() THEN RAISE EXCEPTION 'Support reviewer permission required.'; END IF;
  IF p_status NOT IN ('Open','Under Review','Awaiting Player','Resolved','Closed') THEN RAISE EXCEPTION 'Invalid support status.'; END IF;
  IF char_length(coalesce(p_staff_response,'')) > 2000 THEN RAISE EXCEPTION 'Staff response must be 2,000 characters or fewer.'; END IF;
  SELECT * INTO v_old FROM public.support_tickets WHERE id = p_ticket_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Support ticket not found.'; END IF;
  UPDATE public.support_tickets
    SET status = p_status,
        staff_response = nullif(trim(p_staff_response),''),
        reviewer_id = auth.uid(), reviewed_at = now(), updated_at = now(), last_activity_at = now()
    WHERE id = p_ticket_id;
  INSERT INTO public.support_ticket_decisions(ticket_id, reviewer_id, previous_status, new_status, staff_response)
    VALUES (p_ticket_id, auth.uid(), v_old.status, p_status, nullif(trim(p_staff_response),''));
  RETURN p_ticket_id;
END;
$$;

CREATE OR REPLACE FUNCTION pegasus_support_private.notify_ticket_update()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE v_title text;
  v_message text;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status OR NEW.staff_response IS DISTINCT FROM OLD.staff_response THEN
    v_title := 'Support request update';
    v_message := coalesce(nullif(trim(NEW.staff_response),''), 'Your support request status is now ' || NEW.status || '.');
    INSERT INTO public.support_ticket_notifications(recipient_user_id, ticket_id, title, message)
      VALUES (NEW.user_id, NEW.id, v_title, v_message);
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION pegasus_support_private.notify_ticket_update() FROM PUBLIC;
CREATE TRIGGER support_ticket_notify_update
  AFTER UPDATE OF status, staff_response ON public.support_tickets
  FOR EACH ROW EXECUTE FUNCTION pegasus_support_private.notify_ticket_update();

CREATE OR REPLACE FUNCTION public.get_my_support_notifications()
RETURNS TABLE (id uuid, type text, title text, message text, "createdAt" timestamptz, "read" boolean, "ticketId" uuid)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT n.id, n.type, n.title, n.message, n.created_at, n.is_read, n.ticket_id
  FROM public.support_ticket_notifications n
  WHERE n.recipient_user_id = auth.uid()
  ORDER BY n.created_at DESC;
$$;

CREATE OR REPLACE FUNCTION public.mark_support_notification_read(p_notification_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to update notifications.'; END IF;
  UPDATE public.support_ticket_notifications SET is_read = true
    WHERE id = p_notification_id AND recipient_user_id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_all_support_notifications_read()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to update notifications.'; END IF;
  UPDATE public.support_ticket_notifications SET is_read = true
    WHERE recipient_user_id = auth.uid() AND is_read = false;
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_support_permissions() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_support_queue(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_support_ticket(uuid,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_support_notifications() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_support_notification_read(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_all_support_notifications_read() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_support_permissions() TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_support_queue(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_support_ticket(uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_support_notifications() TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_support_notification_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_all_support_notifications_read() TO authenticated;

-- The browser can never update a ticket directly. All reviewer writes pass through the RPC above.
REVOKE UPDATE, DELETE ON public.support_tickets, public.support_ticket_decisions, public.support_ticket_notifications FROM PUBLIC, anon, authenticated;
COMMENT ON TABLE public.support_tickets IS 'Private player support tickets. Applicants may read only their own tickets; support agents use the permission-checked queue RPC.';
