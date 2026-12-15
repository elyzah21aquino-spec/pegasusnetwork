/*
 * Thin adapter for the existing Supabase project.
 * Do not create a new client here. The site's existing bootstrap must expose
 * its authenticated client as window.PEGASUS_SUPABASE_CLIENT before this file runs.
 */
(() => {
  'use strict';

  const client = () => window.PEGASUS_SUPABASE_CLIENT || null;
  if (!client()) {
    console.info('[PegasusPvP] Staff adapter not activated: the existing Supabase client has not been exposed as window.PEGASUS_SUPABASE_CLIENT.');
    return;
  }

  async function unwrap(query) {
    const result = await query;
    if (result && result.error) throw result.error;
    return result ? result.data : null;
  }

  async function requireUserId() {
    const db = client();
    if (!db || !db.auth || typeof db.auth.getUser !== 'function') throw new Error('Supabase Auth is unavailable.');
    const result = await db.auth.getUser();
    if (result.error) throw result.error;
    if (!result.data || !result.data.user) throw new Error('Authentication required.');
    return result.data.user.id;
  }

  const api = {
    async getPublicRoster() {
      return unwrap(client().from('staff_members')
        .select('id,minecraft_username,role,custom_title,bio,display_order,is_active')
        .eq('is_active', true)
        .order('display_order', { ascending: true }));
    },

    async submitApplication(payload) {
      const userId = await requireUserId();
      const row = {
        user_id: userId,
        minecraft_username: payload.minecraft_username,
        discord_username: payload.discord_username,
        position: payload.position,
        age_range: payload.age_range,
        time_zone: payload.time_zone,
        weekly_availability: payload.weekly_availability,
        has_microphone: payload.has_microphone,
        can_capture_proof: payload.can_capture_proof,
        has_punishment_history: payload.has_punishment_history,
        punishment_history: payload.has_punishment_history ? payload.punishment_history : '',
        answers: payload.answers,
        confirmation: true
      };
      return unwrap(client().from('staff_applications')
        .insert(row)
        .select('id,position,status,created_at')
        .single());
    },

    async listMyApplications() {
      const userId = await requireUserId();
      return unwrap(client().from('staff_applications')
        .select('id,position,status,staff_response,created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }));
    },

    async getMyPermissions() {
      await requireUserId();
      return unwrap(client().rpc('get_my_staff_permissions'));
    },

    async listApplications(filters = {}) {
      await requireUserId();
      let query = client().from('staff_applications').select('*').order('created_at', { ascending: false }).limit(250);
      if (filters.position) query = query.eq('position', filters.position);
      if (filters.status) query = query.eq('status', filters.status);
      const search = String(filters.search || '').trim().replace(/[^A-Za-z0-9_@.\- ]/g, '').slice(0, 60);
      if (search) query = query.or('minecraft_username.ilike.%' + search + '%,discord_username.ilike.%' + search + '%');
      return unwrap(query);
    },

    async reviewApplication({ applicationId, status, staffResponse }) {
      await requireUserId();
      return unwrap(client().rpc('review_staff_application', {
        p_application_id: applicationId,
        p_status: status,
        p_staff_response: staffResponse || null
      }));
    },

    async listApplicationNotes(applicationId) {
      await requireUserId();
      return unwrap(client().from('staff_application_notes')
        .select('id,note,created_at')
        .eq('application_id', applicationId)
        .order('created_at', { ascending: false }));
    },

    async addApplicationNote({ applicationId, note }) {
      await requireUserId();
      return unwrap(client().rpc('add_staff_application_note', {
        p_application_id: applicationId,
        p_note: note
      }));
    },

    async getApplicationHistory(applicationId) {
      await requireUserId();
      return unwrap(client().rpc('get_staff_application_history', { p_application_id: applicationId }));
    },

    async listStaffAccounts() {
      await requireUserId();
      return unwrap(client().rpc('get_staff_accounts'));
    },

    async saveStaffMember(payload) {
      await requireUserId();
      return unwrap(client().rpc('manage_staff_member', {
        p_id: payload.id || null,
        p_minecraft_username: payload.minecraft_username,
        p_role: payload.role,
        p_custom_title: payload.custom_title || null,
        p_bio: payload.bio || null,
        p_auth_user_id: payload.auth_user_id || null
      }));
    },

    async removeStaffMember(id) {
      await requireUserId();
      return unwrap(client().rpc('remove_staff_member', { p_id: id }));
    },

    async getMyStaffApplicationNotifications() {
      await requireUserId();
      return unwrap(client().rpc('get_my_staff_application_notifications'));
    },

    // Unified account feed: includes application decisions and staff broadcasts.
    // Migration 003 adds these RPCs without changing the original application feed.
    async getMyStaffNotifications() {
      await requireUserId();
      try { return await unwrap(client().rpc('get_my_staff_notifications')); }
      catch (error) {
        // Backward compatibility while migration 003 is pending: keep application alerts visible.
        if (error?.code === 'PGRST202' || /get_my_staff_notifications.*not found|could not find the function/i.test(error?.message || '')) {
          return unwrap(client().rpc('get_my_staff_application_notifications'));
        }
        throw error;
      }
    },

    async markStaffApplicationNotificationRead(notificationId) {
      await requireUserId();
      return unwrap(client().rpc('mark_staff_application_notification_read', { p_notification_id: notificationId }));
    },

    async markStaffNotificationRead(notificationId) {
      await requireUserId();
      try { return await unwrap(client().rpc('mark_staff_notification_read', { p_notification_id: notificationId })); }
      catch (error) {
        if (error?.code === 'PGRST202' || /mark_staff_notification_read.*not found|could not find the function/i.test(error?.message || '')) {
          return unwrap(client().rpc('mark_staff_application_notification_read', { p_notification_id: notificationId }));
        }
        throw error;
      }
    },

    async markAllStaffNotificationsRead() {
      await requireUserId();
      try { return await unwrap(client().rpc('mark_all_staff_notifications_read')); }
      catch (error) {
        if (error?.code !== 'PGRST202' && !/mark_all_staff_notifications_read.*not found|could not find the function/i.test(error?.message || '')) throw error;
        const rows = await unwrap(client().rpc('get_my_staff_application_notifications')) || [];
        for (const row of rows) {
          if (!(row.read ?? row.is_read)) await unwrap(client().rpc('mark_staff_application_notification_read', { p_notification_id: row.id }));
        }
      }
    },

    async createStaffAnnouncement({ title, message }) {
      await requireUserId();
      return unwrap(client().rpc('create_staff_announcement', {
        p_title: String(title || '').trim(),
        p_message: String(message || '').trim()
      }));
    }
  };

  window.PEGASUS_STAFF = api;
  window.dispatchEvent(new CustomEvent('pegasus:staff-service-ready'));
})();
