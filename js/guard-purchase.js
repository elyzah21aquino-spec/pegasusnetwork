/* PEGASUS GUARD purchase page: creates a server-side order with a Gmail address.
   Payment verification is never decided here — the page only shows what the
   licensing server returned (payment pending until an administrator verifies). */
(() => {
  'use strict';

  const api = window.PEGASUS_GUARD;
  const form = document.getElementById('purchaseForm');
  if (!api || !form) return;

  const email = document.getElementById('purchaseEmail');
  const terms = document.getElementById('purchaseTerms');
  const submit = document.getElementById('purchaseSubmit');
  const msg = document.getElementById('purchaseMsg');
  const result = document.getElementById('purchaseResult');
  const offline = document.getElementById('purchaseOffline');
  const offlineText = document.getElementById('purchaseOfflineText');

  function setMsg(text, kind) {
    if (!msg) return;
    msg.textContent = text || '';
    msg.classList.toggle('is-error', kind === 'error');
    msg.classList.toggle('is-ok', kind === 'ok');
  }

  function busy(on) {
    if (!submit) return;
    submit.disabled = on;
    submit.setAttribute('aria-busy', on ? 'true' : 'false');
  }

  const state = api.configState();
  if (!state.ok) {
    form.hidden = true;
    if (offline) offline.hidden = false;
    if (offlineText) offlineText.textContent = api.notConfiguredText(state.code);
  }

  function kv(label, value) {
    const wrap = api.el('div');
    wrap.append(api.el('dt', '', label), api.el('dd', '', value));
    return wrap;
  }

  function link(href, text) {
    const a = api.el('a', '', text);
    a.href = href;
    return a;
  }

  function renderOrder(order) {
    const code = String(order.orderCode || '');
    result.replaceChildren();

    const head = api.el('div', 'gd-result-head');
    head.append(api.el('h3', '', 'Your order has been created'));
    const pills = api.el('div', 'gd-pill-row');
    pills.append(
      api.statusPill(api.PAYMENT_LABELS, order.paymentStatus),
      api.statusPill(api.DELIVERY_LABELS, order.deliveryStatus)
    );
    head.append(pills);
    result.append(head);

    const codeRow = api.el('div', 'gd-pill-row');
    codeRow.append(api.el('code', 'gd-order-code', code));
    const copyBtn = api.el('button', 'px-btn px-btn-ghost px-btn-sm', 'Copy Order ID');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', () => api.copy(code, 'Order ID copied'));
    codeRow.append(copyBtn);
    result.append(codeRow);

    const dl = api.el('dl', 'gd-kv');
    dl.append(
      kv('Product', 'PEGASUS GUARD — One PC License'),
      kv('Price', api.money(order.priceCents, order.currency)),
      kv('Gmail address', email.value.trim()),
      kv('Created', api.dateTime(order.createdAt))
    );
    result.append(dl);

    const notice = api.el('div', 'gd-notice');
    notice.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 8v5m0 3.5h.01"/><circle cx="12" cy="12" r="9"/></svg>';
    const noticeBody = api.el('div');
    noticeBody.append(
      api.el('strong', '', 'Payment is verified manually. '),
      document.createTextNode('Your order is waiting for an administrator to verify your payment. Pay $10 USD by GCash, Maya or bank transfer, then send Support your Order ID ' + code + ' and your payment reference (the receipt number) — payment status is only ever changed on the server.')
    );
    notice.append(noticeBody);
    result.append(notice);

    const steps = api.el('ol', 'gd-list');
    const s1 = api.el('li');
    s1.append(
      document.createTextNode('Payment — pay $10 USD by GCash, Maya or bank transfer and contact '),
      link('/support', 'Support'),
      document.createTextNode(' with your Order ID and payment reference (the receipt number); an administrator verifies it against the payment record and approves the order.')
    );
    const s2 = api.el('li', '', 'After verification the server sets a 30-minute waiting period. Track it on the order status page — the countdown is anchored to the server clock, never to this browser.');
    const s3 = api.el('li', '', 'When the waiting period ends, the backend generates your licence key, e-mails it to your Gmail address ("Your PEGASUS GUARD License Is Ready") and unlocks the protected installer download for this order.');
    steps.append(s1, s2, s3);
    result.append(steps);

    const actions = api.el('div', 'gd-actions');
    const statusLink = link('/guard/license?order=' + encodeURIComponent(code), 'Check order status');
    statusLink.className = 'px-btn px-btn-gold';
    const supportLink = link('/support', 'Contact Support');
    supportLink.className = 'px-btn px-btn-ghost';
    actions.append(statusLink, supportLink);
    result.append(actions);

    result.append(api.el(
      'p',
      'gd-note',
      'Keep your Order ID and this Gmail address — both are required to check status, unlock the download and request a device reset.'
    ));

    result.hidden = false;
    setMsg('Order ' + code + ' created. Pay $10 USD, then send Support your Order ID and payment reference so an administrator can verify your payment.', 'ok');
    if (typeof result.scrollIntoView === 'function') {
      result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const value = (email.value || '').trim();
    if (!value || typeof email.checkValidity === 'function' && !email.checkValidity()) {
      setMsg('Enter a valid email address, for example name@gmail.com.', 'error');
      email.focus();
      return;
    }
    if (!terms.checked) {
      setMsg('Please confirm you understand the one-PC licence terms first.', 'error');
      terms.focus();
      return;
    }
    setMsg('Creating your order…', '');
    busy(true);
    try {
      const order = await api.callPublic('create-guard-order', { email: value });
      renderOrder(order);
    } catch (error) {
      result.hidden = true;
      setMsg(api.errorText(error, 'The order could not be created. Please try again.'), 'error');
    } finally {
      busy(false);
    }
  });
})();
