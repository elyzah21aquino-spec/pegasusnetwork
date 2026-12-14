/*
 * Private support ticket adapter for the site's existing Supabase client.
 * This module never creates a client or handles privileged credentials.
 * Apply supabase/004_support_tickets.sql after 001_staff_system.sql.
 */
(() => {
  'use strict';
  const client = () => window.PEGASUS_SUPABASE_CLIENT || null;
  if (!client()) {
    console.info('[PegasusPvP] Support adapter not activated: expose the existing Supabase client as window.PEGASUS_SUPABASE_CLIENT first.');
    return;
  }
  async function unwrap(query) {
    const result = await query;
    if (result?.error) throw result.error;
    return result?.data ?? null;
  }
  async function requireUser() {
    const db = client();
    if (!db?.auth?.getUser) throw new Error('The existing Supabase Auth client is unavailable.');
    const result = await db.auth.getUser();
    if (result.error) throw result.error;
    if (!result.data?.user) throw new Error('Sign in to use private support requests.');
    return result.data.user;
  }
  window.PEGASUS_SUPPORT = {
    isConfigured() { return !!client()?.auth?.getUser; },
    async createTicket({ type, subject, details }) {
      const user = await requireUser();
      return unwrap(client().from('support_tickets').insert({
        user_id: user.id,
        issue_type: String(type || '').trim(),
        subject: String(subject || '').trim(),
        details: String(details || '').trim()
      }).select('id,issue_type,subject,details,status,created_at').single());
    },
    async listMyTickets() {
      const user = await requireUser();
      return unwrap(client().from('support_tickets')
        .select('id,issue_type,subject,details,status,staff_response,created_at,updated_at,last_activity_at')
        .eq('user_id', user.id).order('last_activity_at', { ascending: false }).limit(100));
    },
    async getMyPermissions() {
      await requireUser();
      return unwrap(client().rpc('get_my_support_permissions'));
    },
    async listQueue(status = null) {
      await requireUser();
      return unwrap(client().rpc('list_support_queue', { p_status: status || null }));
    },
    async updateTicket({ id, status, response }) {
      await requireUser();
      return unwrap(client().rpc('update_support_ticket', {
        p_ticket_id: id,
        p_status: status,
        p_staff_response: String(response || '').trim() || null
      }));
    },
    async getMyNotifications() {
      await requireUser();
      return unwrap(client().rpc('get_my_support_notifications'));
    },
    async markNotificationRead(id) {
      await requireUser();
      return unwrap(client().rpc('mark_support_notification_read', { p_notification_id: id }));
    },
    async markAllNotificationsRead() {
      await requireUser();
      return unwrap(client().rpc('mark_all_support_notifications_read'));
    }
  };
  window.dispatchEvent(new CustomEvent('pegasus:support-service-ready'));
})();
