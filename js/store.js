(() => {
  'use strict';

  const CONFIG = window.PEGASUS_STORE_CONFIG || {};
  const STORAGE_KEY = 'pegasus.store.cart.v1';
  const MAX_CART_LINES = 50;
  const FALLBACK_MAX_QUANTITY = 1;
  const state = {
    products: [],
    cart: loadCart(),
    category: 'all',
    search: '',
    currency: '',
    catalogueReady: false,
    checkoutBusy: false
  };

  const el = (id) => document.getElementById(id);
  const money = (minor, currency) => {
    try {
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(minor / 100);
    } catch (_) {
      return `${currency} ${(minor / 100).toFixed(2)}`;
    }
  };

  function safeEndpoint(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    try {
      const url = new URL(raw, window.location.href);
      const localDev = ['localhost', '127.0.0.1'].includes(url.hostname);
      if (url.protocol !== 'https:' && !(localDev && url.protocol === 'http:')) return '';
      if (url.username || url.password) return '';
      return url.href;
    } catch (_) {
      return '';
    }
  }

  function checkoutReady() {
    const hostPattern = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))*$/i;
    return !!safeEndpoint(CONFIG.checkoutUrl) && Array.isArray(CONFIG.paymentHosts) && CONFIG.paymentHosts.some((host) => hostPattern.test(String(host).trim()));
  }

  function safeImage(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    try {
      const url = new URL(raw, window.location.href);
      const localDev = ['localhost', '127.0.0.1'].includes(url.hostname);
      if (url.protocol !== 'https:' && !(url.origin === window.location.origin && url.protocol === 'http:' && localDev)) {
        if (!(url.origin === window.location.origin && url.protocol === 'https:')) return '';
      }
      if (url.username || url.password) return '';
      return url.href;
    } catch (_) {
      return '';
    }
  }

  function cleanText(value, maxLength = 500) {
    return String(value == null ? '' : value).trim().slice(0, maxLength);
  }

  function normalizeProduct(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = cleanText(raw.id, 80);
    const name = cleanText(raw.name, 100);
    const category = cleanText(raw.category, 50);
    const description = cleanText(raw.description, 700);
    const currency = cleanText(raw.currencyCode || raw.currency, 3).toUpperCase();
    const priceMinor = Number(raw.priceMinor);
    const quantityLimit = Number(raw.quantityLimit == null ? (raw.allowMultiple ? 10 : FALLBACK_MAX_QUANTITY) : raw.quantityLimit);
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{1,79}$/.test(id)) return null;
    if (!name || !category || !description) return null;
    if (!/^[A-Z]{3}$/.test(currency) || !Number.isSafeInteger(priceMinor) || priceMinor < 0) return null;
    if (!Number.isInteger(quantityLimit) || quantityLimit < 1 || quantityLimit > 10) return null;
    const active = raw.active !== false && raw.available !== false;
    const features = Array.isArray(raw.features)
      ? raw.features.map((item) => cleanText(item, 120)).filter(Boolean).slice(0, 8)
      : [];
    return {
      id,
      name,
      category,
      description,
      priceMinor,
      currency,
      image: safeImage(raw.image),
      featured: raw.featured === true,
      active,
      quantityLimit,
      features,
      terms: cleanText(raw.terms, 400)
    };
  }

  function parseProducts(raw) {
    const entries = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.products) ? raw.products : null);
    if (!entries) throw new Error('The catalogue response must contain a products array.');
    const products = entries.map(normalizeProduct);
    if (products.some((product) => !product)) throw new Error('The catalogue contains an invalid or incomplete product listing.');
    const ids = new Set();
    const currencies = new Set();
    for (const product of products) {
      if (ids.has(product.id)) throw new Error('The catalogue contains duplicate product IDs.');
      ids.add(product.id);
      currencies.add(product.currency);
    }
    if (currencies.size > 1) throw new Error('The catalogue must use one currency per store page.');
    return products;
  }

  function loadCart() {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
      if (!Array.isArray(parsed)) return [];
      return parsed.slice(0, MAX_CART_LINES).map((item) => ({
        id: cleanText(item && item.id, 80),
        quantity: Math.min(10, Math.max(1, Number(item && item.quantity) || 1))
      })).filter((item) => item.id);
    } catch (_) {
      return [];
    }
  }

  function saveCart() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.cart));
    } catch (_) {
      // The cart still works for this page view when storage is unavailable.
    }
  }

  function showToast(message) {
    const toast = el('storeToast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => toast.classList.remove('is-visible'), 2600);
  }

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function categorySymbol(category) {
    const key = category.toLowerCase();
    if (key.includes('rank')) return '♜';
    if (key.includes('coin') || key.includes('currency')) return '◈';
    if (key.includes('crate') || key.includes('key')) return '▣';
    if (key.includes('cosmetic')) return '✦';
    if (key.includes('bundle') || key.includes('package')) return '◆';
    return '✧';
  }

  function renderProduct(product) {
    const card = make('article', 'store-product-card');
    if (product.featured) card.classList.add('is-featured');
    const art = make('div', 'store-product-art');
    if (product.image) {
      const image = document.createElement('img');
      image.src = product.image;
      image.alt = `${product.name} product artwork`;
      image.loading = 'lazy';
      image.decoding = 'async';
      image.addEventListener('error', () => {
        image.remove();
        art.classList.add('has-fallback');
        art.textContent = categorySymbol(product.category);
      }, { once: true });
      art.append(image);
    } else {
      art.classList.add('has-fallback');
      art.textContent = categorySymbol(product.category);
    }
    const badges = make('div', 'store-product-badges');
    badges.append(make('span', 'store-category-label', product.category));
    if (product.featured) badges.append(make('span', 'store-featured-label', 'FEATURED'));
    if (!product.active) badges.append(make('span', 'store-unavailable-label', 'UNAVAILABLE'));
    art.append(badges);
    const body = make('div', 'store-product-body');
    body.append(make('h3', 'store-product-name', product.name), make('p', 'store-product-description', product.description));
    if (product.features.length) {
      const list = make('ul', 'store-feature-list');
      product.features.forEach((feature) => list.append(make('li', '', feature)));
      body.append(list);
    }
    if (product.terms) body.append(make('p', 'store-product-terms', product.terms));
    const foot = make('div', 'store-product-foot');
    const price = make('div', 'store-product-price');
    price.append(make('span', '', 'PRICE'), make('strong', '', money(product.priceMinor, product.currency)));
    const add = make('button', 'store-add-button', product.active ? 'ADD TO CART' : 'UNAVAILABLE');
    add.type = 'button';
    add.disabled = !product.active;
    add.setAttribute('aria-label', `${product.active ? 'Add' : 'Unavailable'} ${product.name}`);
    add.addEventListener('click', () => addToCart(product));
    foot.append(price, add);
    body.append(foot);
    card.append(art, body);
    return card;
  }

  function getFilteredProducts() {
    const query = state.search.toLocaleLowerCase();
    return state.products.filter((product) => {
      const categoryMatch = state.category === 'all' || product.category === state.category;
      const searchMatch = !query || [product.name, product.category, product.description, ...product.features]
        .join(' ').toLocaleLowerCase().includes(query);
      return categoryMatch && searchMatch;
    });
  }

  function renderCategories() {
    const wrap = el('storeCategories');
    if (!wrap) return;
    wrap.replaceChildren();
    const categories = ['all', ...Array.from(new Set(state.products.map((product) => product.category))).sort((a, b) => a.localeCompare(b))];
    categories.forEach((category) => {
      const button = make('button', `store-filter-chip${state.category === category ? ' is-active' : ''}`, category === 'all' ? 'ALL ITEMS' : category.toUpperCase());
      button.type = 'button';
      button.setAttribute('aria-pressed', state.category === category ? 'true' : 'false');
      button.addEventListener('click', () => {
        state.category = category;
        renderCategories();
        renderProducts();
      });
      wrap.append(button);
    });
  }

  function renderProducts() {
    const grid = el('storeProductGrid');
    const empty = el('storeNoResults');
    const count = el('storeProductCount');
    if (!grid || !empty || !count) return;
    const products = getFilteredProducts();
    grid.replaceChildren();
    products.forEach((product) => grid.append(renderProduct(product)));
    count.textContent = `${products.length} ${products.length === 1 ? 'ITEM' : 'ITEMS'}`;
    empty.hidden = state.products.length === 0 || products.length !== 0;
    grid.hidden = products.length === 0;
  }

  function renderFeatured() {
    const section = el('storeFeaturedSection');
    const grid = el('storeFeaturedGrid');
    const featured = state.products.filter((product) => product.featured && product.active).slice(0, 3);
    if (!section || !grid) return;
    grid.replaceChildren();
    featured.forEach((product) => grid.append(renderProduct(product)));
    section.hidden = featured.length === 0;
  }

  function setCatalogueState(kind, message) {
    const panel = el('storeCatalogueNotice');
    const title = el('storeCatalogueTitle');
    const detail = el('storeCatalogueMessage');
    if (!panel || !title || !detail) return;
    panel.dataset.state = kind;
    title.textContent = kind === 'error' ? 'Catalogue could not be loaded' : 'The official catalogue is not connected yet';
    detail.textContent = message;
    panel.hidden = false;
  }

  function cartProducts() {
    return state.cart.map((line) => {
      const product = state.products.find((item) => item.id === line.id);
      if (!product || !product.active) return null;
      return { product, quantity: Math.min(line.quantity, product.quantityLimit) };
    }).filter(Boolean);
  }

  function addToCart(product) {
    if (!product.active) return;
    const existing = state.cart.find((line) => line.id === product.id);
    if (existing) {
      if (existing.quantity >= product.quantityLimit) {
        showToast(`Limit reached for ${product.name}.`);
        return;
      }
      existing.quantity += 1;
    } else {
      if (state.cart.length >= MAX_CART_LINES) {
        showToast('Your cart has reached its item limit.');
        return;
      }
      state.cart.push({ id: product.id, quantity: 1 });
    }
    saveCart();
    renderCart();
    showToast(`${product.name} added to your cart.`);
  }

  function changeQuantity(id, delta) {
    const line = state.cart.find((item) => item.id === id);
    const product = state.products.find((item) => item.id === id);
    if (!line || !product) return;
    line.quantity = Math.min(product.quantityLimit, Math.max(1, line.quantity + delta));
    saveCart();
    renderCart();
  }

  function removeFromCart(id) {
    state.cart = state.cart.filter((line) => line.id !== id);
    saveCart();
    renderCart();
  }

  function renderCart() {
    const items = el('storeCartItems');
    const empty = el('storeCartEmpty');
    const subtotal = el('storeCartSubtotal');
    const total = el('storeCartTotal');
    const count = el('storeCartCount');
    const checkout = el('storeCheckoutOpen');
    if (!items || !empty || !subtotal || !total || !count || !checkout) return;
    const lines = cartProducts();
    const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);
    const amount = lines.reduce((sum, line) => sum + line.product.priceMinor * line.quantity, 0);
    items.replaceChildren();
    lines.forEach(({ product, quantity: qty }) => {
      const row = make('article', 'store-cart-line');
      const copy = make('div', 'store-cart-line-copy');
      copy.append(make('strong', '', product.name), make('span', '', `${money(product.priceMinor, product.currency)} each`));
      const controls = make('div', 'store-quantity-controls');
      if (product.quantityLimit > 1) {
        const minus = make('button', 'store-quantity-button', '−');
        minus.type = 'button';
        minus.setAttribute('aria-label', `Decrease ${product.name} quantity`);
        minus.disabled = qty <= 1;
        minus.addEventListener('click', () => changeQuantity(product.id, -1));
        const qtyLabel = make('span', 'store-quantity-value', String(qty));
        const plus = make('button', 'store-quantity-button', '+');
        plus.type = 'button';
        plus.setAttribute('aria-label', `Increase ${product.name} quantity`);
        plus.disabled = qty >= product.quantityLimit;
        plus.addEventListener('click', () => changeQuantity(product.id, 1));
        controls.append(minus, qtyLabel, plus);
      } else {
        controls.append(make('span', 'store-quantity-value', `× ${qty}`));
      }
      const remove = make('button', 'store-remove-button', 'REMOVE');
      remove.type = 'button';
      remove.addEventListener('click', () => removeFromCart(product.id));
      controls.append(remove);
      row.append(copy, controls);
      items.append(row);
    });
    empty.hidden = lines.length > 0;
    items.hidden = lines.length === 0;
    const currency = state.currency || (lines[0] && lines[0].product.currency) || '';
    subtotal.textContent = currency ? money(amount, currency) : '—';
    total.textContent = currency ? money(amount, currency) : '—';
    count.textContent = String(quantity);
    checkout.disabled = lines.length === 0 || !checkoutReady() || state.checkoutBusy;
    const checkoutSummary = el('storeCheckoutSummary');
    if (checkoutSummary) {
      checkoutSummary.replaceChildren();
      checkoutSummary.append(make('strong', 'store-checkout-summary-title', 'Order summary'));
      if (lines.length) {
        const summaryList = make('div', 'store-checkout-summary-list');
        lines.forEach(({ product, quantity: qty }) => {
          summaryList.append(make('div', 'store-checkout-summary-line', `${product.name} × ${qty} — ${money(product.priceMinor * qty, product.currency)}`));
        });
        checkoutSummary.append(summaryList);
      }
      checkoutSummary.append(make('span', 'store-checkout-summary-total', currency ? `Subtotal: ${money(amount, currency)} (before provider fees or taxes).` : 'Your order summary will appear here.'));
    }
    const feeNote = el('storeCartFeeNote');
    if (feeNote) feeNote.textContent = checkoutReady()
      ? 'Taxes, payment fees, and final charges are confirmed by the payment provider.'
      : 'Checkout is not configured. No payment will be collected on this website.';
  }

  function openDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function closeDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  function validatePaymentRedirect(value) {
    try {
      const url = new URL(value);
      const allowedHosts = Array.isArray(CONFIG.paymentHosts)
        ? CONFIG.paymentHosts.map((host) => String(host).trim().toLowerCase()).filter(Boolean)
        : [];
      if (url.protocol !== 'https:' || url.username || url.password) return '';
      if (!allowedHosts.includes(url.hostname.toLowerCase())) return '';
      return url.href;
    } catch (_) {
      return '';
    }
  }

  async function startCheckout(event) {
    event.preventDefault();
    if (state.checkoutBusy) return;
    const endpoint = checkoutReady() ? safeEndpoint(CONFIG.checkoutUrl) : '';
    const lines = cartProducts();
    if (!endpoint || !lines.length) {
      showToast('The official checkout service is not available.');
      return;
    }
    const form = el('storeCheckoutForm');
    const username = cleanText(el('storeMinecraftUsername') && el('storeMinecraftUsername').value, 16);
    const email = cleanText(el('storeEmail') && el('storeEmail').value, 254);
    if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) {
      el('storeMinecraftUsername').setCustomValidity('Enter a valid Minecraft Java username (3–16 letters, numbers, or underscores).');
      el('storeMinecraftUsername').reportValidity();
      return;
    }
    el('storeMinecraftUsername').setCustomValidity('');
    if (!form.reportValidity()) return;

    state.checkoutBusy = true;
    const submit = el('storeCheckoutSubmit');
    submit.disabled = true;
    submit.textContent = 'CONNECTING TO SECURE CHECKOUT…';
    const payload = {
      player: { minecraftUsername: username },
      items: lines.map(({ product, quantity }) => ({ productId: product.id, quantity })),
      acceptedTerms: true
    };
    if (email) payload.player.email = email;

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload),
        cache: 'no-store',
        redirect: 'error'
      });
      if (!response.ok) throw new Error(`Checkout service returned HTTP ${response.status}.`);
      const result = await response.json();
      const redirectUrl = validatePaymentRedirect(result && result.redirectUrl);
      const orderId = cleanText(result && result.orderId, 100);
      if (!redirectUrl || !orderId) throw new Error('The checkout response was incomplete or used an unapproved payment domain.');
      showToast(`Order ${orderId} created. Redirecting to secure payment…`);
      window.location.assign(redirectUrl);
    } catch (error) {
      const message = cleanText(error && error.message, 180) || 'Please try again later.';
      const errorBox = el('storeCheckoutError');
      errorBox.textContent = `Checkout could not be started: ${message}`;
      errorBox.hidden = false;
      submit.disabled = false;
      submit.textContent = 'CONTINUE TO SECURE PAYMENT';
      state.checkoutBusy = false;
      renderCart();
    }
  }

  async function loadCatalogue() {
    const endpoint = safeEndpoint(CONFIG.catalogueUrl);
    let raw = Array.isArray(CONFIG.products) ? CONFIG.products : [];
    if (endpoint) {
      const response = await fetch(endpoint, {
        method: 'GET',
        mode: 'cors',
        credentials: 'omit',
        headers: { 'Accept': 'application/json' },
        cache: 'no-store',
        redirect: 'error'
      });
      if (!response.ok) throw new Error(`Catalogue service returned HTTP ${response.status}.`);
      raw = await response.json();
    }
    state.products = parseProducts(raw);
    state.currency = state.products.length ? state.products[0].currency : '';
    const knownIds = new Set(state.products.map((product) => product.id));
    state.cart = state.cart.filter((line) => knownIds.has(line.id) && state.products.some((product) => product.id === line.id && product.active));
    state.cart = state.cart.map((line) => {
      const product = state.products.find((item) => item.id === line.id);
      return { id: line.id, quantity: Math.min(line.quantity, product.quantityLimit) };
    });
    saveCart();
    state.catalogueReady = true;
    renderCategories();
    renderFeatured();
    renderProducts();
    renderCart();
    const notice = el('storeCatalogueNotice');
    if (notice) {
      notice.hidden = state.products.length > 0;
      if (!state.products.length && endpoint) {
        el('storeCatalogueTitle').textContent = 'No products are currently listed';
        el('storeCatalogueMessage').textContent = 'The official catalogue connected successfully, but it currently contains no active product listings.';
      }
    }
    el('storeProductToolbar').hidden = state.products.length === 0;
    el('storeAllProductsHeading').hidden = state.products.length === 0;
    el('storeEmptyCatalogue').hidden = state.products.length !== 0;
    const productCount = el('storeHeroProductCount');
    if (productCount) productCount.textContent = String(state.products.filter((product) => product.active).length);
    const availability = el('storeCheckoutAvailability');
    if (availability) {
      availability.textContent = checkoutReady() ? 'SECURE CHECKOUT CONFIGURED' : 'CHECKOUT NOT CONFIGURED';
      availability.dataset.ready = checkoutReady() ? 'true' : 'false';
    }
  }

  function bindEvents() {
    const search = el('storeSearch');
    if (search) search.addEventListener('input', () => {
      state.search = cleanText(search.value, 100);
      renderProducts();
    });
    el('storeCartOpen').addEventListener('click', () => openDialog(el('storeCartDialog')));
    el('storeCartClose').addEventListener('click', () => closeDialog(el('storeCartDialog')));
    el('storeContinueShopping').addEventListener('click', () => closeDialog(el('storeCartDialog')));
    el('storeCheckoutOpen').addEventListener('click', () => {
      if (!checkoutReady()) {
        showToast('Secure checkout has not been connected yet.');
        return;
      }
      el('storeCheckoutError').hidden = true;
      closeDialog(el('storeCartDialog'));
      openDialog(el('storeCheckoutDialog'));
    });
    el('storeCheckoutClose').addEventListener('click', () => closeDialog(el('storeCheckoutDialog')));
    el('storeCheckoutCancel').addEventListener('click', () => {
      closeDialog(el('storeCheckoutDialog'));
      openDialog(el('storeCartDialog'));
    });
    el('storeCheckoutForm').addEventListener('submit', startCheckout);
    el('storeClearCart').addEventListener('click', () => {
      state.cart = [];
      saveCart();
      renderCart();
      showToast('Your cart has been cleared.');
    });
    [el('storeCartDialog'), el('storeCheckoutDialog')].forEach((dialog) => {
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) closeDialog(dialog);
      });
    });
  }

  function init() {
    bindEvents();
    renderCart();
    const hasProducts = Array.isArray(CONFIG.products) && CONFIG.products.length > 0;
    const hasEndpoint = !!safeEndpoint(CONFIG.catalogueUrl);
    if (!hasProducts && !hasEndpoint) {
      setCatalogueState('setup', 'The page is ready for official product listings, but no verified products or catalogue URL are configured. The cart and checkout stay disabled until real product and payment services are connected.');
    }
    if (hasEndpoint) {
      setCatalogueState('loading', 'Connecting to the official PegasusPvP catalogue…');
    }
    loadCatalogue().catch((error) => {
      setCatalogueState('error', cleanText(error && error.message, 220) || 'Please try again later.');
      el('storeProductToolbar').hidden = true;
      el('storeAllProductsHeading').hidden = true;
      el('storeEmptyCatalogue').hidden = false;
      el('storeEmptyCatalogue').querySelector('h2').textContent = 'We could not load the official catalogue';
      el('storeEmptyCatalogue').querySelector('p').textContent = 'No products are displayed until the catalogue can be verified. Please try again later or contact support.';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
