(() => {
  'use strict';
  const status = document.getElementById('ticketDetailStatus');
  const content = document.getElementById('ticketDetailContent');
  if (!status || !content) return;
  const id = new URLSearchParams(location.search).get('id');
  const message = text => { status.textContent = text; };
  const add = (parent, tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = String(text); parent.append(el); return el; };
  const date = v => { const d = v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d.toLocaleString() : 'Date unavailable'; };
  async function load() {
    if (!id) { message('No support request was selected. Open a ticket from your Support page.'); return; }
    const api = window.PEGASUS_SUPPORT;
    if (!api?.listMyTickets) { message('Your private ticket service is not connected. Configure the existing account client and support migration first.'); return; }
    message('Loading your private request…');
    try {
      const rows = await api.listMyTickets();
      const ticket = (Array.isArray(rows) ? rows : []).find(row => String(row.id) === id);
      if (!ticket) { message('This request was not found in your account. You can only open requests submitted by your own account.'); return; }
      content.replaceChildren();
      const head = add(content,'div','pg-ticket-meta');
      add(head,'span','pg-badge crimson',ticket.status || 'Open');
      add(head,'span','',ticket.issue_type || 'Support request');
      add(head,'span','',`Created ${date(ticket.created_at)}`);
      add(content,'h2','',ticket.subject || 'Support request');
      add(content,'div','pg-ticket-message',ticket.details || 'No details were saved.');
      const response = add(content,'section','pg-ticket-card','');
      add(response,'strong','', 'Support team response');
      add(response,'p','pg-ticket-message',ticket.staff_response || 'The support team has not posted a response yet. New replies and status updates will appear here when available.');
      message(`Private request #${String(ticket.id).slice(0,8)} · Visible only to your account.`);
    } catch (error) { message(error?.message || 'Your request could not be loaded.'); }
  }
  window.addEventListener('pegasus:auth-changed', load);
  window.addEventListener('pegasus:support-service-ready', load);
  load();
})();
