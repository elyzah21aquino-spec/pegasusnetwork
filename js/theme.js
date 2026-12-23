/* PegasusNetwork shared UI shell: season, navigation, drawer, transitions, snowfall, festive audio, copy-IP, account chip. */
(() => {
  'use strict';

  const doc = document;
  const root = doc.documentElement;
  const body = doc.body;
  const SITE_CFG = window.PEGASUS_SITE_CONFIG || {};
  const SERVER_IP = SITE_CFG.serverIp || 'play.pegasuspvp.net';
  const SEASONS = SITE_CFG.seasons || {};
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (sel, r = doc) => r.querySelector(sel);
  const $$ = (sel, r = doc) => [...r.querySelectorAll(sel)];
  const store = {
    get(key) { try { return localStorage.getItem(key); } catch (_) { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch (_) {} },
    remove(key) { try { localStorage.removeItem(key); } catch (_) {} },
    session(key, value) { try { sessionStorage.setItem(key, value); } catch (_) {} },
    getSession(key) { try { return sessionStorage.getItem(key); } catch (_) { return null; } }
  };
  const accent = () => { try { if (window.PEGASUS_FESTIVE_AUDIO && window.PEGASUS_FESTIVE_AUDIO.accent) window.PEGASUS_FESTIVE_AUDIO.accent(); } catch (_) {} };

  /* ---------- Season system (see /js/site-config.js) ---------- */
  function seasonInWindow(conf) {
    const now = Date.now();
    const start = Date.parse(String(conf.startDate || '') + 'T00:00:00');
    const end = Date.parse(String(conf.endDate || '') + 'T23:59:59');
    if (isFinite(start) && now < start) return false;
    if (isFinite(end) && now > end) return false;
    return true;
  }
  function resolveSeason() {
    /* Preview/override: ?season=christmas|none or localStorage 'pegasus.season.preview' (owner tools + tests). */
    let preview = null;
    try { preview = new URLSearchParams(location.search).get('season'); } catch (_) {}
    if (preview !== 'christmas' && preview !== 'none') preview = store.get('pegasus.season.preview');
    if (preview === 'christmas' || preview === 'none') return preview;
    const active = SITE_CFG.activeSeason || 'none';
    if (active === 'none') return 'none';
    if (active === 'auto') {
      for (const key of Object.keys(SEASONS)) {
        const conf = SEASONS[key];
        if (conf && conf.enabled !== false && conf.startDate && seasonInWindow(conf)) return key;
      }
      return 'none';
    }
    const conf = SEASONS[active];
    if (!conf || conf.enabled === false) return 'none';
    if ((conf.startDate || conf.endDate) && !seasonInWindow(conf)) return 'none';
    return active;
  }
  const SEASON = resolveSeason();
  const SEASON_CONF = SEASONS[SEASON] || { enabled: false };
  const CHRISTMAS_ON = SEASON === 'christmas' && SEASON_CONF.enabled !== false;
  if (SEASON === 'none' || !SEASON_CONF.enabled) {
    root.setAttribute('data-season', 'none');
  } else {
    root.setAttribute('data-season', SEASON);
  }

  /* ---------- Toast ---------- */
  function toast(message) {
    let el = doc.getElementById('toast');
    if (!el) {
      el = doc.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => el.classList.remove('show'), 2400);
  }

  /* ---------- Server IP copy ---------- */
  async function copyIp(trigger) {
    const ip = (trigger && trigger.dataset && trigger.dataset.copyIp) || SERVER_IP;
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(ip);
        copied = true;
      } else {
        const helper = doc.createElement('textarea');
        helper.value = ip;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        body.appendChild(helper);
        helper.select();
        copied = doc.execCommand('copy');
        helper.remove();
      }
    } catch (_) { copied = false; }
    toast(copied ? 'Server IP copied. See you in game.' : 'Server IP: ' + ip);
    if (copied) accent();
    if (trigger && trigger.tagName === 'BUTTON') {
      const label = trigger.querySelector('[data-copy-label]');
      trigger.classList.add('is-copied');
      if (label) {
        const previous = label.textContent;
        label.textContent = copied ? 'Copied!' : ip;
        window.clearTimeout(trigger._copyTimer);
        trigger._copyTimer = window.setTimeout(() => { label.textContent = previous; trigger.classList.remove('is-copied'); }, 1800);
      }
    }
  }
  window.copyIp = function () { return copyIp(null); };
  $$('[data-copy-ip]').forEach(button => {
    if (button.dataset.siteCopyBound) return;
    button.dataset.siteCopyBound = 'true';
    button.addEventListener('click', () => copyIp(button));
  });

  /* ---------- Header scroll state ---------- */
  const header = doc.getElementById('px-header');
  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Desktop dropdown menus ---------- */
  const groups = $$('.px-nav-group');
  const userChip = doc.getElementById('px-user-chip');
  const userMenu = doc.getElementById('px-user-menu');
  function closeMenus(except) {
    groups.forEach(group => {
      if (group === except) return;
      group.classList.remove('is-open');
      const toggle = $('.px-nav-toggle', group);
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
    });
    if (userMenu && except !== userMenu && userChip) {
      userMenu.classList.remove('is-open');
      userChip.setAttribute('aria-expanded', 'false');
    }
  }
  groups.forEach(group => {
    const toggle = $('.px-nav-toggle', group);
    if (!toggle) return;
    toggle.addEventListener('click', event => {
      event.stopPropagation();
      const open = !group.classList.contains('is-open');
      closeMenus(group);
      group.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    });
    group.addEventListener('mouseenter', () => { if (window.matchMedia('(hover: hover)').matches) group.classList.add('is-open'); });
    group.addEventListener('mouseleave', () => {
      if (!window.matchMedia('(hover: hover)').matches) return;
      group.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    });
    group.addEventListener('focusout', event => {
      if (!group.contains(event.relatedTarget)) {
        group.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
    group.addEventListener('keydown', event => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      const links = $$('.px-menu-link', group);
      const idx = links.indexOf(doc.activeElement);
      if (event.target === toggle && event.key === 'ArrowDown') {
        event.preventDefault();
        closeMenus(group);
        group.classList.add('is-open');
        toggle.setAttribute('aria-expanded', 'true');
        links[0]?.focus();
      } else if (idx >= 0) {
        event.preventDefault();
        links[(idx + (event.key === 'ArrowDown' ? 1 : links.length - 1)) % links.length]?.focus();
      }
    });
  });
  if (userChip && userMenu) {
    userChip.addEventListener('click', event => {
      event.stopPropagation();
      const open = !userMenu.classList.contains('is-open');
      closeMenus(userMenu);
      userMenu.classList.toggle('is-open', open);
      userChip.setAttribute('aria-expanded', String(open));
    });
  }
  doc.addEventListener('click', event => {
    if (!event.target.closest('.px-nav-group') && !event.target.closest('#px-user-menu') && !event.target.closest('#px-user-chip')) closeMenus();
  });

  /* ---------- Mobile drawer ---------- */
  const burger = doc.getElementById('px-burger');
  const drawer = doc.getElementById('px-drawer');
  const scrim = doc.getElementById('px-scrim');
  const drawerClose = doc.getElementById('px-drawer-close');
  function setDrawer(open) {
    if (!drawer || !burger) return;
    drawer.hidden = !open;
    if (scrim) scrim.hidden = !open;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    root.classList.toggle('px-drawer-open', open);
    if (open) {
      closeMenus();
      const first = drawerClose || drawer.querySelector('a, button');
      if (first) window.setTimeout(() => first.focus({ preventScroll: true }), 30);
    } else if (doc.activeElement && drawer.contains(doc.activeElement)) {
      burger.focus({ preventScroll: true });
    }
  }
  burger?.addEventListener('click', () => setDrawer(drawer.hidden));
  drawerClose?.addEventListener('click', () => setDrawer(false));
  scrim?.addEventListener('click', () => setDrawer(false));
  drawer?.addEventListener('click', event => { if (event.target.closest('a[href]')) setDrawer(false); });
  drawer?.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || drawer.hidden) return;
    const items = $$('a[href], button:not([disabled]), summary, input', drawer).filter(el => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && doc.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  window.matchMedia('(min-width: 1081px)').addEventListener('change', event => { if (event.matches) setDrawer(false); });
  doc.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (drawer && !drawer.hidden) { setDrawer(false); return; }
    if (doc.activeElement && doc.activeElement.closest && doc.activeElement.closest('.px-nav-group')) {
      const group = doc.activeElement.closest('.px-nav-group');
      group.classList.remove('is-open');
      $('.px-nav-toggle', group)?.focus();
    }
    closeMenus();
  });

  /* ---------- Holiday banner (Christmas season only) ---------- */
  const holiday = doc.getElementById('px-holiday');
  if (holiday) {
    if (!CHRISTMAS_ON) {
      holiday.classList.add('is-dismissed');
      holiday.hidden = true;
    } else {
      const banner = SEASON_CONF.banner || {};
      const tagEl = doc.getElementById('px-holiday-tag');
      const textEl = doc.getElementById('px-holiday-text');
      const linkEl = doc.getElementById('px-holiday-link');
      if (tagEl && banner.tag) tagEl.textContent = banner.tag;
      if (textEl && banner.text) textEl.innerHTML = String(banner.text).replace(/<(?!\/?strong>)/g, '&lt;');
      if (linkEl && banner.href) {
        linkEl.setAttribute('href', banner.href);
        if (banner.linkLabel) linkEl.innerHTML = String(banner.linkLabel).replace(/[<>&]/g, '') + ' <span aria-hidden="true">→</span>';
      }
      if (store.getSession('pegasus.holiday-dismissed') === '1') holiday.classList.add('is-dismissed');
      doc.getElementById('px-holiday-close')?.addEventListener('click', () => {
        holiday.classList.add('is-dismissed');
        store.session('pegasus.holiday-dismissed', '1');
        header?.classList.add('is-banner-hidden');
      });
      const syncBannerOffset = () => {
        const h = holiday.classList.contains('is-dismissed') ? 0 : holiday.offsetHeight;
        root.style.setProperty('--px-holiday-h', h + 'px');
      };
      syncBannerOffset();
      window.addEventListener('resize', syncBannerOffset, { passive: true });
    }
  }

  /* ---------- Account chip / auth state ---------- */
  function initials(name) {
    const clean = String(name || 'P').trim();
    return (clean.charAt(0) || 'P').toUpperCase();
  }
  function applyAuth() {
    const auth = window.PEGASUS_AUTH || {};
    const signedIn = auth.authenticated === true;
    const name = auth.displayName || auth.username || (auth.user && auth.user.user_metadata && (auth.user.user_metadata.username || auth.user.user_metadata.display_name)) || 'Player';
    $$('[data-auth="guest"]').forEach(el => { el.hidden = signedIn; });
    $$('[data-auth="user"]').forEach(el => { el.hidden = !signedIn; });
    const nameNode = doc.getElementById('px-user-name');
    const avatarNode = doc.getElementById('px-user-avatar');
    if (nameNode) nameNode.textContent = name;
    if (avatarNode) avatarNode.textContent = initials(name);
  }
  window.addEventListener('pegasus:auth-changed', applyAuth);
  $$('[data-px-logout]').forEach(button => {
    button.addEventListener('click', async () => {
      const client = window.PEGASUS_SUPABASE_CLIENT;
      try { if (client?.auth?.signOut) await client.auth.signOut(); } catch (_) {}
      window.PEGASUS_AUTH = Object.assign({}, window.PEGASUS_AUTH || {}, { authenticated: false, id: null, user: null });
      window.dispatchEvent(new CustomEvent('pegasus:auth-changed'));
      closeMenus();
      toast('You have been logged out.');
    });
  });
  applyAuth();

  /* ---------- Footer year ---------- */
  const year = doc.getElementById('px-year');
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Page transitions ---------- */
  requestAnimationFrame(() => body.classList.add('is-ready'));
  window.addEventListener('pageshow', () => body.classList.remove('is-leaving'));
  doc.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest && event.target.closest('a[href]');
    if (!link) return;
    if (link.target && link.target !== '_self') return;
    if (link.hasAttribute('download') || link.dataset.noTransition !== undefined) return;
    const raw = link.getAttribute('href');
    if (!raw || raw.startsWith('#') || /^(mailto:|tel:|javascript:)/i.test(raw)) return;
    let url;
    try { url = new URL(link.href, location.href); } catch (_) { return; }
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.search === location.search) return;
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
    event.preventDefault();
    if (reduceMotion.matches) { location.href = url.href; return; }
    body.classList.add('is-leaving');
    window.setTimeout(() => { location.href = url.href; }, 170);
  });

  /* ---------- Reveal on scroll ---------- */
  const revealNodes = $$('[data-reveal]');
  if (revealNodes.length) {
    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      revealNodes.forEach(node => node.classList.add('is-visible'));
    } else {
      const io = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
      revealNodes.forEach(node => io.observe(node));
    }
  }

  /* ---------- Snowfall (Christmas season only) ---------- */
  const canvas = doc.getElementById('px-snow');
  const snowToggle = doc.getElementById('px-snow-toggle');
  const snowAllowed = CHRISTMAS_ON && !(SEASON_CONF.snow && SEASON_CONF.snow.enabled === false);
  let snowOn = snowAllowed && store.get('pegasus.snow.v1') !== 'off' && !reduceMotion.matches;
  let snowRaf = 0;
  let flakes = [];
  let ctx = null;
  let lastFrame = 0;
  let W = 0, H = 0, DPR = 1;
  function snowCount() {
    const area = Math.max(1, window.innerWidth * window.innerHeight);
    const lowPower = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || (navigator.deviceMemory && navigator.deviceMemory <= 4) || window.innerWidth < 720;
    const base = lowPower ? 34 : 78;
    const n = Math.max(18, Math.min(lowPower ? 46 : 96, Math.round(base * area / (1440 * 900) + (lowPower ? 10 : 22))));
    const density = SEASON_CONF.snow && SEASON_CONF.snow.density;
    return Math.max(10, density === 'light' ? Math.round(n * 0.55) : density === 'heavy' ? Math.round(n * 1.25) : n);
  }
  function resizeSnow() {
    if (!canvas) return;
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    if (ctx) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
    const n = snowCount();
    while (flakes.length < n) flakes.push(makeFlake(true));
    if (flakes.length > n) flakes.length = n;
  }
  function makeFlake(anywhere) {
    const r = Math.random();
    return {
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : -8,
      r: 0.7 + Math.random() * (r > 0.88 ? 2.4 : 1.4),
      vy: 14 + Math.random() * 28,
      sway: 8 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
      speed: 0.4 + Math.random() * 0.9,
      o: 0.28 + Math.random() * 0.55,
      gold: r > 0.9,
      depth: 0.6 + r * 0.7
    };
  }
  function drawSnow(t) {
    if (!ctx || !W) return;
    const raw = t - lastFrame || 16;
    const step = Math.min(40, raw) / 1000;
    lastFrame = t;
    /* dynamic particle reduction when frames run slow */
    if (raw > 34 && flakes.length > 20) flakes.length = Math.max(20, Math.floor(flakes.length * 0.86));
    ctx.clearRect(0, 0, W, H);
    for (const f of flakes) {
      f.y += f.vy * f.depth * step;
      f.phase += f.speed * step;
      const x = f.x + Math.sin(f.phase) * f.sway;
      if (f.y > H + 6) { f.y = -8; f.x = Math.random() * W; }
      ctx.beginPath();
      ctx.fillStyle = f.gold ? 'rgba(233,196,124,' + f.o + ')' : 'rgba(233,243,255,' + f.o + ')';
      ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function snowLoop(t) {
    if (!snowOn || doc.hidden) { snowRaf = 0; return; }
    drawSnow(t);
    snowRaf = requestAnimationFrame(snowLoop);
  }
  function startSnow() {
    if (!canvas || !snowOn || reduceMotion.matches) return;
    if (!ctx) { try { ctx = canvas.getContext('2d', { alpha: true }); } catch (_) { ctx = null; } }
    if (!ctx) return;
    resizeSnow();
    if (!snowRaf) { lastFrame = 0; snowRaf = requestAnimationFrame(snowLoop); }
  }
  function stopSnow() {
    if (snowRaf) cancelAnimationFrame(snowRaf);
    snowRaf = 0;
    if (ctx && W) ctx.clearRect(0, 0, W, H);
  }
  function syncSnowButton() {
    if (!snowToggle) return;
    snowToggle.setAttribute('aria-pressed', String(snowOn));
    snowToggle.textContent = snowOn ? '❄ Snow: on' : '❄ Snow: off';
  }
  if (canvas) {
    if (!snowAllowed) { canvas.hidden = true; }
    syncSnowButton();
    if (snowOn) startSnow();
    snowToggle?.addEventListener('click', () => {
      if (!snowAllowed) return;
      snowOn = !snowOn;
      store.set('pegasus.snow.v1', snowOn ? 'on' : 'off');
      syncSnowButton();
      if (snowOn) startSnow(); else stopSnow();
    });
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => { if (snowOn && ctx) resizeSnow(); }, 160);
    }, { passive: true });
    doc.addEventListener('visibilitychange', () => {
      if (doc.hidden) stopSnow();
      else if (snowOn) startSnow();
    });
    reduceMotion.addEventListener?.('change', event => {
      if (event.matches) { snowOn = false; stopSnow(); syncSnowButton(); }
    });
  }

  /* ---------- Festive audio (opt-in only, synthesized bell tones) ---------- */
  const soundToggle = doc.getElementById('px-sound-toggle');
  const soundVol = doc.getElementById('px-sound-vol');
  const SOUND_KEY = 'pegasus.sound.v1';
  const SOUND_VOL_KEY = 'pegasus.sound.volume.v1';
  const audioConf = SEASON_CONF.audio || {};
  const audioAllowed = CHRISTMAS_ON && audioConf.enabled !== false;
  const defaultVol = typeof audioConf.defaultVolume === 'number' ? audioConf.defaultVolume : 0.15;
  let soundVolValue = (() => { const v = parseFloat(store.get(SOUND_VOL_KEY)); return isFinite(v) ? Math.max(0, Math.min(1, v)) : defaultVol; })();
  let soundOn = audioAllowed && store.get(SOUND_KEY) === 'on';
  function loadAudio(cb) {
    if (window.PEGASUS_FESTIVE_AUDIO) { cb(); return; }
    const s = doc.createElement('script');
    s.src = '/js/festive-audio.js';
    s.onload = cb;
    s.onerror = () => { toast('Festive sound could not be loaded.'); };
    doc.head.appendChild(s);
  }
  function syncSoundUI() {
    if (!soundToggle) return;
    soundToggle.setAttribute('aria-pressed', String(soundOn));
    soundToggle.textContent = soundOn ? '♪ Festive sound: on' : '♪ Festive sound: off';
    if (soundVol) {
      if (doc.activeElement !== soundVol) soundVol.value = String(Math.round(soundVolValue * 100));
      soundVol.disabled = !soundOn;
    }
  }
  function enableSound() {
    if (!audioAllowed) return;
    loadAudio(() => {
      const api = window.PEGASUS_FESTIVE_AUDIO;
      if (!api || !api.supported) {
        soundOn = false; syncSoundUI(); toast('Festive sound is not supported in this browser.');
        return;
      }
      api.enable(soundVolValue);
      if (soundVol) soundVol.disabled = false;
    });
  }
  if (soundToggle && audioAllowed) {
    syncSoundUI();
    soundToggle.addEventListener('click', () => {
      soundOn = !soundOn;
      store.set(SOUND_KEY, soundOn ? 'on' : 'off');
      syncSoundUI();
      if (soundOn) enableSound();
      else loadAudio(() => window.PEGASUS_FESTIVE_AUDIO && window.PEGASUS_FESTIVE_AUDIO.disable());
    });
    soundVol?.addEventListener('input', () => {
      soundVolValue = Math.max(0, Math.min(1, (Number(soundVol.value) || 0) / 100));
      store.set(SOUND_VOL_KEY, String(soundVolValue));
      if (window.PEGASUS_FESTIVE_AUDIO && soundOn) window.PEGASUS_FESTIVE_AUDIO.setVolume(soundVolValue);
    });
    /* Restore a previous opt-in only after the first real user gesture (never autoplay). */
    if (soundOn) {
      const resume = () => { doc.removeEventListener('pointerdown', resume); doc.removeEventListener('keydown', resume); if (soundOn && !window.PEGASUS_FESTIVE_AUDIO) enableSound(); };
      doc.addEventListener('pointerdown', resume, { passive: true });
      doc.addEventListener('keydown', resume);
    }
  }

  /* ---------- Cookie consent (same keys as site-core.js) ---------- */
  const cookieBanner = doc.getElementById('cookieBanner');
  const COOKIE_KEY = 'pegasus.cookie-choice.v1';
  const LEGACY_COOKIE_KEYS = ['pegasus-cookie-choice', 'pegasus-cookie-choice.v1', 'pegasuspvp.cookie-choice.v1'];
  if (cookieBanner && !store.get(COOKIE_KEY)) {
    let migrated = null;
    for (const key of LEGACY_COOKIE_KEYS) {
      const legacy = store.get(key);
      if (legacy) { migrated = legacy === 'rejected' ? 'rejected-optional' : legacy; store.set(COOKIE_KEY, migrated); break; }
    }
    if (!migrated) cookieBanner.hidden = false;
  }
  function saveCookieChoice(value) {
    store.set(COOKIE_KEY, value);
    if (cookieBanner) cookieBanner.hidden = true;
  }
  doc.getElementById('acceptCookies')?.addEventListener('click', () => saveCookieChoice('accepted'));
  doc.getElementById('rejectCookies')?.addEventListener('click', () => saveCookieChoice('rejected-optional'));
  doc.getElementById('cookiePreferenceReset')?.addEventListener('click', () => {
    try { localStorage.removeItem(COOKIE_KEY); LEGACY_COOKIE_KEYS.forEach(key => localStorage.removeItem(key)); } catch (_) {}
    if (cookieBanner) { cookieBanner.hidden = false; cookieBanner.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'end' }); }
  });
})();
