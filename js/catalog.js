/* Catalogue pages (Gold Store, Subscriptions): render real products from js/store-config.js and add to the shared cart. */
(() => {
  'use strict';

  const STORAGE_KEY = 'pegasus.store.cart.v1';
  const MAX_LINES = 50;
  const CONFIG = window.PEGASUS_STORE_CONFIG || {};
  const grid = document.getElementById('catalogGrid');
  if (!grid) return;

  const page = document.body.dataset.page || '';
  const CATEGORY = page === 'subscriptions' ? 'Subscriptions' : 'Gold';
  const BADGES = ['Most Popular', 'Best Value', 'Best Seller', 'Limited Edition'];
  const state = { products: [] };

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function money(minor, currency) {
    const code = String(currency || 'USD').toUpperCase();
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency: code, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(minor / 100);
    } catch (_) {
      return code + ' ' + (minor / 100).toFixed(2);
    }
  }

  function clean(value, max) {
    return String(value == null ? '' : value).trim().slice(0, max || 500);
  }

  function toast(message) {
    const node = document.getElementById('toast');
    if (!node) return;
    node.textContent = message;
    node.classList.add('show');
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => node.classList.remove('show'), 2400);
  }

  /* ---------- Shared cart (same format as js/store.js) ---------- */
  function loadCart() {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
      if (!Array.isArray(parsed)) return [];
      return parsed.slice(0, MAX_LINES).map(item => ({
        id: clean(item && item.id, 80),
        quantity: Math.min(10, Math.max(1, Number(item && item.quantity) || 1))
      })).filter(item => item.id);
    } catch (_) { return []; }
  }

  function saveCart(cart) {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cart.slice(0, MAX_LINES))); }
    catch (_) { /* storage unavailable: cart simply does not persist */ }
  }

  function cartCount() {
    return loadCart().reduce((sum, line) => sum + line.quantity, 0);
  }

  function syncCartBadge() {
    const badge = document.getElementById('catalogCartState');
    if (!badge) return;
    const count = cartCount();
    badge.textContent = count ? 'Cart: ' + count + (count === 1 ? ' item' : ' items') : 'Cart: empty';
  }

  function addToCart(product) {
    const cart = loadCart();
    const limit = Math.min(10, Math.max(1, Number(product.quantityLimit) || 1));
    const line = cart.find(item => item.id === product.id);
    if (line) {
      if (line.quantity >= limit) {
        toast('Your cart already has the maximum quantity of ' + product.name + '.');
        return false;
      }
      line.quantity = Math.min(limit, line.quantity + 1);
    } else {
      if (cart.length >= MAX_LINES) {
        toast('Your cart is full. Remove an item in the Store first.');
        return false;
      }
      cart.push({ id: product.id, quantity: 1 });
    }
    saveCart(cart);
    syncCartBadge();
    toast('Added ' + product.name + ' to your cart.');
    return true;
  }

  /* ---------- Render ---------- */
  function normalize(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = clean(raw.id, 80);
    const name = clean(raw.name, 100);
    const category = clean(raw.category, 50);
    const description = clean(raw.description, 700);
    const currency = clean(raw.currencyCode || raw.currency, 3).toUpperCase();
    const priceMinor = Number(raw.priceMinor);
    if (!id || !name || !description || !/^[A-Z]{3}$/.test(currency) || !Number.isSafeInteger(priceMinor) || priceMinor < 0) return null;
    if (raw.active === false || raw.available === false) return null;
    return {
      id, name, category, description, currency, priceMinor,
      quantityLimit: Math.min(10, Math.max(1, Number(raw.quantityLimit) || 1)),
      features: Array.isArray(raw.features) ? raw.features.map(f => clean(f, 120)).filter(Boolean).slice(0, 8) : []
    };
  }

  function glyphFor(product, index) {
    if (CATEGORY === 'Subscriptions') return ['I', 'II', 'III', 'IV', 'V'][index] || String(index + 1);
    return 'Au';
  }

  function priceSuffix() {
    return CATEGORY === 'Subscriptions' ? 'per month' : 'one-time';
  }

  function buildCard(product, index) {
    const badges = product.features.filter(f => BADGES.includes(f));
    const feats = product.features.filter(f => !BADGES.includes(f));
    const featured = badges.length > 0 || (CATEGORY === 'Gold' && /7500/.test(product.id));

    const card = el('article', 'px-panel px-cat-card' + (featured ? ' is-featured' : ''));
    if (badges.length) card.append(el('span', 'px-pill px-pill-gold px-cat-badge', badges[0]));

    card.append(el('span', 'px-cat-glyph', glyphFor(product, index)));
    card.append(el('h3', '', product.name));

    const price = el('div', 'px-cat-price');
    price.append(el('strong', '', money(product.priceMinor, product.currency)), el('span', '', priceSuffix()));
    card.append(price);

    card.append(el('p', 'px-cat-desc', product.description));

    if (feats.length) {
      const list = el('ul', 'px-cat-feats');
      feats.forEach(f => list.append(el('li', '', f)));
      card.append(list);
    }

    const actions = el('div', 'px-cat-actions');
    const add = el('button', 'px-btn px-btn-crimson px-btn-sm', 'Add to cart');
    add.type = 'button';
    add.dataset.productId = product.id;
    add.addEventListener('click', () => {
      if (addToCart(product)) {
        const previous = add.textContent;
        add.textContent = 'Added ✓';
        add.classList.add('is-copied');
        window.clearTimeout(add._timer);
        add._timer = window.setTimeout(() => { add.textContent = previous; add.classList.remove('is-copied'); }, 1500);
      }
    });
    const view = el('a', 'px-btn px-btn-ghost px-btn-sm', 'View cart →');
    view.href = 'store.html';
    actions.append(add, view);
    card.append(actions);
    return card;
  }

  function renderEmpty(message) {
    const box = el('div', 'px-empty');
    box.style.gridColumn = '1 / -1';
    const icon = el('span', 'px-empty-icon', '∅');
    icon.setAttribute('aria-hidden', 'true');
    box.append(icon, el('strong', '', 'Catalogue unavailable'), el('p', '', message));
    const retry = el('button', 'px-btn px-btn-ghost px-btn-sm', 'Reload page');
    retry.type = 'button';
    retry.addEventListener('click', () => window.location.reload());
    box.append(retry);
    grid.replaceChildren(box);
  }

  function render() {
    if (!state.products.length) {
      renderEmpty('No active ' + CATEGORY + ' products were found in the store catalogue right now. Open the main Store or try again shortly.');
      return;
    }
    const frag = document.createDocumentFragment();
    state.products.forEach((product, index) => frag.append(buildCard(product, index)));
    grid.replaceChildren(frag);
  }

  function load() {
    const raw = Array.isArray(CONFIG.products) ? CONFIG.products : [];
    state.products = raw.map(normalize).filter(p => p && p.category === CATEGORY);
    render();
    const notice = document.getElementById('catalogNotice');
    if (notice) {
      notice.textContent = CATEGORY === 'Subscriptions'
        ? 'Subscriptions renew monthly. Prices are set in the store catalogue; taxes, payment fees and final charges are confirmed by the payment provider at checkout.'
        : 'Gold packs are one-time purchases. Prices are set in the store catalogue; taxes, payment fees and final charges are confirmed by the payment provider at checkout.';
    }
    syncCartBadge();
  }

  load();
  window.addEventListener('storage', event => { if (event.key === STORAGE_KEY) syncCartBadge(); });
})();
