/* Unified Pegasus Marketplace: catalogue-driven, honest states, cart saved locally only.
   Reads window.PEGASUS_STORE_CONFIG (js/store-config.js), window.PEGASUS_STORE_ART
   (js/store-art.js) and promotions from window.PEGASUS_SITE_CONFIG (js/site-config.js). */
(() => {
  'use strict';

  const CONFIG = window.PEGASUS_STORE_CONFIG || {};
  const ART = window.PEGASUS_STORE_ART || {};
  const PRODUCTS = Array.isArray(CONFIG.products) ? CONFIG.products.filter(Boolean) : [];

  const CATEGORIES = [
    { key: 'gold', label: 'Gold Packages', kicker: 'Pegasus Gold', heading: 'Pegasus Gold', cats: ['Gold'],
      blurb: 'Gold is the in-game currency you spend inside PegasusPvP. Bigger packs include bonus Gold on top.' },
    { key: 'subscriptions', label: 'Monthly Subscriptions', kicker: 'Every month', heading: 'Monthly Subscriptions', cats: ['Subscriptions'],
      blurb: 'Recurring monthly rewards: Gold, keys, tags and perks, delivered for as long as the subscription is active.' },
    { key: 'pets', label: 'Pets', kicker: 'Legendary companions', heading: 'Pets', cats: ['Pets'],
      blurb: 'Legendary companions with real abilities on the server. Every pet has a 5-minute per-player cooldown between activations.' },
    { key: 'bundles', label: 'Bundles', kicker: 'Curated rewards', heading: 'Bundles', cats: ['Bundles'],
      blurb: 'Curated reward packs that combine Gold, keys, pets and tags at a single price.' },
    { key: 'tags', label: 'Custom Tags', kicker: 'Stand out in chat', heading: 'Custom Tags', cats: ['Custom Tags'],
      blurb: 'Pick the text and colour of your own chat tag. Tag delivery is handled by the server-side tag integration.' },
    { key: 'mystery-boxes', label: 'Mystery Boxes', kicker: 'Open one and see', heading: 'Mystery Boxes', cats: ['Mystery Box', 'Mystery Boxes'],
      blurb: 'Mystery rewards with published odds. A mystery box only goes on sale once its rewards, odds and delivery are verified server-side.' }
  ];

  const CART_KEY = 'pegasus.store.cart.v1';
  const CAT = (document.body && document.body.dataset.storeCategory) || 'all';

  const $ = id => document.getElementById(id);
  const sectionsEl = $('storeSections');
  const catbarEl = $('storeCatbar');
  const balanceEl = $('storeBalanceValue');
  const cartBtn = $('storeCartBtn');
  const cartCountEl = $('storeCartCount');
  const prodDialog = $('storeProductDialog');
  const prodBody = $('storeProductBody');
  const prodTitle = $('storeProductTitle');
  const prodKicker = $('storeProductKicker');
  const cartDialog = $('storeCartDialog');
  const cartBody = $('storeCartBody');
  const toastEl = $('toast');
  if (!sectionsEl) return;

  let promoActiveIds = new Map();
  let cart = [];
  let toastTimer = 0;
  let lastFocus = null;

  /* ---------- Helpers ---------- */
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  function money(minor, currency) {
    const code = currency || 'USD';
    try {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: code }).format(minor / 100);
    } catch (_) {
      return '$' + (minor / 100).toFixed(2);
    }
  }

  function isAuthenticated() {
    return !!(window.PEGASUS_AUTH && window.PEGASUS_AUTH.authenticated);
  }

  /* ---------- Promotions (real, configured, in-window only) ---------- */
  function loadPromotions() {
    promoActiveIds = new Map();
    const site = window.PEGASUS_SITE_CONFIG || {};
    const list = Array.isArray(site.promotions) ? site.promotions : [];
    const now = Date.now();
    list.forEach(promo => {
      if (!promo || promo.active !== true) return;
      const pct = Number(promo.discountPercent);
      if (!Number.isFinite(pct) || pct <= 0 || pct >= 100) return;
      if (promo.startAt && Date.parse(promo.startAt) > now) return;
      if (promo.endAt && Date.parse(promo.endAt) < now) return;
      if (!Array.isArray(promo.products) || !promo.products.length) return;
      promo.products.forEach(id => {
        if (!promoActiveIds.has(id)) promoActiveIds.set(id, { badge: String(promo.badge || 'Offer'), title: String(promo.title || 'Promotion'), discountPercent: pct });
      });
    });
  }

  function priceInfo(product) {
    const base = Number(product.priceMinor);
    const promo = promoActiveIds.get(product.id);
    if (promo && Number.isFinite(base) && base > 0) {
      const now = Math.round(base * (1 - promo.discountPercent / 100));
      return { base, current: now, promo, discounted: now < base };
    }
    return { base, current: base, promo: null, discounted: false };
  }

  function priceNode(product) {
    const wrap = el('div', 'px-prod-price');
    if (product.pricePending || !Number.isFinite(Number(product.priceMinor))) {
      wrap.append(el('strong', 'px-price-pending', 'Price pending'));
      return wrap;
    }
    const info = priceInfo(product);
    if (info.discounted) {
      wrap.append(el('strong', '', money(info.current, product.currencyCode)));
      wrap.append(el('del', '', money(info.base, product.currencyCode)));
      wrap.append(el('span', 'px-prod-off', '−' + info.promo.discountPercent + '%'));
    } else {
      wrap.append(el('strong', '', money(info.current, product.currencyCode)));
      if (product.category === 'Subscriptions') wrap.append(el('small', '', '/ month'));
    }
    return wrap;
  }

  /* ---------- Artwork ---------- */
  function artFor(product) {
    return ART[product.id] || '';
  }

  function artImg(product, alt) {
    const src = artFor(product);
    if (!src) {
      const ph = el('div', 'px-art-missing', 'Artwork unavailable');
      ph.style.cssText = 'display:grid;place-items:center;width:100%;height:100%;color:var(--px-muted);font:600 12px/1.4 var(--px-font-body);text-align:center;padding:8px';
      return ph;
    }
    const img = document.createElement('img');
    img.src = src;
    img.alt = alt || '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => {
      img.classList.add('px-art-missing');
      img.alt = 'Artwork unavailable';
      img.title = 'Artwork unavailable';
    });
    return img;
  }

  /* ---------- Availability ---------- */
  function isRetired(product) { return product.retired === true; }
  function isOnSale(product) { return product.active !== false && !product.retired && !product.pricePending && Number.isFinite(Number(product.priceMinor)) && Number(product.priceMinor) > 0; }
  function isPending(product) { return product.active !== false && !product.retired && product.pricePending === true; }

  function availabilityLabel(product) {
    if (product.retired) return 'Retired';
    if (product.active === false) return 'Not on sale';
    if (product.pricePending) return 'Price pending';
    return 'Available';
  }

  function cardBadges(product) {
    const out = [];
    const info = priceInfo(product);
    if (info.discounted) out.push({ cls: 'px-badge-crimson', text: info.promo.badge || 'Offer' });
    if (isPending(product)) out.push({ cls: 'px-badge-ice', text: 'Price pending' });
    if (product.active === false) out.push({ cls: 'px-badge-dark', text: 'Not on sale' });
    if (product.category === 'Subscriptions') out.push({ cls: 'px-badge-crimson', text: 'Monthly' });
    if (product.category === 'Pets') out.push({ cls: 'px-badge-gold', text: 'Pet' });
    if (product.category === 'Custom Tags') out.push({ cls: 'px-badge-ice', text: 'Personalize' });
    if (product.category === 'Mystery Box' || product.category === 'Mystery Boxes') out.push({ cls: 'px-badge-dark', text: 'Odds required' });
    if (Array.isArray(product.features)) {
      if (product.features.includes('Most Popular')) out.push({ cls: 'px-badge-gold', text: 'Most Popular' });
      if (product.features.includes('Best Value')) out.push({ cls: 'px-badge-gold', text: 'Best Value' });
      const bonus = product.features.find(f => /^\+\d+% bonus$/.test(String(f)));
      if (bonus && product.category === 'Gold') out.push({ cls: 'px-badge-gold', text: bonus });
    }
    return out.slice(0, 4);
  }

  /* ---------- Cart (localStorage, this browser only) ---------- */
  function loadCart() {
    try {
      const raw = window.localStorage.getItem(CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(line => line && typeof line.id === 'string' && Number.isFinite(Number(line.qty)) && Number(line.qty) > 0)
        .map(line => ({ id: line.id, qty: Math.max(1, Math.floor(Number(line.qty))) }));
    } catch (_) { return []; }
  }

  function saveCart() {
    try { window.localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (_) { /* storage may be blocked */ }
    syncCartUi();
  }

  function findProduct(id) { return PRODUCTS.find(p => p && p.id === id) || null; }

  function cartQty(id) {
    const line = cart.find(l => l.id === id);
    return line ? line.qty : 0;
  }

  function addToCart(product, qty) {
    if (!isOnSale(product)) return false;
    const limit = product.allowMultiple ? Math.max(1, Math.min(10, Number(product.quantityLimit) || 10)) : 1;
    const next = Math.min(limit, cartQty(product.id) + (qty || 1));
    const line = cart.find(l => l.id === product.id);
    if (line) line.qty = next;
    else cart.push({ id: product.id, qty: next });
    saveCart();
    return true;
  }

  function removeFromCart(id) {
    cart = cart.filter(l => l.id !== id);
    saveCart();
  }

  function cartTotal() {
    let total = 0;
    cart.forEach(line => {
      const product = findProduct(line.id);
      if (!product || !isOnSale(product)) return;
      const info = priceInfo(product);
      total += info.current * line.qty;
    });
    return total;
  }

  function syncCartUi() {
    const valid = cart.filter(line => {
      const p = findProduct(line.id);
      return p && isOnSale(p);
    });
    if (valid.length !== cart.length) { cart = valid; try { window.localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (_) { /* ignore */ } }
    const count = cart.reduce((sum, line) => sum + line.qty, 0);
    if (cartCountEl) cartCountEl.textContent = String(count);
    if (cartBtn) cartBtn.setAttribute('aria-label', 'Open cart, ' + count + (count === 1 ? ' item' : ' items'));
    sectionsEl.querySelectorAll('[data-add-cart]').forEach(btn => {
      const id = btn.getAttribute('data-add-cart');
      const product = findProduct(id);
      if (!product || !isOnSale(product)) return;
      const limit = product.allowMultiple ? Math.max(1, Math.min(10, Number(product.quantityLimit) || 10)) : 1;
      const inCart = cartQty(id);
      const full = inCart >= limit;
      btn.disabled = full;
      const label = btn.querySelector('[data-add-label]');
      if (label) label.textContent = full ? 'In cart' : (inCart ? 'Add another' : 'Add to cart');
    });
  }

  /* ---------- Cards ---------- */
  function cardActions(product) {
    const wrap = el('div', 'px-prod-actions');
    const details = el('button', 'px-btn px-btn-ghost px-btn-sm', 'Details');
    details.type = 'button';
    details.addEventListener('click', () => openProduct(product.id));
    if (isPending(product)) {
      const pending = el('button', 'px-btn px-btn-ghost px-btn-sm', 'Price pending');
      pending.type = 'button';
      pending.disabled = true;
      pending.title = 'This item is not on sale yet — its price has not been set.';
      wrap.append(details, pending);
    } else if (!isOnSale(product)) {
      const off = el('button', 'px-btn px-btn-ghost px-btn-sm', 'Not on sale');
      off.type = 'button';
      off.disabled = true;
      wrap.append(details, off);
    } else {
      const add = el('button', 'px-btn px-btn-crimson px-btn-sm');
      add.type = 'button';
      add.setAttribute('data-add-cart', product.id);
      const span = el('span', '', cartQty(product.id) ? 'Add another' : 'Add to cart');
      span.setAttribute('data-add-label', '');
      add.append(span);
      add.addEventListener('click', () => {
        const ok = addToCart(product, 1);
        if (ok) toast('Added to cart: ' + product.name + ' (saved in this browser)');
      });
      wrap.append(details, add);
    }
    return wrap;
  }

  function buildCard(product) {
    const card = el('article', 'px-prod-card' + (isPending(product) ? ' is-pending' : ''));
    card.setAttribute('data-product', product.id);

    const art = el('div', 'px-prod-art');
    art.append(artImg(product, product.name + ' artwork'));
    const badges = el('div', 'px-prod-badges');
    cardBadges(product).forEach(b => badges.append(el('span', 'px-badge ' + b.cls, b.text)));
    art.append(badges);
    card.append(art);

    const body = el('div', 'px-prod-body');
    body.append(el('span', 'px-prod-cat', categoryLabel(product.category)));
    body.append(el('h3', 'px-prod-name', product.name));
    body.append(el('p', 'px-prod-desc', product.description || ''));
    body.append(priceNode(product));
    if (isPending(product)) {
      const note = el('p', 'px-prod-note', 'Shown for information only — this item cannot be purchased until its price is published.');
      body.append(note);
    }
    body.append(cardActions(product));
    card.append(body);
    return card;
  }

  function categoryLabel(cat) {
    const map = { Gold: 'Gold', Subscriptions: 'Subscriptions', Pets: 'Pets', Bundles: 'Bundles', 'Custom Tags': 'Custom Tags', 'Mystery Box': 'Mystery Boxes', 'Mystery Boxes': 'Mystery Boxes' };
    return map[cat] || cat || 'Product';
  }

  /* ---------- Sections ---------- */
  function productsFor(catDef) {
    return PRODUCTS.filter(p => !isRetired(p) && catDef.cats.includes(p.category));
  }

  function emptyCategoryNode(catDef) {
    const box = el('div', 'px-empty');
    const icon = el('span', 'px-empty-icon', '∅');
    icon.setAttribute('aria-hidden', 'true');
    box.append(icon);
    if (catDef.key === 'mystery-boxes') {
      box.append(el('strong', '', 'Mystery Boxes are not on sale yet'));
      box.append(el('p', '', 'A mystery box only goes on sale once its reward pool, published odds and server-side delivery are verified. Until then nothing is sold in this category — no boxes, no keys and no chances.'));
    } else {
      box.append(el('strong', '', 'Nothing in ' + catDef.label + ' right now'));
      box.append(el('p', '', 'There are no active products in this category at the moment.'));
    }
    return box;
  }

  function buildSection(catDef) {
    const items = productsFor(catDef);
    const visible = items.filter(p => p.active !== false || catDef.key === 'mystery-boxes');
    const section = el('section', 'px-store-section');
    section.id = 'cat-' + catDef.key;
    section.setAttribute('aria-label', catDef.heading);

    const head = el('div', 'px-store-sec-head');
    const left = el('div');
    left.append(el('span', 'px-kicker', catDef.kicker));
    const h2 = el('h2', '', catDef.heading);
    left.append(h2);
    left.append(el('p', '', catDef.blurb));
    head.append(left);
    const onSale = visible.filter(isOnSale).length;
    const pending = visible.filter(isPending).length;
    const count = el('span', 'px-store-count', visible.length ? (onSale + (pending ? ' + ' + pending + ' pending' : '') + (visible.length === 1 ? ' product' : ' products')) : 'No products');
    head.append(count);
    section.append(head);

    if (!visible.length) {
      section.append(emptyCategoryNode(catDef));
    } else {
      const grid = el('div', 'px-prod-grid');
      visible.forEach(p => grid.append(buildCard(p)));
      section.append(grid);
      if (catDef.key === 'mystery-boxes' && visible.every(p => p.active === false)) {
        const note = el('p', 'px-prod-note', 'The Mystery Box listed in the catalogue is switched off. It cannot be added to a cart or purchased.');
        note.style.marginTop = '12px';
        section.append(note);
      }
    }
    return section;
  }

  function renderSections() {
    sectionsEl.replaceChildren();
    const defs = CAT === 'all' ? CATEGORIES : CATEGORIES.filter(c => c.key === CAT);
    if (!defs.length) {
      sectionsEl.append(emptyCategoryNode({ key: 'all', label: 'the store' }));
      return;
    }
    defs.forEach(def => sectionsEl.append(buildSection(def)));
    syncCartUi();
  }

  function syncCatbar() {
    if (!catbarEl) return;
    catbarEl.querySelectorAll('.px-catbar-link').forEach(link => {
      const isCurrent = link.dataset.cat === CAT;
      link.classList.toggle('is-current', isCurrent);
      if (isCurrent) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    const current = CAT === 'all' ? null : CATEGORIES.find(c => c.key === CAT);
    const nav = catbarEl;
    const activeLink = nav && nav.querySelector('.px-catbar-link.is-current');
    if (activeLink && window.matchMedia('(max-width: 720px)').matches) {
      try {
        /* Horizontal-only: keep the active category centred in the rail without scrolling the page. */
        catbarEl.scrollLeft = Math.max(0, activeLink.offsetLeft - (catbarEl.clientWidth - activeLink.offsetWidth) / 2);
      } catch (_) { /* ignore */ }
    }
    if (current) {
      document.title = current.label + ' — Store — PEGASUSPVP | Minecraft KitPvP';
    }
  }

  /* ---------- Detail dialog ---------- */
  function dialogOpen(dlg) {
    if (!dlg) return;
    lastFocus = document.activeElement;
    if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); }
    else dlg.setAttribute('open', '');
  }

  function dialogClose(dlg) {
    if (!dlg) return;
    if (typeof dlg.close === 'function') { if (dlg.open) dlg.close(); }
    else dlg.removeAttribute('open');
  }

  function fact(label, value) {
    const li = el('li');
    li.append(el('span', '', label), el('strong', '', value));
    return li;
  }

  function tagBuilder(product) {
    const wrap = el('div', 'px-tag-builder');
    wrap.append(el('span', 'px-prod-cat', 'Live tag preview'));
    const row = el('div', 'px-tag-builder-row');
    const textInput = document.createElement('input');
    textInput.className = 'px-input';
    textInput.type = 'text';
    textInput.maxLength = 16;
    textInput.placeholder = 'Tag text (e.g. Ember)';
    textInput.setAttribute('aria-label', 'Tag text');
    textInput.autocomplete = 'off';
    textInput.spellcheck = false;
    const colorSel = document.createElement('select');
    colorSel.className = 'px-select';
    colorSel.setAttribute('aria-label', 'Tag colour');
    const COLORS = [['#F5D77B', 'Gold'], ['#E45C65', 'Crimson'], ['#9FD6FF', 'Ice'], ['#7BE0A8', 'Emerald'], ['#C9A7FF', 'Violet'], ['#FFFFFF', 'White']];
    COLORS.forEach(([hex, label]) => {
      const opt = document.createElement('option');
      opt.value = hex;
      opt.textContent = label;
      colorSel.append(opt);
    });
    row.append(textInput, colorSel);
    wrap.append(row);

    const preview = el('div', 'px-tag-preview');
    const line = el('div', 'px-tag-preview-line');
    const raw = el('p', 'px-tag-preview-raw');
    preview.append(line, raw);
    wrap.append(preview);
    wrap.append(el('p', 'px-tag-help', 'Preview only: this shows how your tag is planned to look in chat. The final in-game format is applied by the server-side tag integration after purchase.'));

    function paint() {
      const clean = textInput.value.replace(/[^A-Za-z0-9_\- ]/g, '').slice(0, 16);
      if (textInput.value !== clean) textInput.value = clean;
      const tag = clean.trim() || 'YourTag';
      line.replaceChildren();
      const tagSpan = el('span', '', '[' + tag + ']');
      tagSpan.style.color = colorSel.value;
      tagSpan.style.fontWeight = '800';
      line.append(tagSpan, document.createTextNode(' Player123'));
      raw.textContent = '[' + tag + '] Player123';
    }
    textInput.addEventListener('input', paint);
    colorSel.addEventListener('change', paint);
    paint();
    return wrap;
  }

  function detailPriceLine(product) {
    const row = el('div', 'px-prod-buyrow');
    row.append(priceNode(product));
    if (isOnSale(product)) {
      const add = el('button', 'px-btn px-btn-crimson', 'Add to cart');
      add.type = 'button';
      add.id = 'storeDetailAdd';
      add.addEventListener('click', () => {
        if (addToCart(product, 1)) toast('Added to cart: ' + product.name + ' (saved in this browser)');
      });
      row.append(add);
    } else if (isPending(product)) {
      const pending = el('button', 'px-btn px-btn-ghost', 'Price pending — not on sale yet');
      pending.type = 'button';
      pending.disabled = true;
      row.append(pending);
    } else {
      const off = el('button', 'px-btn px-btn-ghost', 'Not on sale');
      off.type = 'button';
      off.disabled = true;
      row.append(off);
    }
    return row;
  }

  function renderProduct(product) {
    prodKicker.textContent = categoryLabel(product.category);
    prodTitle.textContent = product.name;
    prodBody.replaceChildren();

    const grid = el('div', 'px-prod-detail');
    const art = el('div', 'px-prod-detail-art');
    art.append(artImg(product, product.name + ' artwork'));
    grid.append(art);

    const right = el('div', 'px-prod-detail-main');
    right.style.display = 'grid';
    right.style.gap = '12px';

    const badgeRow = el('div');
    badgeRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px';
    cardBadges(product).forEach(b => badgeRow.append(el('span', 'px-badge ' + b.cls, b.text)));
    if (badgeRow.childNodes.length) right.append(badgeRow);

    const desc = el('p', '', product.description || '');
    desc.style.cssText = 'margin:0;color:#C9BEC0;font-size:14px;line-height:1.75';
    right.append(desc);

    if (product.category === 'Custom Tags') right.append(tagBuilder(product));

    const info = priceInfo(product);
    if (isPending(product)) {
      const note = el('div', 'px-checkout-box');
      note.append(el('strong', '', 'Price pending'));
      note.append(el('p', '', 'This item is shown for information only. Its price has not been published yet, so it cannot be added to a cart or purchased.'));
      right.append(note);
    }
    if (product.active === false) {
      const note = el('div', 'px-checkout-box');
      note.append(el('strong', '', 'Not on sale'));
      note.append(el('p', '', 'This product is switched off in the catalogue. It cannot be added to a cart or purchased until its reward rules, odds and delivery are verified.'));
      right.append(note);
    }
    if (info.discounted) {
      const note = el('div', 'px-checkout-box');
      note.append(el('strong', '', (info.promo.badge || 'Offer') + ' — ' + info.promo.title));
      note.append(el('p', '', 'Save ' + info.promo.discountPercent + '% during this promotion. The reduced price is applied automatically in the cart while the promotion is active.'));
      right.append(note);
    }

    const facts = el('ul', 'px-prod-facts');
    facts.append(fact('Product ID', product.id));
    facts.append(fact('Category', categoryLabel(product.category)));
    facts.append(fact('Price', isPending(product) || !Number.isFinite(Number(product.priceMinor)) ? 'Pending — not on sale' : money(info.current, product.currencyCode) + (product.category === 'Subscriptions' ? ' per month' : ' one-time')));
    facts.append(fact('Availability', availabilityLabel(product)));
    facts.append(fact('Delivery', 'In-game for your Minecraft Java account, once checkout and server delivery are connected.'));
    right.append(facts);

    if (Array.isArray(product.features) && product.features.length) {
      const h = el('h3', '', 'What is included');
      h.style.cssText = 'margin:4px 0 0;color:var(--px-ink);font:700 16px/1.3 var(--px-font-display)';
      const list = el('ul', 'px-prod-list');
      product.features.forEach(f => {
        if (f === 'Most Popular' || f === 'Best Value') return;
        list.append(el('li', '', String(f)));
      });
      right.append(h, list);
    }

    right.append(detailPriceLine(product));

    const checkoutNote = el('div', 'px-checkout-box');
    checkoutNote.append(el('strong', '', 'Checkout not configured'));
    checkoutNote.append(el('p', '', 'Online checkout is not connected yet, so no payment can be taken on this website. Adding to the cart only saves the item in this browser. Questions? Contact the team on Discord.'));
    right.append(checkoutNote);

    if (product.terms) right.append(el('p', 'px-prod-terms', String(product.terms)));

    grid.append(right);
    prodBody.append(grid);
  }

  function openProduct(id) {
    const product = findProduct(id);
    if (!product) return;
    renderProduct(product);
    dialogOpen(prodDialog);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('product', product.id);
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch (_) { /* ignore */ }
  }

  /* ---------- Cart dialog ---------- */
  function checkoutConfigured() {
    return !!(CONFIG.checkoutUrl && Array.isArray(CONFIG.paymentHosts) && CONFIG.paymentHosts.length);
  }

  function renderCart() {
    cartBody.replaceChildren();
    if (!cart.length) {
      const box = el('div', 'px-empty');
      const icon = el('span', 'px-empty-icon', '🛒');
      icon.setAttribute('aria-hidden', 'true');
      box.append(icon);
      box.append(el('strong', '', 'Your cart is empty'));
      box.append(el('p', '', 'Browse the store and add a product to see it here. The cart is saved in this browser only.'));
      const actions = el('div', 'px-dialog-actions');
      actions.style.marginTop = '6px';
      const browse = el('a', 'px-btn px-btn-gold px-btn-sm', 'Browse Gold');
      browse.href = '/store/gold';
      const all = el('a', 'px-btn px-btn-ghost px-btn-sm', 'All products');
      all.href = '/store';
      actions.append(browse, all);
      box.append(actions);
      cartBody.append(box);
      return;
    }

    const list = el('div', 'px-cart-list');
    cart.forEach(line => {
      const product = findProduct(line.id);
      if (!product) return;
      const info = priceInfo(product);
      const row = el('div', 'px-cart-row');
      const thumb = el('div', 'px-cart-thumb');
      thumb.append(artImg(product, ''));
      const mid = el('div');
      mid.style.minWidth = '0';
      mid.append(el('div', 'px-cart-name', product.name));
      mid.append(el('div', 'px-cart-meta', 'Quantity ' + line.qty + ' · ' + categoryLabel(product.category)));
      const price = el('div', 'px-cart-price', money(info.current * line.qty, product.currencyCode));
      const remove = el('button', 'px-mini-btn', 'Remove');
      remove.type = 'button';
      remove.setAttribute('aria-label', 'Remove ' + product.name + ' from cart');
      remove.addEventListener('click', () => { removeFromCart(product.id); renderCart(); toast('Removed from cart: ' + product.name); });
      row.append(thumb, mid, price, remove);
      list.append(row);
    });
    cartBody.append(list);

    const total = el('div', 'px-cart-total');
    total.append(el('span', '', 'Estimated total'), el('strong', '', money(cartTotal(), 'USD')));
    cartBody.append(total);

    const box = el('div', 'px-checkout-box');
    box.append(el('strong', '', 'CHECKOUT NOT CONFIGURED'));
    if (checkoutConfigured()) {
      box.append(el('p', '', 'A checkout endpoint is configured, but cart checkout is not enabled on this website yet. No payment has been taken.'));
    } else {
      box.append(el('p', '', 'Online checkout is not connected yet, so no payment can be taken on this website and nothing has been charged. Your cart is only saved in this browser. When checkout is ready it will be announced on Discord.'));
    }
    const actions = el('div', 'px-dialog-actions');
    actions.style.justifyContent = 'flex-start';
    const pay = el('button', 'px-btn px-btn-gold px-btn-sm', 'Checkout unavailable');
    pay.type = 'button';
    pay.disabled = true;
    const support = el('a', 'px-btn px-btn-ghost px-btn-sm', 'Open Support Center');
    support.href = '/support';
    const clear = el('button', 'px-btn px-btn-ghost px-btn-sm', 'Clear cart');
    clear.type = 'button';
    clear.addEventListener('click', () => { cart = []; saveCart(); renderCart(); toast('Cart cleared'); });
    actions.append(pay, support, clear);
    box.append(actions);
    cartBody.append(box);
  }

  /* ---------- Balance ---------- */
  function renderBalance() {
    if (!balanceEl) return;
    balanceEl.replaceChildren();
    if (isAuthenticated()) {
      balanceEl.textContent = 'Balance service unavailable — we could not load your Gold balance right now.';
      return;
    }
    balanceEl.append(document.createTextNode('Log in to view your balance and purchase. '));
    const link = el('a', '', 'Log in');
    link.href = '/login?redirect=/store';
    balanceEl.append(link);
  }

  /* ---------- Wiring ---------- */
  cartBtn?.addEventListener('click', () => { renderCart(); dialogOpen(cartDialog); });
  $('storeCartClose')?.addEventListener('click', () => dialogClose(cartDialog));
  cartDialog?.addEventListener('click', event => { if (event.target === cartDialog) dialogClose(cartDialog); });
  $('storeProductClose')?.addEventListener('click', () => dialogClose(prodDialog));
  prodDialog?.addEventListener('click', event => { if (event.target === prodDialog) dialogClose(prodDialog); });
  prodDialog?.addEventListener('close', () => {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('product')) {
        url.searchParams.delete('product');
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      }
    } catch (_) { /* ignore */ }
    if (lastFocus && typeof lastFocus.focus === 'function') { try { lastFocus.focus({ preventScroll: true }); } catch (_) { /* ignore */ } }
  });
  window.addEventListener('pegasus:auth-changed', renderBalance);
  window.addEventListener('storage', event => {
    if (event.key === CART_KEY) { cart = loadCart(); syncCartUi(); if (cartDialog && cartDialog.open) renderCart(); }
  });
  window.addEventListener('pegasus:promotions-changed', () => { loadPromotions(); renderSections(); });

  loadPromotions();
  cart = loadCart();
  syncCatbar();
  renderSections();
  renderBalance();

  const deepId = new URLSearchParams(window.location.search).get('product');
  if (deepId) {
    const product = findProduct(deepId);
    if (product) {
      if (CAT !== 'all' && !CATEGORIES.find(c => c.key === CAT && c.cats.includes(product.category))) {
        prodKicker.textContent = categoryLabel(product.category);
        prodTitle.textContent = product.name;
        prodBody.replaceChildren();
        const box = el('div', 'px-empty');
        box.append(el('strong', '', product.name + ' is not listed on this category page'));
        const p = el('p');
        const link = el('a', '', 'Open it in the full store');
        link.href = '/store?product=' + encodeURIComponent(product.id);
        p.append(link);
        box.append(p);
        prodBody.append(box);
        dialogOpen(prodDialog);
      } else {
        openProduct(product.id);
      }
    }
  }
})();
