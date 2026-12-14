-- PEGASUSPVP staff & recruitment system
-- New isolated tables; existing website/auth/notification tables are not altered.
-- Review the preflight guard and run in Supabase SQL Editor as a database owner.

DO $$
BEGIN
  IF to_regclass('public.staff_members') IS NOT NULL
     OR to_regclass('public.staff_permissions') IS NOT NULL
     OR to_regclass('public.staff_applications') IS NOT NULL
     OR to_regclass('public.staff_application_notes') IS NOT NULL
     OR to_regclass('public.staff_application_notifications') IS NOT NULL
     OR to_regclass('public.staff_application_decisions') IS NOT NULL THEN
    RAISE EXCEPTION 'A PEGASUSPVP staff-system table already exists. Stop and compare its schema before applying this migration; no existing table was changed.';
  END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS pegasus_staff_private;
REVOKE ALL ON SCHEMA pegasus_staff_private FROM PUBLIC;
GRANT USAGE ON SCHEMA pegasus_staff_private TO anon, authenticated;

CREATE TABLE public.staff_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  minecraft_username text NOT NULL UNIQUE CHECK (minecraft_username ~ '^[A-Za-z0-9_]{3,16}$'),
  role text NOT NULL CHECK (role IN ('owner','developer','manager','administrator','moderator','helper','media')),
  custom_title text CHECK (char_length(custom_title) <= 60),
  bio text CHECK (char_length(bio) <= 280),
  display_order integer NOT NULL DEFAULT 100,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE TABLE public.staff_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  permission text NOT NULL CHECK (permission IN ('staff.manage','applications.review','applications.notes','staff.accounts.read')),
  granted_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, permission)
);

CREATE TABLE public.staff_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  minecraft_username text NOT NULL CHECK (minecraft_username ~ '^[A-Za-z0-9_]{3,16}$'),
  discord_username text NOT NULL CHECK (char_length(discord_username) BETWEEN 1 AND 80),
  position text NOT NULL CHECK (position IN ('Helper','Moderator','Administrator','Media')),
  age_range text NOT NULL CHECK (char_length(age_range) BETWEEN 1 AND 30),
  time_zone text NOT NULL CHECK (char_length(time_zone) BETWEEN 1 AND 80),
  weekly_availability text NOT NULL CHECK (char_length(weekly_availability) BETWEEN 1 AND 700),
  has_microphone boolean NOT NULL,
  can_capture_proof boolean NOT NULL,
  has_punishment_history boolean NOT NULL,
  punishment_history text NOT NULL DEFAULT '' CHECK (char_length(punishment_history) <= 1200),
  answers jsonb NOT NULL CHECK (
    jsonb_typeof(answers) = 'object'
    AND char_length(trim(coalesce(answers->>'question_1',''))) > 0
    AND char_length(trim(coalesce(answers->>'question_2',''))) > 0
    AND char_length(trim(coalesce(answers->>'question_3',''))) > 0
    AND char_length(trim(coalesce(answers->>'question_4',''))) > 0
    AND char_length(trim(coalesce(answers->>'question_5',''))) > 0
    AND char_length(trim(coalesce(answers->>'question_6',''))) > 0
  ),
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Under Review','Interview Requested','Accepted','Rejected')),
  staff_response text CHECK (char_length(staff_response) <= 1200),
  reviewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  confirmation boolean NOT NULL CHECK (confirmation IS TRUE),
  CHECK (has_punishment_history OR punishment_history = '' OR lower(trim(punishment_history)) = 'n/a')
);

-- A player may not submit multiple simultaneously active applications for the same position.
CREATE UNIQUE INDEX staff_applications_one_active_position_per_player
  ON public.staff_applications (user_id, position)
  WHERE status IN ('Pending','Under Review','Interview Requested');
CREATE INDEX staff_applications_status_created_idx
  ON public.staff_applications (status, created_at DESC);

CREATE TABLE public.staff_application_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.staff_applications(id) ON DELETE CASCADE,
  author_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  note text NOT NULL CHECK (char_length(trim(note)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX staff_application_notes_application_created_idx
  ON public.staff_application_notes (application_id, created_at DESC);

CREATE TABLE public.staff_application_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.staff_applications(id) ON DELETE CASCADE,
  reviewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  previous_status text NOT NULL CHECK (previous_status IN ('Pending','Under Review','Interview Requested','Accepted','Rejected')),
  new_status text NOT NULL CHECK (new_status IN ('Pending','Under Review','Interview Requested','Accepted','Rejected')),
  staff_response text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX staff_application_decisions_application_created_idx
  ON public.staff_application_decisions (application_id, created_at DESC);

-- Private, recipient-only feed for the existing PEGASUS_SOCIAL.getNotifications() contract.
-- This is intentionally separate from any pre-existing notifications table.
CREATE TABLE public.staff_application_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'staff_application' CHECK (type = 'staff_application'),
  title text NOT NULL,
  message text NOT NULL,
  staff_response text,
  status text NOT NULL CHECK (status IN ('Under Review','Interview Requested','Accepted','Rejected')),
  case_id uuid NOT NULL REFERENCES public.staff_applications(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  is_read boolean NOT NULL DEFAULT false
);
CREATE INDEX staff_application_notifications_recipient_created_idx
  ON public.staff_application_notifications (recipient_user_id, created_at DESC);

-- Seed only the two actual staff assignments supplied in the project brief.
INSERT INTO public.staff_members (minecraft_username, role, custom_title, display_order)
VALUES
  ('Makemenicer','owner','Owner',10),
  ('Raizukennn','developer','Developer',20);

-- Authorization helpers are SECURITY DEFINER to avoid RLS recursion. They only inspect
-- staff roles/permission grants; they do not accept a role value from the browser.
CREATE OR REPLACE FUNCTION pegasus_staff_private.is_staff_owner()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_members sm
    WHERE sm.auth_user_id = auth.uid() AND sm.role = 'owner' AND sm.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION pegasus_staff_private.has_staff_permission(p_permission text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT pegasus_staff_private.is_staff_owner() OR EXISTS (
    SELECT 1 FROM public.staff_permissions sp
    WHERE sp.user_id = auth.uid() AND sp.permission = p_permission
  );
$$;

CREATE OR REPLACE FUNCTION pegasus_staff_private.can_assign_staff_role(p_role text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT CASE
    WHEN pegasus_staff_private.is_staff_owner() THEN p_role IN ('owner','developer','manager','administrator','moderator','helper','media')
    WHEN pegasus_staff_private.has_staff_permission('staff.manage') THEN p_role IN ('manager','administrator','moderator','helper','media')
    ELSE false
  END;
$$;

REVOKE ALL ON FUNCTION pegasus_staff_private.is_staff_owner() FROM PUBLIC;
REVOKE ALL ON FUNCTION pegasus_staff_private.has_staff_permission(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION pegasus_staff_private.can_assign_staff_role(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pegasus_staff_private.is_staff_owner() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION pegasus_staff_private.has_staff_permission(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION pegasus_staff_private.can_assign_staff_role(text) TO authenticated;

ALTER TABLE public.staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_permissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.staff_permissions FROM PUBLIC, anon, authenticated;
ALTER TABLE public.staff_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_application_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_application_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_application_notifications ENABLE ROW LEVEL SECURITY;

-- Public roster: only non-sensitive columns are granted to browser roles.
REVOKE ALL ON public.staff_members FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, minecraft_username, role, custom_title, bio, display_order, is_active, created_at, updated_at)
  ON public.staff_members TO anon, authenticated;
CREATE POLICY staff_members_public_active_roster
  ON public.staff_members FOR SELECT TO anon, authenticated
  USING (is_active = true);
CREATE POLICY staff_members_management_read
  ON public.staff_members FOR SELECT TO authenticated
  USING (pegasus_staff_private.has_staff_permission('staff.manage') OR pegasus_staff_private.has_staff_permission('staff.accounts.read'));

-- Application content is private: applicants see their own rows; authorized reviewers see the queue.
REVOKE ALL ON public.staff_applications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.staff_applications TO authenticated;
GRANT INSERT (
  user_id, minecraft_username, discord_username, position, age_range, time_zone,
  weekly_availability, has_microphone, can_capture_proof, has_punishment_history,
  punishment_history, answers, confirmation
) ON public.staff_applications TO authenticated;
CREATE POLICY staff_applications_select_own_or_reviewers
  ON public.staff_applications FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR pegasus_staff_private.has_staff_permission('applications.review'));
CREATE POLICY staff_applications_insert_own_pending
  ON public.staff_applications FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'Pending'
    AND reviewer_id IS NULL
    AND reviewed_at IS NULL
    AND staff_response IS NULL
    AND confirmation IS TRUE
  );

-- Notes are private to authorized reviewers or holders of the dedicated notes permission.
REVOKE ALL ON public.staff_application_notes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.staff_application_notes TO authenticated;
CREATE POLICY staff_application_notes_read_management_only
  ON public.staff_application_notes FOR SELECT TO authenticated
  USING (pegasus_staff_private.has_staff_permission('applications.notes') OR pegasus_staff_private.has_staff_permission('applications.review'));
CREATE POLICY staff_application_notes_insert_management_only
  ON public.staff_application_notes FOR INSERT TO authenticated
  WITH CHECK (
    author_user_id = auth.uid()
    AND (pegasus_staff_private.has_staff_permission('applications.notes') OR pegasus_staff_private.has_staff_permission('applications.review'))
  );

REVOKE ALL ON public.staff_application_decisions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.staff_application_decisions TO authenticated;
CREATE POLICY staff_application_decisions_read_reviewers
  ON public.staff_application_decisions FOR SELECT TO authenticated
  USING (pegasus_staff_private.has_staff_permission('applications.review'));

-- The applicant can only read their own private application notifications.
REVOKE ALL ON public.staff_application_notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.staff_application_notifications TO authenticated;
CREATE POLICY staff_application_notifications_read_recipient
  ON public.staff_application_notifications FOR SELECT TO authenticated
  USING (recipient_user_id = auth.uid());

-- No direct INSERT/UPDATE/DELETE policies or grants exist for protected records.
-- All privileged mutations run through the functions below.

CREATE OR REPLACE FUNCTION public.get_my_staff_permissions()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth, pegasus_staff_private, pg_temp
AS $$
  SELECT jsonb_build_object(
    'isOwner', pegasus_staff_private.is_staff_owner(),
    'permissions', CASE WHEN pegasus_staff_private.is_staff_owner() THEN
      jsonb_build_array('staff.manage','applications.review','applications.notes','staff.accounts.read')
    ELSE coalesce((SELECT jsonb_agg(sp.permission ORDER BY sp.permission)
                   FROM public.staff_permissions sp WHERE sp.user_id = auth.uid()), '[]'::jsonb)
    END
  );
$$;

CREATE OR REPLACE FUNCTION public.grant_staff_permission(p_user_id uuid, p_permission text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pegasus_staff_private, pg_temp
AS $$
BEGIN
  IF NOT pegasus_staff_private.is_staff_owner() THEN RAISE EXCEPTION 'Only the Owner can grant staff permissions.'; END IF;
  IF p_permission NOT IN ('staff.manage','applications.review','applications.notes','staff.accounts.read') THEN
    RAISE EXCEPTION 'Unknown staff permission.';
  END IF;
  IF p_user_id = auth.uid() THEN RAISE EXCEPTION 'Owner permissions are inherited; do not create a self-grant.'; END IF;
  INSERT INTO public.staff_permissions(user_id, permission, granted_by)
  VALUES (p_user_id, p_permission, auth.uid())
  ON CONFLICT (user_id, permission) DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_staff_permission(p_user_id uuid, p_permission text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pegasus_staff_private, pg_temp
AS $$
BEGIN
  IF NOT pegasus_staff_private.is_staff_owner() THEN RAISE EXCEPTION 'Only the Owner can revoke staff permissions.'; END IF;
  DELETE FROM public.staff_permissions WHERE user_id = p_user_id AND permission = p_permission;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_staff_accounts()
RETURNS TABLE (
  id uuid,
  minecraft_username text,
  role text,
  custom_title text,
  bio text,
  auth_user_id uuid,
  is_active boolean
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, auth, pegasus_staff_private, pg_temp
AS $$
BEGIN
  IF NOT (pegasus_staff_private.has_staff_permission('staff.manage') OR pegasus_staff_private.has_staff_permission('staff.accounts.read')) THEN
    RAISE EXCEPTION 'Not authorized to view staff account information.';
  END IF;
  RETURN QUERY
    SELECT sm.id, sm.minecraft_username, sm.role, sm.custom_title, sm.bio, sm.auth_user_id, sm.is_active
    FROM public.staff_members sm
    ORDER BY sm.display_order, sm.minecraft_username;
END;
$$;

CREATE OR REPLACE FUNCTION public.manage_staff_member(
  p_id uuid,
  p_minecraft_username text,
  p_role text,
  p_custom_title text DEFAULT NULL,
  p_bio text DEFAULT NULL,
  p_auth_user_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pegasus_staff_private, pg_temp
AS $$
DECLARE
  v_id uuid;
  v_old public.staff_members%ROWTYPE;
BEGIN
  IF NOT (pegasus_staff_private.has_staff_permission('staff.manage')) THEN RAISE EXCEPTION 'Not authorized to manage staff.'; END IF;
  IF p_role NOT IN ('owner','developer','manager','administrator','moderator','helper','media') THEN RAISE EXCEPTION 'Invalid staff role.'; END IF;
  IF NOT pegasus_staff_private.can_assign_staff_role(p_role) THEN RAISE EXCEPTION 'Only the Owner can assign or change Owner and Developer roles.'; END IF;
  IF p_minecraft_username !~ '^[A-Za-z0-9_]{3,16}$' THEN RAISE EXCEPTION 'Invalid Minecraft username.'; END IF;
  IF p_auth_user_id IS NOT NULL AND p_auth_user_id = auth.uid() THEN RAISE EXCEPTION 'You cannot link this roster entry to your own account through staff management.'; END IF;
  IF p_auth_user_id IS NOT NULL AND p_role IN ('owner','developer') AND NOT pegasus_staff_private.is_staff_owner() THEN RAISE EXCEPTION 'Only the Owner can link a protected leadership account.'; END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.staff_members(minecraft_username, role, custom_title, bio, auth_user_id, updated_by)
    VALUES (p_minecraft_username, p_role, nullif(trim(p_custom_title),''), nullif(trim(p_bio),''), p_auth_user_id, auth.uid())
    RETURNING id INTO v_id;
  ELSE
    SELECT * INTO v_old FROM public.staff_members WHERE staff_members.id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Staff member not found.'; END IF;
    IF v_old.auth_user_id = auth.uid() THEN RAISE EXCEPTION 'You cannot change your own staff account or role.'; END IF;
    IF v_old.role IN ('owner','developer') AND NOT pegasus_staff_private.is_staff_owner() THEN RAISE EXCEPTION 'Only the Owner can edit protected leadership profiles.'; END IF;
    UPDATE public.staff_members
      SET minecraft_username = p_minecraft_username,
          role = p_role,
          custom_title = nullif(trim(p_custom_title),''),
          bio = nullif(trim(p_bio),''),
          auth_user_id = coalesce(p_auth_user_id, v_old.auth_user_id),
          updated_at = now(),
          updated_by = auth.uid()
      WHERE staff_members.id = p_id
      RETURNING id INTO v_id;
  END IF;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_staff_member(p_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pegasus_staff_private, pg_temp
AS $$
DECLARE v_member public.staff_members%ROWTYPE;
BEGIN
  IF NOT pegasus_staff_private.has_staff_permission('staff.manage') THEN RAISE EXCEPTION 'Not authorized to manage staff.'; END IF;
  SELECT * INTO v_member FROM public.staff_members WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Staff member not found.'; END IF;
  IF v_member.auth_user_id = auth.uid() THEN RAISE EXCEPTION 'You cannot remove your own staff account.'; END IF;
  IF v_member.role IN ('owner','developer') AND NOT pegasus_staff_private.is_staff_owner() THEN RAISE EXCEPTION 'Only the Owner can remove protected leadership profiles.'; END IF;
  UPDATE public.staff_members SET is_active = false, updated_at = now(), updated_by = auth.uid() WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_staff_application(
  p_application_id uuid,
  p_status text,
  p_staff_response text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pegasus_staff_private, pg_temp
AS $$
DECLARE v_id uuid;
BEGIN
  IF NOT pegasus_staff_private.has_staff_permission('applications.review') THEN RAISE EXCEPTION 'Not authorized to review applications.'; END IF;
  IF p_status NOT IN ('Pending','Under Review','Interview Requested','Accepted','Rejected') THEN RAISE EXCEPTION 'Invalid application status.'; END IF;
  UPDATE public.staff_applications
    SET status = p_status,
        staff_response = nullif(trim(p_staff_response),''),
        reviewer_id = auth.uid(),
        reviewed_at = now(),
        updated_at = now()
    WHERE id = p_application_id
    RETURNING id INTO v_id;
  IF v_id IS NULL THEN RAISE EXCEPTION 'Application not found.'; END IF;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.add_staff_application_note(p_application_id uuid, p_note text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pegasus_staff_private, pg_temp
AS $$
DECLARE v_id uuid;
BEGIN
  IF NOT (pegasus_staff_private.has_staff_permission('applications.notes') OR pegasus_staff_private.has_staff_permission('applications.review')) THEN RAISE EXCEPTION 'Not authorized to add private notes.'; END IF;
  IF char_length(trim(coalesce(p_note,''))) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'Note must contain 1–2000 characters.'; END IF;
  INSERT INTO public.staff_application_notes(application_id, author_user_id, note)
    VALUES (p_application_id, auth.uid(), trim(p_note)) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- A decision writes a private notification automatically; the browser cannot create one itself.
CREATE OR REPLACE FUNCTION pegasus_staff_private.notify_staff_application_status_change()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE v_message text;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.staff_application_decisions(application_id, reviewer_id, previous_status, new_status, staff_response)
    VALUES (NEW.id, NEW.reviewer_id, OLD.status, NEW.status, NEW.staff_response);
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'Pending' THEN
    v_message := CASE NEW.status
      WHEN 'Accepted' THEN 'Your application for ' || NEW.position || ' has been accepted. Welcome to the PegasusPvP staff team!'
      WHEN 'Rejected' THEN 'Thank you for applying. Unfortunately, your application was not accepted at this time.'
      WHEN 'Interview Requested' THEN 'Your application has been shortlisted. Please check your messages for the next steps.'
      WHEN 'Under Review' THEN 'Your application for ' || NEW.position || ' is now under review.'
      ELSE 'There is an update to your PegasusPvP staff application.'
    END;
    INSERT INTO public.staff_application_notifications
      (recipient_user_id, title, message, staff_response, status, case_id)
    VALUES
      (NEW.user_id, 'Staff application update', v_message, NEW.staff_response, NEW.status, NEW.id);
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER staff_application_status_notification
  AFTER UPDATE OF status ON public.staff_applications
  FOR EACH ROW EXECUTE FUNCTION pegasus_staff_private.notify_staff_application_status_change();

CREATE OR REPLACE FUNCTION public.get_staff_application_history(p_application_id uuid)
RETURNS TABLE (
  previous_status text,
  new_status text,
  staff_response text,
  reviewer_id uuid,
  created_at timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, auth, pegasus_staff_private, pg_temp
AS $$
BEGIN
  IF NOT pegasus_staff_private.has_staff_permission('applications.review') THEN
    RAISE EXCEPTION 'Not authorized to view application decision history.';
  END IF;
  RETURN QUERY
    SELECT d.previous_status, d.new_status, d.staff_response, d.reviewer_id, d.created_at
    FROM public.staff_application_decisions d
    WHERE d.application_id = p_application_id
    ORDER BY d.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_staff_application_notifications()
RETURNS TABLE (
  id uuid,
  type text,
  title text,
  message text,
  "staffResponse" text,
  status text,
  "createdAt" timestamptz,
  "read" boolean,
  "caseId" uuid
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT n.id, n.type, n.title, n.message, n.staff_response, n.status, n.created_at, n.is_read, n.case_id
  FROM public.staff_application_notifications n
  WHERE n.recipient_user_id = auth.uid()
  ORDER BY n.created_at DESC;
$$;

CREATE OR REPLACE FUNCTION public.mark_staff_application_notification_read(p_notification_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  UPDATE public.staff_application_notifications
    SET is_read = true
    WHERE id = p_notification_id AND recipient_user_id = auth.uid();
END;
$$;

-- Keep updated_at fresh for rows changed by privileged RPCs or future server operations.
CREATE OR REPLACE FUNCTION pegasus_staff_private.touch_staff_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
REVOKE ALL ON FUNCTION pegasus_staff_private.notify_staff_application_status_change() FROM PUBLIC;
REVOKE ALL ON FUNCTION pegasus_staff_private.touch_staff_updated_at() FROM PUBLIC;

CREATE TRIGGER staff_members_touch_updated_at BEFORE UPDATE ON public.staff_members
  FOR EACH ROW EXECUTE FUNCTION pegasus_staff_private.touch_staff_updated_at();
CREATE TRIGGER staff_applications_touch_updated_at BEFORE UPDATE ON public.staff_applications
  FOR EACH ROW EXECUTE FUNCTION pegasus_staff_private.touch_staff_updated_at();

REVOKE ALL ON FUNCTION public.get_my_staff_permissions() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.grant_staff_permission(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.revoke_staff_permission(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_staff_accounts() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.manage_staff_member(uuid,text,text,text,text,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.remove_staff_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.review_staff_application(uuid,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.add_staff_application_note(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_staff_application_history(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_staff_application_notifications() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_staff_application_notification_read(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_my_staff_permissions() TO authenticated;
GRANT EXECUTE ON FUNCTION public.grant_staff_permission(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_staff_permission(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_staff_accounts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.manage_staff_member(uuid,text,text,text,text,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_staff_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_staff_application(uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_staff_application_note(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_staff_application_history(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_staff_application_notifications() TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_staff_application_notification_read(uuid) TO authenticated;

-- No service-role key belongs in the browser. The Supabase anon key is safe only with these policies enabled.
