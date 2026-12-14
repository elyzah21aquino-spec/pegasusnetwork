-- PEGASUSPVP forum system (additive migration)
-- Requires 001_staff_system.sql first so staff_members can be used for moderator checks.
-- No existing tables, auth provider, or notifications table are modified.

DO $$
BEGIN
  IF to_regclass('public.staff_members') IS NULL THEN
    RAISE EXCEPTION 'Run 001_staff_system.sql and link existing staff accounts before installing the forum migration.';
  END IF;
  IF to_regclass('public.forum_categories') IS NOT NULL
     OR to_regclass('public.forum_profiles') IS NOT NULL
     OR to_regclass('public.forum_threads') IS NOT NULL
     OR to_regclass('public.forum_replies') IS NOT NULL
     OR to_regclass('public.forum_thread_reactions') IS NOT NULL
     OR to_regclass('public.forum_reply_reactions') IS NOT NULL
     OR to_regclass('public.forum_notifications') IS NOT NULL
     OR to_regclass('public.forum_moderation_actions') IS NOT NULL THEN
    RAISE EXCEPTION 'A forum table already exists. Compare its schema before applying this migration; no existing table was changed.';
  END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS pegasus_forum_private;
REVOKE ALL ON SCHEMA pegasus_forum_private FROM PUBLIC;
GRANT USAGE ON SCHEMA pegasus_forum_private TO anon, authenticated;

CREATE TABLE public.forum_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT forum_profiles_username_format CHECK (username IS NULL OR username ~ '^[A-Za-z0-9_]{3,16}$')
);
CREATE UNIQUE INDEX forum_profiles_username_lower_uidx ON public.forum_profiles (lower(username)) WHERE username IS NOT NULL;

CREATE TABLE public.forum_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_name text NOT NULL CHECK (group_name IN ('ANNOUNCEMENTS','COMMUNITY','GAMEPLAY','SUPPORT')),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.forum_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.forum_categories(id) ON DELETE RESTRICT,
  author_id uuid NOT NULL REFERENCES public.forum_profiles(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 5 AND 120),
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 10 AND 12000),
  is_pinned boolean NOT NULL DEFAULT false,
  is_locked boolean NOT NULL DEFAULT false,
  is_official boolean NOT NULL DEFAULT false,
  reply_count integer NOT NULL DEFAULT 0 CHECK (reply_count >= 0),
  reaction_count integer NOT NULL DEFAULT 0 CHECK (reaction_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_activity_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX forum_threads_category_activity_idx ON public.forum_threads(category_id, is_pinned DESC, last_activity_at DESC);
CREATE INDEX forum_threads_created_idx ON public.forum_threads(created_at DESC);
CREATE INDEX forum_threads_reply_count_idx ON public.forum_threads(reply_count DESC, last_activity_at DESC);

CREATE TABLE public.forum_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.forum_threads(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.forum_profiles(id) ON DELETE RESTRICT,
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 5000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX forum_replies_thread_created_idx ON public.forum_replies(thread_id, created_at ASC);

CREATE TABLE public.forum_thread_reactions (
  thread_id uuid NOT NULL REFERENCES public.forum_threads(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reaction text NOT NULL DEFAULT 'like' CHECK (reaction IN ('like','helpful','celebrate')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (thread_id, user_id)
);
CREATE TABLE public.forum_reply_reactions (
  reply_id uuid NOT NULL REFERENCES public.forum_replies(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reaction text NOT NULL DEFAULT 'like' CHECK (reaction IN ('like','helpful','celebrate')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (reply_id, user_id)
);

CREATE TABLE public.forum_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  type text NOT NULL CHECK (type IN ('forum_reply','forum_mention')),
  title text NOT NULL,
  message text NOT NULL,
  thread_id uuid REFERENCES public.forum_threads(id) ON DELETE CASCADE,
  reply_id uuid REFERENCES public.forum_replies(id) ON DELETE CASCADE,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX forum_notifications_recipient_created_idx ON public.forum_notifications(recipient_user_id, created_at DESC);

CREATE TABLE public.forum_moderation_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  moderator_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  thread_id uuid REFERENCES public.forum_threads(id) ON DELETE SET NULL,
  reply_id uuid REFERENCES public.forum_replies(id) ON DELETE SET NULL,
  action text NOT NULL CHECK (action IN ('pin','unpin','lock','unlock','mark_official','unmark_official','delete_thread','delete_reply')),
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION pegasus_forum_private.is_forum_moderator()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_members sm
    WHERE sm.auth_user_id = auth.uid()
      AND sm.is_active
      AND sm.role IN ('owner','developer','manager','administrator','moderator')
  );
$$;

CREATE OR REPLACE FUNCTION pegasus_forum_private.is_forum_administrator()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_members sm
    WHERE sm.auth_user_id = auth.uid()
      AND sm.is_active
      AND sm.role IN ('owner','developer','manager','administrator')
  );
$$;

REVOKE ALL ON FUNCTION pegasus_forum_private.is_forum_moderator() FROM PUBLIC;
REVOKE ALL ON FUNCTION pegasus_forum_private.is_forum_administrator() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pegasus_forum_private.is_forum_moderator() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION pegasus_forum_private.is_forum_administrator() TO authenticated;

-- Remove default/public table grants first, then grant only the operations listed below.
REVOKE ALL ON public.forum_profiles, public.forum_categories, public.forum_threads, public.forum_replies,
  public.forum_thread_reactions, public.forum_reply_reactions, public.forum_notifications,
  public.forum_moderation_actions FROM PUBLIC, anon, authenticated;

-- Public username records can be read by visitors; only the account owner may create/update one.
ALTER TABLE public.forum_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_thread_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_reply_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_moderation_actions ENABLE ROW LEVEL SECURITY;

CREATE POLICY forum_profiles_public_read ON public.forum_profiles FOR SELECT USING (true);
CREATE POLICY forum_profiles_insert_self ON public.forum_profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
CREATE POLICY forum_profiles_update_self ON public.forum_profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE POLICY forum_categories_public_read ON public.forum_categories FOR SELECT USING (is_active = true);
CREATE POLICY forum_threads_public_read ON public.forum_threads FOR SELECT USING (true);
CREATE POLICY forum_threads_insert_authenticated ON public.forum_threads FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid() AND EXISTS (SELECT 1 FROM public.forum_profiles fp WHERE fp.id = auth.uid()));
CREATE POLICY forum_threads_delete_author_or_mod ON public.forum_threads FOR DELETE TO authenticated
  USING (author_id = auth.uid() OR pegasus_forum_private.is_forum_moderator());

CREATE POLICY forum_replies_public_read ON public.forum_replies FOR SELECT USING (true);
CREATE POLICY forum_replies_insert_authenticated ON public.forum_replies FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.forum_profiles fp WHERE fp.id = auth.uid())
    AND EXISTS (SELECT 1 FROM public.forum_threads t WHERE t.id = thread_id AND t.is_locked = false)
  );
CREATE POLICY forum_replies_delete_author_or_mod ON public.forum_replies FOR DELETE TO authenticated
  USING (author_id = auth.uid() OR pegasus_forum_private.is_forum_moderator());

CREATE POLICY forum_thread_reactions_public_read ON public.forum_thread_reactions FOR SELECT USING (true);
CREATE POLICY forum_thread_reactions_insert_self ON public.forum_thread_reactions FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY forum_thread_reactions_delete_self ON public.forum_thread_reactions FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE POLICY forum_reply_reactions_public_read ON public.forum_reply_reactions FOR SELECT USING (true);
CREATE POLICY forum_reply_reactions_insert_self ON public.forum_reply_reactions FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY forum_reply_reactions_delete_self ON public.forum_reply_reactions FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE POLICY forum_notifications_read_self ON public.forum_notifications FOR SELECT TO authenticated USING (recipient_user_id = auth.uid());
CREATE POLICY forum_notifications_mark_read_self ON public.forum_notifications FOR UPDATE TO authenticated
  USING (recipient_user_id = auth.uid()) WITH CHECK (recipient_user_id = auth.uid() AND is_read = true);
CREATE POLICY forum_moderation_actions_read_mod ON public.forum_moderation_actions FOR SELECT TO authenticated
  USING (pegasus_forum_private.is_forum_moderator());

GRANT SELECT ON public.forum_profiles, public.forum_categories, public.forum_threads, public.forum_replies,
  public.forum_thread_reactions, public.forum_reply_reactions TO anon, authenticated;
GRANT INSERT (id, username), UPDATE (id, username) ON public.forum_profiles TO authenticated;
-- Column-level insert grants prevent ordinary players from setting pinned/locked/official flags,
-- counters, timestamps, or notification metadata through direct API calls.
GRANT INSERT (category_id, author_id, title, body) ON public.forum_threads TO authenticated;
GRANT INSERT (thread_id, author_id, body) ON public.forum_replies TO authenticated;
GRANT INSERT (thread_id, user_id, reaction) ON public.forum_thread_reactions TO authenticated;
GRANT INSERT (reply_id, user_id, reaction) ON public.forum_reply_reactions TO authenticated;
GRANT DELETE ON public.forum_thread_reactions, public.forum_reply_reactions TO authenticated;
REVOKE DELETE ON public.forum_threads, public.forum_replies FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.forum_notifications TO authenticated;
GRANT SELECT ON public.forum_moderation_actions TO authenticated;

-- A username supplied at signup is registered for forum display. Existing users may create
-- their profile on first use through the authenticated profile form.
CREATE OR REPLACE FUNCTION pegasus_forum_private.add_forum_profile_from_auth()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE v_username text;
BEGIN
  v_username := trim(coalesce(NEW.raw_user_meta_data->>'username', NEW.raw_user_meta_data->>'display_name', ''));
  IF v_username ~ '^[A-Za-z0-9_]{3,16}$' THEN
    BEGIN
      INSERT INTO public.forum_profiles(id, username) VALUES (NEW.id, v_username)
      ON CONFLICT (id) DO NOTHING;
    EXCEPTION WHEN unique_violation THEN
      -- A duplicate public name should not prevent the account itself from being created.
      NULL;
    END;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION pegasus_forum_private.add_forum_profile_from_auth() FROM PUBLIC;

-- Reserve the official Minecraft usernames so an ordinary account cannot impersonate staff.
CREATE OR REPLACE FUNCTION pegasus_forum_private.protect_staff_usernames()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  IF NEW.username IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.staff_members sm
    WHERE lower(sm.minecraft_username) = lower(NEW.username)
      AND sm.auth_user_id IS DISTINCT FROM NEW.id
  ) THEN
    RAISE EXCEPTION 'That username is reserved for an official PegasusPvP staff account.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION pegasus_forum_private.protect_staff_usernames() FROM PUBLIC;
CREATE TRIGGER forum_profiles_reserve_staff_names
  BEFORE INSERT OR UPDATE OF username ON public.forum_profiles
  FOR EACH ROW EXECUTE FUNCTION pegasus_forum_private.protect_staff_usernames();

CREATE TRIGGER pegasuspvp_forum_profile_on_signup
  AFTER INSERT ON auth.users FOR EACH ROW
  EXECUTE FUNCTION pegasus_forum_private.add_forum_profile_from_auth();

CREATE OR REPLACE FUNCTION pegasus_forum_private.refresh_thread_counts()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE v_thread_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN v_thread_id := OLD.thread_id; ELSE v_thread_id := NEW.thread_id; END IF;
  UPDATE public.forum_threads
    SET reply_count = (SELECT count(*)::integer FROM public.forum_replies WHERE thread_id = v_thread_id),
        last_activity_at = now()
    WHERE id = v_thread_id;
  RETURN NULL; -- AFTER-trigger return values are ignored.
END;
$$;
REVOKE ALL ON FUNCTION pegasus_forum_private.refresh_thread_counts() FROM PUBLIC;
CREATE TRIGGER forum_replies_refresh_counts
  AFTER INSERT OR DELETE ON public.forum_replies
  FOR EACH ROW EXECUTE FUNCTION pegasus_forum_private.refresh_thread_counts();

CREATE OR REPLACE FUNCTION pegasus_forum_private.refresh_thread_reaction_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE v_thread_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN v_thread_id := OLD.thread_id; ELSE v_thread_id := NEW.thread_id; END IF;
  UPDATE public.forum_threads
    SET reaction_count = (SELECT count(*)::integer FROM public.forum_thread_reactions WHERE thread_id = v_thread_id)
    WHERE id = v_thread_id;
  RETURN NULL; -- AFTER-trigger return values are ignored.
END;
$$;
REVOKE ALL ON FUNCTION pegasus_forum_private.refresh_thread_reaction_count() FROM PUBLIC;
CREATE TRIGGER forum_thread_reactions_refresh_count
  AFTER INSERT OR DELETE ON public.forum_thread_reactions
  FOR EACH ROW EXECUTE FUNCTION pegasus_forum_private.refresh_thread_reaction_count();

CREATE OR REPLACE FUNCTION pegasus_forum_private.notify_forum_reply()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_thread public.forum_threads%ROWTYPE;
  v_author text;
  v_mention text;
  v_recipient uuid;
BEGIN
  SELECT * INTO v_thread FROM public.forum_threads WHERE id = NEW.thread_id;
  SELECT username INTO v_author FROM public.forum_profiles WHERE id = NEW.author_id;

  IF v_thread.author_id <> NEW.author_id THEN
    INSERT INTO public.forum_notifications(recipient_user_id, actor_user_id, type, title, message, thread_id, reply_id)
    VALUES (v_thread.author_id, NEW.author_id, 'forum_reply', 'New reply to your discussion',
      coalesce(v_author, 'A player') || ' replied to “' || left(v_thread.title, 90) || '”.', NEW.thread_id, NEW.id);
  END IF;

  FOR v_mention IN
    SELECT DISTINCT lower(m[1]) FROM regexp_matches(NEW.body, '@([A-Za-z0-9_]{3,16})', 'g') AS m
  LOOP
    SELECT id INTO v_recipient FROM public.forum_profiles WHERE lower(username) = v_mention LIMIT 1;
    IF v_recipient IS NOT NULL AND v_recipient <> NEW.author_id AND v_recipient <> v_thread.author_id THEN
      INSERT INTO public.forum_notifications(recipient_user_id, actor_user_id, type, title, message, thread_id, reply_id)
      VALUES (v_recipient, NEW.author_id, 'forum_mention', 'You were mentioned in a discussion',
        coalesce(v_author, 'A player') || ' mentioned you in “' || left(v_thread.title, 90) || '”.', NEW.thread_id, NEW.id);
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION pegasus_forum_private.notify_forum_reply() FROM PUBLIC;
CREATE TRIGGER forum_reply_notifications
  AFTER INSERT ON public.forum_replies
  FOR EACH ROW EXECUTE FUNCTION pegasus_forum_private.notify_forum_reply();

CREATE OR REPLACE FUNCTION pegasus_forum_private.notify_forum_thread_mentions()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_author text;
  v_mention text;
  v_recipient uuid;
BEGIN
  SELECT username INTO v_author FROM public.forum_profiles WHERE id = NEW.author_id;
  FOR v_mention IN
    SELECT DISTINCT lower(m[1]) FROM regexp_matches(NEW.body, '@([A-Za-z0-9_]{3,16})', 'g') AS m
  LOOP
    SELECT id INTO v_recipient FROM public.forum_profiles WHERE lower(username) = v_mention LIMIT 1;
    IF v_recipient IS NOT NULL AND v_recipient <> NEW.author_id THEN
      INSERT INTO public.forum_notifications(recipient_user_id, actor_user_id, type, title, message, thread_id)
      VALUES (v_recipient, NEW.author_id, 'forum_mention', 'You were mentioned in a discussion',
        coalesce(v_author, 'A player') || ' mentioned you in “' || left(NEW.title, 90) || '”.', NEW.id);
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION pegasus_forum_private.notify_forum_thread_mentions() FROM PUBLIC;
CREATE TRIGGER forum_thread_mention_notifications
  AFTER INSERT ON public.forum_threads
  FOR EACH ROW EXECUTE FUNCTION pegasus_forum_private.notify_forum_thread_mentions();

CREATE OR REPLACE FUNCTION public.get_my_forum_permissions()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth, pegasus_forum_private, pg_temp
AS $$
  SELECT jsonb_build_object(
    'moderator', pegasus_forum_private.is_forum_moderator(),
    'administrator', pegasus_forum_private.is_forum_administrator()
  );
$$;

CREATE OR REPLACE FUNCTION public.edit_forum_thread(p_thread_id uuid, p_title text, p_body text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pegasus_forum_private, pg_temp
AS $$
DECLARE v_author uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to edit a discussion.'; END IF;
  IF char_length(trim(coalesce(p_title,''))) NOT BETWEEN 5 AND 120 THEN RAISE EXCEPTION 'Title must contain 5–120 characters.'; END IF;
  IF char_length(trim(coalesce(p_body,''))) NOT BETWEEN 10 AND 12000 THEN RAISE EXCEPTION 'Discussion must contain 10–12,000 characters.'; END IF;
  SELECT author_id INTO v_author FROM public.forum_threads WHERE id = p_thread_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Discussion not found.'; END IF;
  IF v_author <> auth.uid() AND NOT pegasus_forum_private.is_forum_moderator() THEN RAISE EXCEPTION 'You cannot edit this discussion.'; END IF;
  UPDATE public.forum_threads SET title = trim(p_title), body = trim(p_body), updated_at = now() WHERE id = p_thread_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.edit_forum_reply(p_reply_id uuid, p_body text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pegasus_forum_private, pg_temp
AS $$
DECLARE v_author uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to edit a reply.'; END IF;
  IF char_length(trim(coalesce(p_body,''))) NOT BETWEEN 1 AND 5000 THEN RAISE EXCEPTION 'Reply must contain 1–5,000 characters.'; END IF;
  SELECT author_id INTO v_author FROM public.forum_replies WHERE id = p_reply_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reply not found.'; END IF;
  IF v_author <> auth.uid() AND NOT pegasus_forum_private.is_forum_moderator() THEN RAISE EXCEPTION 'You cannot edit this reply.'; END IF;
  UPDATE public.forum_replies SET body = trim(p_body), updated_at = now() WHERE id = p_reply_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.moderate_forum_thread(p_thread_id uuid, p_action text, p_enabled boolean DEFAULT true, p_reason text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pegasus_forum_private, pg_temp
AS $$
DECLARE v_row public.forum_threads%ROWTYPE;
  v_log_action text;
BEGIN
  IF NOT pegasus_forum_private.is_forum_moderator() THEN RAISE EXCEPTION 'Moderator permission required.'; END IF;
  IF p_action IS NULL OR p_action NOT IN ('pin','lock','official') THEN RAISE EXCEPTION 'Unsupported moderation action.'; END IF;
  IF p_action = 'official' AND NOT pegasus_forum_private.is_forum_administrator() THEN RAISE EXCEPTION 'Only administrators and network leadership can mark official posts.'; END IF;
  SELECT * INTO v_row FROM public.forum_threads WHERE id = p_thread_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Discussion not found.'; END IF;
  IF p_action = 'pin' THEN UPDATE public.forum_threads SET is_pinned = p_enabled WHERE id = p_thread_id;
  ELSIF p_action = 'lock' THEN UPDATE public.forum_threads SET is_locked = p_enabled WHERE id = p_thread_id;
  ELSE UPDATE public.forum_threads SET is_official = p_enabled WHERE id = p_thread_id;
  END IF;
  v_log_action := CASE p_action WHEN 'pin' THEN CASE WHEN p_enabled THEN 'pin' ELSE 'unpin' END
    WHEN 'lock' THEN CASE WHEN p_enabled THEN 'lock' ELSE 'unlock' END
    ELSE CASE WHEN p_enabled THEN 'mark_official' ELSE 'unmark_official' END END;
  INSERT INTO public.forum_moderation_actions(moderator_id, thread_id, action, reason)
  VALUES (auth.uid(), p_thread_id, v_log_action, nullif(trim(p_reason),''));
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_forum_thread(p_thread_id uuid, p_reason text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pegasus_forum_private, pg_temp
AS $$
DECLARE v_author uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to delete a discussion.'; END IF;
  SELECT author_id INTO v_author FROM public.forum_threads WHERE id = p_thread_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Discussion not found.'; END IF;
  IF v_author <> auth.uid() AND NOT pegasus_forum_private.is_forum_moderator() THEN RAISE EXCEPTION 'You cannot delete this discussion.'; END IF;
  IF v_author <> auth.uid() THEN
    INSERT INTO public.forum_moderation_actions(moderator_id, thread_id, action, reason)
    VALUES (auth.uid(), p_thread_id, 'delete_thread', nullif(trim(p_reason),''));
  END IF;
  DELETE FROM public.forum_threads WHERE id = p_thread_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_forum_reply(p_reply_id uuid, p_reason text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth, pegasus_forum_private, pg_temp
AS $$
DECLARE v_author uuid;
  v_thread_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to delete a reply.'; END IF;
  SELECT author_id, thread_id INTO v_author, v_thread_id FROM public.forum_replies WHERE id = p_reply_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Reply not found.'; END IF;
  IF v_author <> auth.uid() AND NOT pegasus_forum_private.is_forum_moderator() THEN RAISE EXCEPTION 'You cannot delete this reply.'; END IF;
  IF v_author <> auth.uid() THEN
    INSERT INTO public.forum_moderation_actions(moderator_id, thread_id, reply_id, action, reason)
    VALUES (auth.uid(), v_thread_id, p_reply_id, 'delete_reply', nullif(trim(p_reason),''));
  END IF;
  DELETE FROM public.forum_replies WHERE id = p_reply_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_forum_notification_read(p_notification_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  UPDATE public.forum_notifications SET is_read = true
  WHERE id = p_notification_id AND recipient_user_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.mark_all_forum_notifications_read()
RETURNS void LANGUAGE sql SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  UPDATE public.forum_notifications SET is_read = true
  WHERE recipient_user_id = auth.uid() AND is_read = false;
$$;

-- Only the RPCs may change thread/reply text or moderation flags. This blocks clients
-- from bypassing the safe edit/moderation operations with direct table updates.
REVOKE UPDATE, DELETE ON public.forum_threads, public.forum_replies FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_my_forum_permissions() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.edit_forum_thread(uuid,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.edit_forum_reply(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.moderate_forum_thread(uuid,text,boolean,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_forum_thread(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_forum_reply(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_forum_notification_read(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_all_forum_notifications_read() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_forum_permissions() TO authenticated;
GRANT EXECUTE ON FUNCTION public.edit_forum_thread(uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.edit_forum_reply(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.moderate_forum_thread(uuid,text,boolean,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_forum_thread(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_forum_reply(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_forum_notification_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_all_forum_notifications_read() TO authenticated;

-- Seed only the categories explicitly requested for the PegasusPvP forum.
INSERT INTO public.forum_categories(group_name, slug, name, description, display_order) VALUES
('ANNOUNCEMENTS','network-news','Network News','News and notices from the network.',10),
('ANNOUNCEMENTS','development-updates','Development Updates','Progress notes and development information.',20),
('ANNOUNCEMENTS','official-announcements','Official Announcements','Announcements published by authorized network staff.',30),
('COMMUNITY','general-discussion','General Discussion','Talk with the PegasusPvP community.',40),
('COMMUNITY','introductions','Introductions','Introduce yourself to the community.',50),
('COMMUNITY','questions-answers','Questions & Answers','Ask questions and share helpful answers.',60),
('COMMUNITY','suggestions','Suggestions','Share constructive ideas for the network.',70),
('GAMEPLAY','kitpvp','KitPvP','Discuss the PegasusPvP game experience.',80),
('GAMEPLAY','strategies-guides','Strategies & Guides','Share tips, tactics, and guides.',90),
('GAMEPLAY','player-highlights','Player Highlights','Share notable gameplay moments.',100),
('GAMEPLAY','tournaments','Tournaments','Discuss events and competitive play.',110),
('SUPPORT','bug-reports','Bug Reports','Report reproducible issues with the site or server.',120),
('SUPPORT','player-reports','Player Reports','Use this category for community report guidance; private cases should use official support channels.',130),
('SUPPORT','technical-support','Technical Support','Ask for help with account and connection issues.',140);

COMMENT ON TABLE public.forum_profiles IS 'Public forum display names linked to existing Supabase Auth users.';
COMMENT ON TABLE public.forum_notifications IS 'Private user notifications for forum replies and username mentions.';
COMMENT ON TABLE public.forum_moderation_actions IS 'Private audit history for forum moderation actions.';
