/*
 * PegasusPvP staff directory and management UI.
 * UI visibility is convenience only. Supabase RLS and RPCs are the authority.
 */
(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const API = () => window.PEGASUS_STAFF || null;
  const AUTH = () => window.PEGASUS_AUTH || null;
  const ROLES = ['owner','developer','manager','administrator','moderator','helper','media'];
  const ROLE_LABELS = {
    owner: 'Owner', developer: 'Developer', manager: 'Manager', administrator: 'Administrator',
    moderator: 'Moderator', helper: 'Helper', media: 'Media Team'
  };
  const ROLE_COLORS = {
    owner: '#e6c478', developer: '#62c9bd', manager: '#e5a36b', administrator: '#ad97ef',
    moderator: '#8ba5ed', helper: '#d5bb7a', media: '#66c9c1'
  };
  const GROUPS = {
    leadership: ['owner','developer'], management: ['manager','administrator'],
    moderation: ['moderator','helper'], media: ['media']
  };
  const APPLICATION_STATUSES = ['Pending','Under Review','Interview Requested','Accepted','Rejected'];

  const toastNode = $('#toast');
  const managementPanel = $('#staffManagementPanel') || document.createElement('div');
  const managementState = $('#staffManagementState') || document.createElement('div');
  const myApplicationsState = $('#myApplicationsState') || document.createElement('div');
  const myApplicationsList = $('#myApplicationsList') || document.createElement('div');
  const queueNode = $('#staffApplicationQueue') || document.createElement('div');
  const detailNode = $('#staffApplicationDetail') || document.createElement('div');
  const rosterAccountsNode = $('#staffRosterAccounts') || document.createElement('div');
  let currentApplications = [];
  let selectedApplication = null;
  let currentPermissions = [];
  let isOwner = false;
  let canManageRosterAccess = false;

  function showToast(text) {
    if (!toastNode) return;
    toastNode.textContent = String(text);
    toastNode.classList.add('show');
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => toastNode.classList.remove('show'), 2600);
  }

  function userIsLoggedIn() {
    const user = AUTH();
    const username = user && (user.username || user.displayName || (user.user && user.user.user_metadata && user.user.user_metadata.username));
    return !!(user && user.authenticated === true && typeof username === 'string' && username.trim());
  }

  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined && value !== null) node.textContent = String(value);
    return node;
  }

  function statusPill(status) {
    const node = element('span','staff-status-pill',status || 'Pending');
    node.dataset.status = String(status || 'Pending').toLowerCase();
    return node;
  }

  function formatDate(value) {
    if (!value) return 'Date unavailable';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
  }

  function roleKey(value) {
    const role = String(value || '').trim().toLowerCase();
    if (role === 'admin') return 'administrator';
    if (role === 'media team') return 'media';
    return ROLES.includes(role) ? role : null;
  }

  function createStaffCard(member) {
    const username = String(member.minecraft_username || member.username || '').trim();
    const role = roleKey(member.role);
    if (!username || !role) return null;
    const accent = ROLE_COLORS[role] || '#a995ef';
    const label = String(member.custom_title || ROLE_LABELS[role]);
    const card = element('div','staff-member-card staff-member-card-with-skin');
    card.style.setProperty('--role-accent', accent);

    const avatarWrap = element('div','staff-member-avatar');
    avatarWrap.setAttribute('aria-hidden','true');
    avatarWrap.append(element('span','staff-avatar-fallback',username.charAt(0).toUpperCase()));
    const avatar = document.createElement('img');
    avatar.src = 'https://render.crafty.gg/2d/head/' + encodeURIComponent(username) + '?size=96';
    avatar.alt = '';
    avatar.loading = 'lazy';
    avatar.decoding = 'async';
    avatar.addEventListener('error', () => { avatar.hidden = true; });
    avatarWrap.append(avatar);

    const meta = element('div','staff-member-meta');
    meta.append(element('strong','',username));
    meta.append(element('span','',label));
    meta.append(element('small','staff-skin-caption',String(member.bio || ROLE_LABELS[role]).slice(0,100)));
    const shield = element('span','staff-member-shield','✦');
    shield.setAttribute('aria-hidden','true');

    const skinWrap = element('div','staff-member-skin-wrap');
    skinWrap.setAttribute('aria-label','Minecraft character');
    skinWrap.append(element('span','staff-skin-fallback',username.charAt(0).toUpperCase()));
    const skin = document.createElement('img');
    skin.className = 'staff-member-skin';
    skin.src = 'https://render.crafty.gg/3d/full/' + encodeURIComponent(username) + '?width=180&height=240&x=-25&y=0&z=50';
    skin.alt = 'Minecraft skin character for ' + username;
    skin.loading = 'lazy';
    skin.decoding = 'async';
    skin.referrerPolicy = 'no-referrer';
    skin.addEventListener('error', () => {
      skin.hidden = true;
      skinWrap.classList.add('skin-image-error');
    }, { once: true });
    skinWrap.append(skin);
    card.append(avatarWrap, meta, shield, skinWrap);
    return card;
  }

  function renderRoster(roster) {
    const records = Array.isArray(roster) ? roster.filter(item => item && item.is_active !== false) : [];
    Object.entries(GROUPS).forEach(([group, roles]) => {
      const container = $('[data-roster-group="' + group + '"]');
      if (!container) return;
      const members = records.filter(item => roles.includes(roleKey(item.role)));
      container.replaceChildren();
      if (!members.length) {
        container.append(element('p','staff-empty-roster',group === 'leadership'
          ? 'No leadership members are currently listed.' : 'No additional staff members have been announced.'));
        return;
      }
      members.sort((a,b) => roles.indexOf(roleKey(a.role)) - roles.indexOf(roleKey(b.role)) || String(a.minecraft_username || '').localeCompare(String(b.minecraft_username || '')));
      members.forEach(member => {
        const card = createStaffCard(member);
        if (card) container.append(card);
      });
    });
  }

  async function refreshRoster() {
    const api = API();
    if (!api || typeof api.getPublicRoster !== 'function') return;
    const note = $('#staffRosterBackendMessage');
    try {
      const rows = await api.getPublicRoster();
      if (rows && rows.error) throw rows.error;
      renderRoster(Array.isArray(rows) ? rows : (rows && Array.isArray(rows.data) ? rows.data : []));
      if (note) note.textContent = 'Roster loaded from the PegasusPvP staff directory.';
    } catch (_) {
      if (note) note.textContent = 'The staff directory could not be refreshed. The currently published leadership profiles remain visible.';
    }
  }

  function renderMyApplications(rows) {
    myApplicationsList.replaceChildren();
    const list = Array.isArray(rows) ? rows : (rows && Array.isArray(rows.data) ? rows.data : []);
    if (!list.length) {
      myApplicationsState.textContent = 'No applications were found for this account.';
      return;
    }
    myApplicationsState.textContent = 'Your private application history.';
    list.forEach(item => {
      const card = element('article','staff-application-item');
      const head = element('div','staff-application-item-head');
      const copy = element('div');
      copy.append(element('strong','',String(item.position || 'Staff application')));
      copy.append(element('small','', 'Submitted ' + formatDate(item.created_at || item.submitted_at)));
      head.append(copy, statusPill(item.status));
      card.append(head);
      if (item.staff_response) card.append(element('p','staff-application-response',String(item.staff_response)));
      myApplicationsList.append(card);
    });
  }

  async function refreshMyApplications() {
    if (!userIsLoggedIn()) {
      myApplicationsState.textContent = 'Log in to view your application history. Only your own records are available here.';
      myApplicationsList.replaceChildren();
      return;
    }
    const api = API();
    if (!api || typeof api.listMyApplications !== 'function') {
      myApplicationsState.textContent = 'Your account is signed in, but the private application service is not connected.';
      return;
    }
    myApplicationsState.textContent = 'Loading your applications…';
    try {
      const rows = await api.listMyApplications();
      if (rows && rows.error) throw rows.error;
      renderMyApplications(rows);
    } catch (_) {
      myApplicationsState.textContent = 'Your applications could not be loaded. Please try again later.';
    }
  }

  function appSearchFilters() {
    return {
      search: ($('#staffApplicationSearch')?.value || '').trim(),
      position: $('#staffApplicationPosition')?.value || '',
      status: $('#staffApplicationStatus')?.value || ''
    };
  }

  async function refreshApplicationQueue() {
    const api = API();
    if (!api || typeof api.listApplications !== 'function') {
      queueNode.replaceChildren(element('p','staff-panel-state','Application review service is not connected.'));
      return;
    }
    queueNode.replaceChildren(element('p','staff-panel-state','Loading applications…'));
    try {
      const rows = await api.listApplications(appSearchFilters());
      if (rows && rows.error) throw rows.error;
      currentApplications = Array.isArray(rows) ? rows : (rows && Array.isArray(rows.data) ? rows.data : []);
      renderApplicationQueue();
    } catch (_) {
      queueNode.replaceChildren(element('p','staff-panel-state','Applications could not be loaded. Check the backend connection and reviewer permissions.'));
    }
  }

  function renderApplicationQueue() {
    queueNode.replaceChildren();
    if (!currentApplications.length) {
      queueNode.append(element('p','staff-panel-state','No applications match these filters.'));
      return;
    }
    currentApplications.forEach(app => {
      const row = element('article','staff-queue-item');
      const copy = element('div','staff-queue-item-copy');
      copy.append(element('strong','',String(app.minecraft_username || 'Unknown player') + ' · ' + String(app.position || 'Position')));
      copy.append(element('small','',String(app.discord_username || 'No Discord username') + ' · ' + formatDate(app.created_at || app.submitted_at)));
      row.append(copy, statusPill(app.status));
      const button = element('button','','Review');
      button.type = 'button';
      button.addEventListener('click', () => openApplicationReview(app));
      row.append(button);
      queueNode.append(row);
    });
  }

  function answerRows(app) {
    const answers = app.answers && typeof app.answers === 'object' ? app.answers : {};
    const questions = [
      ['Why this role / first month', answers.question_1 || app.answer_1],
      ['Relevant experience', answers.question_2 || app.answer_2],
      ['Reliable availability', answers.question_3 || app.answer_3],
      ['Checking a one-sided report', answers.question_4 || app.answer_4],
      ['Handling a friend exception', answers.question_5 || app.answer_5],
      ['Owning a mistake', answers.question_6 || app.answer_6]
    ];
    return questions;
  }

  async function openApplicationReview(app) {
    selectedApplication = app;
    detailNode.hidden = false;
    detailNode.replaceChildren();
    detailNode.append(element('h4','',String(app.minecraft_username || 'Applicant') + ' — ' + String(app.position || 'Staff application')));
    detailNode.append(element('p','staff-review-meta','Discord: ' + String(app.discord_username || 'Not provided') + ' · Age range: ' + String(app.age_range || 'Not provided') + ' · Time zone: ' + String(app.time_zone || 'Not provided')));
    detailNode.append(element('p','staff-review-meta','Weekly availability: ' + String(app.weekly_availability || 'Not provided')));
    detailNode.append(element('p','staff-review-meta','Microphone: ' + (app.has_microphone ? 'Yes' : 'No') + ' · Can capture proof: ' + (app.can_capture_proof ? 'Yes' : 'No')));
    detailNode.append(element('p','staff-review-meta','Previous punishment: ' + (app.has_punishment_history ? 'Yes — ' : 'No — ') + String(app.punishment_history || 'No additional details')));
    answerRows(app).forEach(([title, answer]) => {
      const block = element('div','staff-answer');
      block.append(element('strong','',title));
      block.append(element('p','',answer || 'No answer stored.'));
      detailNode.append(block);
    });
    const actions = element('div','staff-review-actions');
    const statusLabel = element('label');
    statusLabel.append(element('span','', 'Decision status'));
    const status = document.createElement('select');
    APPLICATION_STATUSES.forEach(value => {
      const option = document.createElement('option'); option.value = value; option.textContent = value; status.append(option);
    });
    status.value = APPLICATION_STATUSES.includes(app.status) ? app.status : 'Pending';
    statusLabel.append(status);
    const responseLabel = element('label');
    responseLabel.append(element('span','', 'Message to applicant'));
    const response = document.createElement('textarea'); response.rows = 2; response.maxLength = 1200;
    response.value = String(app.staff_response || '');
    responseLabel.append(response);
    const save = element('button','','Save decision'); save.type = 'button';
    save.addEventListener('click', async () => {
      const api = API();
      if (!api || typeof api.reviewApplication !== 'function') { showToast('Application review service is not connected.'); return; }
      save.disabled = true;
      try {
        await api.reviewApplication({ applicationId: app.id, status: status.value, staffResponse: response.value.trim() });
        showToast('Application decision saved.');
        await refreshApplicationQueue();
        await openApplicationReview({ ...app, status: status.value, staff_response: response.value.trim() });
      } catch (_) { showToast('The decision could not be saved. Check reviewer permissions.'); }
      finally { save.disabled = false; }
    });
    actions.append(statusLabel, responseLabel, save);
    detailNode.append(actions);

    const notes = element('div','staff-review-notes');
    notes.append(element('h5','', 'Private management notes'));
    const notesList = element('div','staff-notes-list','Loading private notes…');
    notes.append(notesList);
    const noteForm = document.createElement('form');
    noteForm.className = 'staff-note-form';
    const noteInput = document.createElement('textarea'); noteInput.rows = 2; noteInput.maxLength = 2000; noteInput.required = true; noteInput.placeholder = 'Add a private note for the management team';
    const noteButton = element('button','','Add private note'); noteButton.type = 'submit';
    noteForm.append(noteInput,noteButton);
    noteForm.addEventListener('submit', async event => {
      event.preventDefault();
      const api = API();
      if (!api || typeof api.addApplicationNote !== 'function') { showToast('Private notes service is not connected.'); return; }
      noteButton.disabled = true;
      try {
        await api.addApplicationNote({ applicationId: app.id, note: noteInput.value.trim() });
        noteInput.value = '';
        await loadApplicationNotes(app.id, notesList);
        showToast('Private note added.');
      } catch (_) { showToast('Private note could not be saved.'); }
      finally { noteButton.disabled = false; }
    });
    notes.append(noteForm);
    detailNode.append(notes);

    const history = element('div','staff-review-notes');
    history.append(element('h5','', 'Decision history'));
    const historyList = element('div','staff-history-list','Loading decision history…');
    history.append(historyList);
    detailNode.append(history);

    await Promise.all([loadApplicationNotes(app.id, notesList), loadApplicationHistory(app.id, historyList)]);
    detailNode.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function loadApplicationNotes(applicationId, container) {
    const api = API();
    if (!api || typeof api.listApplicationNotes !== 'function') {
      container.textContent = 'Private notes service is not connected.';
      return;
    }
    try {
      const rows = await api.listApplicationNotes(applicationId);
      const list = Array.isArray(rows) ? rows : (rows && Array.isArray(rows.data) ? rows.data : []);
      container.replaceChildren();
      if (!list.length) container.append(element('p','','No private notes yet.'));
      list.forEach(item => {
        const p = element('p','',String(item.note || ''));
        p.append(document.createTextNode(' — ' + formatDate(item.created_at)));
        container.append(p);
      });
    } catch (_) { container.textContent = 'Private notes could not be loaded.'; }
  }


  async function loadApplicationHistory(applicationId, container) {
    const api = API();
    if (!api || typeof api.getApplicationHistory !== 'function') {
      container.textContent = 'Decision history service is not connected.';
      return;
    }
    try {
      const rows = await api.getApplicationHistory(applicationId);
      const list = Array.isArray(rows) ? rows : (rows && Array.isArray(rows.data) ? rows.data : []);
      container.replaceChildren();
      if (!list.length) container.append(element('p','','No previous decisions are recorded.'));
      list.forEach(item => {
        const line = element('p','',String(item.previous_status || 'Unknown') + ' → ' + String(item.new_status || 'Unknown') + ' · ' + formatDate(item.created_at));
        if (item.staff_response) line.append(document.createTextNode(' — ' + String(item.staff_response)));
        container.append(line);
      });
    } catch (_) { container.textContent = 'Decision history could not be loaded.'; }
  }

  async function refreshStaffAccounts() {
    const api = API();
    if (!api || typeof api.listStaffAccounts !== 'function') {
      rosterAccountsNode.replaceChildren(element('p','staff-panel-state','Staff account lookup is not connected.'));
      return;
    }
    try {
      const rows = await api.listStaffAccounts();
      const list = Array.isArray(rows) ? rows : (rows && Array.isArray(rows.data) ? rows.data : []);
      rosterAccountsNode.replaceChildren();
      list.forEach(item => {
        const row = element('div','staff-roster-account');
        const copy = element('div');
        copy.append(element('strong','',String(item.minecraft_username || 'Unknown') + ' · ' + (ROLE_LABELS[roleKey(item.role)] || item.role)));
        copy.append(element('small','',item.auth_user_id ? 'Account linked' : 'No website account linked'));
        const edit = element('button','','Edit'); edit.type = 'button'; edit.hidden = !canManageRosterAccess;
        edit.addEventListener('click', () => {
          const form = $('#staffRosterForm');
          form.elements.id.value = item.id || '';
          form.elements.minecraft_username.value = item.minecraft_username || '';
          form.elements.role.value = roleKey(item.role) || '';
          form.elements.custom_title.value = item.custom_title || '';
          form.elements.bio.value = item.bio || '';
          form.elements.auth_user_id.value = item.auth_user_id || '';
          form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
        const remove = element('button','','Remove'); remove.type = 'button'; remove.hidden = !canManageRosterAccess;
        remove.addEventListener('click', async () => {
          if (!window.confirm('Remove ' + (item.minecraft_username || 'this staff member') + ' from the public roster?')) return;
          const liveApi = API();
          if (!liveApi || typeof liveApi.removeStaffMember !== 'function') { showToast('Roster service is not connected.'); return; }
          remove.disabled = true;
          try { await liveApi.removeStaffMember(item.id); await refreshStaffAccounts(); await refreshRoster(); showToast('Staff profile removed from the roster.'); }
          catch (_) { showToast('Staff profile could not be removed.'); }
          finally { remove.disabled = false; }
        });
        row.append(copy,edit,remove);
        rosterAccountsNode.append(row);
      });
      if (!list.length) rosterAccountsNode.append(element('p','staff-panel-state','No staff accounts returned.'));
    } catch (_) {
      rosterAccountsNode.replaceChildren(element('p','staff-panel-state','Staff account information could not be loaded.'));
    }
  }

  async function refreshManagementAccess() {
    managementPanel.hidden = true;
    if (!userIsLoggedIn()) {
      managementState.textContent = 'Log in with an authorized staff account to access management tools.';
      return;
    }
    const api = API();
    if (!api || typeof api.getMyPermissions !== 'function') {
      managementState.textContent = 'The permission service is not connected. Management tools remain locked.';
      return;
    }
    managementState.textContent = 'Verifying management permissions with the server…';
    try {
      const permissionResult = await api.getMyPermissions();
      currentPermissions = Array.isArray(permissionResult) ? permissionResult : (permissionResult && Array.isArray(permissionResult.permissions) ? permissionResult.permissions : []);
      isOwner = !!(permissionResult && permissionResult.isOwner);
      const canReview = isOwner || currentPermissions.includes('applications.review');
      const canManageRoster = isOwner || currentPermissions.includes('staff.manage');
      const canViewAccounts = isOwner || currentPermissions.includes('staff.accounts.read');
      canManageRosterAccess = canManageRoster;
      if (!canReview && !canManageRoster && !canViewAccounts) {
        managementState.textContent = 'This account does not have staff-management permissions.';
        return;
      }
      managementPanel.hidden = false;
      managementState.textContent = 'Server-confirmed permissions: ' + [canReview && 'application review',canManageRoster && 'roster management',canViewAccounts && 'staff account lookup'].filter(Boolean).join(' · ') + '. Database policies remain the final authority.';
      const announcementPanel = $('#staffAnnouncementPanel');
      if (announcementPanel) announcementPanel.hidden = !canManageRoster;
      const queueCard = $('#applicationQueueHeading')?.closest('.staff-management-card');
      const rosterCard = $('#rosterEditorHeading')?.closest('.staff-management-card');
      if (queueCard) queueCard.hidden = !canReview;
      if (rosterCard) rosterCard.hidden = !(canManageRoster || canViewAccounts);
      const rosterForm = $('#staffRosterForm');
      if (rosterForm) rosterForm.hidden = !canManageRoster;
      if (canReview) await refreshApplicationQueue();
      if (canManageRoster || canViewAccounts) await refreshStaffAccounts();
    } catch (_) {
      managementState.textContent = 'Could not verify your permissions. Management tools remain locked.';
    }
  }

  $('#refreshStaffApplications')?.addEventListener('click', refreshApplicationQueue);
  ['staffApplicationSearch','staffApplicationPosition','staffApplicationStatus'].forEach(id => {
    $('#' + id)?.addEventListener(id === 'staffApplicationSearch' ? 'input' : 'change', () => refreshApplicationQueue());
  });

  $('#staffRosterForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    const api = API();
    if (!api || typeof api.saveStaffMember !== 'function') { showToast('Roster management service is not connected.'); return; }
    const form = event.currentTarget;
    const payload = {
      id: form.elements.id.value || null,
      minecraft_username: form.elements.minecraft_username.value.trim(),
      role: form.elements.role.value,
      custom_title: form.elements.custom_title.value.trim() || null,
      bio: form.elements.bio.value.trim() || null,
      auth_user_id: form.elements.auth_user_id.value.trim() || null
    };
    if (!ROLES.includes(payload.role)) { showToast('Choose a valid staff role.'); return; }
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await api.saveStaffMember(payload);
      form.reset();
      form.elements.id.value = '';
      await refreshStaffAccounts(); await refreshRoster();
      showToast('Staff profile saved.');
    } catch (_) { showToast('Staff profile could not be saved. Check role permissions.'); }
    finally { button.disabled = false; }
  });

  $('#resetStaffRosterForm')?.addEventListener('click', () => { $('#staffRosterForm').elements.id.value = ''; });

  $('#staffAnnouncementForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const api = API();
    const title = $('#staffAnnouncementTitle').value.trim();
    const message = $('#staffAnnouncementMessage').value.trim();
    const button = $('#staffAnnouncementSubmit');
    const status = $('#staffAnnouncementStatus');
    if (!api || typeof api.createStaffAnnouncement !== 'function') {
      status.textContent = 'The staff announcement service is not connected. Nothing was sent.';
      return;
    }
    button.disabled = true;
    status.textContent = 'Publishing announcement securely…';
    try {
      const result = await api.createStaffAnnouncement({ title, message });
      const recipients = Number((Array.isArray(result) ? result[0]?.recipient_count ?? result[0]?.recipientCount : result?.recipient_count ?? result?.recipientCount) ?? 0);
      form.reset();
      status.textContent = recipients > 0
        ? `Announcement sent to ${recipients} registered player account${recipients === 1 ? '' : 's'}.`
        : 'Announcement accepted by the database. No eligible recipient accounts were returned.';
      showToast('Staff announcement published.');
    } catch (error) {
      status.textContent = error?.message || 'Announcement could not be published. Check staff permissions.';
      showToast('Staff announcement was not sent.');
    } finally { button.disabled = false; }
  });

  async function refreshAll() {
    await Promise.all([refreshRoster(), refreshMyApplications(), refreshManagementAccess()]);
    window.PegasusStaffApply?.refreshAuth();
  }

  window.PegasusStaffApply?.init({ onSubmitted: refreshMyApplications });
  refreshAll();
  window.addEventListener('pegasus:auth-changed', refreshAll);
  window.addEventListener('pegasus:staff-updated', () => { refreshRoster(); refreshStaffAccounts(); });
  window.addEventListener('pegasus:social-updated', refreshMyApplications);
})();
