/* PEGASUS GUARD admin dashboard (/admin/guard).
   Every read and action goes through the admin Edge Functions (admin-guard-dashboard,
   admin-approve-payment, admin-revoke-license, admin-reset-device, admin-resend-license)
   with the signed-in user's Supabase Auth access token. The server checks
   app_metadata.guard_admin = true on every request — this page only renders what
   the server returns and never sees key envelopes, digests or the service-role key. */
(() => {
  'use strict';

  const api = window.PEGASUS_GUARD;
  const $ = id => document.getElementById(id);
  const gate = $('guardAdminGate');
  const app = $('guardAdminApp');
  const tabs = $('guardAdminTabs');
  const panel = $('guardAdminPanel');
  const userBox = $('guardAdminUser');
  const userName = $('guardAdminUserName');
  const userRole = $('guardAdminUserRole');
  const dialog = $('guardAdminDialog');
  const dlgKicker = $('guardAdminDialogKicker');
  const dlgTitle = $('guardAdminDialogTitle');
  const dlgText = $('guardAdminDialogText');
  const dlgBody = $('guardAdminDialogBody');
  const dlgActions = $('guardAdminDialogActions');
  if (!api || !gate || !app || !tabs || !panel || !dialog) return;

  const PAGE = 25;
  const PAYMENT_FILTERS = [
    ['', 'Any payment status'],
    ['pending', 'Pending'],
    ['verified', 'Verified'],
    ['rejected', 'Rejected'],
    ['refunded', 'Refunded']
  ];
  const DELIVERY_FILTERS = [
    ['', 'Any delivery status'],
    ['not_ready', 'Not ready'],
    ['waiting', 'Waiting period'],
    ['processing', 'Processing'],
    ['license_issued', 'Licence issued'],
    ['delivered', 'Delivered'],
    ['failed', 'Failed']
  ];
  const AUDIT_FILTERS = [['', 'All actions']].concat(
    Object.keys(api.AUDIT_ACTION_LABELS).map(key => [key, api.AUDIT_ACTION_LABELS[key]])
  );

  const view = {
    tab: 'overview',
    detail: null,
    orders: { search: '', paymentStatus: '', deliveryStatus: '', offset: 0 },
    licenses: { search: '', offset: 0 },
    audit: { actionFilter: '', offset: 0 }
  };

  /* ---------- Small DOM helpers ---------- */

  function button(label, cls, onClick) {
    const btn = api.el('button', cls, label);
    btn.type = 'button';
    btn.addEventListener('click', onClick);
    return btn;
  }

  function linkButton(href, label, cls) {
    const a = api.el('a', cls, label);
    a.href = href;
    return a;
  }

  function kvPair(label, value) {
    const wrap = api.el('div');
    wrap.append(api.el('dt', '', label));
    const dd = api.el('dd');
    if (value && typeof value === 'object' && value.nodeType) dd.append(value);
    else dd.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    wrap.append(dd);
    return wrap;
  }

  function kvList(pairs) {
    const dl = api.el('dl', 'gd-kv');
    pairs.forEach(pair => dl.append(kvPair(pair[0], pair[1])));
    return dl;
  }

  function card(title, children) {
    const section = api.el('section', 'gd-detail-card');
    section.append(api.el('h3', '', title));
    (children || []).forEach(child => section.append(child));
    return section;
  }

  function listCard(title, items, renderItem, emptyText, wide) {
    const section = api.el('section', 'gd-detail-card' + (wide ? ' is-wide' : ''));
    section.append(api.el('h3', '', title));
    if (!items || !items.length) {
      section.append(api.el('p', '', emptyText || 'None recorded.'));
      return section;
    }
    const list = api.el('div', 'gd-mini-list');
    items.forEach(item => list.append(renderItem(item)));
    section.append(list);
    return section;
  }

  function mini(strongText, lines, mono) {
    const node = api.el('div', 'gd-mini');
    node.append(api.el('strong', mono ? 'gd-mono' : '', strongText));
    (lines || []).filter(Boolean).forEach(text => node.append(api.el('span', '', text)));
    return node;
  }

  function fieldWrap(labelText, control) {
    const label = api.el('label', 'px-field');
    label.append(api.el('span', '', labelText), control);
    return label;
  }

  function inputBox(value, placeholder, maxLength) {
    const node = api.el('input', 'px-input');
    node.type = 'text';
    if (value) node.value = value;
    if (placeholder) node.placeholder = placeholder;
    node.maxLength = maxLength || 120;
    return node;
  }

  function selectBox(options, value) {
    const node = api.el('select', 'px-select');
    options.forEach(pair => {
      const option = document.createElement('option');
      option.value = pair[0];
      option.textContent = pair[1];
      node.append(option);
    });
    node.value = value || '';
    return node;
  }

  function pager(total, offset, limit, onOffset) {
    const count = Number(total) || 0;
    const row = api.el('div', 'px-admin-item-head');
    const from = count ? offset + 1 : 0;
    const to = Math.min(count, offset + limit);
    row.append(api.el('span', 'px-admin-meta', 'Showing ' + from + '–' + to + ' of ' + count));
    if (count > limit) {
      const actions = api.el('div', 'gd-actions');
      const prev = button('← Previous', 'px-btn px-btn-ghost px-btn-sm', () => onOffset(Math.max(0, offset - limit)));
      prev.disabled = offset <= 0;
      const next = button('Next →', 'px-btn px-btn-ghost px-btn-sm', () => onOffset(offset + limit));
      next.disabled = offset + limit >= count;
      actions.append(prev, next);
      row.append(actions);
    }
    return row;
  }

  /* ---------- Gate ---------- */

  function showGate(iconText, title, text, actions) {
    gate.hidden = false;
    app.hidden = true;
    gate.replaceChildren();
    const icon = api.el('span', 'px-admin-gate-icon', iconText);
    icon.setAttribute('aria-hidden', 'true');
    gate.append(icon, api.el('h2', '', title), api.el('p', '', text));
    const row = api.el('div', 'px-admin-actions');
    row.style.justifyContent = 'center';
    (actions || []).forEach(action => {
      const btn = api.el(action.tag || 'a', 'px-btn ' + (action.cls || 'px-btn-ghost px-btn-sm'), action.label);
      if (action.href) btn.href = action.href;
      if (action.onClick) { btn.type = 'button'; btn.addEventListener('click', action.onClick); }
      row.append(btn);
    });
    gate.append(row);
  }

  async function signOutAndReload() {
    const client = window.PEGASUS_SUPABASE_CLIENT;
    try { if (client && client.auth && client.auth.signOut) await client.auth.signOut(); } catch (_) { /* ignore */ }
    window.location.reload();
  }

  function isAuthError(err) {
    if (!err) return false;
    if (err.code === 'not_signed_in' || err.code === 'admin_required') return true;
    return err.status === 401 || err.status === 403;
  }

  function renderLoading(text) {
    panel.replaceChildren();
    const box = api.el('div', 'px-empty');
    box.append(api.el('strong', '', text || 'Loading…'));
    panel.append(box);
  }

  function renderLoadError(err, retry) {
    panel.replaceChildren();
    const box = api.el('div', 'px-error');
    box.append(
      api.el('strong', '', 'This section could not be loaded'),
      api.el('p', '', api.errorText(err, 'The dashboard request failed.')),
      button('Try again', 'px-btn px-btn-ghost px-btn-sm', retry)
    );
    box.lastChild.style.marginTop = '8px';
    panel.append(box);
  }

  function handleLoadError(err, retry) {
    if (isAuthError(err)) { boot(); return; }
    renderLoadError(err, retry);
  }

  /* ---------- Dialog plumbing ---------- */

  function openDialog(options) {
    dlgKicker.textContent = options.kicker || 'PEGASUS GUARD Admin';
    dlgTitle.textContent = options.title || '';
    dlgText.textContent = options.text || '';
    dlgText.hidden = !options.text;
    dlgBody.replaceChildren();
    dlgActions.replaceChildren();
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function closeDialog() {
    if (typeof dialog.close === 'function') {
      if (dialog.open) dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
  }

  dialog.addEventListener('close', () => {
    // When a follow-up dialog is opened right after close(), keep its content.
    if (!dialog.open) {
      dlgBody.replaceChildren();
      dlgActions.replaceChildren();
    }
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) closeDialog();
  });
  const staticClose = dialog.querySelector('[data-dialog-close]');
  if (staticClose) staticClose.addEventListener('click', closeDialog);

  function promptAction(options) {
    openDialog({
      kicker: options.kicker,
      title: options.title,
      text: options.text
    });
    const msg = api.el('p', 'px-form-msg');
    msg.setAttribute('role', 'status');
    let reasonInput = null;
    if (options.requireReason) {
      const field = api.el('label', 'px-field');
      field.append(api.el('span', '', 'Reason (required — recorded in the admin audit log)'));
      reasonInput = api.el('textarea', 'px-input');
      reasonInput.maxLength = 300;
      reasonInput.rows = 3;
      reasonInput.placeholder = options.reasonPlaceholder || 'Why is this action needed?';
      reasonInput.id = 'guardDialogReason';
      field.append(reasonInput);
      dlgBody.append(field);
    }
    const inputs = {};
    (options.extraFields || []).forEach(def => {
      const control = inputBox(def.value, def.placeholder, def.maxLength);
      const field = fieldWrap(def.label, control);
      dlgBody.append(field);
      inputs[def.id] = control;
    });
    dlgBody.append(msg);

    const cancel = button('Cancel', 'px-btn px-btn-ghost', closeDialog);
    const confirm = button(options.confirmLabel || 'Confirm', 'px-btn ' + (options.confirmClass || 'px-btn-gold'), async () => {
      msg.textContent = '';
      msg.classList.remove('is-error');
      const values = {};
      Object.keys(inputs).forEach(id => { values[id] = inputs[id].value.trim(); });
      if (reasonInput) {
        values.reason = reasonInput.value.trim();
        if (values.reason.length < 3) {
          msg.textContent = 'A reason of at least 3 characters is required — it is stored in the audit log.';
          msg.classList.add('is-error');
          reasonInput.focus();
          return;
        }
      }
      confirm.disabled = true;
      cancel.disabled = true;
      const original = confirm.textContent;
      confirm.textContent = 'Working…';
      try {
        const result = await options.onSubmit(values);
        closeDialog();
        if (options.afterSuccess) options.afterSuccess(result);
      } catch (err) {
        confirm.disabled = false;
        cancel.disabled = false;
        confirm.textContent = original;
        msg.textContent = api.errorText(err, 'The action could not be completed.');
        msg.classList.add('is-error');
        if (isAuthError(err)) { closeDialog(); boot(); }
      }
    });
    dlgActions.append(cancel, confirm);
    if (reasonInput) {
      window.setTimeout(() => { try { reasonInput.focus(); } catch (_) { /* ignore */ } }, 40);
    }
  }

  function showRevealedKey(data) {
    openDialog({
      kicker: 'Audited key reveal',
      title: 'Licence key',
      text: 'This reveal was written to the admin audit log (reveal_license_key) before the key was released. Close the dialog when done — the key is not stored anywhere on this page.'
    });
    dlgBody.append(api.el('code', 'gd-key', String(data.licenseKey || '')));
    const row = api.el('div', 'gd-actions');
    row.append(button('Copy licence key', 'px-btn px-btn-gold px-btn-sm', () => api.copy(data.licenseKey, 'Licence key copied')));
    dlgBody.append(row);
    dlgBody.append(api.el('p', 'gd-note', 'Revealed at ' + api.dateTime(data.revealedAt) + ' · audited: ' + (data.audited ? 'yes' : 'no')));
    dlgActions.append(button('Close', 'px-btn px-btn-ghost', closeDialog));
  }

  /* ---------- Admin actions ---------- */

  function approvePayment(order) {
    promptAction({
      title: 'Approve payment — ' + order.orderCode,
      text: 'Approve ' + api.money(order.priceCents, order.currency) + ' from ' + order.customerEmail + '? Approval marks the payment verified on the server and starts the 30-minute waiting period; the backend issues the licence and sends the licence e-mail afterwards.',
      confirmLabel: 'Approve payment',
      confirmClass: 'px-btn-gold',
      requireReason: true,
      reasonPlaceholder: 'How was the payment checked? (e.g. GCash receipt verified)',
      extraFields: [
        { id: 'reference', label: 'Payment reference (optional)', value: order.paymentReference || '', placeholder: 'Receipt, transfer or e-wallet reference' },
        { id: 'provider', label: 'Payment provider (optional)', value: order.paymentProvider || 'manual', maxLength: 40 }
      ],
      onSubmit: values => {
        const body = { orderId: order.id, reason: values.reason };
        if (values.reference) body.reference = values.reference;
        if (values.provider) body.provider = values.provider;
        return api.callAdmin('admin-approve-payment', body);
      },
      afterSuccess: result => {
        api.toast(result && result.alreadyVerified ? 'This payment was already verified.' : 'Payment approved — the server waiting period has started.');
        refreshCurrent();
      }
    });
  }

  function revokeLicense(lic) {
    promptAction({
      title: 'Revoke licence — ' + (lic.orderCode || ''),
      text: 'Revoke the licence for ' + lic.customerEmail + '? The licence stops being valid on the next online check and its device binding is revoked. This cannot be undone from the dashboard.',
      confirmLabel: 'Revoke licence',
      confirmClass: 'px-btn-crimson',
      requireReason: true,
      reasonPlaceholder: 'Why is this licence being revoked? (e.g. shared or leaked key)',
      onSubmit: values => api.callAdmin('admin-revoke-license', { licenseId: lic.id, reason: values.reason }),
      afterSuccess: result => {
        api.toast(result && result.outcome === 'already_revoked' ? 'The licence was already revoked.' : 'Licence revoked.');
        refreshCurrent();
      }
    });
  }

  function resetDevice(lic) {
    const used = Number(lic.resetsInLast365Days) || 0;
    const remaining = lic.resetsRemainingInWindow !== undefined && lic.resetsRemainingInWindow !== null
      ? String(lic.resetsRemainingInWindow) : String(Math.max(0, 2 - used));
    promptAction({
      title: 'Reset device binding — ' + (lic.orderCode || ''),
      text: 'Unbind the PC from this licence for ' + lic.customerEmail + '? ' + used + ' of 2 resets are used in the last 365 days (' + remaining + ' remaining). The old PC is unbound immediately and must activate again; the limit is enforced on the server.',
      confirmLabel: 'Reset device binding',
      confirmClass: 'px-btn-crimson',
      requireReason: true,
      reasonPlaceholder: 'Why is the device being reset? (e.g. customer replaced PC)',
      onSubmit: values => api.callAdmin('admin-reset-device', { licenseId: lic.id, reason: values.reason }),
      afterSuccess: result => {
        const r = result || {};
        api.toast('Device binding reset — ' + (r.resetsInLast365Days ?? used) + ' of 2 resets used in 365 days (' + (r.resetsRemainingInWindow ?? remaining) + ' remaining).');
        refreshCurrent();
      }
    });
  }

  function resendLicense(lic) {
    promptAction({
      title: 'Resend licence e-mail — ' + (lic.orderCode || ''),
      text: 'Send "Your PEGASUS GUARD License Is Ready" again to ' + lic.customerEmail + ' for order ' + (lic.orderCode || '') + '? The licence key inside is unchanged.',
      confirmLabel: 'Resend e-mail',
      confirmClass: 'px-btn-gold',
      requireReason: true,
      reasonPlaceholder: 'Why is the licence e-mail being resent? (e.g. customer did not receive it)',
      onSubmit: values => api.callAdmin('admin-resend-license', { licenseId: lic.id, reason: values.reason }),
      afterSuccess: result => {
        api.toast('Licence e-mail status: ' + ((result && result.status) || 'queued') + '.');
        refreshCurrent();
      }
    });
  }

  function revealKey(lic) {
    promptAction({
      title: 'Reveal licence key — ' + (lic.orderCode || ''),
      text: 'The stored key for ' + lic.customerEmail + ' is decrypted on the server. The reveal is recorded in the admin audit log before the key is shown, and the plaintext key is never included in normal dashboard responses.',
      confirmLabel: 'Reveal key',
      confirmClass: 'px-btn-gold',
      requireReason: true,
      reasonPlaceholder: 'Why do you need the plaintext key? (e.g. customer support request)',
      onSubmit: values => api.callAdmin('admin-guard-dashboard', { action: 'reveal_key', licenseId: lic.id, reason: values.reason }),
      afterSuccess: result => {
        showRevealedKey(result || {});
        api.toast('Licence key revealed — the reveal was audited.');
        refreshCurrent();
      }
    });
  }

  function refreshCurrent() {
    if (view.detail) return openDetail(view.detail.query, view.detail.fromTab);
    return renderTab(view.tab);
  }

  /* ---------- Overview ---------- */

  async function loadOverview() {
    renderLoading('Loading the PEGASUS GUARD overview…');
    try {
      const data = await api.callAdmin('admin-guard-dashboard', { action: 'overview' });
      renderOverview(data);
    } catch (err) {
      handleLoadError(err, loadOverview);
    }
  }

  function renderOverview(data) {
    panel.replaceChildren();
    const head = api.el('div', 'px-admin-item-head');
    head.append(api.el('h2', '', 'Overview'));
    head.append(button('Refresh', 'px-btn px-btn-ghost px-btn-sm', loadOverview));
    panel.append(head);

    const counts = data.counts || {};
    const stats = api.el('div', 'gd-stats');
    [
      ['totalOrders', 'Total orders', ''],
      ['verifiedPayments', 'Verified payments', 'is-ok'],
      ['pendingPayments', 'Pending payments', Number(counts.pendingPayments) > 0 ? 'is-warn' : ''],
      ['activeLicenses', 'Active licences', ''],
      ['activatedDevices', 'Activated devices', ''],
      ['revokedLicenses', 'Revoked licences', Number(counts.revokedLicenses) > 0 ? 'is-warn' : ''],
      ['pendingEmailDeliveries', 'Pending e-mails', ''],
      ['failedEmailDeliveries', 'Failed e-mails', Number(counts.failedEmailDeliveries) > 0 ? 'is-warn' : ''],
      ['pendingResetRequests', 'Pending reset requests', Number(counts.pendingResetRequests) > 0 ? 'is-warn' : '']
    ].forEach(entry => {
      const stat = api.el('div', 'gd-stat ' + entry[2]);
      stat.append(api.el('strong', '', String(Number(counts[entry[0]]) || 0)), api.el('span', '', entry[1]));
      stats.append(stat);
    });
    panel.append(stats);
    panel.append(api.el('p', 'gd-note', 'Counts were generated on the server at ' + api.dateTime(data.generatedAt) + '.'));

    panel.append(api.el('h3', '', 'Pending reset requests'));
    const requests = data.pendingResetRequests || [];
    if (!requests.length) {
      panel.append(api.el('p', '', 'No pending reset requests. Customers send requests from the order status page; each approved reset unbinds the old PC and counts toward the 2-per-365-days limit.'));
      return;
    }
    const list = api.el('div', 'px-admin-list');
    requests.forEach(request => {
      const item = api.el('article', 'px-admin-item');
      const itemHead = api.el('div', 'px-admin-item-head');
      itemHead.append(api.el('h4', '', (request.customer_email || '—') + ' · licence ' + String(request.license_id || '').slice(0, 8) + '…'));
      const pills = api.el('div', 'gd-pill-row');
      pills.append(api.el('span', 'px-pill px-pill-gold', 'Pending'));
      itemHead.append(pills);
      item.append(itemHead);
      item.append(api.el('span', 'px-admin-meta', 'Requested ' + api.dateTime(request.created_at) + (request.reason ? ' · reason: ' + request.reason : ' · no reason given')));
      const actions = api.el('div', 'px-admin-actions');
      actions.append(button('Open licence', 'px-btn px-btn-gold px-btn-sm', () => openDetail({ licenseId: request.license_id }, 'overview')));
      item.append(actions);
      list.append(item);
    });
    panel.append(list);
  }

  /* ---------- Orders tab ---------- */

  async function loadOrders() {
    renderLoading('Loading orders…');
    try {
      const body = { action: 'orders', limit: PAGE, offset: view.orders.offset };
      if (view.orders.search) body.search = view.orders.search;
      if (view.orders.paymentStatus) body.paymentStatus = view.orders.paymentStatus;
      if (view.orders.deliveryStatus) body.deliveryStatus = view.orders.deliveryStatus;
      const data = await api.callAdmin('admin-guard-dashboard', body);
      renderOrders(data || {});
    } catch (err) {
      handleLoadError(err, loadOrders);
    }
  }

  function renderOrderItem(order) {
    const item = api.el('article', 'px-admin-item');
    const head = api.el('div', 'px-admin-item-head');
    head.append(api.el('h4', '', String(order.orderCode || '') + ' · ' + String(order.customerEmail || '')));
    const pills = api.el('div', 'gd-pill-row');
    pills.append(
      api.statusPill(api.PAYMENT_LABELS, order.paymentStatus),
      api.statusPill(api.DELIVERY_LABELS, order.deliveryStatus)
    );
    if (order.license) {
      pills.append(
        api.statusPill(api.LICENSE_STATUS_LABELS, order.license.status),
        api.statusPill(api.ACTIVATION_LABELS, order.license.activationStatus)
      );
    }
    head.append(pills);
    item.append(head);

    const meta = api.el('span', 'px-admin-meta');
    meta.append(
      document.createTextNode(
        api.money(order.priceCents, order.currency) +
        ' · Created ' + api.dateTime(order.createdAt) +
        ' · Ref ' + (order.paymentReference || '—') +
        ' · Delivery not before ' + api.dateTime(order.deliveryNotBefore)
      )
    );
    item.append(meta);

    const actions = api.el('div', 'px-admin-actions');
    actions.append(button('Details', 'px-btn px-btn-ghost px-btn-sm', () => openDetail({ orderId: order.id }, 'orders')));
    if (order.paymentStatus === 'pending') {
      actions.append(button('Approve payment…', 'px-btn px-btn-gold px-btn-sm', () => approvePayment(order)));
    }
    item.append(actions);
    return item;
  }

  function renderOrders(data) {
    panel.replaceChildren();
    const head = api.el('div', 'px-admin-item-head');
    head.append(api.el('h2', '', 'Orders'));
    head.append(button('Refresh', 'px-btn px-btn-ghost px-btn-sm', loadOrders));
    panel.append(head);

    const form = api.el('form', 'px-admin-toolbar');
    const searchInput = inputBox(view.orders.search, 'Order ID, Gmail or UUID', 120);
    searchInput.type = 'search';
    const paymentSelect = selectBox(PAYMENT_FILTERS, view.orders.paymentStatus);
    const deliverySelect = selectBox(DELIVERY_FILTERS, view.orders.deliveryStatus);
    form.append(
      fieldWrap('Search', searchInput),
      fieldWrap('Payment status', paymentSelect),
      fieldWrap('Delivery status', deliverySelect)
    );
    const searchBtn = api.el('button', 'px-btn px-btn-gold px-btn-sm', 'Search');
    searchBtn.type = 'submit';
    const resetBtn = button('Reset', 'px-btn px-btn-ghost px-btn-sm', () => {
      view.orders = { search: '', paymentStatus: '', deliveryStatus: '', offset: 0 };
      loadOrders();
    });
    form.append(searchBtn, resetBtn);
    form.addEventListener('submit', event => {
      event.preventDefault();
      view.orders.search = searchInput.value.trim();
      view.orders.paymentStatus = paymentSelect.value;
      view.orders.deliveryStatus = deliverySelect.value;
      view.orders.offset = 0;
      loadOrders();
    });
    panel.append(form);

    const limit = Number(data.limit) || PAGE;
    panel.append(pager(data.total, view.orders.offset, limit, offset => { view.orders.offset = offset; loadOrders(); }));

    const orders = data.orders || [];
    if (!orders.length) {
      const empty = api.el('div', 'px-empty');
      empty.append(
        api.el('strong', '', 'No orders match this search'),
        api.el('p', '', 'Try a different Order ID, Gmail fragment or UUID, or clear the status filters.')
      );
      panel.append(empty);
      return;
    }
    const list = api.el('div', 'px-admin-list');
    orders.forEach(order => list.append(renderOrderItem(order)));
    panel.append(list);
  }

  /* ---------- Licences tab ---------- */

  async function loadLicenses() {
    renderLoading('Loading licences…');
    try {
      const body = { action: 'licenses', limit: PAGE, offset: view.licenses.offset };
      if (view.licenses.search) body.search = view.licenses.search;
      const data = await api.callAdmin('admin-guard-dashboard', body);
      renderLicenses(data || {});
    } catch (err) {
      handleLoadError(err, loadLicenses);
    }
  }

  function renderLicenseItem(lic) {
    const item = api.el('article', 'px-admin-item');
    const head = api.el('div', 'px-admin-item-head');
    head.append(api.el('h4', '', String(lic.customerEmail || '') + ' · ' + String(lic.orderCode || '')));
    const used = Number(lic.resetsInLast365Days) || 0;
    const pills = api.el('div', 'gd-pill-row');
    pills.append(
      api.statusPill(api.LICENSE_STATUS_LABELS, lic.status),
      api.statusPill(api.ACTIVATION_LABELS, lic.activationStatus),
      api.el('span', 'px-pill ' + (used >= 2 ? 'px-pill-crimson' : 'px-pill-ice'), 'Resets ' + used + '/2 in 365 days')
    );
    head.append(pills);
    item.append(head);

    const meta = api.el('span', 'px-admin-meta');
    meta.append(
      document.createTextNode('Key '),
      api.el('code', 'gd-mono', lic.maskedLicenseKey || 'PG-••••-••••-••••-••••'),
      document.createTextNode(' · fingerprint ' + api.shortHash(lic.deviceFingerprint, 12) + ' · activated ' + api.dateTime(lic.activatedAt) + ' · last verified ' + api.dateTime(lic.lastVerifiedAt))
    );
    item.append(meta);

    const actions = api.el('div', 'px-admin-actions');
    actions.append(button('Details', 'px-btn px-btn-ghost px-btn-sm', () => openDetail({ licenseId: lic.id }, 'licenses')));
    actions.append(button('Reveal key…', 'px-btn px-btn-gold px-btn-sm', () => revealKey(lic)));
    actions.append(button('Resend e-mail…', 'px-btn px-btn-ghost px-btn-sm', () => resendLicense(lic)));
    if (lic.status === 'active' && lic.activationStatus === 'active') {
      actions.append(button('Reset device…', 'px-btn px-btn-ghost px-btn-sm', () => resetDevice(lic)));
    }
    if (lic.status !== 'revoked') {
      actions.append(button('Revoke…', 'px-btn px-btn-crimson px-btn-sm', () => revokeLicense(lic)));
    }
    item.append(actions);
    return item;
  }

  function renderLicenses(data) {
    panel.replaceChildren();
    const head = api.el('div', 'px-admin-item-head');
    head.append(api.el('h2', '', 'Licences'));
    head.append(button('Refresh', 'px-btn px-btn-ghost px-btn-sm', loadLicenses));
    panel.append(head);

    const form = api.el('form', 'px-admin-toolbar');
    const searchInput = inputBox(view.licenses.search, 'Gmail, Order ID or licence UUID', 120);
    searchInput.type = 'search';
    form.append(fieldWrap('Search', searchInput));
    const searchBtn = api.el('button', 'px-btn px-btn-gold px-btn-sm', 'Search');
    searchBtn.type = 'submit';
    form.append(searchBtn, button('Reset', 'px-btn px-btn-ghost px-btn-sm', () => {
      view.licenses = { search: '', offset: 0 };
      loadLicenses();
    }));
    form.addEventListener('submit', event => {
      event.preventDefault();
      view.licenses.search = searchInput.value.trim();
      view.licenses.offset = 0;
      loadLicenses();
    });
    panel.append(form);

    const limit = Number(data.limit) || PAGE;
    panel.append(pager(data.total, view.licenses.offset, limit, offset => { view.licenses.offset = offset; loadLicenses(); }));

    const licenses = data.licenses || [];
    if (!licenses.length) {
      const empty = api.el('div', 'px-empty');
      empty.append(
        api.el('strong', '', 'No licences match this search'),
        api.el('p', '', 'Licences appear here once the backend issues them after a verified payment and waiting period.')
      );
      panel.append(empty);
      return;
    }
    const list = api.el('div', 'px-admin-list');
    licenses.forEach(lic => list.append(renderLicenseItem(lic)));
    panel.append(list);
  }

  /* ---------- Audit tab ---------- */

  async function loadAudit() {
    renderLoading('Loading the audit log…');
    try {
      const body = { action: 'audit', limit: PAGE, offset: view.audit.offset };
      if (view.audit.actionFilter) body.actionFilter = view.audit.actionFilter;
      const data = await api.callAdmin('admin-guard-dashboard', body);
      renderAudit(data || {});
    } catch (err) {
      handleLoadError(err, loadAudit);
    }
  }

  function renderAuditEntry(entry) {
    const metadata = entry.metadata && typeof entry.metadata === 'object' && Object.keys(entry.metadata).length
      ? JSON.stringify(entry.metadata, null, 2)
      : '';
    const node = api.el('article', 'px-admin-item');
    const head = api.el('div', 'px-admin-item-head');
    head.append(api.el('h4', '', (api.AUDIT_ACTION_LABELS[entry.action] || entry.action || 'Action') + ' · ' + (entry.admin_email || 'admin')));
    const pills = api.el('div', 'gd-pill-row');
    pills.append(api.el('span', 'px-pill px-pill-gold', String(entry.action || 'action')));
    if (entry.orderCode) pills.append(api.el('span', 'px-pill px-pill-ice', entry.orderCode));
    head.append(pills);
    node.append(head);
    const lines = [];
    if (entry.customerEmail) lines.push('Customer ' + entry.customerEmail);
    if (entry.reason) lines.push('Reason: ' + entry.reason);
    lines.push('Recorded ' + api.dateTime(entry.created_at));
    if (entry.target_license_id) lines.push('Licence ' + entry.target_license_id);
    node.append(api.el('span', 'px-admin-meta', lines.join(' · ')));
    if (metadata) {
      const details = document.createElement('details');
      details.append(api.el('summary', '', 'Metadata'));
      const pre = api.el('pre', '', metadata);
      details.append(pre);
      node.append(details);
    }
    return node;
  }

  function renderAudit(data) {
    panel.replaceChildren();
    const head = api.el('div', 'px-admin-item-head');
    head.append(api.el('h2', '', 'Admin audit log'));
    head.append(button('Refresh', 'px-btn px-btn-ghost px-btn-sm', loadAudit));
    panel.append(head);

    const form = api.el('form', 'px-admin-toolbar');
    const actionSelect = selectBox(AUDIT_FILTERS, view.audit.actionFilter);
    form.append(fieldWrap('Action', actionSelect));
    const filterBtn = api.el('button', 'px-btn px-btn-gold px-btn-sm', 'Filter');
    filterBtn.type = 'submit';
    form.append(filterBtn);
    form.addEventListener('submit', event => {
      event.preventDefault();
      view.audit.actionFilter = actionSelect.value;
      view.audit.offset = 0;
      loadAudit();
    });
    panel.append(form);

    const limit = Number(data.limit) || PAGE;
    panel.append(pager(data.total, view.audit.offset, limit, offset => { view.audit.offset = offset; loadAudit(); }));

    const entries = data.entries || [];
    if (!entries.length) {
      const empty = api.el('div', 'px-empty');
      empty.append(
        api.el('strong', '', 'No audit entries yet'),
        api.el('p', '', 'Approvals, revocations, resets, e-mail resends and key reveals are recorded here automatically.')
      );
      panel.append(empty);
      return;
    }
    const list = api.el('div', 'px-admin-list');
    entries.forEach(entry => list.append(renderAuditEntry(entry)));
    panel.append(list);
  }

  /* ---------- Detail view ---------- */

  async function openDetail(query, fromTab) {
    view.detail = { query, fromTab };
    renderLoading('Loading order details…');
    try {
      const body = Object.assign({ action: 'detail' }, query);
      const data = await api.callAdmin('admin-guard-dashboard', body);
      renderDetail(data || {}, fromTab);
    } catch (err) {
      handleLoadError(err, () => openDetail(query, fromTab));
    }
  }

  function backLabel(tab) {
    if (tab === 'overview') return 'Back to overview';
    if (tab === 'licenses') return 'Back to licences';
    if (tab === 'audit') return 'Back to audit log';
    return 'Back to orders';
  }

  function renderDetail(data, fromTab) {
    panel.replaceChildren();
    const order = data.order || {};
    const license = data.license || null;
    const resetsSummary = data.resetsSummary || null;
    const licActions = license ? Object.assign({}, license, resetsSummary || {}) : null;

    const top = api.el('div', 'px-admin-item-head');
    top.append(api.el('h2', '', String(order.orderCode || '') + ' · ' + String(order.customerEmail || '')));
    top.append(button('← ' + backLabel(fromTab), 'px-btn px-btn-ghost px-btn-sm', () => renderTab(fromTab)));
    panel.append(top);

    const pills = api.el('div', 'gd-pill-row');
    pills.append(
      api.statusPill(api.PAYMENT_LABELS, order.paymentStatus),
      api.statusPill(api.DELIVERY_LABELS, order.deliveryStatus)
    );
    if (license) {
      pills.append(
        api.statusPill(api.LICENSE_STATUS_LABELS, license.status),
        api.statusPill(api.ACTIVATION_LABELS, license.activationStatus)
      );
    }
    panel.append(pills);

    const grid = api.el('div', 'gd-detail-grid');

    grid.append(card('Order', [kvList([
      ['Order ID', api.el('span', 'gd-mono', order.id || '—')],
      ['Product', order.product || '—'],
      ['Price', api.money(order.priceCents, order.currency)],
      ['Payment status', api.statusPill(api.PAYMENT_LABELS, order.paymentStatus)],
      ['Payment provider', order.paymentProvider || '—'],
      ['Payment reference', order.paymentReference || '—'],
      ['Paid at', api.dateTime(order.paidAt)],
      ['Verified at', api.dateTime(order.verifiedAt)],
      ['Verified by', order.verifiedBy || '—'],
      ['Delivery status', api.statusPill(api.DELIVERY_LABELS, order.deliveryStatus)],
      ['Delivery not before', api.dateTime(order.deliveryNotBefore)],
      ['Created', api.dateTime(order.createdAt)],
      ['Updated', api.dateTime(order.updatedAt)]
    ])]));

    if (license) {
      const licCard = api.el('section', 'gd-detail-card');
      licCard.append(api.el('h3', '', 'Licence'));
      licCard.append(kvList([
        ['Licence ID', api.el('span', 'gd-mono', license.id || '—')],
        ['Licence key', api.el('code', 'gd-mono', license.maskedLicenseKey || 'PG-••••-••••-••••-••••')],
        ['Status', api.statusPill(api.LICENSE_STATUS_LABELS, license.status)],
        ['Activation', api.statusPill(api.ACTIVATION_LABELS, license.activationStatus)],
        ['Device fingerprint (hashed)', api.el('span', 'gd-mono', license.deviceFingerprint || '—')],
        ['Fingerprint version', license.fingerprintVersion === null || license.fingerprintVersion === undefined ? '—' : String(license.fingerprintVersion)],
        ['App version', license.appVersion || '—'],
        ['Activated at', api.dateTime(license.activatedAt)],
        ['Last verified', api.dateTime(license.lastVerifiedAt)],
        ['Revoked at', api.dateTime(license.revokedAt)],
        ['Revoked reason', license.revokedReason || '—'],
        ['Resets in last 365 days', resetsSummary ? resetsSummary.resetsInLast365Days + ' of 2 used' : '—'],
        ['Resets remaining', resetsSummary ? String(resetsSummary.resetsRemainingInWindow) : '—']
      ]));
      const row = api.el('div', 'px-admin-actions');
      row.append(
        button('Reveal key…', 'px-btn px-btn-gold px-btn-sm', () => revealKey(licActions)),
        button('Resend e-mail…', 'px-btn px-btn-ghost px-btn-sm', () => resendLicense(licActions))
      );
      if (license.status === 'active' && license.activationStatus === 'active') {
        row.append(button('Reset device…', 'px-btn px-btn-ghost px-btn-sm', () => resetDevice(licActions)));
      }
      if (license.status !== 'revoked') {
        row.append(button('Revoke licence…', 'px-btn px-btn-crimson px-btn-sm', () => revokeLicense(licActions)));
      }
      licCard.append(row);
      grid.append(licCard);
    } else {
      grid.append(card('Licence', [
        api.el('p', '', 'No licence has been issued for this order yet. Licences are created by the backend after a verified payment and the 30-minute waiting period.')
      ]));
    }

    grid.append(listCard('Activations', data.activations, a => mini(
      a.device_fingerprint_hash || '—',
      [
        'Fingerprint v' + (a.fingerprint_version ?? '—') + ' · app ' + (a.app_version || '—') + ' · activated ' + api.dateTime(a.activated_at),
        'Last verified ' + api.dateTime(a.last_verified_at) + (a.revoked_at ? ' · revoked ' + api.dateTime(a.revoked_at) + (a.revoked_reason ? ' (' + a.revoked_reason + ')' : '') : '')
      ],
      true
    ), 'No device activations recorded.'));

    grid.append(listCard('Device resets', data.resets, r => mini(
      api.dateTime(r.reset_at) + ' · ' + (r.admin_email || 'admin'),
      [
        'Previous fingerprint: ' + (r.previous_fingerprint || '—'),
        'Reason: ' + (r.reason || '—')
      ]
    ), 'No device resets recorded.'));

    grid.append(listCard('E-mail deliveries', data.deliveries, d => mini(
      (d.template || 'delivery') + ' · ' + (d.status || 'unknown'),
      [
        'To ' + (d.recipient_email || '—') + ' · provider ' + (d.provider || '—') + ' · attempts ' + (d.attempt_count ?? 0),
        'Created ' + api.dateTime(d.created_at) + ' · last attempt ' + api.dateTime(d.last_attempt_at) + ' · sent ' + api.dateTime(d.sent_at),
        d.error ? 'Error: ' + d.error : '',
        d.provider_message_id ? 'Provider message: ' + d.provider_message_id : ''
      ]
    ), 'No licence e-mails recorded for this order.'));

    grid.append(listCard('Payment events', data.paymentEvents, e => mini(
      (e.event_type || 'event') + ' · ' + (e.provider || 'unknown provider'),
      [
        'Event ' + (e.event_id || '—') + ' · reference ' + (e.payment_reference || '—'),
        'Signature ' + (e.signature_valid ? 'valid' : 'not valid') + ' · processed ' + (e.processed ? 'yes' : 'no') + ' · received ' + api.dateTime(e.received_at) + ' · processed ' + api.dateTime(e.processed_at),
        e.note ? 'Note: ' + e.note : ''
      ]
    ), 'No payment events recorded for this order.'));

    grid.append(listCard('Reset requests', data.resetRequests, r => mini(
      (r.customer_email || '—') + ' · ' + (r.status || 'unknown'),
      [
        'Reason: ' + (r.reason || '—'),
        'Created ' + api.dateTime(r.created_at) + (r.handled_at ? ' · handled ' + api.dateTime(r.handled_at) + (r.handled_by ? ' by ' + r.handled_by : '') : '')
      ]
    ), 'No reset requests for this customer.'));

    grid.append(listCard('Admin audit', data.audit, a => mini(
      (api.AUDIT_ACTION_LABELS[a.action] || a.action || 'action') + ' · ' + (a.admin_email || 'admin'),
      ['Reason: ' + (a.reason || '—'), 'Recorded ' + api.dateTime(a.created_at)]
    ), 'No admin actions recorded for this order or licence.', true));

    panel.append(grid);
    panel.append(api.el('p', 'gd-note', 'Generated at ' + api.dateTime(data.generatedAt) + '. Licence keys stay masked unless revealed above; every reveal writes an audit entry before the key is released.'));
  }

  /* ---------- Tabs and boot ---------- */

  function renderTab(tab) {
    view.detail = null;
    view.tab = tab;
    tabs.querySelectorAll('.px-admin-tab').forEach(btn => btn.setAttribute('aria-selected', btn.dataset.tab === tab ? 'true' : 'false'));
    if (tab === 'orders') return loadOrders();
    if (tab === 'licenses') return loadLicenses();
    if (tab === 'audit') return loadAudit();
    return loadOverview();
  }

  tabs.addEventListener('click', event => {
    const btn = event.target && event.target.closest ? event.target.closest('.px-admin-tab') : null;
    if (!btn || btn.hidden) return;
    renderTab(btn.dataset.tab || 'overview');
  });

  function showApp(overviewData) {
    gate.hidden = true;
    app.hidden = false;
    const auth = window.PEGASUS_AUTH || {};
    const meta = auth.user && auth.user.user_metadata ? auth.user.user_metadata : {};
    const name = auth.displayName || auth.username || meta.username || meta.display_name || (auth.user && auth.user.email) || 'Administrator';
    if (userBox) {
      userBox.hidden = false;
      if (userName) userName.textContent = name;
      if (userRole) userRole.textContent = 'Guard admin';
    }
    view.detail = null;
    view.tab = 'overview';
    tabs.querySelectorAll('.px-admin-tab').forEach(btn => btn.setAttribute('aria-selected', btn.dataset.tab === 'overview' ? 'true' : 'false'));
    renderOverview(overviewData || {});
  }

  function authKey() {
    const a = window.PEGASUS_AUTH || {};
    return a.authenticated === true ? 'in:' + String(a.id || '') : 'out';
  }

  let bootKey = null;
  async function boot() {
    bootKey = authKey();
    const client = window.PEGASUS_SUPABASE_CLIENT || null;
    const errorCode = window.PEGASUS_SUPABASE_ERROR || '';
    if (!client || !client.auth) {
      showGate('⚙', 'Guard admin is not connected yet', api.notConfiguredText(errorCode || 'missing-config'), [
        { label: 'Pegasus Guard', href: '/guard' },
        { label: 'Back to Home', href: '/home' }
      ]);
      return;
    }
    const auth = window.PEGASUS_AUTH || {};
    if (auth.authenticated !== true) {
      showGate('🔑', 'Sign in to open PEGASUS GUARD admin', 'Use your PegasusPvP account. Only accounts with app_metadata.guard_admin = true on the PEGASUS GUARD Supabase project can use this dashboard — the role is checked by the server on every request.', [
        { label: 'Sign in', href: '/login?redirect=/admin/guard', cls: 'px-btn-crimson px-btn-sm' },
        { label: 'Back to site', href: '/home' }
      ]);
      return;
    }
    showGate('🛡', 'Checking your administrator role…', 'Verifying your account with the PEGASUS GUARD licensing server.');
    app.hidden = true;
    if (userBox) userBox.hidden = true;
    try {
      const data = await api.callAdmin('admin-guard-dashboard', { action: 'overview' });
      showApp(data);
    } catch (err) {
      if (isAuthError(err)) {
        if (err.status === 403) {
          showGate('🛡', 'This account is not a PEGASUS GUARD administrator', 'You are signed in, but the licensing server refused the dashboard request. Ask the project owner to set app_metadata.guard_admin = true for your account in Supabase Auth (server-controlled metadata — never user_metadata).', [
            { label: 'Back to site', href: '/home' },
            { label: 'My account', href: '/login' },
            { label: 'Log out', tag: 'button', cls: 'px-btn-crimson px-btn-sm', onClick: signOutAndReload }
          ]);
        } else {
          showGate('🔑', 'Sign in to open PEGASUS GUARD admin', 'Your session is missing or has expired. Sign in again with your administrator account.', [
            { label: 'Sign in', href: '/login?redirect=/admin/guard', cls: 'px-btn-crimson px-btn-sm' },
            { label: 'Back to site', href: '/home' }
          ]);
        }
      } else {
        showGate('⚠', 'PEGASUS GUARD admin could not load', api.errorText(err, 'The licensing server request failed.'), [
          { label: 'Try again', tag: 'button', onClick: () => boot() },
          { label: 'Back to site', href: '/home' }
        ]);
      }
    }
  }

  boot();
  window.addEventListener('pegasus:auth-changed', () => {
    if (authKey() !== bootKey) boot();
  });
})();
