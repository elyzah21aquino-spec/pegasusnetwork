/* PEGASUS GUARD download page: asks the licensing server (get-guard-download)
   for a protected download link for a verified order. The installer itself is
   never linked directly from this page. */
(() => {
  'use strict';

  const api = window.PEGASUS_GUARD;
  const form = document.getElementById('downloadForm');
  if (!api || !form) return;

  const inputOrder = document.getElementById('downloadOrder');
  const inputEmail = document.getElementById('downloadEmail');
  const submit = document.getElementById('downloadSubmit');
  const msg = document.getElementById('downloadMsg');
  const result = document.getElementById('downloadResult');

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

  function link(href, text, cls) {
    const a = api.el('a', '', text);
    a.href = href;
    if (cls) a.className = cls;
    return a;
  }

  function kv(label, value) {
    const wrap = api.el('div');
    wrap.append(api.el('dt', '', label), api.el('dd', '', value));
    return wrap;
  }

  function notice(kind, title, parts) {
    const box = api.el('div', 'gd-notice' + (kind ? ' is-' + kind : ''));
    box.innerHTML = kind === 'ok'
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 8v5m0 3.5h.01"/><circle cx="12" cy="12" r="9"/></svg>';
    const body = api.el('div');
    if (title) body.append(api.el('strong', '', title));
    (parts || []).forEach(part => body.append(part));
    box.append(body);
    return box;
  }

  function renderUnavailable(data, orderCode) {
    result.replaceChildren();
    const head = api.el('div', 'gd-result-head');
    head.append(api.el('h3', '', 'Download is not ready yet'));
    const pills = api.el('div', 'gd-pill-row');
    pills.append(api.statusPill(api.PAYMENT_LABELS, 'verified'));
    head.append(pills);
    result.append(head);

    result.append(notice('', data.reason === 'installer_not_configured' ? 'The installer is not connected to storage yet. ' : '', [
      document.createTextNode(data.message || 'The licensing server did not return a download link for this order.'),
      document.createTextNode(data.reason === 'installer_not_configured'
        ? ' Your order is not affected — contact Support and an administrator will help.'
        : '')
    ]));

    const actions = api.el('div', 'gd-actions');
    actions.append(link('/guard/license?order=' + encodeURIComponent(orderCode), 'Check order status', 'px-btn px-btn-ghost'));
    actions.append(link('/support', 'Contact Support', 'px-btn px-btn-ghost'));
    result.append(actions);
    result.hidden = false;
  }

  function renderAvailable(data, orderCode, emailValue) {
    const url = String(data.url || '');
    const filename = String(data.filename || 'PegasusGuard-Setup.msi');
    result.replaceChildren();

    const head = api.el('div', 'gd-result-head');
    head.append(api.el('h3', '', 'Your download is ready'));
    const pills = api.el('div', 'gd-pill-row');
    pills.append(
      api.statusPill(api.PAYMENT_LABELS, 'verified'),
      api.el('span', 'px-pill px-pill-gold', 'Protected link')
    );
    head.append(pills);
    result.append(head);

    if (!/^https:\/\//i.test(url)) {
      result.append(notice('error', 'Unexpected download address. ', [
        document.createTextNode('The licensing server returned an address this page will not open. Contact Support with Order ID ' + orderCode + '.')
      ]));
      result.hidden = false;
      return;
    }

    const dl = api.el('dl', 'gd-kv');
    dl.append(
      kv('File', filename),
      kv('Order ID', orderCode),
      kv('Expires', (Number(data.expiresInSeconds) > 0 ? 'About ' + Math.round(Number(data.expiresInSeconds) / 60) + ' minutes after loading' : 'No expiry reported'))
    );
    result.append(dl);

    const linkEl = api.el('a', 'px-btn px-btn-gold px-btn-lg', 'Download ' + filename);
    linkEl.href = url;
    linkEl.rel = 'noopener';
    linkEl.setAttribute('referrerpolicy', 'no-referrer');
    const actions = api.el('div', 'gd-actions');
    actions.append(linkEl);
    const again = api.el('button', 'px-btn px-btn-ghost px-btn-lg', 'Get a fresh link');
    again.type = 'button';
    again.addEventListener('click', () => requestDownload(orderCode, emailValue));
    actions.append(again);
    result.append(actions);

    result.append(notice('ok', 'Next: install and activate. ', [
      document.createTextNode('Run the installer, then open PEGASUS GUARD and activate this PC in the app with the licence key from your licence e-mail ("Your PEGASUS GUARD License Is Ready").')
    ]));

    result.append(api.el(
      'p',
      'gd-note',
      'This link was issued by the licensing server for a verified order. Do not share it — anyone who opens it can download the installer while it is valid.'
    ));

    result.hidden = false;
  }

  async function requestDownload(orderCode, emailValue) {
    setMsg('Checking your order with the licensing server…', '');
    busy(true);
    try {
      const data = await api.callPublic('get-guard-download', { orderCode, email: emailValue });
      setMsg('', '');
      if (data.available === true) renderAvailable(data, orderCode, emailValue);
      else renderUnavailable(data, orderCode);
    } catch (error) {
      if (error.code === 'payment_not_verified') {
        setMsg(api.errorText(error, 'Your payment has not been verified yet, so the installer is not available.'), 'error');
      } else {
        setMsg(api.errorText(error, 'The download link could not be loaded.'), 'error');
      }
      result.hidden = true;
      if (error.code === 'payment_not_verified') {
        result.replaceChildren();
        result.append(notice('', 'Payment not verified yet. ', [
          document.createTextNode('The installer unlocks only after the licensing server marks this order as paid. Check your '),
          link('/guard/license?order=' + encodeURIComponent(orderCode), 'order status'),
          document.createTextNode(' or contact '),
          link('/support', 'Support'),
          document.createTextNode(' with Order ID ' + orderCode + '.')
        ]));
        result.hidden = false;
      }
    } finally {
      busy(false);
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const orderCode = (inputOrder.value || '').trim();
    const emailValue = (inputEmail.value || '').trim();
    if (!orderCode) {
      setMsg('Enter the Order ID from your purchase confirmation, for example PG-ABCD-EFGH.', 'error');
      inputOrder.focus();
      return;
    }
    if (!emailValue || typeof inputEmail.checkValidity === 'function' && !inputEmail.checkValidity()) {
      setMsg('Enter the Gmail address you used for the order.', 'error');
      inputEmail.focus();
      return;
    }
    requestDownload(orderCode, emailValue);
  });

  try {
    const params = new URLSearchParams(window.location.search);
    const prefill = (params.get('order') || '').trim();
    if (prefill && inputOrder) {
      inputOrder.value = prefill.toUpperCase().slice(0, 24);
      if (inputEmail) inputEmail.focus();
    }
  } catch (_) { /* no query string support */ }
})();
