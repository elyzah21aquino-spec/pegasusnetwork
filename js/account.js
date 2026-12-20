(() => {
  'use strict';
  const client = () => window.PEGASUS_SUPABASE_CLIENT || null;
  const form = document.getElementById('accountForm');
  if (!form) return;

  const tabs = [...document.querySelectorAll('[data-account-tab]')];
  const usernameField = document.getElementById('accountUsernameField');
  const passwordField = document.getElementById('accountPasswordField');
  const passwordInput = form.elements.password;
  const submit = document.getElementById('accountSubmit');
  const message = document.getElementById('accountMessage');
  const backendNote = document.getElementById('accountBackendNote');
  const state = document.getElementById('accountState');
  const signedIn = document.getElementById('accountSignedIn');
  const forms = document.getElementById('accountForms');
  let activeUser = null;
  const resetFragment = new URLSearchParams(location.hash.replace(/^#/, '')).get('type') === 'recovery';
  let mode = resetFragment || new URLSearchParams(location.search).get('reset') === '1' ? 'change-password' : new URLSearchParams(location.search).get('register') === '1' ? 'register' : 'login';

  const tell = (target, text, isError = false) => {
    if (!target) return;
    target.textContent = text;
    target.style.color = isError ? '#f18a95' : '#aeb7c2';
  };
  function setMode(next) {
    mode = next;
    tabs.forEach(tab => tab.classList.toggle('active', tab.dataset.accountTab === mode));
    usernameField.hidden = mode !== 'register';
    const emailField = document.getElementById('accountEmailField');
    if (emailField) emailField.hidden = mode === 'change-password';
    if (form.elements.email) form.elements.email.required = mode !== 'change-password';
    passwordField.hidden = mode === 'reset';
    passwordInput.required = mode !== 'reset';
    passwordInput.autocomplete = mode === 'register' || mode === 'change-password' ? 'new-password' : 'current-password';
    document.getElementById('accountHeading').textContent = mode === 'register' ? 'Create your account' : mode === 'reset' ? 'Reset password' : mode === 'change-password' ? 'Choose a new password' : 'Log in';
    submit.textContent = mode === 'register' ? 'Create account' : mode === 'reset' ? 'Send reset email' : mode === 'change-password' ? 'Update password' : 'Log in';
    tell(message, '');
  }
  function safeReturnTarget() {
    const target = new URLSearchParams(location.search).get('redirect') || 'index.html';
    if (!/^(index(?:\.html)?|forums(?:\.html)?|community(?:\.html)?|staff(?:\.html)?|staff-applications(?:\.html)?|staff-apply(?:\.html)?|support(?:\.html)?|punishment(?:s)?(?:\.html)?|gamemodes?(?:\.html)?|rules(?:\.html)?|store(?:\.html)?|gold-store(?:\.html)?|subscriptions(?:\.html)?|pegasus-client(?:\.html)?|discord-rules(?:\.html)?|player-report(?:\.html)?|punishment-appeal(?:\.html)?|ticket(?:\.html)?|leaderboards(?:\.html)?|player(?:\.html)?|faq(?:\.html)?|admin(?:\.html)?)(\?[A-Za-z0-9_=&%-]*)?(#[A-Za-z0-9_-]+)?$/.test(target)) return 'index.html';
    return target;
  }
  function publishUser(user) {
    if (!user) return;
    const metadata = user.user_metadata || {};
    window.PEGASUS_AUTH = {
      ...(window.PEGASUS_AUTH || {}), authenticated: true, id: user.id, user,
      username: metadata.minecraft_username || metadata.username || metadata.display_name || 'Player',
      displayName: metadata.display_name || metadata.minecraft_username || metadata.username || 'Player'
    };
    window.dispatchEvent(new CustomEvent('pegasus:auth-changed'));
  }
  function makeActivityLink(label, href, meta) {
    const link = document.createElement('a');
    link.className = 'forum-activity-item';
    link.href = href;
    const copy = document.createElement('span');
    const strong = document.createElement('strong'); strong.textContent = label;
    const small = document.createElement('small'); small.textContent = meta || '';
    copy.append(strong, small); link.append(copy);
    return link;
  }
  async function loadAccountActivity(user) {
    const appStatus = document.getElementById('accountApplicationsStatus');
    const appList = document.getElementById('accountApplicationsList');
    const forumStatus = document.getElementById('accountForumStatus');
    const forumList = document.getElementById('accountForumList');
    if (!user) return;

    appList.replaceChildren();
    const staffApi = window.PEGASUS_STAFF;
    if (staffApi?.listMyApplications) {
      tell(appStatus, 'Loading your applications…');
      try {
        const rows = await staffApi.listMyApplications();
        if (!rows?.length) tell(appStatus, 'No staff applications found for this account.');
        else {
          tell(appStatus, 'Your private application history.');
          rows.forEach(row => {
            const line = document.createElement('div'); line.className = 'pg-stat';
            const title = document.createElement('strong'); title.textContent = String(row.position || 'Staff application');
            const detail = document.createElement('span');
            detail.textContent = `${String(row.status || 'Pending')} · ${row.created_at ? new Date(row.created_at).toLocaleDateString() : 'Date unavailable'}`;
            line.append(title, detail);
            if (row.staff_response) { const response = document.createElement('span'); response.textContent = String(row.staff_response); line.append(response); }
            appList.append(line);
          });
        }
      } catch (_) { tell(appStatus, 'Application history is not available until the staff migration and account permissions are configured.'); }
    } else tell(appStatus, 'Application service is not connected.');

    forumList.replaceChildren();
    const forumApi = window.PEGASUS_FORUM;
    if (forumApi?.listMyActivity) {
      tell(forumStatus, 'Loading your forum activity…');
      try {
        const result = await forumApi.listMyActivity();
        const threads = result.threads || [];
        const replies = result.replies || [];
        if (!threads.length && !replies.length) tell(forumStatus, 'No forum activity found for this account.');
        else {
          tell(forumStatus, 'Your latest discussions and replies.');
          threads.forEach(thread => forumList.append(makeActivityLink(thread.title, `forums?thread=${encodeURIComponent(thread.id)}`, `Discussion · ${thread.category?.name || 'Forum'} · ${new Date(thread.created_at).toLocaleDateString()}`)));
          replies.forEach(reply => forumList.append(makeActivityLink(`Reply: ${String(reply.body || '').slice(0, 70)}${String(reply.body || '').length > 70 ? '…' : ''}`, `forums?thread=${encodeURIComponent(reply.thread_id)}`, `Reply · ${reply.thread?.title || 'Discussion'} · ${new Date(reply.created_at).toLocaleDateString()}`)));
        }
      } catch (_) { tell(forumStatus, 'Forum activity is not available until the forum migration and connection are configured.'); }
    } else tell(forumStatus, 'Forum service is not connected.');
  }

  function accountDate(value) {
    if (!value) return 'Date unavailable';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
  }

  function accountNotificationSource(item) {
    if (item.source) return item.source;
    const type = String(item.type || '').toLowerCase();
    if (type.includes('forum') || type.includes('mention')) return 'forum';
    if (type.includes('staff') || type.includes('application')) return 'staff';
    if (type.includes('support')) return 'support';
    return 'social';
  }

  async function loadAccountNotifications(user) {
    const list = document.getElementById('accountNotificationsList');
    const statusLine = document.getElementById('accountNotificationsStatus');
    const markAll = document.getElementById('accountMarkAllNotificationsRead');
    if (!list || !statusLine || !markAll || !user) return;
    list.replaceChildren();
    statusLine.textContent = 'Loading your private notifications…';
    const collections = [];
    const social = window.PEGASUS_SOCIAL;
    const forum = window.PEGASUS_FORUM;
    const staff = window.PEGASUS_STAFF;
    const support = window.PEGASUS_SUPPORT;
    const readRows = async (source, method, fallback) => {
      if (!method && !fallback) return;
      try {
        const rows = await (method ? method.call(source) : fallback.call(source));
        (Array.isArray(rows) ? rows : Array.isArray(rows?.data) ? rows.data : []).forEach(item => {
          const sourceName = source === forum ? 'forum' : source === staff ? 'staff' : source === support ? 'support' : 'social';
          collections.push({ ...item, source: accountNotificationSource({ ...item, source: sourceName }) });
        });
      } catch (error) {
        console.warn('[PegasusPvP] Account notifications could not be loaded from one source.', error);
      }
    };
    await Promise.all([
      readRows(social, social?.getNotifications),
      readRows(forum, forum?.getMyNotifications),
      readRows(staff, staff?.getMyStaffNotifications || staff?.getMyStaffApplicationNotifications),
      readRows(support, support?.getMyNotifications)
    ]);
    collections.sort((a, b) => new Date(b.createdAt || b.created_at || b.timestamp || 0) - new Date(a.createdAt || a.created_at || a.timestamp || 0));
    if (!collections.length) {
      statusLine.textContent = 'No private notifications are available. New account, forum, and staff updates will appear here when their services are connected.';
      markAll.disabled = true;
      return;
    }
    let unreadCount = collections.filter(item => !(item.read ?? item.is_read)).length;
    statusLine.textContent = `${collections.length} notification${collections.length === 1 ? '' : 's'} · ${unreadCount} unread`;
    markAll.disabled = unreadCount === 0;
    const renderRows = () => {
      list.replaceChildren();
      collections.forEach(item => {
        const isRead = !!(item.read ?? item.is_read);
        const card = document.createElement('article');
        card.className = 'pg-account-notification' + (isRead ? '' : ' is-unread');
        const copy = document.createElement('div'); copy.className = 'pg-account-notification-copy';
        const title = document.createElement('strong'); title.textContent = String(item.title || 'Account notification');
        const message = document.createElement('span'); message.textContent = String(item.message || item.staffResponse || item.staff_response || 'There is an update to your account.');
        const time = document.createElement('time'); time.textContent = accountDate(item.createdAt || item.created_at || item.timestamp);
        copy.append(title, message, time); card.append(copy);
        if (!isRead) {
          const button = document.createElement('button'); button.type = 'button'; button.className = 'pg-btn secondary'; button.textContent = 'Mark as read';
          button.addEventListener('click', async () => {
            button.disabled = true;
            try {
              if (item.source === 'forum') await forum.markNotificationRead(item.id);
              else if (item.source === 'staff') {
                const method = staff?.markStaffNotificationRead || staff?.markStaffApplicationNotificationRead;
                if (!method) throw new Error('Staff notification read service is not connected.');
                await method.call(staff, item.id);
              } else if (item.source === 'support') {
                if (!support?.markNotificationRead) throw new Error('Support notification read service is not connected.');
                await support.markNotificationRead(item.id);
              } else if (social?.markNotificationRead) await social.markNotificationRead(item.id);
              else throw new Error('This notification service does not support read updates.');
              item.read = true; renderRows();
            } catch (error) { button.disabled = false; tell(statusLine, error.message || 'Notification could not be marked as read.', true); }
          });
          card.append(button);
        } else {
          const state = document.createElement('span'); state.className = 'pg-badge'; state.textContent = 'Read'; card.append(state);
        }
        list.append(card);
      });
      unreadCount = collections.filter(item => !(item.read ?? item.is_read)).length;
      statusLine.textContent = `${collections.length} notification${collections.length === 1 ? '' : 's'} · ${unreadCount} unread`;
      markAll.disabled = unreadCount === 0;
    };
    renderRows();
    markAll.onclick = async () => {
      markAll.disabled = true;
      let changed = 0; let skipped = false;
      const groups = ['forum', 'staff', 'support', 'social'];
      try {
        for (const sourceName of groups) {
          const rows = collections.filter(item => item.source === sourceName && !(item.read ?? item.is_read));
          if (!rows.length) continue;
          const source = sourceName === 'forum' ? forum : sourceName === 'staff' ? staff : sourceName === 'support' ? support : social;
          const bulk = sourceName === 'forum' ? source?.markAllNotificationsRead : sourceName === 'staff' ? source?.markAllStaffNotificationsRead : sourceName === 'support' ? source?.markAllNotificationsRead : source?.markAllNotificationsRead;
          if (bulk) { await bulk.call(source); rows.forEach(item => { item.read = true; changed++; }); }
          else {
            const single = sourceName === 'forum' ? source?.markNotificationRead : sourceName === 'staff' ? (source?.markStaffNotificationRead || source?.markStaffApplicationNotificationRead) : source?.markNotificationRead;
            if (!single) { skipped = true; continue; }
            for (const item of rows) { await single.call(source, item.id); item.read = true; changed++; }
          }
        }
        renderRows();
        if (skipped) tell(statusLine, changed ? 'Available notifications were marked as read. Some sources do not support this action.' : 'Mark as read is unavailable for one or more notification sources.', true);
      } catch (error) {
        renderRows();
        tell(statusLine, error.message || 'Some notifications could not be marked as read.', true);
      } finally { markAll.disabled = collections.every(item => !!(item.read ?? item.is_read)); }
    };
  }

  async function renderSession() {
    const db = client();
    if (!db?.auth) {
      state.textContent = 'Not connected';
      backendNote.textContent = 'The existing Supabase client was not included in the supplied files. No login, registration, profile update, or password request can be sent until the production bootstrap exposes it.';
      submit.disabled = true;
      return;
    }
    try {
      const { data, error } = await db.auth.getSession();
      if (error) throw error;
      activeUser = data?.session?.user || null;
      forms.hidden = !!activeUser;
      signedIn.hidden = !activeUser;
      submit.disabled = false;
      if (activeUser) {
        publishUser(activeUser);
        state.textContent = 'Signed in';
        document.getElementById('accountSignedInName').textContent = activeUser.user_metadata?.minecraft_username || activeUser.user_metadata?.username || activeUser.email || 'Your account';
        document.getElementById('accountMinecraftUsername').value = activeUser.user_metadata?.minecraft_username || activeUser.user_metadata?.username || '';
        backendNote.textContent = 'Your existing account session is active. Private records below are loaded through the configured staff/forum adapters and their database policies.';
        await Promise.all([loadAccountActivity(activeUser), loadAccountNotifications(activeUser)]);
      } else {
        state.textContent = 'Ready to connect';
        backendNote.textContent = 'Uses window.PEGASUS_SUPABASE_CLIENT from the existing website bootstrap. No second Supabase client is created here.';
      }
    } catch (error) {
      state.textContent = 'Connection error';
      backendNote.textContent = error.message || 'Could not check the existing account session.';
    }
  }

  tabs.forEach(tab => tab.addEventListener('click', () => setMode(tab.dataset.accountTab)));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const db = client();
    if (!db?.auth) { tell(message, 'The existing account provider is not connected. No credentials were sent.', true); return; }
    if (!form.reportValidity()) return;
    const email = String(form.elements.email.value || '').trim();
    const password = String(form.elements.password.value || '');
    const username = String(form.elements.username?.value || '').trim();
    submit.disabled = true;
    tell(message, mode === 'register' ? 'Creating your account…' : mode === 'reset' ? 'Sending reset email…' : 'Signing in…');
    try {
      let result;
      if (mode === 'register') {
        if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) throw new Error('Minecraft username must contain 3–16 letters, numbers, or underscores.');
        result = await db.auth.signUp({ email, password, options: { data: { username, minecraft_username: username } } });
      } else if (mode === 'reset') {
        result = await db.auth.resetPasswordForEmail(email, { redirectTo: new URL('login?reset=1', location.href).toString() });
      } else if (mode === 'change-password') {
        if (!passwordInput.value || passwordInput.value.length < 8) throw new Error('Choose a password with at least 8 characters.');
        result = await db.auth.updateUser({ password: passwordInput.value });
      } else {
        result = await db.auth.signInWithPassword({ email, password });
      }
      if (result?.error) throw result.error;
      const user = result?.data?.user || result?.data?.session?.user || null;
      const session = result?.data?.session || null;
      if (user) publishUser(user);
      if (mode === 'reset') tell(message, 'Password reset instructions were requested. Check your inbox if the address is registered.');
      else if (mode === 'change-password') { passwordInput.value = ''; tell(message, 'Your password has been updated. You are signed in.'); setMode('login'); await renderSession(); }
      else if (mode === 'register' && !session) tell(message, 'Account created. Check your email to confirm the address, then return here to log in.');
      else if (session) {
        tell(message, 'You are signed in. Redirecting…');
        window.setTimeout(() => { location.href = safeReturnTarget(); }, 700);
      } else tell(message, 'The request completed. Follow any confirmation instructions shown by your account provider.');
      await renderSession();
    } catch (error) {
      tell(message, error.message || 'The account request failed.', true);
    } finally { submit.disabled = false; }
  });

  document.getElementById('accountProfileForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const db = client();
    const input = document.getElementById('accountMinecraftUsername');
    const target = document.getElementById('accountProfileMessage');
    const username = String(input.value || '').trim();
    if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) { tell(target, 'Use 3–16 letters, numbers, or underscores.', true); return; }
    if (!db?.auth || !activeUser) { tell(target, 'Your account session is not connected.', true); return; }
    const button = event.currentTarget.querySelector('button[type="submit"]'); button.disabled = true;
    try {
      const metadata = { ...(activeUser.user_metadata || {}), username, minecraft_username: username };
      const { data, error } = await db.auth.updateUser({ data: metadata });
      if (error) throw error;
      activeUser = data?.user || { ...activeUser, user_metadata: metadata };
      publishUser(activeUser);
      document.getElementById('accountSignedInName').textContent = username;
      let forumSynced = false;
      if (window.PEGASUS_FORUM?.saveMyProfile) {
        try { await window.PEGASUS_FORUM.saveMyProfile(username); forumSynced = true; } catch (_) { /* Auth metadata is saved; forum profile may require the migration. */ }
      }
      tell(target, forumSynced ? 'Account username saved and forum profile synchronized.' : 'Account username saved. Forum profile synchronization will be available when the forum service is configured.');
    } catch (error) { tell(target, error.message || 'Account settings could not be saved.', true); }
    finally { button.disabled = false; }
  });

  document.getElementById('accountPasswordForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const db = client();
    const input = document.getElementById('accountNewPassword');
    const target = document.getElementById('accountPasswordMessage');
    if (!db?.auth || !activeUser) { tell(target, 'Your account session is not connected.', true); return; }
    if (input.value.length < 8) { tell(target, 'Choose a password with at least 8 characters.', true); return; }
    const button = event.currentTarget.querySelector('button[type="submit"]'); button.disabled = true;
    try {
      const { error } = await db.auth.updateUser({ password: input.value });
      if (error) throw error;
      input.value = '';
      tell(target, 'Password updated successfully.');
    } catch (error) { tell(target, error.message || 'Password could not be updated.', true); }
    finally { button.disabled = false; }
  });

  document.getElementById('accountSignOut')?.addEventListener('click', async () => {
    const db = client(); if (!db?.auth) return;
    const button = document.getElementById('accountSignOut'); button.disabled = true;
    try {
      const { error } = await db.auth.signOut(); if (error) throw error;
      activeUser = null;
      window.PEGASUS_AUTH = { ...(window.PEGASUS_AUTH || {}), authenticated: false, id: null, user: null };
      window.dispatchEvent(new CustomEvent('pegasus:auth-changed'));
      forms.hidden = false; signedIn.hidden = true; state.textContent = 'Signed out';
      document.getElementById('accountNotificationsList')?.replaceChildren();
      const notificationStatus = document.getElementById('accountNotificationsStatus');
      if (notificationStatus) notificationStatus.textContent = 'Log in to view your private notifications.';
      const markAll = document.getElementById('accountMarkAllNotificationsRead'); if (markAll) markAll.disabled = true;
      tell(message, 'You have been signed out.');
    } catch (error) { tell(message, error.message || 'Could not sign out.', true); }
    finally { button.disabled = false; }
  });

  window.addEventListener('pegasus:auth-changed', () => {
    const nextId = window.PEGASUS_AUTH?.id || window.PEGASUS_AUTH?.user?.id || null;
    if (nextId !== (activeUser?.id || null)) renderSession();
  });
  setMode(mode);
  renderSession();
})();
