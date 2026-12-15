(() => {
  'use strict';
  const form = document.getElementById('supportTicketForm');
  if (!form) return;
  const $ = id => document.getElementById(id);
  const message = $('supportMessage');
  const submit = $('supportSubmit');
  const myStatus = $('supportMyTicketsStatus');
  const myList = $('supportMyTicketsList');
  const reviewPanel = $('supportReviewPanel');
  const queueStatus = $('supportQueueStatus');
  const queueList = $('supportQueueList');
  const queueFilter = $('supportQueueFilter');
  const states = ['Open', 'Under Review', 'Awaiting Player', 'Resolved', 'Closed'];
  const tell = (node, text, error = false) => {
    if (!node) return;
    node.textContent = text;
    node.style.color = error ? '#f18a95' : '';
  };
  const dateLabel = value => {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime()) ? date.toLocaleString() : 'Date unavailable';
  };
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  };
  const api = () => window.PEGASUS_SUPPORT || null;
  const client = () => window.PEGASUS_SUPABASE_CLIENT || null;

  function renderMyTickets(rows) {
    myList.replaceChildren();
    if (!rows.length) {
      myList.append(element('p', 'pg-muted', 'You have not submitted any support requests yet.'));
      return;
    }
    rows.forEach(ticket => {
      const card = element('article', 'pg-account-notification');
      const copy = element('div', 'pg-account-notification-copy');
      const title = element('strong', '', ticket.subject || 'Support request');
      const meta = element('span', '', `${ticket.issue_type || 'Support'} · ${ticket.status || 'Open'} · ${dateLabel(ticket.created_at)}`);
      const detail = element('p', 'pg-muted', ticket.details || '');
      copy.append(title, meta, detail);
      if (ticket.staff_response) copy.append(element('p', 'pg-support-response', `Staff response: ${ticket.staff_response}`));
      const actions = element('div', 'pg-ticket-meta');
      const open = element('a', '', 'Open request details');
      open.href = `ticket.html?id=${encodeURIComponent(ticket.id)}`;
      actions.append(open);
      copy.append(actions);
      card.append(copy);
      card.classList.add('pg-ticket-card');
      myList.append(card);
    });
  }

  function renderQueue(rows) {
    queueList.replaceChildren();
    if (!rows.length) {
      queueList.append(element('p', 'pg-muted', 'No support requests match this filter.'));
      return;
    }
    rows.forEach(ticket => {
      const card = element('article', 'pg-panel pg-panel-body');
      card.style.marginTop = '12px';
      const heading = element('div', 'pg-panel-head');
      heading.append(element('h3', '', ticket.subject || 'Support request'), element('span', 'pg-badge', ticket.status || 'Open'));
      card.append(heading);
      card.append(element('p', 'pg-muted', `${ticket.username || 'Player'} · ${ticket.issue_type || 'Support'} · ${dateLabel(ticket.created_at)}`));
      card.append(element('p', '', ticket.details || ''));
      const controls = element('div', 'pg-form-row');
      const statusLabel = element('label', 'pg-field', 'Status');
      const status = document.createElement('select');
      status.setAttribute('aria-label', 'Ticket status');
      states.forEach(value => { const option = document.createElement('option'); option.value = value; option.textContent = value; status.append(option); });
      status.value = states.includes(ticket.status) ? ticket.status : 'Open';
      statusLabel.append(status);
      const responseLabel = element('label', 'pg-field', 'Private response to player');
      const response = document.createElement('textarea');
      response.maxLength = 2000; response.rows = 3; response.value = ticket.staff_response || '';
      response.placeholder = 'Write a clear response or next step…';
      responseLabel.append(response);
      controls.append(statusLabel, responseLabel);
      const save = element('button', 'pg-btn', 'Save response');
      save.type = 'button';
      save.addEventListener('click', async () => {
        save.disabled = true;
        try {
          await api().updateTicket({ id: ticket.id, status: status.value, response: response.value });
          tell(queueStatus, 'Support request updated. The player will receive a private notification.');
          await refreshQueue();
          await refreshMine();
        } catch (error) { tell(queueStatus, error.message || 'Could not update this request.', true); }
        finally { save.disabled = false; }
      });
      card.append(controls, save);
      queueList.append(card);
    });
  }

  async function refreshMine() {
    const service = api();
    if (!service?.listMyTickets) {
      tell(myStatus, 'Private support tickets are not connected. Configure the existing Supabase client and apply migration 004.');
      myList.replaceChildren();
      return;
    }
    tell(myStatus, 'Loading your requests…');
    try {
      const rows = await service.listMyTickets();
      tell(myStatus, `${rows.length} private request${rows.length === 1 ? '' : 's'}.`);
      renderMyTickets(Array.isArray(rows) ? rows : []);
    } catch (error) {
      tell(myStatus, error.message || 'Your requests could not be loaded.', true);
      myList.replaceChildren();
    }
  }

  async function refreshQueue() {
    if (!reviewPanel || reviewPanel.hidden) return;
    tell(queueStatus, 'Loading review queue…');
    try {
      const rows = await api().listQueue(queueFilter?.value || null);
      tell(queueStatus, `${rows.length} request${rows.length === 1 ? '' : 's'} in this view.`);
      renderQueue(Array.isArray(rows) ? rows : []);
    } catch (error) {
      tell(queueStatus, error.message || 'The support queue could not be loaded.', true);
      queueList.replaceChildren();
    }
  }

  async function refresh() {
    if (!client()?.auth?.getUser) {
      tell(myStatus, 'Sign in to submit and view private support requests. The Supabase client is not yet configured.');
      return;
    }
    try {
      const { data, error } = await client().auth.getUser();
      if (error) throw error;
      if (!data?.user) {
        tell(myStatus, 'Sign in to view your private requests.');
        myList.replaceChildren();
        reviewPanel.hidden = true;
        return;
      }
      await refreshMine();
      const permissions = await api()?.getMyPermissions?.();
      const allowed = permissions?.isSupportAgent === true || permissions?.is_support_agent === true;
      if (reviewPanel) reviewPanel.hidden = !allowed;
      if (allowed) await refreshQueue();
    } catch (error) {
      tell(myStatus, error.message || 'Could not verify your account session.', true);
    }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (!api()?.createTicket) {
      tell(message, 'Support ticketing is not available until the existing Supabase client and migration 004 are configured.', true);
      return;
    }
    submit.disabled = true;
    tell(message, 'Submitting securely…');
    try {
      const created = await api().createTicket({
        type: String(form.elements.type.value),
        subject: String(form.elements.subject.value).trim(),
        details: String(form.elements.details.value).trim()
      });
      form.reset();
      tell(message, `Your request was submitted${created?.id ? ` (#${created.id.slice(0, 8)})` : ''}.`);
      await refreshMine();
    } catch (error) {
      tell(message, error.message || 'Your request could not be submitted.', true);
    } finally { submit.disabled = false; }
  });
  $('supportQueueRefresh')?.addEventListener('click', refreshQueue);
  queueFilter?.addEventListener('change', refreshQueue);
  window.addEventListener('pegasus:auth-changed', refresh);
  window.addEventListener('pegasus:support-service-ready', refresh);
  refresh();
})();
