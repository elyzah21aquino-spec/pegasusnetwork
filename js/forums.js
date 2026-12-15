(() => {
  'use strict';
  const API = () => window.PEGASUS_FORUM;
  const $ = (id) => document.getElementById(id);
  const els = {
    categories: $('forumCategories'), categorySelect: $('forumComposeCategory'), list: $('forumThreadList'),
    listStatus: $('forumListStatus'), searchForm: $('forumSearchForm'), search: $('forumSearchInput'),
    sort: $('forumSort'), create: $('forumCreateButton'), dialog: $('forumComposeDialog'),
    closeDialog: $('forumCloseCompose'), form: $('forumComposeForm'), title: $('forumComposeTitle'),
    body: $('forumComposeBody'), message: $('forumComposeMessage'), loadMore: $('forumLoadMore'),
    detail: $('forumThreadDetail'), profileBox: $('forumProfileSetup'), profileForm: $('forumProfileForm'),
    profileMessage: $('forumProfileMessage'), back: $('forumBackToList'), listWrap: $('forumListWrap'),
    searchStatus: $('pageSearchStatus')
  };
  if (!els.list || !els.form) return;

  let categories = [];
  let activeCategory = '';
  let offset = 0;
  let hasMore = false;
  let signedInUser = null;
  let profile = null;
  let permissions = { moderator: false, administrator: false };
  let currentThread = null;
  let composeMode = 'create';
  const PAGE_SIZE = 12;
  const notificationList = $('forumNotificationList');
  const notificationStatus = $('forumNotificationsStatus');
  const notificationMarkAll = $('forumNotificationsMarkAll');
  const notificationUnread = $('forumNotificationUnreadCount');
  let notificationRows = [];

  const node = (tag, className, content) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (content !== undefined && content !== null) el.textContent = String(content);
    return el;
  };
  const toast = (message) => {
    const el = $('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => el.classList.remove('show'), 2600);
  };
  const dateLabel = (value) => {
    if (!value) return 'Date unavailable';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Date unavailable';
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
  };
  const relativeTime = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
    if (seconds < 60) return 'just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
    return dateLabel(value);
  };
  const initials = (name) => String(name || 'P').trim().charAt(0).toUpperCase() || 'P';
  const profileLink = username => {
    const name = String(username || '');
    if (!/^[A-Za-z0-9_]{1,16}$/.test(name)) return node('strong', '', name || 'Community member');
    const link = node('a', 'forum-profile-link', name);
    link.href = `player.html?username=${encodeURIComponent(name)}`;
    return link;
  };
  const status = (message, kind = 'info') => {
    els.listStatus.textContent = message;
    els.listStatus.className = kind === 'error' ? 'forum-alert' : 'forum-results-meta';
  };
  const clearList = () => { els.list.replaceChildren(); };
  const notificationDate = value => {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime()) ? date.toLocaleString() : 'Date unavailable';
  };
  function renderForumNotifications() {
    if (!notificationList) return;
    notificationList.replaceChildren();
    if (!notificationRows.length) {
      notificationList.append(node('p', 'pg-muted', 'No private notifications are available yet.'));
    }
    notificationRows.forEach(item => {
      const read = !!(item.read ?? item.is_read);
      const card = node('article', 'forum-notification-item' + (read ? '' : ' is-unread'));
      const copy = node('div', 'forum-notification-copy');
      copy.append(node('strong', '', item.title || 'Account notification'));
      copy.append(node('span', '', item.message || item.body || 'There is an update to your account.'));
      copy.append(node('time', '', notificationDate(item.createdAt || item.created_at || item.timestamp)));
      card.append(copy);
      if (!read) {
        const button = node('button', 'pg-btn secondary', 'Mark as read');
        button.type = 'button';
        button.addEventListener('click', async () => {
          button.disabled = true;
          try {
            const source = item.source;
            if (source === 'forum') await API().markNotificationRead(item.id);
            else if (source === 'staff') await window.PEGASUS_STAFF.markStaffNotificationRead(item.id);
            else if (source === 'support') await window.PEGASUS_SUPPORT.markNotificationRead(item.id);
            else if (window.PEGASUS_SOCIAL?.markNotificationRead) await window.PEGASUS_SOCIAL.markNotificationRead(item.id);
            else throw new Error('This notification service is not connected.');
            item.read = true; renderForumNotifications();
          } catch (error) { button.disabled = false; toast(error.message || 'Notification could not be marked as read.'); }
        });
        card.append(button);
      } else card.append(node('span', 'pg-badge', 'Read'));
      notificationList.append(card);
    });
    const unread = notificationRows.filter(item => !(item.read ?? item.is_read)).length;
    if (notificationUnread) { notificationUnread.hidden = unread === 0; notificationUnread.textContent = `${unread} unread`; }
    if (notificationMarkAll) notificationMarkAll.disabled = unread === 0;
    if (notificationStatus) notificationStatus.textContent = `${notificationRows.length} notification${notificationRows.length === 1 ? '' : 's'} · ${unread} unread`;
  }
  async function refreshForumNotifications() {
    if (!notificationList) return;
    notificationRows = [];
    if (!signedInUser) {
      notificationList.replaceChildren();
      if (notificationStatus) notificationStatus.textContent = 'Sign in to view your private notifications.';
      if (notificationUnread) notificationUnread.hidden = true;
      if (notificationMarkAll) notificationMarkAll.disabled = true;
      return;
    }
    if (notificationStatus) notificationStatus.textContent = 'Loading private notifications…';
    const sources = [
      ['forum', window.PEGASUS_FORUM, 'getMyNotifications'],
      ['staff', window.PEGASUS_STAFF, 'getMyStaffNotifications'],
      ['support', window.PEGASUS_SUPPORT, 'getMyNotifications'],
      ['social', window.PEGASUS_SOCIAL, 'getNotifications']
    ];
    await Promise.all(sources.map(async ([name, api, method]) => {
      if (typeof api?.[method] !== 'function') return;
      try {
        const rows = await api[method]();
        (Array.isArray(rows) ? rows : Array.isArray(rows?.data) ? rows.data : []).forEach(item => notificationRows.push({ ...item, source: name }));
      } catch (error) { console.warn(`[PegasusPvP] ${name} notifications could not be loaded.`, error); }
    }));
    notificationRows.sort((a,b) => new Date(b.createdAt || b.created_at || b.timestamp || 0) - new Date(a.createdAt || a.created_at || a.timestamp || 0));
    renderForumNotifications();
    if (!notificationRows.length && notificationStatus) notificationStatus.textContent = 'No private notifications are available. Connected account services will add updates here.';
  }
  notificationMarkAll?.addEventListener('click', async () => {
    notificationMarkAll.disabled = true;
    const groups = ['forum','staff','support','social'];
    try {
      for (const name of groups) {
        const rows = notificationRows.filter(item => item.source === name && !(item.read ?? item.is_read));
        if (!rows.length) continue;
        const api = name === 'forum' ? window.PEGASUS_FORUM : name === 'staff' ? window.PEGASUS_STAFF : name === 'support' ? window.PEGASUS_SUPPORT : window.PEGASUS_SOCIAL;
        const bulk = name === 'staff' ? api?.markAllStaffNotificationsRead : api?.markAllNotificationsRead;
        if (bulk) await bulk.call(api);
        else {
          const single = name === 'staff' ? (api?.markStaffNotificationRead || api?.markStaffApplicationNotificationRead) : api?.markNotificationRead;
          if (!single) throw new Error(`${name} notification read service is not connected.`);
          for (const item of rows) await single.call(api, item.id);
        }
        rows.forEach(item => { item.read = true; });
      }
      renderForumNotifications();
      toast('Notifications marked as read.');
    } catch (error) { toast(error.message || 'Some notifications could not be updated.'); renderForumNotifications(); }
  });
  const setListMode = (detail) => {
    els.listWrap.hidden = detail;
    els.detail.hidden = !detail;
    if (els.back) els.back.hidden = !detail;
  };
  const login = () => {
    const next = encodeURIComponent(`forums.html${window.location.search || ''}`);
    window.location.href = `login.html?redirect=${next}`;
  };

  function renderCategories() {
    if (!els.categories) return;
    els.categories.replaceChildren();
    const groups = ['ANNOUNCEMENTS', 'COMMUNITY', 'GAMEPLAY', 'SUPPORT'];
    groups.forEach(groupName => {
      const rows = categories.filter(category => category.group_name === groupName);
      const section = node('div', 'forum-group');
      section.append(node('span', 'forum-group-label', groupName));
      rows.forEach(category => {
        const button = node('button', 'forum-category-button' + (category.id === activeCategory ? ' active' : ''), category.name);
        button.type = 'button';
        button.addEventListener('click', () => {
          activeCategory = category.id;
          updateCategorySelect();
          renderCategories();
          refreshThreads(true);
          setListMode(false);
        });
        section.append(button);
      });
      els.categories.append(section);
    });
    const all = node('button', 'forum-category-button' + (!activeCategory ? ' active' : ''), 'All discussions');
    all.type = 'button';
    all.addEventListener('click', () => {
      activeCategory = '';
      updateCategorySelect();
      renderCategories();
      refreshThreads(true);
      setListMode(false);
    });
    els.categories.prepend(all);
  }

  function updateCategorySelect() {
    if (!els.categorySelect) return;
    els.categorySelect.replaceChildren();
    const blank = node('option', '', 'Choose a category');
    blank.value = '';
    blank.disabled = true;
    blank.selected = true;
    els.categorySelect.append(blank);
    categories.forEach(category => {
      const option = node('option', '', `${category.group_name} / ${category.name}`);
      option.value = category.id;
      option.selected = category.id === activeCategory;
      els.categorySelect.append(option);
    });
  }

  function renderThreadCard(thread) {
    const card = node('article', 'forum-thread-card');
    const avatar = node('div', 'forum-avatar', initials(thread.author?.username));
    if (thread.author?.avatar_url) {
      const img = node('img'); img.src = thread.author.avatar_url; img.alt = '';
      img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
      img.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:8px';
      img.addEventListener('error', () => img.remove(), { once: true });
      avatar.replaceChildren(img);
    }
    const content = node('div', 'forum-thread-content');
    const tags = node('div', 'forum-thread-tags');
    if (thread.is_official) tags.append(node('span', 'pg-badge crimson', 'Official'));
    if (thread.is_pinned) tags.append(node('span', 'pg-badge', 'Pinned'));
    if (thread.is_locked) tags.append(node('span', 'pg-badge', 'Locked'));
    if (thread.category?.name) tags.append(node('span', 'pg-badge', thread.category.name));
    const title = node('a', 'forum-thread-title', thread.title);
    title.href = `forums.html?thread=${encodeURIComponent(thread.id)}`;
    title.addEventListener('click', event => {
      event.preventDefault(); openThread(thread.id, true);
    });
    const excerpt = node('p', 'forum-thread-excerpt', thread.body || '');
    const meta = node('div', 'forum-thread-meta');
    const author = profileLink(thread.author?.username);
    meta.append(author, node('span', '', `Started ${relativeTime(thread.created_at)}`), node('span', '', `Active ${relativeTime(thread.last_activity_at)}`));
    content.append(tags, title, excerpt, meta);
    const stats = node('div', 'forum-thread-stats');
    stats.append(node('span', '', `↳ ${Number(thread.reply_count) || 0} replies`), node('span', '', `♡ ${Number(thread.reaction_count) || 0} likes`));
    card.append(avatar, content, stats);
    return card;
  }

  async function refreshThreads(reset = false) {
    const api = API();
    if (!api?.isConfigured()) {
      clearList();
      els.loadMore.hidden = true;
      status('The forum database is not connected. Public discussions will appear here after the existing Supabase client is configured and the forum migration is installed.');
      return;
    }
    if (reset) { offset = 0; clearList(); }
    status(offset ? 'Loading more discussions…' : 'Loading discussions…');
    els.loadMore.disabled = true;
    try {
      const result = await api.listThreads({
        search: els.search.value.trim(), categoryId: activeCategory,
        sort: els.sort.value, offset, limit: PAGE_SIZE
      });
      if (reset && !result.items.length) {
        status('No discussions match these filters yet. Start a new discussion and get the conversation going.');
      } else if (!result.items.length && !offset) {
        status('No discussions have been posted in this category yet.');
      } else {
        result.items.forEach(item => els.list.append(renderThreadCard(item)));
        status(`${result.total} discussion${result.total === 1 ? '' : 's'} found.`);
      }
      offset += result.items.length;
      hasMore = result.hasMore;
      els.loadMore.hidden = !hasMore;
    } catch (error) {
      clearList();
      status(error.message || 'Discussions could not be loaded. Check the forum migration and Supabase connection.', 'error');
      els.loadMore.hidden = true;
    } finally {
      els.loadMore.disabled = false;
    }
  }

  function openCompose(mode, thread = null) {
    if (!signedInUser) { login(); return; }
    if (!profile?.username) {
      els.profileBox.hidden = false;
      els.profileBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast('Set up your forum username before posting.');
      return;
    }
    composeMode = mode;
    $('forumComposeHeading').textContent = mode === 'edit' ? 'Edit discussion' : 'Start a discussion';
    $('forumComposeSubmit').textContent = mode === 'edit' ? 'Save changes' : 'Publish discussion';
    $('forumComposeThreadId').value = thread?.id || '';
    els.title.value = thread?.title || '';
    els.body.value = thread?.body || '';
    els.categorySelect.value = thread?.category_id || activeCategory || '';
    els.message.textContent = '';
    els.dialog.showModal();
  }

  function actionButton(label, onClick, variant = 'secondary') {
    const button = node('button', `pg-btn ${variant}`, label);
    button.type = 'button';
    button.addEventListener('click', onClick);
    return button;
  }

  function renderReply(reply, isAuthor, threadLocked) {
    const box = node('article', 'forum-reply');
    const head = node('div', 'forum-reply-head');
    head.append(profileLink(reply.author?.username), node('time', '', dateLabel(reply.created_at)));
    const body = node('div', 'forum-reply-body', reply.body);
    box.append(head, body);
    const actions = node('div', 'forum-actions');
    const like = actionButton(`${reply.myReaction ? '♥' : '♡'} ${reply.reaction_count || 0}`, async () => {
      try { await API().toggleReplyReaction(reply.id); await openThread(currentThread, false); }
      catch (error) { toast(error.message || 'Could not react to this reply.'); }
    }, reply.myReaction ? '' : 'secondary');
    actions.append(like);
    if (signedInUser && signedInUser.id === reply.author_id && !threadLocked) {
      actions.append(actionButton('Edit', () => startReplyEdit(box, reply), 'ghost'));
    }
    if (signedInUser && (signedInUser.id === reply.author_id || permissions.moderator)) {
      actions.append(actionButton('Delete', async () => {
        if (!window.confirm('Delete this reply?')) return;
        try { await API().deleteReply(reply.id, 'Removed through the forum interface'); await openThread(currentThread, false); }
        catch (error) { toast(error.message || 'Could not delete the reply.'); }
      }, 'ghost'));
    }
    box.append(actions);
    return box;
  }

  function startReplyEdit(box, reply) {
    const form = node('form', 'forum-reply-form');
    const textarea = node('textarea');
    textarea.rows = 4; textarea.maxLength = 5000; textarea.required = true; textarea.value = reply.body;
    textarea.className = 'forum-field-input';
    textarea.style.cssText = 'width:100%;box-sizing:border-box;padding:12px;border:1px solid rgba(255,255,255,.14);border-radius:7px;color:#fff;background:#0c0e12;';
    const actions = node('div', 'forum-actions');
    const save = node('button', 'pg-btn', 'Save reply'); save.type = 'submit';
    const cancel = node('button', 'pg-btn secondary', 'Cancel'); cancel.type = 'button'; cancel.addEventListener('click', () => openThread(currentThread, false));
    actions.append(save, cancel); form.append(textarea, actions);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      save.disabled = true;
      try { await API().editReply({ replyId: reply.id, body: textarea.value }); await openThread(currentThread, false); }
      catch (error) { toast(error.message || 'Could not save the reply.'); save.disabled = false; }
    });
    box.replaceChildren(form);
  }

  async function openThread(threadId, pushHistory = false) {
    const api = API();
    if (!api?.isConfigured()) return;
    status('Loading discussion…');
    setListMode(true);
    els.detail.replaceChildren(node('div', 'pg-empty', 'Loading discussion…'));
    try {
      const result = await api.getThread(threadId);
      if (!result) {
        els.detail.replaceChildren(node('div', 'pg-empty', 'This discussion could not be found. It may have been removed.'));
        return;
      }
      currentThread = threadId;
      const thread = result.thread;
      const root = node('section', 'pg-panel forum-detail');
      const body = node('div', 'pg-panel-body');
      const tags = node('div', 'forum-thread-tags');
      if (thread.is_official) tags.append(node('span', 'pg-badge crimson', 'Official announcement'));
      if (thread.is_pinned) tags.append(node('span', 'pg-badge', 'Pinned'));
      if (thread.is_locked) tags.append(node('span', 'pg-badge', 'Locked'));
      tags.append(node('span', 'pg-badge', thread.category?.name || 'Forum'));
      body.append(tags);
      const title = node('h1', 'forum-detail-title', thread.title);
      body.append(title);
      const meta = node('div', 'forum-thread-meta');
      meta.append(profileLink(thread.author?.username), node('span', '', dateLabel(thread.created_at)), node('span', '', thread.updated_at !== thread.created_at ? 'Edited' : ''));
      body.append(meta, node('div', 'forum-detail-body', thread.body));
      const actions = node('div', 'forum-actions');
      actions.append(actionButton(`${thread.myReaction ? '♥' : '♡'} Like · ${thread.reaction_count || 0}`, async () => {
        try { await api.toggleThreadReaction(thread.id); await openThread(thread.id, false); }
        catch (error) { toast(error.message || 'Sign in to react.'); }
      }, thread.myReaction ? '' : 'secondary'));
      if (signedInUser?.id === thread.author_id) actions.append(actionButton('Edit discussion', () => openCompose('edit', thread), 'secondary'));
      if (signedInUser && (signedInUser.id === thread.author_id || permissions.moderator)) {
        actions.append(actionButton('Delete discussion', async () => {
          if (!window.confirm('Delete this discussion and its replies?')) return;
          try { await api.deleteThread(thread.id, 'Removed through the forum interface'); window.history.pushState({}, '', 'forums.html'); setListMode(false); currentThread = null; await refreshThreads(true); }
          catch (error) { toast(error.message || 'Could not delete the discussion.'); }
        }, 'ghost'));
      }
      if (signedInUser && permissions.moderator) {
        actions.append(actionButton(thread.is_pinned ? 'Unpin' : 'Pin', async () => {
          try { await api.moderateThread({ threadId: thread.id, action: 'pin', enabled: !thread.is_pinned }); await openThread(thread.id, false); }
          catch (error) { toast(error.message || 'Moderation action failed.'); }
        }, 'secondary'));
        actions.append(actionButton(thread.is_locked ? 'Unlock' : 'Lock', async () => {
          try { await api.moderateThread({ threadId: thread.id, action: 'lock', enabled: !thread.is_locked }); await openThread(thread.id, false); }
          catch (error) { toast(error.message || 'Moderation action failed.'); }
        }, 'secondary'));
        if (permissions.administrator) actions.append(actionButton(thread.is_official ? 'Remove official' : 'Mark official', async () => {
          try { await api.moderateThread({ threadId: thread.id, action: 'official', enabled: !thread.is_official }); await openThread(thread.id, false); }
          catch (error) { toast(error.message || 'Moderation action failed.'); }
        }, 'secondary'));
      }
      body.append(actions);
      root.append(body);
      const replies = node('section', 'forum-replies');
      replies.append(node('div', 'pg-panel-head', `Replies (${result.replies.length})`));
      if (!result.replies.length) replies.append(node('div', 'pg-empty', 'No replies yet. Add the first response to this discussion.'));
      result.replies.forEach(reply => replies.append(renderReply(reply, signedInUser?.id === reply.author_id, thread.is_locked)));
      root.append(replies);
      if (thread.is_locked) {
        root.append(node('div', 'forum-alert', 'This discussion is locked. New replies are disabled by the moderation team.'));
      } else if (signedInUser) {
        const form = node('form', 'forum-reply-form pg-panel pg-panel-body');
        const label = node('label', 'pg-field', 'Write a reply');
        const textarea = node('textarea'); textarea.name = 'reply'; textarea.maxLength = 5000; textarea.required = true; textarea.rows = 5; textarea.placeholder = 'Keep it helpful and respectful.';
        label.append(textarea);
        const submit = node('button', 'pg-btn', 'Post reply'); submit.type = 'submit';
        form.append(label, submit);
        form.addEventListener('submit', async event => {
          event.preventDefault();
          submit.disabled = true;
          try { await api.createReply({ threadId: thread.id, body: textarea.value }); await openThread(thread.id, false); }
          catch (error) { toast(error.message || 'Reply could not be posted.'); submit.disabled = false; }
        });
        root.append(form);
      } else {
        const signIn = node('div', 'pg-callout', 'Sign in to join the discussion.');
        const link = node('a', 'pg-btn', 'Log in'); link.href = `login.html?redirect=${encodeURIComponent(`forums.html?thread=${thread.id}`)}`;
        signIn.append(document.createTextNode(' '), link); root.append(signIn);
      }
      els.detail.replaceChildren(root);
      if (pushHistory) window.history.pushState({}, '', `forums.html?thread=${encodeURIComponent(threadId)}`);
    } catch (error) {
      els.detail.replaceChildren(node('div', 'pg-empty', error.message || 'This discussion could not be loaded.'));
    }
  }

  async function initialize() {
    const api = API();
    if (!api?.isConfigured()) {
      status('The forum database is not connected. Public discussions cannot be loaded until the existing Supabase client is available.');
      els.create.disabled = true;
      if (notificationStatus) notificationStatus.textContent = 'The private notification feed needs the existing account connection.';
      notificationList?.replaceChildren();
      if (notificationMarkAll) notificationMarkAll.disabled = true;
      return;
    }
    try {
      [categories, signedInUser] = await Promise.all([api.listCategories(), api.getCurrentUser()]);
      renderCategories(); updateCategorySelect();
      await refreshForumNotifications();
      if (signedInUser) {
        try {
          [profile, permissions] = await Promise.all([api.getMyProfile(), api.getMyForumPermissions()]);
        } catch (error) { console.warn('[PegasusPvP] Forum account details could not be loaded.', error); }
        if (!profile?.username) els.profileBox.hidden = false;
      }
      const threadId = new URLSearchParams(window.location.search).get('thread');
      if (threadId && /^[0-9a-f-]{36}$/i.test(threadId)) await openThread(threadId, false);
      else await refreshThreads(true);
    } catch (error) {
      status(error.message || 'Forum setup is incomplete. Apply the forum migration and check the project connection.', 'error');
      els.create.disabled = true;
    }
  }

  els.searchForm.addEventListener('submit', event => { event.preventDefault(); refreshThreads(true); });
  els.sort.addEventListener('change', () => refreshThreads(true));
  els.create.addEventListener('click', () => openCompose('create'));
  els.closeDialog.addEventListener('click', () => els.dialog.close());
  els.loadMore.addEventListener('click', () => refreshThreads(false));
  els.back.addEventListener('click', () => {
    currentThread = null; window.history.pushState({}, '', 'forums.html'); setListMode(false); refreshThreads(true);
  });
  els.form.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = $('forumComposeSubmit'); submit.disabled = true;
    els.message.textContent = '';
    try {
      const payload = { categoryId: els.categorySelect.value, title: els.title.value, body: els.body.value };
      if (composeMode === 'edit') {
        await API().editThread({ threadId: $('forumComposeThreadId').value, title: payload.title, body: payload.body });
        els.dialog.close(); await openThread(currentThread, false); toast('Discussion updated.');
      } else {
        const created = await API().createThread(payload);
        els.dialog.close(); toast('Discussion published.'); await openThread(created.id, true);
      }
    } catch (error) {
      els.message.textContent = error.message || 'The discussion could not be saved.';
    } finally { submit.disabled = false; }
  });
  els.profileForm.addEventListener('submit', async event => {
    event.preventDefault();
    const button = els.profileForm.querySelector('button[type="submit"]'); button.disabled = true;
    els.profileMessage.textContent = '';
    try {
      profile = await API().saveMyProfile($('forumProfileUsername').value);
      els.profileBox.hidden = true; toast('Forum profile saved.');
      await refreshThreads(true);
    } catch (error) { els.profileMessage.textContent = error.message || 'Username could not be saved.'; }
    finally { button.disabled = false; }
  });

  window.addEventListener('popstate', () => {
    const threadId = new URLSearchParams(window.location.search).get('thread');
    if (threadId) openThread(threadId, false);
    else { currentThread = null; setListMode(false); refreshThreads(true); }
  });
  window.addEventListener('pegasus:auth-changed', async () => {
    try {
      signedInUser = await API().getCurrentUser();
      await refreshForumNotifications();
      profile = signedInUser ? await API().getMyProfile() : null;
      permissions = signedInUser ? await API().getMyForumPermissions() : { moderator: false, administrator: false };
      els.profileBox.hidden = !signedInUser || !!profile?.username;
      if (currentThread) await openThread(currentThread, false);
    } catch (_) { /* the adapter's next action reports backend errors in context */ }
  });

  window.PEGASUS_FORUM_UI = {
    search(query) { els.search.value = query; refreshThreads(true); },
    refresh() { refreshThreads(true); }
  };
  initialize();
})();
