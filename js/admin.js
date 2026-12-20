/* Admin Dashboard: permission-gated staff tools using the existing Supabase adapters. */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const gate = $('adminGate');
  const app = $('adminApp');
  const tabs = $('adminTabs');
  const panel = $('adminPanel');
  const userBox = $('adminUser');
  const userName = $('adminUserName');
  const userRole = $('adminUserRole');
  if (!gate || !app || !tabs || !panel) return;

  const TICKET_STATUSES = ['Open', 'Under Review', 'Awaiting Player', 'Resolved', 'Closed'];
  const APPLICATION_STATUSES = ['Pending', 'Under Review', 'Interview Requested', 'Accepted', 'Rejected'];
  const POSITIONS = ['Helper', 'Moderator', 'Administrator', 'Media'];
  const STAFF_ROLES = [['owner', 'Owner'], ['developer', 'Developer'], ['manager', 'Manager'], ['administrator', 'Administrator'], ['moderator', 'Moderator'], ['helper', 'Helper'], ['media', 'Media Team']];
  const ROLE_LABELS = Object.fromEntries(STAFF_ROLES);

  const view = {
    name: '',
    isSupportAgent: false,
    isOwner: false,
    permissions: [],
    can: { review: false, notes: false, manage: false, accounts: false },
    tab: 'overview',
    supportFilter: '',
    appFilters: { search: '', position: '', status: '' }
  };

  /* ---------- Helpers ---------- */
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function toast(message) {
    const node = $('toast');
    if (!node) return;
    node.textContent = message;
    node.classList.add('show');
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => node.classList.remove('show'), 2600);
  }

  function fmtDate(value) {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    try {
      return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(d);
    } catch (_) { return d.toLocaleString(); }
  }

  function errText(error, fallback) {
    const msg = error && (error.message || error.error_description || error.details);
    return msg ? String(msg).slice(0, 220) : fallback;
  }

  function select(name, options, value) {
    const node = el('select', 'px-select');
    node.name = name;
    options.forEach(opt => {
      const [val, label] = Array.isArray(opt) ? opt : [opt, opt];
      const o = document.createElement('option');
      o.value = val;
      o.textContent = label;
      node.append(o);
    });
    if (value !== undefined && value !== null) node.value = value;
    return node;
  }

  function fieldWrap(labelText, control) {
    const label = el('label', 'px-field');
    label.append(document.createTextNode(labelText), control);
    return label;
  }

  function statusPill(text, tone) {
    return el('span', 'px-pill' + (tone ? ' px-pill-' + tone : ''), text || '—');
  }

  function msgNode(id) {
    const node = el('p', 'px-form-msg');
    if (id) node.id = id;
    node.setAttribute('role', 'status');
    node.setAttribute('aria-live', 'polite');
    return node;
  }

  function setMsg(node, text, kind) {
    if (!node) return;
    node.textContent = text || '';
    node.classList.toggle('is-error', kind === 'error');
    node.classList.toggle('is-ok', kind === 'ok');
  }

  function loadingBox(text) {
    return el('p', 'px-admin-meta', text || 'Loading…');
  }

  function errorBox(title, text) {
    const box = el('div', 'px-error');
    box.setAttribute('role', 'alert');
    box.append(el('span', 'px-error-icon', '!'), el('strong', '', title), el('p', '', text));
    return box;
  }

  /* ---------- Gate ---------- */
  function showGate(iconText, title, text, actions) {
    gate.hidden = false;
    app.hidden = true;
    gate.replaceChildren();
    const icon = el('span', 'px-admin-gate-icon', iconText);
    icon.setAttribute('aria-hidden', 'true');
    gate.append(icon, el('h2', '', title), el('p', '', text));
    const row = el('div', 'px-admin-actions');
    row.style.justifyContent = 'center';
    (actions || []).forEach(action => {
      const btn = el(action.tag || 'a', 'px-btn ' + (action.cls || 'px-btn-ghost px-btn-sm'), action.label);
      if (action.href) btn.href = action.href;
      if (action.onClick) { btn.type = 'button'; btn.addEventListener('click', action.onClick); }
      row.append(btn);
    });
    gate.append(row);
  }

  async function signOutAndReload() {
    const client = window.PEGASUS_SUPABASE_CLIENT;
    try { if (client?.auth?.signOut) await client.auth.signOut(); } catch (_) {}
    window.location.reload();
  }

  /* ---------- Overview ---------- */
  function renderOverview() {
    panel.replaceChildren();
    panel.append(el('h2', '', 'Welcome, ' + view.name));
    const perms = [];
    if (view.isOwner) perms.push('Owner (all staff permissions)');
    if (view.isSupportAgent) perms.push('Support reviewer (ticket queue)');
    if (view.can.review) perms.push('Application review');
    if (view.can.notes) perms.push('Private application notes');
    if (view.can.manage) perms.push('Staff roster management');
    if (view.can.accounts) perms.push('Staff account lookup');

    panel.append(el('p', '', 'Server-confirmed permissions for this account:'));
    const pillRow = el('div', 'px-admin-actions');
    (perms.length ? perms : ['No staff permissions']).forEach(p => pillRow.append(statusPill(p, perms.length ? 'gold' : '')));
    panel.append(pillRow);

    panel.append(el('div', 'px-admin-note', 'UI visibility is convenience only — Supabase row-level security and RPC functions remain the final authority for every action below. If a permission was granted or removed recently, reload this page.'));

    panel.append(el('h3', '', 'Quick links'));
    const grid = el('div', 'px-admin-grid2');
    [['Support Center & ticket queue', 'support.html'], ['Staff directory & management panel', 'staff.html'], ['Staff applications (player view)', 'staff-applications.html'], ['Account & notifications', 'login.html']].forEach(([label, href]) => {
      const link = el('a', 'px-btn px-btn-ghost', label);
      link.href = href;
      link.style.justifyContent = 'center';
      grid.append(link);
    });
    panel.append(grid);

    const out = el('div', 'px-admin-actions');
    const logout = el('button', 'px-btn px-btn-crimson px-btn-sm', 'Log out');
    logout.type = 'button';
    logout.addEventListener('click', signOutAndReload);
    out.append(logout);
    panel.append(out);
  }

  /* ---------- Support tickets ---------- */
  function renderSupport() {
    panel.replaceChildren();
    panel.append(el('h2', '', 'Support tickets'));
    panel.append(el('p', '', 'Private player tickets from the Support Center. Saving an update records your decision and notifies the player.'));

    const toolbar = el('div', 'px-admin-toolbar');
    const filter = select('status', [['', 'All active and closed'], ...TICKET_STATUSES], view.supportFilter);
    filter.id = 'admSupportFilter';
    const refresh = el('button', 'px-btn px-btn-ghost px-btn-sm', 'Refresh queue');
    refresh.type = 'button';
    toolbar.append(fieldWrap('Filter by status', filter), refresh);
    panel.append(toolbar);

    const msg = el('p', 'px-pun-statusline');
    msg.setAttribute('aria-live', 'polite');
    panel.append(msg);

    const list = el('div', 'px-admin-list');
    list.append(loadingBox('Loading support queue…'));
    panel.append(list);

    async function loadQueue() {
      msg.textContent = 'Loading support queue…';
      msg.classList.remove('px-form-msg');
      list.replaceChildren(loadingBox('Loading support queue…'));
      try {
        const rows = await window.PEGASUS_SUPPORT.listQueue(view.supportFilter || null);
        const tickets = Array.isArray(rows) ? rows : [];
        msg.textContent = tickets.length ? tickets.length + (tickets.length === 1 ? ' ticket' : ' tickets') + ' returned.' : 'No tickets match this filter.';
        list.replaceChildren();
        if (!tickets.length) {
          list.append(el('p', 'px-admin-meta', 'Nothing in the queue for this filter yet.'));
          return;
        }
        tickets.forEach(t => list.append(buildTicket(t, loadQueue)));
      } catch (error) {
        msg.textContent = 'The support queue could not be loaded.';
        list.replaceChildren(errorBox('Support queue unavailable', errText(error, 'Check that migration 004_support_tickets.sql is applied and your account has the support reviewer permission.')));
      }
    }

    filter.addEventListener('change', () => { view.supportFilter = filter.value; loadQueue(); });
    refresh.addEventListener('click', loadQueue);
    loadQueue();
  }

  function buildTicket(ticket, reload) {
    const item = el('article', 'px-admin-item');
    const head = el('div', 'px-admin-item-head');
    head.append(el('h4', '', String(ticket.subject || 'Support request')));
    const tone = ticket.status === 'Open' ? 'crimson' : (ticket.status === 'Resolved' ? 'green' : (ticket.status === 'Closed' ? '' : 'gold'));
    head.append(statusPill(ticket.status || 'Open', tone));
    item.append(head);
    item.append(el('div', 'px-admin-meta', [
      'Ticket ' + String(ticket.id || '').slice(0, 8),
      'Type: ' + (ticket.issue_type || '—'),
      'Player: ' + (ticket.username || 'Player'),
      'Last activity: ' + fmtDate(ticket.last_activity_at || ticket.updated_at || ticket.created_at)
    ].join(' · ')));

    const details = el('details');
    details.append(el('summary', '', 'Ticket details & response'));
    const dl = el('dl', 'px-admin-detail');
    const addRow = (label, value) => { dl.append(el('dt', '', label), el('dd', '', value == null || value === '' ? '—' : String(value))); };
    addRow('Player message', ticket.details);
    addRow('Current staff response', ticket.staff_response);
    addRow('Created', fmtDate(ticket.created_at));
    addRow('Last activity', fmtDate(ticket.last_activity_at));
    details.append(dl);

    const actions = el('div', 'px-admin-actions');
    actions.style.padding = '12px';
    actions.style.borderTop = '1px solid var(--px-line)';
    const statusSel = select('ticketStatus', TICKET_STATUSES, TICKET_STATUSES.includes(ticket.status) ? ticket.status : 'Open');
    statusSel.setAttribute('aria-label', 'Ticket status');
    statusSel.style.flex = '1 1 170px';
    const response = document.createElement('textarea');
    response.className = 'px-input';
    response.rows = 2;
    response.maxLength = 2000;
    response.placeholder = 'Reply to the player (optional, max 2,000 characters)';
    response.value = ticket.staff_response || '';
    response.style.flex = '1 1 100%';
    response.style.minHeight = '70px';
    response.style.padding = '10px 12px';
    const save = el('button', 'px-btn px-btn-crimson px-btn-sm', 'Save update');
    save.type = 'button';
    const state = el('p', 'px-form-msg');
    state.style.flex = '1 1 100%';
    state.setAttribute('aria-live', 'polite');
    save.addEventListener('click', async () => {
      save.disabled = true;
      setMsg(state, 'Saving update…', '');
      try {
        await window.PEGASUS_SUPPORT.updateTicket({ id: ticket.id, status: statusSel.value, response: response.value.trim() });
        toast('Ticket updated.');
        await reload();
      } catch (error) {
        setMsg(state, errText(error, 'The ticket could not be updated. Check your support permission.'), 'error');
        save.disabled = false;
      }
    });
    actions.append(statusSel, response, save, state);
    details.append(actions);
    item.append(details);
    return item;
  }

  /* ---------- Staff applications ---------- */
  function renderApplications() {
    panel.replaceChildren();
    panel.append(el('h2', '', 'Staff applications'));
    panel.append(el('p', '', view.can.review
      ? 'Review applications, leave private notes and record decisions. Applicants are notified about decisions automatically.'
      : 'You have read access to private application notes. Decisions require the application review permission.'));

    const toolbar = el('div', 'px-admin-toolbar');
    const search = document.createElement('input');
    search.className = 'px-input';
    search.type = 'search';
    search.placeholder = 'Username or Discord';
    search.maxLength = 60;
    search.value = view.appFilters.search;
    const position = select('position', [['', 'All positions'], ...POSITIONS], view.appFilters.position);
    const status = select('status', [['', 'All statuses'], ...APPLICATION_STATUSES], view.appFilters.status);
    const refresh = el('button', 'px-btn px-btn-ghost px-btn-sm', 'Refresh');
    refresh.type = 'button';
    toolbar.append(fieldWrap('Search', search), fieldWrap('Position', position), fieldWrap('Status', status), refresh);
    panel.append(toolbar);

    const msg = el('p', 'px-pun-statusline');
    msg.setAttribute('aria-live', 'polite');
    panel.append(msg);

    const list = el('div', 'px-admin-list');
    panel.append(list);

    async function loadList() {
      msg.textContent = 'Loading applications…';
      list.replaceChildren(loadingBox('Loading applications…'));
      try {
        const rows = await window.PEGASUS_STAFF.listApplications({
          position: view.appFilters.position,
          status: view.appFilters.status,
          search: view.appFilters.search
        });
        const apps = Array.isArray(rows) ? rows : [];
        msg.textContent = apps.length ? apps.length + (apps.length === 1 ? ' application' : ' applications') + ' returned.' : 'No applications match these filters.';
        list.replaceChildren();
        if (!apps.length) {
          list.append(el('p', 'px-admin-meta', 'Nothing to show for these filters.'));
          return;
        }
        apps.forEach(a => list.append(buildApplication(a, loadList)));
      } catch (error) {
        msg.textContent = 'Applications could not be loaded.';
        list.replaceChildren(errorBox('Applications unavailable', errText(error, 'Check that migration 001_staff_system.sql is applied and your account has a staff permission.')));
      }
    }

    let searchTimer = 0;
    search.addEventListener('input', () => {
      view.appFilters.search = search.value;
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(loadList, 350);
    });
    position.addEventListener('change', () => { view.appFilters.position = position.value; loadList(); });
    status.addEventListener('change', () => { view.appFilters.status = status.value; loadList(); });
    refresh.addEventListener('click', loadList);
    loadList();
  }

  function applicationAnswers(app) {
    const answers = app.answers && typeof app.answers === 'object' ? app.answers : {};
    return [
      ['Why this role / first month', answers.question_1 || app.answer_1],
      ['Relevant experience', answers.question_2 || app.answer_2],
      ['Reliable availability', answers.question_3 || app.answer_3],
      ['Checking a one-sided report', answers.question_4 || app.answer_4],
      ['Handling a friend exception', answers.question_5 || app.answer_5],
      ['Owning a mistake', answers.question_6 || app.answer_6]
    ];
  }

  function buildApplication(appRow, reload) {
    const item = el('article', 'px-admin-item');
    const head = el('div', 'px-admin-item-head');
    head.append(el('h4', '', String(appRow.minecraft_username || 'Unknown player') + ' · ' + String(appRow.position || 'Position')));
    const st = String(appRow.status || 'Pending');
    const tone = st === 'Accepted' ? 'green' : (st === 'Rejected' ? 'crimson' : (st === 'Pending' ? '' : 'gold'));
    head.append(statusPill(st, tone));
    item.append(head);
    item.append(el('div', 'px-admin-meta', 'Discord: ' + (appRow.discord_username || 'Not provided') + ' · Submitted ' + fmtDate(appRow.created_at || appRow.submitted_at)));

    const details = el('details');
    details.append(el('summary', '', 'Application, notes & decision'));
    const body = el('div', 'px-admin-detail');

    const dl = el('dl', 'px-admin-detail');
    dl.style.padding = '0';
    const addRow = (label, value) => { dl.append(el('dt', '', label), el('dd', '', value == null || value === '' ? '—' : String(value))); };
    addRow('Discord username', appRow.discord_username);
    addRow('Age range', appRow.age_range);
    addRow('Time zone', appRow.time_zone);
    addRow('Weekly availability', appRow.weekly_availability);
    addRow('Working microphone', appRow.has_microphone ? 'Yes' : 'No');
    addRow('Can capture proof', appRow.can_capture_proof ? 'Yes' : 'No');
    addRow('Previous punishments', (appRow.has_punishment_history ? 'Yes — ' : 'No — ') + (appRow.punishment_history || 'No additional details'));
    applicationAnswers(appRow).forEach(([title, answer]) => addRow(title, answer || 'No answer stored.'));
    body.append(dl);

    if (view.can.review) {
      const review = el('div');
      review.style.display = 'grid';
      review.style.gap = '8px';
      review.style.borderTop = '1px solid var(--px-line)';
      review.style.paddingTop = '10px';
      review.append(el('h4', '', 'Decision'));
      const decision = select('decision', APPLICATION_STATUSES, APPLICATION_STATUSES.includes(st) ? st : 'Pending');
      const message = document.createElement('textarea');
      message.className = 'px-input';
      message.rows = 2;
      message.maxLength = 1200;
      message.placeholder = 'Message to applicant (optional, max 1,200 characters)';
      message.value = appRow.staff_response || '';
      message.style.padding = '10px 12px';
      const save = el('button', 'px-btn px-btn-crimson px-btn-sm', 'Save decision');
      save.type = 'button';
      const stateNode = el('p', 'px-form-msg');
      stateNode.setAttribute('aria-live', 'polite');
      save.addEventListener('click', async () => {
        save.disabled = true;
        setMsg(stateNode, 'Saving decision…', '');
        try {
          await window.PEGASUS_STAFF.reviewApplication({ applicationId: appRow.id, status: decision.value, staffResponse: message.value.trim() });
          toast('Application decision saved.');
          await reload();
        } catch (error) {
          setMsg(stateNode, errText(error, 'The decision could not be saved. Check reviewer permissions.'), 'error');
          save.disabled = false;
        }
      });
      const row = el('div', 'px-admin-actions');
      row.append(fieldWrap('Status', decision), save);
      review.append(row, message, stateNode);
      body.append(review);
    }

    const notesWrap = el('div');
    notesWrap.style.borderTop = '1px solid var(--px-line)';
    notesWrap.style.paddingTop = '10px';
    notesWrap.append(el('h4', '', 'Private management notes'));
    const notesList = el('div', 'px-admin-meta', view.can.notes ? 'Open this section to load notes.' : 'Loading notes…');
    notesWrap.append(notesList);
    let noteForm = null;
    let noteInput = null;
    if (view.can.notes) {
      noteForm = el('form');
      noteForm.style.display = 'grid';
      noteForm.style.gap = '8px';
      noteInput = document.createElement('textarea');
      noteInput.className = 'px-input';
      noteInput.rows = 2;
      noteInput.maxLength = 2000;
      noteInput.required = true;
      noteInput.placeholder = 'Add a private note for the management team';
      noteInput.style.padding = '10px 12px';
      const noteBtn = el('button', 'px-btn px-btn-ghost px-btn-sm', 'Add private note');
      noteBtn.type = 'submit';
      noteForm.addEventListener('submit', async event => {
        event.preventDefault();
        if (!noteInput.value.trim()) return;
        noteBtn.disabled = true;
        try {
          await window.PEGASUS_STAFF.addApplicationNote({ applicationId: appRow.id, note: noteInput.value.trim() });
          noteInput.value = '';
          toast('Private note added.');
          await loadNotes();
        } catch (error) {
          notesList.append(el('p', 'px-form-msg is-error', errText(error, 'Private note could not be saved.')));
        } finally { noteBtn.disabled = false; }
      });
      notesWrap.append(noteForm);
    }
    body.append(notesWrap);

    const historyWrap = el('div');
    historyWrap.style.borderTop = '1px solid var(--px-line)';
    historyWrap.style.paddingTop = '10px';
    historyWrap.append(el('h4', '', 'Decision history'));
    const historyList = el('div', 'px-admin-meta', 'Open this section to load history.');
    historyWrap.append(historyList);
    body.append(historyWrap);

    async function loadNotes() {
      if (!view.can.notes) {
        notesList.textContent = 'Loading notes…';
      }
      notesList.replaceChildren(document.createTextNode('Loading notes…'));
      try {
        const rows = await window.PEGASUS_STAFF.listApplicationNotes(appRow.id);
        const notes = Array.isArray(rows) ? rows : [];
        notesList.replaceChildren();
        if (!notes.length) { notesList.append(el('p', '', 'No private notes yet.')); return; }
        notes.forEach(note => notesList.append(el('p', '', String(note.note || '') + ' — ' + fmtDate(note.created_at))));
      } catch (error) {
        notesList.replaceChildren(el('p', 'px-form-msg is-error', errText(error, 'Private notes could not be loaded.')));
      }
    }

    async function loadHistory() {
      historyList.replaceChildren(document.createTextNode('Loading decision history…'));
      try {
        const rows = await window.PEGASUS_STAFF.getApplicationHistory(appRow.id);
        const list = Array.isArray(rows) ? rows : [];
        historyList.replaceChildren();
        if (!list.length) { historyList.append(el('p', '', 'No previous decisions are recorded.')); return; }
        list.forEach(h => {
          const p = el('p', '', String(h.previous_status || 'Unknown') + ' → ' + String(h.new_status || 'Unknown') + ' · ' + fmtDate(h.created_at));
          if (h.staff_response) p.append(document.createTextNode(' — ' + String(h.staff_response)));
          historyList.append(p);
        });
      } catch (error) {
        historyList.replaceChildren(el('p', 'px-form-msg is-error', errText(error, 'Decision history could not be loaded.')));
      }
    }

    let loaded = false;
    details.addEventListener('toggle', () => {
      if (!details.open || loaded) return;
      loaded = true;
      loadNotes();
      loadHistory();
    });

    details.append(body);
    item.append(details);
    return item;
  }

  /* ---------- Staff roster ---------- */
  function renderRoster() {
    panel.replaceChildren();
    panel.append(el('h2', '', 'Staff roster'));
    panel.append(el('p', '', view.can.manage
      ? 'Add or edit staff profiles shown on the Staff page, link them to website accounts, or remove them from the public roster.'
      : 'Read-only view of staff accounts. Roster changes require the staff management permission.'));

    let accountsList = null;
    let loadAccounts = null;

    if (view.can.manage) {
      const form = el('form');
      form.className = 'px-admin-grid2';
      form.noValidate = false;
      const idInput = document.createElement('input');
      idInput.type = 'hidden';
      idInput.name = 'id';

      const username = document.createElement('input');
      username.className = 'px-input';
      username.name = 'minecraft_username';
      username.required = true;
      username.maxLength = 16;
      username.placeholder = 'Minecraft username';
      username.autocomplete = 'off';
      username.spellcheck = false;

      const role = select('role', [['', 'Choose role'], ...STAFF_ROLES]);
      role.required = true;

      const title = document.createElement('input');
      title.className = 'px-input';
      title.name = 'custom_title';
      title.maxLength = 60;
      title.placeholder = 'Custom title (optional)';

      const authId = document.createElement('input');
      authId.className = 'px-input';
      authId.name = 'auth_user_id';
      authId.maxLength = 36;
      authId.placeholder = 'Website account UUID (optional)';
      authId.autocomplete = 'off';
      authId.spellcheck = false;

      const bio = document.createElement('textarea');
      bio.className = 'px-input';
      bio.name = 'bio';
      bio.rows = 3;
      bio.maxLength = 500;
      bio.placeholder = 'Short bio shown on the Staff page (optional)';
      bio.style.padding = '10px 12px';
      bio.style.gridColumn = '1 / -1';

      const actions = el('div', 'px-admin-actions');
      actions.style.gridColumn = '1 / -1';
      const saveBtn = el('button', 'px-btn px-btn-crimson px-btn-sm', 'Save staff profile');
      saveBtn.type = 'submit';
      const resetBtn = el('button', 'px-btn px-btn-ghost px-btn-sm', 'New / clear form');
      resetBtn.type = 'button';
      const stateNode = el('p', 'px-form-msg');
      stateNode.style.flex = '1 1 100%';
      stateNode.setAttribute('aria-live', 'polite');
      actions.append(saveBtn, resetBtn, stateNode);

      form.append(
        fieldWrap('Minecraft username', username),
        fieldWrap('Staff role', role),
        fieldWrap('Custom title', title),
        fieldWrap('Website account UUID (links a login)', authId),
        fieldWrap('Bio', bio),
        actions
      );

      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!/^[A-Za-z0-9_]{1,16}$/.test(username.value.trim())) { setMsg(stateNode, 'Enter a valid Minecraft username (1–16 letters, numbers or underscores).', 'error'); return; }
        if (!STAFF_ROLES.some(([value]) => value === role.value)) { setMsg(stateNode, 'Choose a valid staff role.', 'error'); return; }
        saveBtn.disabled = true;
        setMsg(stateNode, 'Saving staff profile…', '');
        try {
          await window.PEGASUS_STAFF.saveStaffMember({
            id: idInput.value || null,
            minecraft_username: username.value.trim(),
            role: role.value,
            custom_title: title.value.trim() || null,
            bio: bio.value.trim() || null,
            auth_user_id: authId.value.trim() || null
          });
          toast('Staff profile saved.');
          setMsg(stateNode, 'Saved. The public Staff page will show this profile.', 'ok');
          form.reset();
          idInput.value = '';
          if (loadAccounts) await loadAccounts();
        } catch (error) {
          setMsg(stateNode, errText(error, 'Staff profile could not be saved. Check role permissions.'), 'error');
        } finally { saveBtn.disabled = false; }
      });
      resetBtn.addEventListener('click', () => { form.reset(); idInput.value = ''; setMsg(stateNode, '', ''); });
      panel.append(form);

      form._fill = item => {
        idInput.value = item.id || '';
        username.value = item.minecraft_username || '';
        role.value = item.role || '';
        title.value = item.custom_title || '';
        bio.value = item.bio || '';
        authId.value = item.auth_user_id || '';
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        username.focus({ preventScroll: true });
      };
    }

    accountsList = el('div', 'px-admin-list');
    accountsList.append(loadingBox('Loading staff accounts…'));
    panel.append(accountsList);

    loadAccounts = async function () {
      accountsList.replaceChildren(loadingBox('Loading staff accounts…'));
      try {
        const rows = await window.PEGASUS_STAFF.listStaffAccounts();
        const list = Array.isArray(rows) ? rows : [];
        accountsList.replaceChildren();
        if (!list.length) { accountsList.append(el('p', 'px-admin-meta', 'No staff accounts returned yet.')); return; }
        list.forEach(item => {
          const row = el('article', 'px-admin-item');
          const head = el('div', 'px-admin-item-head');
          head.append(el('h4', '', String(item.minecraft_username || 'Unknown') + ' · ' + (ROLE_LABELS[item.role] || item.role || 'Staff')));
          head.append(statusPill(item.is_active === false ? 'Inactive' : 'Active', item.is_active === false ? 'crimson' : 'green'));
          row.append(head);
          const meta = [item.custom_title ? '“' + item.custom_title + '”' : 'No custom title', item.auth_user_id ? 'Website account linked' : 'No website account linked'];
          row.append(el('div', 'px-admin-meta', meta.join(' · ')));
          if (item.bio) row.append(el('p', '', String(item.bio)));
          if (view.can.manage) {
            const actions = el('div', 'px-admin-actions');
            const edit = el('button', 'px-btn px-btn-ghost px-btn-sm', 'Edit');
            edit.type = 'button';
            edit.addEventListener('click', () => {
              const form = panel.querySelector('form');
              if (form && form._fill) form._fill(item);
            });
            const remove = el('button', 'px-btn px-btn-crimson px-btn-sm', 'Remove from roster');
            remove.type = 'button';
            remove.addEventListener('click', async () => {
              if (!window.confirm('Remove ' + (item.minecraft_username || 'this staff member') + ' from the public roster?')) return;
              remove.disabled = true;
              try {
                await window.PEGASUS_STAFF.removeStaffMember(item.id);
                toast('Staff profile removed from the roster.');
                await loadAccounts();
              } catch (error) {
                toast('Staff profile could not be removed.');
                remove.disabled = false;
              }
            });
            actions.append(edit, remove);
            row.append(actions);
          }
          accountsList.append(row);
        });
      } catch (error) {
        accountsList.replaceChildren(errorBox('Staff accounts unavailable', errText(error, 'Check that migration 001_staff_system.sql is applied and your account can view staff accounts.')));
      }
    };
    loadAccounts();
  }

  /* ---------- Announcements ---------- */
  function renderAnnouncements() {
    panel.replaceChildren();
    panel.append(el('h2', '', 'Staff announcements'));
    panel.append(el('p', '', 'Broadcast a message to registered player accounts. Players receive it in their account notifications.'));

    const form = el('form');
    form.style.display = 'grid';
    form.style.gap = '12px';
    const title = document.createElement('input');
    title.className = 'px-input';
    title.required = true;
    title.maxLength = 120;
    title.placeholder = 'Announcement title';
    const message = document.createElement('textarea');
    message.className = 'px-input';
    message.required = true;
    message.rows = 4;
    message.maxLength = 2000;
    message.placeholder = 'Write the announcement players will see…';
    message.style.padding = '10px 12px';
    const actions = el('div', 'px-admin-actions');
    const submit = el('button', 'px-btn px-btn-crimson px-btn-sm', 'Publish announcement');
    submit.type = 'submit';
    const stateNode = el('p', 'px-form-msg');
    stateNode.style.flex = '1 1 100%';
    stateNode.setAttribute('aria-live', 'polite');
    actions.append(submit, stateNode);
    form.append(fieldWrap('Title', title), fieldWrap('Message', message), actions);

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      submit.disabled = true;
      setMsg(stateNode, 'Publishing announcement securely…', '');
      try {
        const result = await window.PEGASUS_STAFF.createStaffAnnouncement({ title: title.value.trim(), message: message.value.trim() });
        const row = Array.isArray(result) ? result[0] : result;
        const recipients = Number((row && (row.recipient_count ?? row.recipientCount)) ?? 0);
        form.reset();
        setMsg(stateNode, recipients > 0
          ? 'Announcement sent to ' + recipients + ' registered player account' + (recipients === 1 ? '' : 's') + '.'
          : 'Announcement accepted by the database. No eligible recipient accounts were returned.', 'ok');
        toast('Staff announcement published.');
      } catch (error) {
        setMsg(stateNode, errText(error, 'Announcement could not be published. Check staff permissions.'), 'error');
      } finally { submit.disabled = false; }
    });

    panel.append(form);
    panel.append(el('div', 'px-admin-note', 'Only accounts with the staff management permission can publish announcements. The database enforces this on the server.'));
  }

  /* ---------- Tabs ---------- */
  function renderTab(tab) {
    view.tab = tab;
    tabs.querySelectorAll('.px-admin-tab').forEach(btn => btn.setAttribute('aria-selected', String(btn.dataset.tab === tab)));
    if (tab === 'overview') renderOverview();
    else if (tab === 'support') renderSupport();
    else if (tab === 'applications') renderApplications();
    else if (tab === 'roster') renderRoster();
    else if (tab === 'announcements') renderAnnouncements();
  }

  tabs.addEventListener('click', event => {
    const btn = event.target.closest('.px-admin-tab');
    if (!btn || btn.hidden) return;
    renderTab(btn.dataset.tab);
  });

  /* ---------- Boot ---------- */
  function authKey() {
    const a = window.PEGASUS_AUTH || {};
    return a.authenticated === true ? 'in:' + String(a.id || '') : 'out';
  }
  let bootKey = null;
  async function boot() {
    bootKey = authKey();
    const client = window.PEGASUS_SUPABASE_CLIENT || null;
    const errorCode = window.PEGASUS_SUPABASE_ERROR || '';
    if (!client || !client.auth || typeof window.PEGASUS_SUPPORT !== 'object' || typeof window.PEGASUS_STAFF !== 'object' || !window.PEGASUS_SUPPORT || !window.PEGASUS_STAFF) {
      let reason = 'The Supabase URL and public anon key are not configured in js/supabase-config.js, so accounts, tickets and staff tools are not active yet.';
      if (errorCode === 'library-blocked') reason = 'The Supabase client library could not be loaded from its CDN, so admin tools are unavailable right now.';
      else if (errorCode === 'unsafe-key') reason = 'The configured Supabase key was rejected for safety reasons. Use only the public anon key in js/supabase-config.js.';
      showGate('⚙', 'Admin tools are not connected yet', reason, [
        { label: 'Open Support Center', href: 'support.html' },
        { label: 'Back to Home', href: 'index.html' }
      ]);
      return;
    }

    const auth = window.PEGASUS_AUTH || {};
    if (auth.authenticated !== true) {
      showGate('🔑', 'Sign in to open the Admin Dashboard', 'Use your PegasusPvP account. Only accounts with support or staff permissions will see admin tools.', [
        { label: 'Sign in', href: 'login.html?redirect=admin.html', cls: 'px-btn-crimson px-btn-sm' },
        { label: 'Register', href: 'login.html?register=1' }
      ]);
      return;
    }

    const meta = auth.user && auth.user.user_metadata ? auth.user.user_metadata : {};
    view.name = auth.displayName || auth.username || meta.username || meta.display_name || (auth.user && auth.user.email) || 'Staff member';

    const [supportPerm, staffPerm] = await Promise.all([
      window.PEGASUS_SUPPORT.getMyPermissions().catch(() => null),
      window.PEGASUS_STAFF.getMyPermissions().catch(() => null)
    ]);
    view.isSupportAgent = !!(supportPerm && supportPerm.isSupportAgent === true);
    view.isOwner = !!(staffPerm && staffPerm.isOwner === true);
    view.permissions = staffPerm && Array.isArray(staffPerm.permissions) ? staffPerm.permissions : [];
    view.can = {
      review: view.isOwner || view.permissions.includes('applications.review'),
      notes: view.isOwner || view.permissions.includes('applications.notes'),
      manage: view.isOwner || view.permissions.includes('staff.manage'),
      accounts: view.isOwner || view.permissions.includes('staff.accounts.read')
    };

    if (!view.isSupportAgent && !view.isOwner && view.permissions.length === 0) {
      showGate('🛡', 'This account does not have staff permissions', 'You are signed in as ' + view.name + ', but this account has no support or staff-management permissions yet. If you believe this is a mistake, contact the network owner.', [
        { label: 'Back to site', href: 'index.html' },
        { label: 'My account', href: 'login.html' },
        { label: 'Log out', tag: 'button', cls: 'px-btn-crimson px-btn-sm', onClick: signOutAndReload }
      ]);
      return;
    }

    gate.hidden = true;
    app.hidden = false;
    if (userBox) {
      userBox.hidden = false;
      if (userName) userName.textContent = view.name;
      if (userRole) userRole.textContent = view.isOwner ? 'Owner' : (view.isSupportAgent ? 'Support' : 'Staff');
    }

    const visible = {
      support: view.isSupportAgent,
      applications: view.can.review || view.can.notes,
      roster: view.can.manage || view.can.accounts,
      announcements: view.can.manage
    };
    tabs.querySelectorAll('.px-admin-tab').forEach(btn => {
      const key = btn.dataset.tab;
      if (key in visible) btn.hidden = !visible[key];
    });
    renderTab('overview');
  }

  boot();
  window.addEventListener('pegasus:auth-changed', () => {
    if (authKey() !== bootKey) boot();
  });
})();
