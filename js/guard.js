/* Pegasus Guard page: Premium purchase dialog wired to the existing store checkout contract. */
(() => {
  'use strict';

  const PRODUCT_ID = 'pegasus-client-premium';
  const CONFIG = window.PEGASUS_STORE_CONFIG || {};
  const HOST_RE = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))*$/i;

  const buyBtn = document.getElementById('clientBuyPremium');
  const dialog = document.getElementById('clientBuyDialog');
  const closeBtn = document.getElementById('clientBuyClose');
  const bodyEl = document.getElementById('clientBuyBody');
  if (!buyBtn || !dialog || !bodyEl) return;

  let busy = false;

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function toast(message) {
    const node = document.getElementById('toast');
    if (!node) return;
    node.textContent = message;
    node.classList.add('show');
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => node.classList.remove('show'), 2600);
  }

  function safeEndpoint(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    try {
      const url = new URL(raw, window.location.href);
      const localDev = ['localhost', '127.0.0.1'].includes(url.hostname);
      if (url.protocol !== 'https:' && !(localDev && url.protocol === 'http:')) return '';
      if (url.username || url.password) return '';
      return url.href;
    } catch (_) { return ''; }
  }

  function checkoutReady() {
    return !!safeEndpoint(CONFIG.checkoutUrl) && Array.isArray(CONFIG.paymentHosts) && CONFIG.paymentHosts.some(host => HOST_RE.test(String(host).trim()));
  }

  function validatePaymentRedirect(value) {
    try {
      const url = new URL(value);
      const allowed = Array.isArray(CONFIG.paymentHosts) ? CONFIG.paymentHosts.map(h => String(h).trim().toLowerCase()).filter(Boolean) : [];
      if (url.protocol !== 'https:' || url.username || url.password) return '';
      if (!allowed.includes(url.hostname.toLowerCase())) return '';
      return url.href;
    } catch (_) { return ''; }
  }

  function ensureProduct() {
    if (!Array.isArray(CONFIG.products)) return;
    if (CONFIG.products.some(p => p && p.id === PRODUCT_ID)) return;
    CONFIG.products.push({
      id: PRODUCT_ID,
      name: 'Pegasus Guard Premium Licence',
      category: 'Pegasus Guard',
      description: 'One-time Premium licence for PEGASUS GUARD on Windows. Bound to one device at a time; cannot be copied, shared or redistributed.',
      priceMinor: 15000,
      currencyCode: 'USD',
      active: true,
      quantityLimit: 1,
      allowMultiple: false
    });
  }

  function openDialog() {
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function closeDialog() {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  function renderNotConfigured() {
    bodyEl.replaceChildren();
    const box = el('div', 'px-empty');
    box.style.borderStyle = 'solid';
    const icon = el('span', 'px-empty-icon', '🔒');
    icon.setAttribute('aria-hidden', 'true');
    box.append(icon);
    box.append(el('strong', '', 'Online checkout is not connected yet'));
    box.append(el('p', '', 'Secure online payment has not been switched on for PegasusPvP yet, so no payment can be taken on this page. To order the Premium licence now, contact the Pegasus team on Discord and they will arrange it with you. Once your payment is verified you receive an Order ID and activation code. The Premium licence unlocks the PEGASUS GUARD Windows app only — it is not an in-game item.'));
    const actions = el('div', 'px-dialog-actions');
    actions.style.marginTop = '8px';
    const discord = el('a', 'px-btn px-btn-crimson px-btn-sm', 'Contact us on Discord ↗');
    discord.href = 'https://discord.gg/eZhw6eMF7N';
    discord.target = '_blank';
    discord.rel = 'noopener noreferrer';
    const support = el('a', 'px-btn px-btn-ghost px-btn-sm', 'Open Support Center');
    support.href = '/support';
    actions.append(discord, support);
    box.append(actions);
    bodyEl.append(box);
  }

  function field(labelText, inputEl, hint) {
    const label = el('label', 'px-field');
    label.append(document.createTextNode(labelText), inputEl);
    if (hint) {
      const h = el('small', '', hint);
      h.style.color = 'var(--px-dim)';
      h.style.fontSize = '11.5px';
      label.append(h);
    }
    return label;
  }

  function renderForm() {
    bodyEl.replaceChildren();
    const form = el('form');
    form.id = 'clientBuyForm';
    form.className = 'pg-form-stack';
    form.noValidate = true;

    const username = el('input', 'px-input');
    username.name = 'username';
    username.id = 'clientMinecraftUsername';
    username.type = 'text';
    username.required = true;
    username.autocomplete = 'off';
    username.spellcheck = false;
    username.maxLength = 16;
    username.placeholder = 'Your Minecraft Java username';
    form.append(field('Minecraft username', username, 'The username your Premium licence will be linked to (3–16 letters, numbers or underscores).'));

    const email = el('input', 'px-input');
    email.name = 'email';
    email.id = 'clientEmail';
    email.type = 'email';
    email.autocomplete = 'email';
    email.maxLength = 254;
    email.placeholder = 'you@example.com (optional)';
    form.append(field('Email for your receipt (optional)', email));

    const check = el('label', 'px-check');
    const checkbox = el('input');
    checkbox.type = 'checkbox';
    checkbox.name = 'terms';
    checkbox.id = 'clientTerms';
    checkbox.required = true;
    const checkText = el('span');
    checkText.append(document.createTextNode('I understand the Premium licence is bound to my order and device and that the Premium client '));
    checkText.append(el('strong', '', 'cannot be copied, shared or redistributed'));
    checkText.append(document.createTextNode('.'));
    check.append(checkbox, checkText);
    form.append(check);

    const msg = el('p', 'px-form-msg');
    msg.id = 'clientBuyMsg';
    msg.setAttribute('role', 'status');
    msg.setAttribute('aria-live', 'polite');
    form.append(msg);

    const actions = el('div', 'px-dialog-actions');
    const cancel = el('button', 'px-btn px-btn-ghost', 'Cancel');
    cancel.type = 'button';
    cancel.addEventListener('click', closeDialog);
    const submit = el('button', 'px-btn px-btn-gold');
    submit.type = 'submit';
    submit.id = 'clientBuySubmit';
    submit.textContent = 'Continue to secure payment — $150';
    actions.append(cancel, submit);
    form.append(actions);

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (busy) return;
      msg.classList.remove('is-error', 'is-ok');
      const name = username.value.trim();
      const mail = email.value.trim();
      if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) {
        msg.textContent = 'Enter a valid Minecraft Java username (3–16 letters, numbers, or underscores).';
        msg.classList.add('is-error');
        username.focus();
        return;
      }
      if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
        msg.textContent = 'That email address does not look right. Fix it or leave the field empty.';
        msg.classList.add('is-error');
        email.focus();
        return;
      }
      if (!checkbox.checked) {
        msg.textContent = 'Please confirm you understand the licence terms before continuing.';
        msg.classList.add('is-error');
        checkbox.focus();
        return;
      }
      const endpoint = checkoutReady() ? safeEndpoint(CONFIG.checkoutUrl) : '';
      if (!endpoint) {
        msg.textContent = 'The official checkout service is not available.';
        msg.classList.add('is-error');
        return;
      }

      busy = true;
      submit.disabled = true;
      const original = submit.textContent;
      submit.textContent = 'Connecting to secure checkout…';
      msg.textContent = 'Creating your order…';

      const payload = {
        player: { minecraftUsername: name },
        items: [{ productId: PRODUCT_ID, quantity: 1 }],
        acceptedTerms: true
      };
      if (mail) payload.player.email = mail;

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          mode: 'cors',
          credentials: 'omit',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
          cache: 'no-store',
          redirect: 'error'
        });
        if (!response.ok) throw new Error('Checkout service returned HTTP ' + response.status + '.');
        const result = await response.json();
        const redirectUrl = validatePaymentRedirect(result && result.redirectUrl);
        const orderId = String((result && result.orderId) || '').trim().slice(0, 100);
        if (!redirectUrl || !orderId) throw new Error('The checkout response was incomplete or used an unapproved payment domain.');
        msg.classList.add('is-ok');
        msg.textContent = 'Order ' + orderId + ' created. Redirecting to secure payment…';
        toast('Order ' + orderId + ' created. Redirecting to secure payment…');
        window.location.assign(redirectUrl);
      } catch (error) {
        const detail = String((error && error.message) || '').trim().slice(0, 180) || 'Please try again later.';
        msg.textContent = 'Checkout could not be started: ' + detail;
        msg.classList.add('is-error');
        submit.disabled = false;
        submit.textContent = original;
        busy = false;
      }
    });

    bodyEl.append(form);
    window.setTimeout(() => username.focus({ preventScroll: true }), 60);
  }

  function renderDialog() {
    if (checkoutReady()) renderForm();
    else renderNotConfigured();
  }

  ensureProduct();
  buyBtn.addEventListener('click', () => {
    renderDialog();
    openDialog();
  });
  closeBtn?.addEventListener('click', closeDialog);
  dialog.addEventListener('click', event => { if (event.target === dialog) closeDialog(); });
})();
