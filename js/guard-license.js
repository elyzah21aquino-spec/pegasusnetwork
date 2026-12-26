/* PEGASUS GUARD order status page: looks up an order via get-guard-order-status,
   mirrors the server-controlled 30-minute waiting period and sends device-reset
   requests. The browser never decides payment, delivery or activation state. */
(() => {
  'use strict';

  const api = window.PEGASUS_GUARD;
  const statusForm = document.getElementById('statusForm');
  const resetForm = document.getElementById('resetForm');
  if (!api || !statusForm) return;

  const statusOrder = document.getElementById('statusOrder');
  const statusEmail = document.getElementById('statusEmail');
  const statusSubmit = document.getElementById('statusSubmit');
  const statusMsg = document.getElementById('statusMsg');
  const statusResult = document.getElementById('statusResult');
  const resetEmail = document.getElementById('resetEmail');
  const resetKey = document.getElementById('resetKey');
  const resetReason = document.getElementById('resetReason');
  const resetSubmit = document.getElementById('resetSubmit');
  const resetMsg = document.getElementById('resetMsg');

  const AUTO_REFRESH_MS = 30000;
  let current = null;
  let timerId = 0;
  let deadline = 0;
  let requestSeq = 0;

  function setMsg(node, text, kind) {
    if (!node) return;
    node.textContent = text || '';
    node.classList.toggle('is-error', kind === 'error');
    node.classList.toggle('is-ok', kind === 'ok');
  }

  function busy(node, on) {
    if (!node) return;
    node.disabled = on;
    node.setAttribute('aria-busy', on ? 'true' : 'false');
  }

  function stopCountdown() {
    if (timerId) { window.clearInterval(timerId); timerId = 0; }
  }

  function kv(label, value) {
    const wrap = api.el('div');
    wrap.append(api.el('dt', '', label), api.el('dd', '', value));
    return wrap;
  }

  function link(href, text, cls) {
    const a = api.el('a', '', text);
    a.href = href;
    if (cls) a.className = cls;
    return a;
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

  function startCountdown(seconds) {
    stopCountdown();
    const panel = document.getElementById('statusCountdownPanel');
    const count = document.getElementById('statusCountdown');
    const note = document.getElementById('statusCountdownNote');
    if (!panel || !count) return;
    const total = Number(seconds) || 0;
    if (!(total > 0)) { panel.hidden = true; return; }
    panel.hidden = false;
    deadline = Date.now() + total * 1000;
    let reloaded = false;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      count.textContent = api.countdown(remaining);
      if (remaining <= 0) {
        window.clearInterval(timerId);
        timerId = 0;
        if (note) note.textContent = 'The waiting period has ended — checking the latest status with the server…';
        if (!reloaded) { reloaded = true; loadStatus({ silent: true }); }
      }
    };
    timerId = window.setInterval(tick, 500);
    tick();
  }

  function renderStatus(data) {
    const code = String(data.orderCode || '');
    statusResult.replaceChildren();

    const head = api.el('div', 'gd-result-head');
    head.append(api.el('code', 'gd-order-code', code));
    const pills = api.el('div', 'gd-pill-row');
    pills.append(
      api.statusPill(api.PAYMENT_LABELS, data.paymentStatus),
      api.statusPill(api.DELIVERY_LABELS, data.deliveryStatus)
    );
    head.append(pills);
    statusResult.append(head);

    if (data.message) statusResult.append(api.el('p', 'gd-message', String(data.message)));

    const countPanel = api.el('div', 'gd-count-panel');
    countPanel.id = 'statusCountdownPanel';
    countPanel.hidden = true;
    countPanel.append(
      api.el('span', 'gd-count-label', 'Server-controlled waiting period'),
      Object.assign(api.el('span', 'gd-count', '00:00'), { id: 'statusCountdown', role: 'timer' }),
      Object.assign(api.el('p', '', 'Delivery unlocks automatically on the server when this reaches zero. The countdown is anchored to the server clock, not to this browser, and the page re-checks the server when it ends.'), { id: 'statusCountdownNote' })
    );
    statusResult.append(countPanel);

    const dl = api.el('dl', 'gd-kv');
    dl.append(
      kv('Product', 'PEGASUS GUARD' + (Number.isFinite(Number(data.priceCents)) ? ' — ' + api.money(data.priceCents, data.currency) : '')),
      kv('Paid at', api.dateTime(data.paidAt)),
      kv('Payment verified', api.dateTime(data.verifiedAt)),
      kv('Delivery not before', api.dateTime(data.deliveryNotBefore)),
      kv('Licence ready', data.licenseReady ? 'Yes — download unlocked' : 'Not yet')
    );
    statusResult.append(dl);

    if (data.paymentStatus === 'pending') {
      statusResult.append(notice('', 'Waiting for payment verification. ', [
        document.createTextNode('Payments are verified by an administrator' +
          (data.deliveryStatus === 'not_ready' ? '' : ' — never by this browser') +
          '. Contact '),
        link('/support', 'Support'),
        document.createTextNode(' with Order ID ' + code + ' and your Gmail address so payment can be checked.')
      ]));
    } else if (data.paymentStatus === 'rejected' || data.paymentStatus === 'refunded') {
      statusResult.append(notice('error', data.paymentStatus === 'refunded' ? 'This order was refunded. ' : 'Payment was rejected. ', [
        document.createTextNode('Contact '),
        link('/support', 'Support'),
        document.createTextNode(' with Order ID ' + code + ' if you believe this is a mistake.')
      ]));
    } else if (data.paymentStatus === 'verified') {
      if (data.deliveryStatus === 'failed') {
        statusResult.append(notice('error', 'The licence e-mail could not be delivered. ', [
          document.createTextNode('Contact '),
          link('/support', 'Support'),
          document.createTextNode(' and an administrator can resend the licence e-mail for Order ID ' + code + '.')
        ]));
      } else if (data.licenseReady) {
        statusResult.append(notice('ok', 'Your licence has been issued. ', [
          document.createTextNode('The licence key was e-mailed to your Gmail address from "Your PEGASUS GUARD License Is Ready". Install PEGASUS GUARD, then activate it in the app under License & Account with that key.')
        ]));
      } else if (data.deliveryStatus === 'processing') {
        statusResult.append(notice('', '', [
          document.createTextNode('The backend is preparing your licence key now. This page refreshes the status automatically every 30 seconds.')
        ]));
      }
    }

    const actions = api.el('div', 'gd-actions');
    if (data.paymentStatus === 'verified') {
      const download = link('/guard/download?order=' + encodeURIComponent(code), 'Download installer', 'px-btn ' + (data.licenseReady ? 'px-btn-gold' : 'px-btn-ghost'));
      actions.append(download);
    }
    const refresh = api.el('button', 'px-btn px-btn-ghost px-btn-sm', 'Refresh status');
    refresh.type = 'button';
    refresh.addEventListener('click', () => loadStatus({}));
    if (current) actions.append(refresh);
    if (actions.childElementCount) statusResult.append(actions);

    statusResult.append(api.el(
      'p',
      'gd-note',
      'Status shown was read from the licensing server. Keep your Order ID and Gmail address safe — a device reset request also needs the full licence key from your licence e-mail.'
    ));

    statusResult.hidden = false;
    startCountdown(data.secondsUntilEligible);
  }

  async function loadStatus(opts) {
    const silent = !!(opts && opts.silent);
    const query = opts && opts.orderCode ? { orderCode: opts.orderCode, email: opts.email } : current;
    if (!query) return;
    const seq = ++requestSeq;
    if (!silent) {
      setMsg(statusMsg, 'Checking the licensing server…', '');
      busy(statusSubmit, true);
    }
    try {
      const data = await api.callPublic('get-guard-order-status', {
        orderCode: query.orderCode,
        email: query.email
      });
      if (seq !== requestSeq) return;
      current = query;
      setMsg(statusMsg, '', '');
      renderStatus(data);
    } catch (error) {
      if (seq !== requestSeq) return;
      if (silent) {
        setMsg(statusMsg, 'Automatic refresh failed: ' + api.errorText(error), 'error');
        return;
      }
      current = null;
      stopCountdown();
      statusResult.hidden = true;
      setMsg(statusMsg, api.errorText(error, 'The order status could not be loaded.'), 'error');
    } finally {
      if (!silent) busy(statusSubmit, false);
    }
  }

  statusForm.addEventListener('submit', event => {
    event.preventDefault();
    const orderCode = (statusOrder.value || '').trim();
    const emailValue = (statusEmail.value || '').trim();
    if (!orderCode) {
      setMsg(statusMsg, 'Enter the Order ID from your purchase confirmation, for example PG-ABCD-EFGH.', 'error');
      statusOrder.focus();
      return;
    }
    if (!emailValue || typeof statusEmail.checkValidity === 'function' && !statusEmail.checkValidity()) {
      setMsg(statusMsg, 'Enter the Gmail address you used for the order.', 'error');
      statusEmail.focus();
      return;
    }
    loadStatus({ orderCode, email: emailValue });
  });

  if (resetForm) {
    resetForm.addEventListener('submit', async event => {
      event.preventDefault();
      const emailValue = (resetEmail.value || '').trim();
      const licenceKey = (resetKey.value || '').trim();
      const reason = (resetReason.value || '').trim();
      if (!emailValue || typeof resetEmail.checkValidity === 'function' && !resetEmail.checkValidity()) {
        setMsg(resetMsg, 'Enter the Gmail address that received the licence e-mail.', 'error');
        resetEmail.focus();
        return;
      }
      if (!licenceKey) {
        setMsg(resetMsg, 'Enter the full licence key from your licence e-mail.', 'error');
        resetKey.focus();
        return;
      }
      setMsg(resetMsg, 'Sending your reset request…', '');
      busy(resetSubmit, true);
      try {
        const data = await api.callPublic('request-guard-reset', {
          email: emailValue,
          licenseKey: licenceKey,
          reason
        });
        resetForm.reset();
        setMsg(resetMsg, data.message || 'If those details match a license, an administrator will review your device reset request.', 'ok');
      } catch (error) {
        setMsg(resetMsg, api.errorText(error, 'The reset request could not be sent.'), 'error');
      } finally {
        busy(resetSubmit, false);
      }
    });
  }

  // Prefill ?order=PG-... from the purchase confirmation and the license email.
  try {
    const params = new URLSearchParams(window.location.search);
    const prefill = (params.get('order') || '').trim();
    if (prefill && statusOrder) {
      statusOrder.value = prefill.toUpperCase().slice(0, 24);
      if (statusEmail) statusEmail.focus();
    }
  } catch (_) { /* no query string support */ }

  // Re-check with the server periodically while a status is on screen.
  window.setInterval(() => {
    if (current && !document.hidden) loadStatus({ silent: true });
  }, AUTO_REFRESH_MS);
})();
