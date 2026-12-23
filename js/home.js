/* PEGASUSPVP anime layer (homepage + /server/gamemodes): live server status from
   mcstatus.io, hero ember particles, pointer spotlight + parallax and feature-card
   glow. Never fakes data — every number shown comes from the public status API for
   play.pegasuspvp.net. Each block is skipped when its elements are absent. */
(() => {
  'use strict';

  const doc = document;
  const cfg = window.PEGASUS_SITE_CONFIG || {};
  const SERVER_IP = cfg.serverIp || 'play.pegasuspvp.net';
  const STATUS_API = 'https://api.mcstatus.io/v2/status/java/';
  const POLL_MS = 60000;
  const TIMEOUT_MS = 9000;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  /* ---------- Mirror the single-source server IP into the page ---------- */
  doc.querySelectorAll('[data-server-ip]').forEach(node => { node.textContent = SERVER_IP; });
  doc.querySelectorAll('[data-copy-ip]').forEach(button => {
    const label = button.getAttribute('aria-label');
    if (!label || /copy server ip/i.test(label)) button.setAttribute('aria-label', 'Copy server IP ' + SERVER_IP);
  });

  /* ---------- Intro veil (CSS animates; JS only removes it from the DOM) ---------- */
  const intro = doc.getElementById('hm-intro');
  if (intro) {
    const finishIntro = () => intro.classList.add('is-done');
    intro.addEventListener('animationend', event => { if (event.animationName === 'hmIntroOut') finishIntro(); });
    window.setTimeout(finishIntro, 1700);
  }

  /* ---------- Live server status (mcstatus.io) ---------- */
  const statusCard = doc.getElementById('serverStatusCard');
  const statusText = doc.getElementById('serverStatusText');
  const statusMeta = doc.getElementById('serverStatusMeta');
  let statusTimer = 0;
  let statusAbort = null;
  let statusInFlight = false;
  let lastFetch = 0;

  function setStatus(state, label) {
    if (!statusCard) return;
    statusCard.dataset.state = state;
    statusCard.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
    statusCard.setAttribute('aria-label', label);
  }

  function resetMeta() {
    if (!statusMeta) return;
    statusMeta.hidden = true;
    statusMeta.textContent = '';
  }

  function renderLoading() {
    if (!statusText) return;
    statusText.textContent = 'Checking server status…';
    resetMeta();
    setStatus('loading', 'Checking live server status');
  }

  function renderOnline(info) {
    if (!statusText) return;
    if (info.online === null) {
      statusText.textContent = 'Server online';
      setStatus('online', 'Server online');
    } else {
      statusText.replaceChildren();
      const strong = doc.createElement('strong');
      strong.textContent = String(info.online);
      const text = info.max !== null
        ? ' / ' + String(info.max) + ' players online'
        : (info.online === 1 ? ' player online' : ' players online');
      statusText.append(strong, doc.createTextNode(text));
      setStatus('online', info.online + (info.max !== null ? ' of ' + info.max : '') + ' players online');
    }
    if (statusMeta) {
      if (info.version) { statusMeta.textContent = info.version; statusMeta.hidden = false; }
      else resetMeta();
    }
  }

  function renderOffline() {
    if (statusText) statusText.textContent = 'Server offline right now';
    resetMeta();
    setStatus('offline', 'Server is offline right now');
  }

  function renderError() {
    if (statusText) statusText.textContent = 'Live status unavailable';
    resetMeta();
    setStatus('error', 'Live server status is unavailable');
  }

  function parseStatus(data) {
    if (!data || data.online !== true) return null;
    const players = data.players || {};
    const online = Number(players.online);
    const max = Number(players.max);
    const version = data.version || {};
    const versionName = String(version.name_clean || version.name_raw || '').trim().slice(0, 32);
    return {
      online: Number.isFinite(online) ? Math.max(0, Math.floor(online)) : null,
      max: Number.isFinite(max) && max > 0 ? Math.floor(max) : null,
      version: versionName
    };
  }

  async function refreshStatus() {
    if (!statusCard || statusInFlight) return;
    statusInFlight = true;
    lastFetch = Date.now();
    if (statusAbort) statusAbort.abort();
    const controller = new AbortController();
    statusAbort = controller;
    const timeout = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(STATUS_API + encodeURIComponent(SERVER_IP), {
        signal: controller.signal,
        cache: 'no-store',
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      const info = parseStatus(data);
      if (info) renderOnline(info);
      else if (data && data.online === false) renderOffline();
      else renderError();
    } catch (_) {
      renderError();
    } finally {
      window.clearTimeout(timeout);
      if (statusAbort === controller) statusAbort = null;
      statusInFlight = false;
    }
  }

  if (statusCard) {
    renderLoading();
    refreshStatus();
    statusTimer = window.setInterval(refreshStatus, POLL_MS);
    doc.addEventListener('visibilitychange', () => {
      if (!doc.hidden && Date.now() - lastFetch > 30000) refreshStatus();
    });
    window.addEventListener('pagehide', () => {
      window.clearInterval(statusTimer);
      if (statusAbort) statusAbort.abort();
    });
  }

  /* ---------- Hero ember particles ---------- */
  (function initEmbers() {
    const hero = doc.getElementById('hero');
    const canvas = doc.getElementById('hmEmbers');
    if (!hero || !canvas || reduceMotion.matches) return;
    let ctx;
    try { ctx = canvas.getContext('2d', { alpha: true }); } catch (_) { ctx = null; }
    if (!ctx) return;

    const PALETTE = ['240,215,140', '240,215,140', '224,69,79', '255,241,214'];
    const rand = (min, max) => min + Math.random() * (max - min);
    let width = 1;
    let height = 1;
    let raf = 0;
    let last = 0;
    let onScreen = true;
    let embers = [];

    function targetCount() {
      const w = window.innerWidth;
      if (w < 720) return 14;
      if (w < 1100) return 24;
      return 36;
    }

    function makeEmber(anywhere) {
      return {
        x: Math.random() * width,
        y: anywhere ? Math.random() * height : height + rand(6, 34),
        r: rand(0.8, 2.6),
        vy: rand(12, 38),
        drift: rand(6, 22),
        phase: Math.random() * Math.PI * 2,
        speed: rand(0.4, 1.4),
        alpha: rand(0.22, 0.8),
        color: PALETTE[(Math.random() * PALETTE.length) | 0]
      };
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(1, hero.clientWidth);
      height = Math.max(1, hero.clientHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = targetCount();
      embers = [];
      while (embers.length < count) embers.push(makeEmber(true));
    }

    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      ctx.clearRect(0, 0, width, height);
    }

    function draw(now) {
      raf = 0;
      if (!onScreen || doc.hidden || reduceMotion.matches) return;
      const delta = Math.min(40, now - last || 16);
      last = now;
      const step = delta / 1000;
      if (delta > 34 && embers.length > 10) embers.length = Math.max(10, embers.length - 3);
      ctx.clearRect(0, 0, width, height);
      for (const p of embers) {
        p.phase += p.speed * step;
        p.y -= p.vy * step;
        if (p.y < -12) Object.assign(p, makeEmber(false));
        const x = p.x + Math.sin(p.phase) * p.drift;
        const flicker = 0.62 + 0.38 * Math.sin(p.phase * 2.1 + p.x);
        ctx.beginPath();
        ctx.fillStyle = 'rgba(' + p.color + ',' + (p.alpha * flicker).toFixed(3) + ')';
        ctx.arc(x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    }

    function start() {
      if (raf || !onScreen || doc.hidden || reduceMotion.matches) return;
      last = 0;
      raf = requestAnimationFrame(draw);
    }

    resize();
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        onScreen = entries.some(entry => entry.isIntersecting);
        if (onScreen) start(); else stop();
      }, { threshold: 0.02 });
      io.observe(hero);
    } else {
      start();
    }

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => { resize(); if (onScreen && !doc.hidden) start(); }, 160);
    }, { passive: true });
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) stop(); else start(); });
    reduceMotion.addEventListener?.('change', event => { if (event.matches) stop(); else start(); });
  })();

  /* ---------- Hero pointer spotlight + subtle parallax ---------- */
  (function initHeroPointer() {
    const hero = doc.getElementById('hero');
    if (!hero) return;
    const spot = doc.getElementById('hmSpot');
    const canMove = () => finePointer.matches && !reduceMotion.matches;
    let raf = 0;
    let mouseX = 0;
    let mouseY = 0;
    let hovering = false;

    function apply() {
      raf = 0;
      const rect = hero.getBoundingClientRect();
      const w = rect.width || 1;
      const h = rect.height || 1;
      const scroll = Math.max(0, Math.min(1, window.scrollY / h));
      let px = 0;
      let py = scroll * 24;
      if (hovering && canMove()) {
        const rx = Math.max(0, Math.min(1, (mouseX - rect.left) / w));
        const ry = Math.max(0, Math.min(1, (mouseY - rect.top) / h));
        px = (rx - 0.5) * -18;
        py = (ry - 0.5) * -12 + scroll * 24;
        if (spot) {
          spot.style.setProperty('--mx', (rx * 100).toFixed(1) + '%');
          spot.style.setProperty('--my', (ry * 100).toFixed(1) + '%');
        }
      }
      if (canMove()) {
        hero.style.setProperty('--pa-x', px.toFixed(1) + 'px');
        hero.style.setProperty('--pa-y', py.toFixed(1) + 'px');
      }
    }

    function schedule() {
      if (!raf) raf = requestAnimationFrame(apply);
    }

    hero.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || !canMove()) return;
      mouseX = event.clientX;
      mouseY = event.clientY;
      if (!hovering) {
        hovering = true;
        if (spot) spot.classList.add('is-lit');
      }
      schedule();
    }, { passive: true });

    hero.addEventListener('pointerleave', () => {
      hovering = false;
      if (spot) spot.classList.remove('is-lit');
      schedule();
    }, { passive: true });

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    apply();
  })();

  /* ---------- Feature card cursor glow ---------- */
  (function initCardGlow() {
    const grid = doc.querySelector('.hm-feat-grid');
    if (!grid) return;
    let card = null;
    let cx = 0;
    let cy = 0;
    let raf = 0;

    function paint() {
      raf = 0;
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', Math.round(cx - rect.left) + 'px');
      card.style.setProperty('--my', Math.round(cy - rect.top) + 'px');
    }

    grid.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || !finePointer.matches || reduceMotion.matches) return;
      const target = event.target instanceof Element ? event.target.closest('.hm-feat') : null;
      if (!target) return;
      card = target;
      cx = event.clientX;
      cy = event.clientY;
      if (!raf) raf = requestAnimationFrame(paint);
    }, { passive: true });
  })();
})();
