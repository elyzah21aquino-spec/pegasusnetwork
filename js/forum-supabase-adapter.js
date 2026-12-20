/*
 * PegasusPvP forum and forum-notification adapter.
 * Uses the already-initialized Supabase project exposed by the site's bootstrap.
 * This file never initializes a second client and contains no project credentials.
 */
(() => {
  'use strict';

  const client = () => window.PEGASUS_SUPABASE_CLIENT || null;
  const getClient = () => {
    const db = client();
    if (!db) throw new Error('The existing Supabase client is not connected.');
    return db;
  };
  const unwrap = async (query) => {
    const result = await query;
    if (result?.error) throw result.error;
    return result?.data ?? null;
  };
  const currentUser = async () => {
    const db = getClient();
    const { data, error } = await db.auth.getUser();
    if (error) throw error;
    return data?.user || null;
  };
  const safeUsername = (value) => {
    const name = String(value || '').trim();
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) {
      throw new Error('Choose a public username between 3 and 16 letters, numbers, or underscores.');
    }
    return name;
  };
  const cleanSearch = (value) => String(value || '').trim().slice(0, 80).replace(/[,%()]/g, ' ');
  const formatThread = (row) => ({
    ...row,
    author: row.forum_profiles || null,
    category: row.forum_categories || null
  });

  const api = {
    isConfigured() { return !!client(); },
    async getCurrentUser() { return currentUser(); },
    async getMyProfile() {
      const user = await currentUser();
      if (!user) return null;
      return unwrap(getClient().from('forum_profiles').select('id,username,avatar_url').eq('id', user.id).maybeSingle());
    },
    async saveMyProfile(username) {
      const user = await currentUser();
      if (!user) throw new Error('Sign in to set up your forum profile.');
      const name = safeUsername(username);
      const row = await unwrap(getClient().from('forum_profiles')
        .upsert({ id: user.id, username: name }, { onConflict: 'id' })
        .select('id,username,avatar_url').single());
      return row;
    },
    async getMyForumPermissions() {
      const user = await currentUser();
      if (!user) return { moderator: false, administrator: false };
      return unwrap(getClient().rpc('get_my_forum_permissions'));
    },
    async listCategories() {
      return unwrap(getClient().from('forum_categories')
        .select('id,group_name,slug,name,description,display_order')
        .eq('is_active', true).order('display_order', { ascending: true }));
    },
    async listMyActivity() {
      const user = await currentUser();
      if (!user) return { threads: [], replies: [] };
      const db = getClient();
      const [threads, replies] = await Promise.all([
        unwrap(db.from('forum_threads')
          .select('id,title,created_at,updated_at,last_activity_at,forum_categories(name)')
          .eq('author_id', user.id).order('updated_at', { ascending: false }).limit(8)),
        unwrap(db.from('forum_replies')
          .select('id,thread_id,body,created_at,forum_threads!forum_replies_thread_id_fkey(id,title)')
          .eq('author_id', user.id).order('created_at', { ascending: false }).limit(8))
      ]);
      return {
        threads: (threads || []).map(row => ({ ...row, category: row.forum_categories || null })),
        replies: (replies || []).map(row => ({ ...row, thread: row.forum_threads || null }))
      };
    },
    async listThreads({ search = '', categoryId = '', sort = 'newest', offset = 0, limit = 12 } = {}) {
      const db = getClient();
      const safeOffset = Math.max(0, Number(offset) || 0);
      const safeLimit = Math.min(30, Math.max(1, Number(limit) || 12));
      let query = db.from('forum_threads').select(
        'id,category_id,author_id,title,body,is_pinned,is_locked,is_official,reply_count,reaction_count,created_at,updated_at,last_activity_at,forum_categories(name,slug,group_name),forum_profiles!forum_threads_author_id_fkey(username,avatar_url)',
        { count: 'exact' }
      );
      if (categoryId) query = query.eq('category_id', categoryId);
      const q = cleanSearch(search);
      if (q) query = query.or(`title.ilike.%${q}%,body.ilike.%${q}%`);
      query = query.order('is_pinned', { ascending: false });
      if (sort === 'oldest') query = query.order('created_at', { ascending: true });
      else if (sort === 'active') query = query.order('reply_count', { ascending: false }).order('last_activity_at', { ascending: false });
      else query = query.order('created_at', { ascending: false });
      const result = await query.range(safeOffset, safeOffset + safeLimit - 1);
      if (result.error) throw result.error;
      return {
        items: (result.data || []).map(formatThread),
        total: result.count ?? (result.data || []).length,
        hasMore: safeOffset + (result.data || []).length < (result.count ?? 0)
      };
    },
    async getThread(threadId) {
      const db = getClient();
      const thread = await unwrap(db.from('forum_threads').select(
        'id,category_id,author_id,title,body,is_pinned,is_locked,is_official,reply_count,reaction_count,created_at,updated_at,last_activity_at,forum_categories(name,slug,group_name),forum_profiles!forum_threads_author_id_fkey(username,avatar_url)'
      ).eq('id', threadId).maybeSingle());
      if (!thread) return null;
      const replies = await unwrap(db.from('forum_replies').select(
        'id,thread_id,author_id,body,created_at,updated_at,forum_profiles!forum_replies_author_id_fkey(username,avatar_url)'
      ).eq('thread_id', threadId).order('created_at', { ascending: true }));
      const user = await currentUser();
      let myThreadReaction = false;
      let myReplyReactions = new Set();
      let replyReactionCounts = new Map();
      if ((replies || []).length) {
        const allReplyReactions = await unwrap(db.from('forum_reply_reactions').select('reply_id').in('reply_id', replies.map(r => r.id)));
        (allReplyReactions || []).forEach(row => replyReactionCounts.set(row.reply_id, (replyReactionCounts.get(row.reply_id) || 0) + 1));
      }
      if (user) {
        const [threadReaction, replyReactions] = await Promise.all([
          unwrap(db.from('forum_thread_reactions').select('thread_id').eq('thread_id', threadId).eq('user_id', user.id).maybeSingle()),
          (replies || []).length
            ? unwrap(db.from('forum_reply_reactions').select('reply_id').in('reply_id', replies.map(r => r.id)).eq('user_id', user.id))
            : Promise.resolve([])
        ]);
        myThreadReaction = !!threadReaction;
        myReplyReactions = new Set((replyReactions || []).map(r => r.reply_id));
      }
      return {
        thread: { ...formatThread(thread), myReaction: myThreadReaction },
        replies: (replies || []).map(r => ({ ...r, author: r.forum_profiles || null, myReaction: myReplyReactions.has(r.id), reaction_count: replyReactionCounts.get(r.id) || 0 }))
      };
    },
    async createThread({ categoryId, title, body }) {
      const user = await currentUser();
      if (!user) throw new Error('Sign in to start a discussion.');
      const profile = await this.getMyProfile();
      if (!profile?.username) throw new Error('Set up your public forum username before posting.');
      const row = await unwrap(getClient().from('forum_threads').insert({
        category_id: categoryId, author_id: user.id, title: String(title).trim(), body: String(body).trim()
      }).select('id').single());
      return row;
    },
    async createReply({ threadId, body }) {
      const user = await currentUser();
      if (!user) throw new Error('Sign in to reply.');
      const profile = await this.getMyProfile();
      if (!profile?.username) throw new Error('Set up your public forum username before replying.');
      return unwrap(getClient().from('forum_replies').insert({
        thread_id: threadId, author_id: user.id, body: String(body).trim()
      }).select('id').single());
    },
    async editThread({ threadId, title, body }) {
      return unwrap(getClient().rpc('edit_forum_thread', {
        p_thread_id: threadId, p_title: String(title).trim(), p_body: String(body).trim()
      }));
    },
    async editReply({ replyId, body }) {
      return unwrap(getClient().rpc('edit_forum_reply', {
        p_reply_id: replyId, p_body: String(body).trim()
      }));
    },
    async deleteThread(threadId, reason = '') {
      return unwrap(getClient().rpc('delete_forum_thread', { p_thread_id: threadId, p_reason: reason || null }));
    },
    async deleteReply(replyId, reason = '') {
      return unwrap(getClient().rpc('delete_forum_reply', { p_reply_id: replyId, p_reason: reason || null }));
    },
    async moderateThread({ threadId, action, enabled, reason = '' }) {
      return unwrap(getClient().rpc('moderate_forum_thread', {
        p_thread_id: threadId, p_action: action, p_enabled: !!enabled, p_reason: reason || null
      }));
    },
    async toggleThreadReaction(threadId) {
      const user = await currentUser();
      if (!user) throw new Error('Sign in to react to discussions.');
      const db = getClient();
      const existing = await unwrap(db.from('forum_thread_reactions').select('thread_id').eq('thread_id', threadId).eq('user_id', user.id).maybeSingle());
      if (existing) {
        await unwrap(db.from('forum_thread_reactions').delete().eq('thread_id', threadId).eq('user_id', user.id));
        return false;
      }
      await unwrap(db.from('forum_thread_reactions').insert({ thread_id: threadId, user_id: user.id, reaction: 'like' }));
      return true;
    },
    async toggleReplyReaction(replyId) {
      const user = await currentUser();
      if (!user) throw new Error('Sign in to react to replies.');
      const db = getClient();
      const existing = await unwrap(db.from('forum_reply_reactions').select('reply_id').eq('reply_id', replyId).eq('user_id', user.id).maybeSingle());
      if (existing) {
        await unwrap(db.from('forum_reply_reactions').delete().eq('reply_id', replyId).eq('user_id', user.id));
        return false;
      }
      await unwrap(db.from('forum_reply_reactions').insert({ reply_id: replyId, user_id: user.id, reaction: 'like' }));
      return true;
    },
    async getMyNotifications() {
      const user = await currentUser();
      if (!user) return [];
      const rows = await unwrap(getClient().from('forum_notifications')
        .select('id,type,title,message,thread_id,reply_id,is_read,created_at')
        .eq('recipient_user_id', user.id).order('created_at', { ascending: false }).limit(50));
      return (rows || []).map(row => ({
        id: row.id, source: 'forum', type: row.type, title: row.title, message: row.message,
        threadId: row.thread_id, replyId: row.reply_id, read: row.is_read,
        createdAt: row.created_at
      }));
    },
    async markNotificationRead(notificationId) {
      const user = await currentUser();
      if (!user) throw new Error('Sign in to update notifications.');
      return unwrap(getClient().rpc('mark_forum_notification_read', { p_notification_id: notificationId }));
    },
    async markAllNotificationsRead() {
      return unwrap(getClient().rpc('mark_all_forum_notifications_read'));
    }
  };

  window.PEGASUS_FORUM = api;
})();
