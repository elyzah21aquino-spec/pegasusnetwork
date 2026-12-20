/* ============================================================================
   PEGASUS NETWORK — main.js
   Everything on the page is rendered from CONFIG (js/config.js).
   Read top-to-bottom: helpers → pixel sprites → icons → section renderers →
   cart → shop → server status → hero pixel scene → snowfall → nav → init.
   ========================================================================== */
(function () {
  'use strict';

  var CONFIG = window.CONFIG || {};
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var money = function (n, cur) { return (cur || '$') + Number(n || 0).toFixed(2); };
  var prefersReduced = function () { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); };
  var debounce = function (fn, ms) {
    var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms); };
  };
  function safe(fn) { try { fn(); } catch (err) { if (window.console && console.error) console.error('[site]', err); } }

  /* --------------------------------------------------------------------------
     Tiny pixel-art renderer: 16×16 string grids → inline SVG (crisp edges)
     -------------------------------------------------------------------------- */
  function shade(hex, amt) {
    var n = parseInt(String(hex).replace('#', ''), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    var t = amt < 0 ? 0 : 255, p = Math.abs(amt);
    r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  var SPRITES = {
    coin: {
      rows: [
        '................',
        '.....oooooo.....',
        '...oohhhhhhoo...',
        '..ohhgggggghho..',
        '.ohggssggggggho.',
        '.ohsgggggggggho.',
        '.ohggggggggggho.',
        '.ohggggggggggho.',
        '.ohggggggggggho.',
        '.ohggggggggggho.',
        '.ohggggggggggho.',
        '.odggggggggggdo.',
        '..odggggggggdo..',
        '...ooddddddoo...',
        '.....oooooo.....',
        '................'
      ],
      pal: function () { return { o: '#7a520c', d: '#c48f1e', g: '#f3c14b', h: '#ffe08a', s: '#fff6d8' }; }
    },
    pet: {
      rows: [
        '................',
        '......oooo......',
        '....ooXXXXoo....',
        '...oXXXXXXXXo...',
        '..oXXXXXXXXXXo..',
        '..oXXXwwXXXXXo..',
        '.oXXXXwwXXXXXXo.',
        '.oXXXXXXXXXXXXo.',
        '.oXXXXwwwXXXXXo.',
        '.oXXXwwwwwXXXXo.',
        '..oXXXXXXXXXXo..',
        '..oXXXXXXwwXXo..',
        '...oXXXXwwXXo...',
        '....ooXXXXoo....',
        '......oooo......',
        '................'
      ],
      pal: function (t) { return { o: shade(t, -0.55), X: t, w: '#ffffff' }; }
    },
    rank: {
      rows: [
        '................',
        '................',
        '.......oo.......',
        '.oo...ohho...oo.',
        '.ogg..ohho..ggo.',
        '.oggo.ohho.oggo.',
        '.ogggoggggogggo.',
        '.ohggggrgggggho.',
        '.oggggggggggggo.',
        '.oooooooooooooo.',
        '.ogrcggggggrcgo.',
        '.ohggggggggggdo.',
        '.oddddddddddddo.',
        '.oooooooooooooo.',
        '................',
        '................'
      ],
      pal: function () { return { o: '#7a5a10', g: '#f4c04a', h: '#ffe59a', d: '#c9921f', r: '#ff5d8f', c: '#5fe3ff' }; }
    },
    crate: {
      rows: [
        '................',
        '................',
        '................',
        '..oooooooooooo..',
        '.owwwwwwwwwwwwo.',
        '.owwwwwggggwwwo.',
        '.odddddggggdddo.',
        'ooooooohhhhooooo',
        '.odddddggggdddo.',
        '.odddddghhgdddo.',
        '.odddddggggdddo.',
        '.oddWwwwwwwWddo.',
        '.oddWwwwwwwWddo.',
        '.oooooooooooooo.',
        '................',
        '................'
      ],
      pal: function () { return { o: '#2f1c10', w: '#9a643f', d: '#7a4c2e', W: '#5f3a22', g: '#f4c04a', h: '#ffe59a' }; }
    },
    key: {
      rows: [
        '................',
        '....oooooo......',
        '..oohhhhhhoo....',
        '.ohh......hho...',
        '.ohg......gho...',
        '.ohg......gho...',
        '.ohh......hho...',
        '..oohhhhhhoo....',
        '....oogggoo.....',
        '......oggo......',
        '......ogho......',
        '......ogggggo...',
        '......oggo......',
        '......ogggggo...',
        '......oooo......',
        '................'
      ],
      pal: function () { return { o: '#7a5a10', g: '#f4c04a', h: '#ffe59a' }; }
    },
    tag: {
      rows: [
        '................',
        '................',
        '................',
        '................',
        '..oooooooooooo..',
        '.ommmmmmmmmmmmo.',
        '.omoommmmmmmmmo.',
        '.omoommmmmmmmmo.',
        '.ommmmmmmmmmmmo.',
        '.ommmMMMmmmMMMo.',
        '.oMmmmmmmmmmmMo.',
        '..oooooooooooo..',
        '................',
        '................',
        '................',
        '................'
      ],
      pal: function () { return { o: '#31456b', m: '#c9d6ea', M: '#8fa6cc', w: '#ffffff' }; }
    },
    cape: {
      rows: [
        '................',
        '....oooooooo....',
        '...owwwwwwwwo...',
        '...oXXXXXXXXo...',
        '..oXXXXXXXXXXo..',
        '..oXXXwXXwXXXo..',
        '..oXXXXwwXXXXo..',
        '..oXXXXwwXXXXo..',
        '..oXXXwXXwXXXo..',
        '..oXXXXwwXXXXo..',
        '..oXXXXwwXXXXo..',
        '..oXXXwwwwXXXo..',
        '..oXXXXXXXXXXo..',
        '..owwwwwwwwwwo..',
        '..oooooooooooo..',
        '................'
      ],
      pal: function (t) { return { o: shade(t, -0.5), X: t, w: '#ffffff' }; }
    },
    trail: {
      rows: [
        '................',
        '.......ww.......',
        '....w..ww..w....',
        '.....w.ww.w.....',
        '......wwww......',
        '..w...wwww...w..',
        '..wwwwwwwwwwww..',
        '..wwwwwXXwwwww..',
        '..w...wwww...w..',
        '......wwww......',
        '.....w.ww.w.....',
        '....w..ww..w....',
        '.......ww.......',
        '................',
        '................',
        '................'
      ],
      pal: function (t) { return { w: '#ffffff', X: t }; }
    },
    hat: {
      rows: [
        '.......ww.......',
        '......wwww......',
        '......oRRo......',
        '......orro......',
        '.....orrrro.....',
        '.....orrrro.....',
        '....orrrrrro....',
        '....orrrrrro....',
        '...orrrrrrrro...',
        '...orrrrrrrro...',
        '..orrrrrrrrrro..',
        '..orrrrrrrrrro..',
        '..oooooooooooo..',
        '..owwwwwwwwwwo..',
        '..oWWWWWWWWWWo..',
        '..oooooooooooo..'
      ],
      pal: function () { return { o: '#7a1626', r: '#e0364a', R: '#b9203a', w: '#ffffff', W: '#dfeaf7' }; }
    },
    gift: {
      rows: [
        '................',
        '................',
        '....ww....ww....',
        '...wwww..wwww...',
        '....wwwwwwww....',
        '..oooooooooooo..',
        '..orrrrwwrrrro..',
        '..orrrrwwrrrro..',
        '..oRRRRwwRRRRo..',
        '..oooooooooooo..',
        '..orrrrwwrrrro..',
        '..orrrrwwrrrro..',
        '..orrrrwwrrrro..',
        '..oRRRRwwRRRRo..',
        '..oooooooooooo..',
        '................'
      ],
      pal: function () { return { o: '#7a1626', r: '#e0364a', R: '#b9203a', w: '#ffffff' }; }
    },
    guard: {
      rows: [
        '................',
        '..oooooooooooo..',
        '..oXXXXXXXXXXo..',
        '..oXXXXXwwwXXo..',
        '..oXXXXwwwXXXo..',
        '..oXXXwwwXXXXo..',
        '..oXwwwwXXXXXo..',
        '..oXwwwwwwwwXo..',
        '..oXXXXXwwwwXo..',
        '...oXXXwwwwXo...',
        '....oXwwwwXo....',
        '.....owwwXo.....',
        '.....oXXXXo.....',
        '......oXXo......',
        '.......oo.......',
        '................'
      ],
      pal: function () { return { o: '#0a2a4d', X: '#35c7f0', w: '#ffffff' }; }
    },
    client: {
      rows: [
        '................',
        '................',
        '................',
        '....oooooooo....',
        '..oobbbbbbbboo..',
        '.obbbbbbbbbbbbo.',
        '.obbwbbbbbbcbbo.',
        '.obwwwbbbbcccbo.',
        '.obbwbbbbbbcbbo.',
        '.obbbbbbbbbbbbo.',
        '..oobbbbbbbboo..',
        '...oobbbbbboo...',
        '....oooooooo....',
        '................',
        '................',
        '................'
      ],
      pal: function () { return { o: '#0e223f', b: '#3f6fb5', w: '#eaf4ff', c: '#63e6ff' }; }
    }
  };

  var spriteCache = {};
  function spriteSvg(name, tint) {
    var sp = SPRITES[name] || SPRITES.gift;
    var t = tint || '#63e6ff';
    var key = name + '|' + t;
    if (spriteCache[key]) return spriteCache[key];
    var pal = sp.pal(t);
    var out = '';
    for (var y = 0; y < 16; y++) {
      var row = ((sp.rows[y] || '') + '................').slice(0, 16);
      var x = 0;
      while (x < 16) {
        var ch = row[x];
        if (ch === '.' || !pal[ch]) { x++; continue; }
        var x2 = x + 1;
        while (x2 < 16 && row[x2] === ch) x2++;
        out += '<rect x="' + x + '" y="' + y + '" width="' + (x2 - x) + '" height="1" fill="' + pal[ch] + '"/>';
        x = x2;
      }
    }
    var svg = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" focusable="false" aria-hidden="true">' + out + '</svg>';
    spriteCache[key] = svg;
    return svg;
  }

  var RARITY = { Common: '#b8c7dd', Rare: '#5aa9ff', Epic: '#b47cff', Legendary: '#ffb648', Mythic: '#ff5d8f' };
  var TAB_ICON = { All: 'gift', Gold: 'coin', Pets: 'pet', Ranks: 'rank', Crates: 'crate', Keys: 'key', Cosmetics: 'hat', Bundles: 'gift' };

  /* --------------------------------------------------------------------------
     Line icons (features, buttons, footer bits)
     -------------------------------------------------------------------------- */
  var DISCORD_PATH = 'M20.317 4.369a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.099.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028ZM8.02 15.331c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z';
  var LINE = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  var ICON = {
    check: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3.2 8.6 6.4 11.6 12.8 4.6"/></svg>',
    yes: '<span class="cmp-yes" aria-label="Included"><svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8.6 6.4 11.6 12.8 4.6"/></svg></span>',
    download: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4 20h16"/></svg>',
    lock: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    link: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a5 5 0 0 0 7.1 0l2.4-2.4a5 5 0 0 0-7.1-7.1L11 5.9"/><path d="M14 10a5 5 0 0 0-7.1 0l-2.4 2.4a5 5 0 0 0 7.1 7.1l1.4-1.4"/></svg>',
    discord: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true" focusable="false"><path d="' + DISCORD_PATH + '"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path class="zap" d="M13 2 4.5 13.5H10L8.5 22 19 9.5h-5.6L13 2Z"/></svg>',
    chart: '<svg viewBox="0 0 24 24" width="24" height="24" ' + LINE + '><path d="M3 21h18"/><path class="dash" d="m4 16 5-6 4 3 6-7"/><path d="M16 6h3v3"/></svg>',
    broom: '<svg viewBox="0 0 24 24" width="24" height="24" ' + LINE + '><path d="M20 4 11.5 12.5"/><path class="sweep" d="M11.5 12.5c-3.2-.4-5.6 1.3-6.6 4.2L3.5 21l4.6-1.6c2.9-1 4.3-3.4 3.9-6.4"/><path class="sweep" d="m8.2 15.6 2.4 2.6"/></svg>',
    shield: '<svg viewBox="0 0 24 24" width="24" height="24" ' + LINE + '><path class="shieldPulse" d="M12 3 5 6v5c0 4.4 2.9 8 7 10 4.1-2 7-5.6 7-10V6l-7-3Z"/><path class="shieldPulse" d="m9 12 2 2 4-4"/></svg>',
    eye: '<svg viewBox="0 0 24 24" width="24" height="24" ' + LINE + '><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><circle class="scan" cx="12" cy="12" r="1" fill="currentColor" stroke="none"/></svg>',
    history: '<svg viewBox="0 0 24 24" width="24" height="24" ' + LINE + '><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7.5V12l3 2"/></svg>',
    battery: '<svg viewBox="0 0 24 24" width="24" height="24" ' + LINE + '><rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 10.5v3"/><rect class="charge" x="5" y="10" width="4" height="4" rx=".8" fill="currentColor" stroke="none"/><rect class="charge" x="10" y="10" width="4" height="4" rx=".8" fill="currentColor" stroke="none" style="animation-delay:.55s"/></svg>',
    monitor: '<svg viewBox="0 0 24 24" width="24" height="24" ' + LINE + '><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/><path class="screen" d="m7 12 3-3 2 2 4-4"/></svg>',
    key: '<svg viewBox="0 0 24 24" width="22" height="22" ' + LINE + '><circle cx="8" cy="15" r="4.5"/><path d="M11.5 11.5 20.5 2.5M16 7l3 3M18.5 4.5 21 7"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" width="22" height="22" ' + LINE + '><path class="spin" d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v4.5h-4.5"/></svg>',
    support: '<svg viewBox="0 0 24 24" width="22" height="22" ' + LINE + '><path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="2.5" y="13" width="3.5" height="6" rx="1.5"/><rect x="18" y="13" width="3.5" height="6" rx="1.5"/><path d="M20 19a3 3 0 0 1-3 3h-3"/></svg>'
  };

  /* --------------------------------------------------------------------------
     Toast + clipboard
     -------------------------------------------------------------------------- */
  var toastTimer = 0;
  function toast(msg, isError) {
    var el = $('#toast'); if (!el) return;
    el.textContent = msg;
    el.classList.toggle('is-error', !!isError);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3800);
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  /* --------------------------------------------------------------------------
     Bind CONFIG values into static HTML
     -------------------------------------------------------------------------- */
  function applyBindings() {
    var srv = CONFIG.server || {};
    $$('[data-bind="ip"]').forEach(function (el) { el.textContent = srv.ip || ''; });
    $$('[data-bind="tagline"]').forEach(function (el) { el.textContent = String(srv.tagline || '').toUpperCase(); });
    var title = $('.hero-title');
    if (title) {
      var up = String(srv.name || 'PEGASUSPVP').toUpperCase();
      var main = up, acc = '';
      if (up.length > 3 && up.slice(-3) === 'PVP') { main = up.slice(0, -3); acc = 'PVP'; }
      title.innerHTML =
        '<span class="ht-glow" aria-hidden="true">' + esc(up) + '</span>' +
        '<span class="ht-main">' + esc(main) + (acc ? '<span class="ht-accent">' + esc(acc) + '</span>' : '') + '</span>';
    }
    var sale = CONFIG.sale || {};
    $$('.hb-off').forEach(function (el) { el.textContent = (sale.percent || 0) + '% OFF'; });
    var year = $('#year'); if (year) year.textContent = String(new Date().getFullYear());
    var card = $('#hero-copy .ip-copy-text'); if (card) card.textContent = 'COPY IP';
  }

  function wireCopy() {
    var ip = (CONFIG.server || {}).ip || '';
    document.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('[data-copy-ip]');
      if (!btn) return;
      copyText(ip).then(function (ok) {
        if (!ok) { toast('Could not copy automatically — select the IP and copy it manually.', true); return; }
        toast('IP copied! ' + ip);
        btn.classList.add('copied');
        var label = btn.querySelector('.ip-copy-text');
        if (label) label.textContent = 'COPIED!';
        clearTimeout(btn._ct);
        btn._ct = setTimeout(function () {
          btn.classList.remove('copied');
          if (label) label.textContent = 'COPY IP';
        }, 1900);
      });
    });
    var play = $('#hero-play');
    if (play) play.addEventListener('click', function () {
      copyText(ip).then(function (ok) {
        if (ok) toast('IP copied — add ' + ip + ' in Minecraft → Multiplayer → Add Server. The server is in development; watch Discord for the opening!');
        else toast('Server IP: ' + ip + ' — add it in Minecraft → Multiplayer → Add Server.', false);
      });
    });
  }

  /* --------------------------------------------------------------------------
     DOWNLOADS section — Pegasus Guard (real file) + Pegasus Client (soon)
     -------------------------------------------------------------------------- */
  function renderDownloads() {
    var wrap = $('#downloads-grid'); if (!wrap) return;
    var d = CONFIG.downloads || {};
    var g = d.pegasusGuard || {}, c = d.pegasusClient || {};
    var gOk = !!g.url && !/YOUR_/i.test(g.url);
    var soon = c.status !== 'available' || !c.url;
    var guard =
      '<article class="dl-card dl-guard reveal" style="--d:.05s">' +
        '<div class="dl-top">' +
          '<span class="dl-logo" aria-hidden="true">' + spriteSvg('guard') + '</span>' +
          '<div>' +
            '<h3 class="dl-name">' + esc(g.name) + '</h3>' +
            '<span class="dl-version">v' + esc(g.version) + '</span>' +
            '<p class="dl-meta">' + esc(g.meta) + '</p>' +
          '</div>' +
        '</div>' +
        '<p class="dl-desc">' + esc(g.description) + '</p>' +
        '<ul class="dl-features">' + (g.features || []).map(function (f) { return '<li>' + ICON.check + '<span>' + esc(f) + '</span></li>'; }).join('') + '</ul>' +
        '<div class="dl-actions">' +
          (gOk
            ? '<a class="btn-download" href="' + esc(g.url) + '" download>' + ICON.download + '<span>DOWNLOAD ' + esc(g.name) + '</span></a>'
            : '<button type="button" class="btn-disabled" disabled>' + ICON.download + '<span>DOWNLOAD COMING SOON</span></button>') +
          '<p class="dl-note">' + esc(g.note) + '</p>' +
        '</div>' +
      '</article>';

    var client =
      '<article class="dl-card dl-client reveal" style="--d:.15s">' +
        (soon ? '<span class="ribbon" aria-hidden="true">COMING SOON</span>' : '') +
        '<div class="dl-top">' +
          '<span class="dl-logo" aria-hidden="true">' + spriteSvg('client') + '</span>' +
          '<div>' +
            '<h3 class="dl-name">' + esc(c.name) + '</h3>' +
            '<span class="dl-version' + (soon ? ' is-soon' : '') + '">' + (soon ? 'COMING SOON' : 'v' + esc(c.version || '1.0.0')) + '</span>' +
            '<p class="dl-meta">' + esc(c.meta) + '</p>' +
          '</div>' +
        '</div>' +
        '<p class="dl-desc">' + esc(c.description) + '</p>' +
        '<ul class="dl-features">' + (c.features || []).map(function (f) { return '<li>' + ICON.check + '<span>' + esc(f) + '</span></li>'; }).join('') + '</ul>' +
        '<div class="dl-actions">' +
          (soon
            ? '<button type="button" class="btn-disabled" disabled>' + ICON.lock + '<span>COMING SOON</span></button>' +
              '<a class="dl-notify" href="' + esc(c.notifyUrl || (CONFIG.server || {}).discord || '#') + '" target="_blank" rel="noopener">' + ICON.discord + '<span>Notify me on Discord</span></a>'
            : '<a class="btn-download" href="' + esc(c.url) + '" download>' + ICON.download + '<span>DOWNLOAD ' + esc(c.name) + '</span></a>') +
        '</div>' +
      '</article>';

    wrap.innerHTML = guard + client;
  }

  /* --------------------------------------------------------------------------
     STORE section — in-game items for PegasusPvP (separate from the Shop)
     -------------------------------------------------------------------------- */
  var CART_KEY = 'pg_site_cart_v1';
  var USER_KEY = 'pg_site_username';
  var cart = loadCart();
  var activeCategory = ((CONFIG.store && CONFIG.store.categories) || ['All'])[0];

  function findItem(id) {
    var items = (CONFIG.store && CONFIG.store.items) || [];
    for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i];
    return null;
  }
  function itemMax(item) { return Math.max(1, Number(item.maxQty) || 10); }
  function loadCart() {
    var out = {};
    try {
      var raw = JSON.parse(localStorage.getItem(CART_KEY) || '{}') || {};
      Object.keys(raw).forEach(function (id) {
        var item = findItem(id), q = Math.floor(Number(raw[id]));
        if (item && q > 0) out[id] = Math.min(q, itemMax(item));
      });
    } catch (e) { /* private mode / corrupt data → empty cart */ }
    return out;
  }
  function saveCart() { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {} }
  function getStoredUser() { try { return localStorage.getItem(USER_KEY) || ''; } catch (e) { return ''; } }
  function setStoredUser(v) { try { localStorage.setItem(USER_KEY, v); } catch (e) {} }
  function cartEntries() {
    return Object.keys(cart).map(function (id) { return { item: findItem(id), qty: cart[id] }; })
      .filter(function (e) { return e.item && e.qty > 0; });
  }
  function cartTotals() {
    var entries = cartEntries(), count = 0, total = 0, savings = 0;
    entries.forEach(function (e) {
      count += e.qty;
      total += e.item.price * e.qty;
      savings += Math.max(0, (e.item.oldPrice || e.item.price) - e.item.price) * e.qty;
    });
    return { entries: entries, count: count, total: total, savings: savings };
  }

  function renderStoreTabs() {
    var wrap = $('#store-tabs'); if (!wrap) return;
    var cats = (CONFIG.store && CONFIG.store.categories) || [];
    var items = (CONFIG.store && CONFIG.store.items) || [];
    wrap.innerHTML = cats.map(function (cat, i) {
      var icon = TAB_ICON[cat] || 'gift';
      var tint = cat === 'Pets' ? '#cfe4ff' : undefined;
      var count = cat === 'All' ? items.length : items.filter(function (it) { return it.category === cat; }).length;
      var sel = cat === activeCategory;
      return '<button type="button" class="store-tab" role="tab" id="store-tab-' + i + '" data-cat="' + esc(cat) + '" aria-selected="' + sel + '" tabindex="' + (sel ? 0 : -1) + '">' +
        spriteSvg(icon, tint) + '<span>' + esc(cat.toUpperCase()) + '</span><span class="tab-count">' + count + '</span></button>';
    }).join('');
  }

  function setCategory(cat, focusTab) {
    var cats = (CONFIG.store && CONFIG.store.categories) || [];
    if (cats.indexOf(cat) === -1) return;
    activeCategory = cat;
    $$('#store-tabs .store-tab').forEach(function (btn) {
      var on = btn.dataset.cat === cat;
      btn.setAttribute('aria-selected', String(on));
      btn.tabIndex = on ? 0 : -1;
      if (on && focusTab) btn.focus();
    });
    $$('#store-grid .product-card').forEach(function (card) {
      card.classList.toggle('p-hidden', cat !== 'All' && card.dataset.cat !== cat);
    });
  }

  function badgesHtml(item) {
    var out = '';
    if (item.oldPrice && item.oldPrice > item.price) {
      var pct = Math.round((1 - item.price / item.oldPrice) * 100);
      out += '<span class="badge badge-sale">-' + pct + '% ' + esc((CONFIG.sale || {}).label || 'Sale') + '</span>';
    }
    if (item.badge) {
      var b = String(item.badge).toLowerCase();
      var cls = b.indexOf('value') !== -1 ? 'badge-bestvalue' : (b.indexOf('popular') !== -1 ? 'badge-popular' : 'badge-best');
      out += '<span class="badge ' + cls + '">' + esc(item.badge) + '</span>';
    }
    return out;
  }

  function productCard(item, idx) {
    var rarity = item.rarity || '';
    var rarityCls = rarity ? ' rarity-' + rarity.toLowerCase() : '';
    var isGold = item.category === 'Gold';
    var tint = rarity ? (RARITY[rarity] || '#cfe4ff') : undefined;
    var cur = (CONFIG.store || {}).currency || '$';
    var inCart = cart[item.id] || 0;
    var hidden = activeCategory !== 'All' && item.category !== activeCategory;
    var top = rarity
      ? '<span class="rarity-chip">' + esc(rarity) + '</span><span class="p-cat">' + esc(item.category) + ' Pet</span>'
      : '<span class="p-cat">' + esc(item.category) + '</span>';
    var contents = Array.isArray(item.contents) && item.contents.length
      ? '<ul class="p-contents">' + item.contents.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>'
      : '';
    return '<article class="product-card reveal' + rarityCls + (isGold ? ' is-gold' : '') + (hidden ? ' p-hidden' : '') + '" data-cat="' + esc(item.category) + '" data-id="' + esc(item.id) + '" style="--d:' + (Math.min(idx, 8) * 0.04).toFixed(2) + 's">' +
      '<div class="p-badges">' + badgesHtml(item) + '</div>' +
      '<div class="p-art">' + spriteSvg(item.icon || 'gift', tint) + (item.bonus ? '<span class="bonus-badge">' + esc(item.bonus) + '</span>' : '') + '</div>' +
      '<div class="p-body">' +
        '<div class="p-topline">' + top + '</div>' +
        '<h3 class="p-name">' + esc(item.name) + '</h3>' +
        '<p class="p-desc">' + esc(item.desc) + '</p>' + contents +
        '<div class="p-foot">' +
          '<div class="p-price"><span class="p-now">' + money(item.price, cur) + '</span>' +
            (item.oldPrice > item.price ? '<s class="p-was">' + money(item.oldPrice, cur) + '</s>' : '') + '</div>' +
          '<button type="button" class="btn-mc p-add' + (inCart ? ' is-added' : '') + '" data-add="' + esc(item.id) + '" aria-label="Add ' + esc(item.name) + ' to cart">' + (inCart ? 'ADDED ✓' : 'ADD TO CART') + '</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function renderStore() {
    renderStoreTabs();
    var grid = $('#store-grid'); if (!grid) return;
    var items = (CONFIG.store && CONFIG.store.items) || [];
    grid.innerHTML = items.map(productCard).join('');
    updateCartUI();
  }

  function updateCartUI() {
    var t = cartTotals();
    var cur = (CONFIG.store || {}).currency || '$';
    var bd = $('#cart-count'); if (bd) { bd.textContent = String(t.count); bd.hidden = t.count === 0; }
    var sc = $('#store-cart-count'); if (sc) sc.textContent = String(t.count);
    var st = $('#store-cart-total'); if (st) st.textContent = money(t.total, cur);
    var list = $('#cart-items');
    if (list) {
      list.innerHTML = t.entries.map(function (e) {
        var item = e.item, qty = e.qty, max = itemMax(item);
        var rarity = item.rarity ? ' · ' + item.rarity : '';
        return '<li class="cart-item" data-id="' + esc(item.id) + '">' +
          '<span class="ci-icon" aria-hidden="true">' + spriteSvg(item.icon || 'gift', item.rarity ? (RARITY[item.rarity] || '#cfe4ff') : undefined) + '</span>' +
          '<div class="ci-info">' +
            '<p class="ci-name">' + esc(item.name) + '</p>' +
            '<p class="ci-meta">' + esc(item.category) + esc(rarity) + ' · ' + money(item.price, cur) + ' each</p>' +
          '</div>' +
          '<div class="ci-side">' +
            '<span class="ci-line">' + money(item.price * qty, cur) + '</span>' +
            '<span class="ci-qty" role="group" aria-label="Quantity for ' + esc(item.name) + '">' +
              '<button type="button" class="qty-btn" data-dec="' + esc(item.id) + '" aria-label="Decrease quantity"' + (qty <= 1 ? ' disabled' : '') + '>−</button>' +
              '<span class="ci-qty-num" aria-live="polite">' + qty + '</span>' +
              '<button type="button" class="qty-btn" data-inc="' + esc(item.id) + '" aria-label="Increase quantity"' + (qty >= max ? ' disabled' : '') + '>+</button>' +
            '</span>' +
            '<button type="button" class="ci-remove" data-remove="' + esc(item.id) + '">Remove</button>' +
          '</div>' +
        '</li>';
      }).join('');
    }
    var empty = $('#cart-empty'); if (empty) empty.hidden = t.entries.length > 0;
    var ct = $('#cart-count-total'); if (ct) ct.textContent = String(t.count);
    var sv = $('#cart-savings'); if (sv) sv.textContent = '−' + money(t.savings, cur);
    var sub = $('#cart-subtotal'); if (sub) sub.textContent = money(t.total, cur);
    var co = $('#cart-checkout'); if (co) co.disabled = t.entries.length === 0;
    $$('#store-grid .p-add').forEach(function (btn) {
      var on = !!cart[btn.dataset.add];
      btn.classList.toggle('is-added', on);
      btn.textContent = on ? 'ADDED ✓' : 'ADD TO CART';
    });
  }

  function addToCart(id) {
    var item = findItem(id); if (!item) return;
    var max = itemMax(item), cur = cart[id] || 0;
    if (cur >= max) { toast('Maximum quantity for ' + item.name + ' is ' + max + '.'); return; }
    cart[id] = cur + 1; saveCart(); updateCartUI();
    var curSym = (CONFIG.store || {}).currency || '$';
    toast(item.name + ' added to cart — line total ' + money(item.price * cart[id], curSym));
  }
  function setQty(id, q) {
    var item = findItem(id); if (!item) return;
    q = Math.max(0, Math.min(itemMax(item), q));
    if (q === 0) delete cart[id]; else cart[id] = q;
    saveCart(); updateCartUI();
  }

  /* ---------- cart drawer open / close ---------- */
  var lastFocus = null;
  function openCart() {
    var drawer = $('#cart-drawer'), overlay = $('#cart-overlay'); if (!drawer || !overlay) return;
    lastFocus = document.activeElement;
    var note = $('#cart-note'); if (note) note.textContent = '';
    var u = $('#cart-username'); if (u && !u.value) u.value = getStoredUser();
    drawer.hidden = false; overlay.hidden = false;
    // Paint the closed state first, then slide in. The timer backs up rAF in throttled/background tabs.
    var shown = false;
    function show() {
      if (shown) return; shown = true;
      drawer.classList.add('open'); overlay.classList.add('open');
    }
    requestAnimationFrame(show);
    setTimeout(show, 50);
    document.body.classList.add('drawer-open');
    setTimeout(function () { var cb = $('#cart-close'); if (cb) cb.focus(); }, 80);
  }
  function closeCart() {
    var drawer = $('#cart-drawer'), overlay = $('#cart-overlay'); if (!drawer || !overlay) return;
    if (!drawer.classList.contains('open')) return;
    drawer.classList.remove('open'); overlay.classList.remove('open');
    document.body.classList.remove('drawer-open');
    setTimeout(function () {
      if (!drawer.classList.contains('open')) { drawer.hidden = true; overlay.hidden = true; }
    }, 420);
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  /* ---------- Minecraft username + checkout ---------- */
  function validateUsername(showErr) {
    var input = $('#cart-username'), err = $('#cart-user-err'); if (!input) return null;
    var v = input.value.trim();
    var ok = /^[A-Za-z0-9_]{3,16}$/.test(v);
    if (showErr) {
      input.classList.toggle('invalid', !ok);
      input.setAttribute('aria-invalid', String(!ok));
      if (err) {
        err.hidden = ok;
        err.textContent = ok ? '' : 'Enter a valid Minecraft username: 3–16 characters using letters, numbers and underscores.';
      }
    }
    return ok ? v : null;
  }

  function checkoutStore() {
    var note = $('#cart-note');
    var t = cartTotals();
    var cur = (CONFIG.store || {}).currency || '$';
    if (!t.entries.length) { toast('Your cart is empty — add some in-game items first.', true); return; }
    var user = validateUsername(true);
    if (!user) { var u = $('#cart-username'); if (u) u.focus(); toast('Please enter your Minecraft username before checkout.', true); return; }
    setStoredUser(user);
    var base = String((CONFIG.store || {}).checkoutUrl || '').trim();
    if (!base || /YOUR_/i.test(base)) {
      var msg = 'Checkout is not connected yet — the owner needs to set store.checkoutUrl in js/config.js to the store checkout link. Your cart (' + t.count + (t.count === 1 ? ' item' : ' items') + ' · ' + money(t.total, cur) + ') is saved in this browser.';
      if (note) note.textContent = msg;
      toast('Store checkout link is not set in js/config.js yet.', true);
      return;
    }
    var url;
    try {
      url = new URL(base, location.href);
      url.searchParams.set('username', user);
      url.searchParams.set('items', t.entries.map(function (e) { return e.item.id + ':' + e.qty; }).join(','));
      url.searchParams.set('total', t.total.toFixed(2));
    } catch (e) {
      if (note) note.textContent = 'The store checkout URL in js/config.js is not a valid link.';
      toast('Store checkout URL is not a valid link.', true);
      return;
    }
    if (note) note.textContent = 'Opening checkout for ' + user + '…';
    window.open(url.toString(), '_blank', 'noopener');
  }

  function wireCart() {
    [$('#cart-btn'), $('#store-cart-open')].forEach(function (b) { if (b) b.addEventListener('click', openCart); });
    var close = $('#cart-close'); if (close) close.addEventListener('click', closeCart);
    var ov = $('#cart-overlay'); if (ov) ov.addEventListener('click', closeCart);
    var browse = $('#cart-browse');
    if (browse) browse.addEventListener('click', function () {
      closeCart();
      var s = $('#store'); if (s) s.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' });
    });
    var toShop = $('#cart-to-shop'); if (toShop) toShop.addEventListener('click', function () { closeCart(); });

    // category tabs (mouse + arrow keys)
    var tabs = $('#store-tabs');
    if (tabs) {
      tabs.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('.store-tab');
        if (b) setCategory(b.dataset.cat);
      });
      tabs.addEventListener('keydown', function (e) {
        var cur = e.target.closest && e.target.closest('.store-tab'); if (!cur) return;
        var list = $$('.store-tab', tabs), i = list.indexOf(cur), ni = -1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') ni = (i + 1) % list.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ni = (i - 1 + list.length) % list.length;
        else if (e.key === 'Home') ni = 0;
        else if (e.key === 'End') ni = list.length - 1;
        if (ni >= 0) { e.preventDefault(); setCategory(list[ni].dataset.cat, true); }
      });
    }
    // footer "Store: Gold / Pets / Bundles" links open that tab
    $$('[data-open-cat]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        setCategory(a.dataset.openCat);
        var s = $('#store'); if (s) s.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' });
      });
    });

    var grid = $('#store-grid');
    if (grid) grid.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-add]');
      if (b) addToCart(b.dataset.add);
    });

    var list = $('#cart-items');
    if (list) list.addEventListener('click', function (e) {
      var inc = e.target.closest('[data-inc]'), dec = e.target.closest('[data-dec]'), rem = e.target.closest('[data-remove]');
      var id, again;
      if (inc) {
        id = inc.dataset.inc; setQty(id, (cart[id] || 0) + 1);
        again = list.querySelector('[data-inc="' + id + '"]');
        if (again && !again.disabled) again.focus();
        else { again = list.querySelector('[data-dec="' + id + '"]'); if (again) again.focus(); }
      } else if (dec) {
        id = dec.dataset.dec; setQty(id, (cart[id] || 0) - 1);
        again = list.querySelector('[data-dec="' + id + '"]');
        if (again && !again.disabled) again.focus();
        else { again = list.querySelector('[data-inc="' + id + '"]'); if (again) again.focus(); }
      } else if (rem) {
        setQty(rem.dataset.remove, 0);
        toast('Item removed from cart.');
        var cb = $('#cart-close'); if (cb) cb.focus();
      }
    });

    var user = $('#cart-username');
    if (user) {
      user.value = getStoredUser();
      user.addEventListener('input', function () { if (user.classList.contains('invalid')) validateUsername(true); });
      user.addEventListener('blur', function () { if (user.value.trim()) validateUsername(true); else { user.classList.remove('invalid'); var er = $('#cart-user-err'); if (er) er.hidden = true; } });
    }
    var co = $('#cart-checkout'); if (co) co.addEventListener('click', checkoutStore);
    updateCartUI();
  }

  /* --------------------------------------------------------------------------
     SHOP section — Pegasus Guard software licences (no in-game items here)
     -------------------------------------------------------------------------- */
  var billing = 'monthly';
  function billingKeys() { return Object.keys((CONFIG.shop && CONFIG.shop.billingLabels) || { monthly: 'Monthly', yearly: 'Yearly', lifetime: 'Lifetime' }); }
  function planIsFree(plan) {
    return billingKeys().every(function (k) { return Number((plan.prices || {})[k] || 0) === 0; });
  }

  function renderBillingToggle() {
    var wrap = $('#billing-toggle'); if (!wrap) return;
    var labels = (CONFIG.shop && CONFIG.shop.billingLabels) || { monthly: 'Monthly', yearly: 'Yearly', lifetime: 'Lifetime' };
    var sale = CONFIG.sale || {};
    wrap.innerHTML = billingKeys().map(function (k) {
      var on = k === billing;
      var save = k !== 'monthly' && sale.percent ? '<span class="bo-save">-' + Number(sale.percent) + '%</span>' : '';
      return '<button type="button" class="billing-opt" role="radio" data-billing="' + esc(k) + '" aria-checked="' + on + '" tabindex="' + (on ? 0 : -1) + '">' + esc(labels[k]) + save + '</button>';
    }).join('');
    var note = $('#billing-note');
    if (note && sale.percent) note.textContent = (sale.label || 'Sale') + ' — ' + sale.percent + '% off, limited time';
  }

  function planPriceHtml(plan) {
    var cur = (CONFIG.shop || {}).currency || '$';
    var price = Number((plan.prices || {})[billing] || 0);
    var orig = Number((plan.original || {})[billing] || 0);
    var free = price === 0 && orig === 0;
    var per = billing === 'lifetime' ? 'one-time' : (billing === 'yearly' ? '/ year' : '/ month');
    var noteRow = '';
    if (free) noteRow = '<span>No licence needed</span>';
    else if (orig > price) {
      var off = Math.round((1 - price / orig) * 100);
      noteRow = '<s class="plan-was">' + money(orig, cur) + '</s><span class="plan-save">Save ' + off + '%</span>';
    }
    return '<div class="plan-price">' +
      '<div class="plan-price-main"><span class="plan-now">' + (free ? 'Free' : money(price, cur)) + '</span>' + (free ? '' : '<span class="plan-per">' + esc(per) + '</span>') + '</div>' +
      '<div class="plan-price-note">' + noteRow + '</div>' +
    '</div>';
  }

  function planCard(plan, idx) {
    var free = planIsFree(plan);
    var sale = CONFIG.sale || {};
    var cur = (CONFIG.shop || {}).currency || '$';
    var anySale = !free && billingKeys().some(function (k) { return Number((plan.original || {})[k] || 0) > Number((plan.prices || {})[k] || 0); });
    var cta = free
      ? '<a class="plan-cta" href="#downloads">' + esc(plan.cta || 'Download Free') + '</a>'
      : '<button type="button" class="plan-cta" data-buy="' + esc(plan.id) + '">' + esc(plan.cta || 'Buy License') + '</button>';
    var note = free
      ? '<p class="plan-note">Free tools stay free forever. Upgrade any time for the performance suite.</p>'
      : '<p class="plan-note">Per-user licence · ' + esc(cur) + ' · includes 7-day offline grace</p>';
    return '<article class="plan-card reveal' + (plan.highlight ? ' highlight' : '') + '" data-plan="' + esc(plan.id) + '" style="--d:' + (idx * 0.08).toFixed(2) + 's">' +
      (plan.badge ? '<span class="plan-badge">' + esc(plan.badge) + '</span>' : '') +
      '<div class="plan-head">' +
        '<h3 class="plan-name">' + esc(plan.name) + '</h3>' +
        (anySale ? '<span class="badge badge-sale">-' + Number(sale.percent || 0) + '% ' + esc(sale.label || 'Sale') + '</span>' : '') +
      '</div>' +
      '<p class="plan-tag">' + esc(plan.tagline) + '</p>' +
      '<div class="plan-price-slot">' + planPriceHtml(plan) + '</div>' +
      cta +
      '<ul class="plan-features">' + (plan.features || []).map(function (f) { return '<li>' + ICON.check + '<span>' + esc(f) + '</span></li>'; }).join('') + '</ul>' +
      note +
    '</article>';
  }

  function updatePlanPrices() {
    ((CONFIG.shop && CONFIG.shop.plans) || []).forEach(function (plan) {
      var card = $('.plan-card[data-plan="' + plan.id + '"]'); if (!card) return;
      var slot = card.querySelector('.plan-price-slot'); if (slot) slot.innerHTML = planPriceHtml(plan);
    });
    $$('#billing-toggle .billing-opt').forEach(function (b) {
      var on = b.dataset.billing === billing;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
  }

  function renderCompare() {
    var wrap = $('#compare-wrap'); if (!wrap) return;
    var plans = (CONFIG.shop && CONFIG.shop.plans) || [];
    var rows = (CONFIG.shop && CONFIG.shop.comparison && CONFIG.shop.comparison.rows) || [];
    var html = '<table class="compare-table"><thead><tr><th scope="col">Feature</th>' +
      plans.map(function (p) { return '<th scope="col"' + (p.highlight ? ' class="col-hl"' : '') + '>' + esc(p.name) + '</th>'; }).join('') +
      '</tr></thead><tbody>';
    rows.forEach(function (r) {
      html += '<tr><th scope="row">' + esc(r.label) + '</th>' + plans.map(function (p) {
        var v = r[p.id], cell;
        if (v === true) cell = ICON.yes;
        else if (v === false || v === '—' || v === '-') cell = '<span class="cmp-no" aria-label="Not included">—</span>';
        else cell = '<span class="cmp-text">' + esc(v) + '</span>';
        return '<td' + (p.highlight ? ' class="col-hl"' : '') + '>' + cell + '</td>';
      }).join('') + '</tr>';
    });
    wrap.innerHTML = html + '</tbody></table>';
  }

  function renderShop() {
    var shop = CONFIG.shop || {};
    renderBillingToggle();
    var grid = $('#plans-grid');
    if (grid) grid.innerHTML = (shop.plans || []).map(planCard).join('');
    renderCompare();
    var after = $('#after-buy');
    if (after) after.innerHTML = (shop.afterPurchase || []).map(function (a, i) {
      return '<article class="after-card reveal" style="--d:' + (i * 0.06).toFixed(2) + 's">' +
        '<span class="after-icon" aria-hidden="true">' + (ICON[a.icon] || ICON.key) + '</span>' +
        '<div><h4>' + esc(a.title) + '</h4><p>' + esc(a.text) + '</p></div>' +
      '</article>';
    }).join('');
    var pay = $('#pay-methods');
    if (pay) pay.innerHTML = (shop.paymentMethods || []).map(function (m) {
      return '<span class="pay-pill"><span class="pay-dot" aria-hidden="true">' + esc(String(m).charAt(0).toUpperCase()) + '</span>' + esc(m) + '</span>';
    }).join('');
    var pn = $('#pay-note'); if (pn) pn.textContent = shop.paymentNote || '';
    var tn = $('#shop-terms'); if (tn) tn.textContent = shop.termsNote || '';
    var sc = $('#shop-client');
    if (sc) {
      var c = shop.client || {};
      sc.innerHTML =
        '<span class="sc-ribbon">' + esc(c.status || 'COMING SOON') + '</span>' +
        '<h3>' + esc(c.name || 'PEGASUS CLIENT') + '</h3>' +
        '<p>' + esc(c.text || '') + '</p>' +
        '<a class="dl-notify" href="' + esc(((CONFIG.downloads || {}).pegasusClient || {}).notifyUrl || (CONFIG.server || {}).discord || '#') + '" target="_blank" rel="noopener">' + ICON.discord + '<span>' + esc(c.linkText || 'Notify me on Discord') + '</span></a>';
    }
  }

  function buyPlan(id) {
    var plans = (CONFIG.shop && CONFIG.shop.plans) || [];
    var plan = null;
    for (var i = 0; i < plans.length; i++) if (plans[i].id === id) plan = plans[i];
    if (!plan) return;
    var cur = (CONFIG.shop || {}).currency || '$';
    var price = Number((plan.prices || {})[billing] || 0);
    var label = ((CONFIG.shop || {}).billingLabels || {})[billing] || billing;
    var base = String((CONFIG.shop || {}).checkoutUrl || '').trim();
    if (!base || /YOUR_/i.test(base)) {
      toast('Software checkout isn\'t connected yet — set shop.checkoutUrl in js/config.js (or order on Discord). Selected: ' + plan.name + ' · ' + label + ' · ' + money(price, cur) + '.', true);
      return;
    }
    var url;
    try {
      url = new URL(base, location.href);
      url.searchParams.set('plan', plan.id);
      url.searchParams.set('billing', billing);
      url.searchParams.set('price', price.toFixed(2));
    } catch (e) { toast('The shop checkout URL in js/config.js is not a valid link.', true); return; }
    window.open(url.toString(), '_blank', 'noopener');
  }

  function wireShop() {
    var bt = $('#billing-toggle');
    if (bt) {
      bt.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('.billing-opt'); if (!b) return;
        billing = b.dataset.billing; updatePlanPrices();
      });
      bt.addEventListener('keydown', function (e) {
        var cur = e.target.closest && e.target.closest('.billing-opt'); if (!cur) return;
        var list = $$('.billing-opt', bt), i = list.indexOf(cur), ni = -1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') ni = (i + 1) % list.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ni = (i - 1 + list.length) % list.length;
        if (ni >= 0) { e.preventDefault(); billing = list[ni].dataset.billing; updatePlanPrices(); list[ni].focus(); }
      });
    }
    var grid = $('#plans-grid');
    if (grid) grid.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-buy]');
      if (b) buyPlan(b.dataset.buy);
    });
  }

  /* --------------------------------------------------------------------------
     PEGASUS GUARD FEATURES — animated icon cards
     -------------------------------------------------------------------------- */
  function renderFeatures() {
    var wrap = $('#features-grid'); if (!wrap) return;
    wrap.innerHTML = (CONFIG.guardFeatures || []).map(function (f, i) {
      return '<article class="feature-card reveal" style="--d:' + ((i % 4) * 0.07).toFixed(2) + 's">' +
        '<span class="f-icon" aria-hidden="true">' + (ICON[f.icon] || ICON.bolt) + '</span>' +
        '<h3 class="f-title">' + esc(f.title) + '</h3>' +
        '<p class="f-text">' + esc(f.text) + '</p>' +
      '</article>';
    }).join('');
  }

  /* --------------------------------------------------------------------------
     SERVER section — game modes + coming soon strip
     -------------------------------------------------------------------------- */
  function renderServerModes() {
    var g = $('#gamemodes-grid');
    if (g) g.innerHTML = (CONFIG.gamemodes || []).map(function (m, i) {
      var feat = m.status === 'featured';
      return '<article class="mode-card ' + (feat ? 'mode-featured' : 'mode-planned') + ' reveal" style="--d:' + (i * 0.06).toFixed(2) + 's">' +
        '<span class="mode-tag">' + esc(m.tag || (feat ? 'Featured' : 'Planned')) + '</span>' +
        '<h3 class="mode-name">' + esc(m.name) + '</h3>' +
        '<p class="mode-text">' + esc(m.text) + '</p>' +
      '</article>';
    }).join('');
    var c = $('#coming-soon-row');
    if (c) c.innerHTML = (CONFIG.comingSoon || []).map(function (n) {
      return '<div class="coming-card reveal"><span class="cc-tag">COMING SOON</span><span class="cc-name">' + esc(n) + '</span></div>';
    }).join('');
  }

  /* --------------------------------------------------------------------------
     LIVE SERVER STATUS — public Minecraft status API, honest fallback
     -------------------------------------------------------------------------- */
  var statusState = { checks: 0, ok: 0, lastPing: null, timer: 0, busy: false, lastTry: 0 };

  function setDot(dot, state) { if (dot) dot.className = 'status-dot is-' + state; }

  function renderStatus(data, failed) {
    var $id = function (x) { return document.getElementById(x); };
    var hDot = $id('hero-status-dot'), hTxt = $id('hero-status-text');
    var dot = $id('st-dot'), label = $id('st-label'), players = $id('st-players');
    var maxWrap = $id('st-max-wrap'), max = $id('st-max'), ver = $id('st-version');
    var ping = $id('st-ping'), up = $id('st-uptime'), note = $id('st-note'), checked = $id('st-checked');
    if (up) up.textContent = statusState.checks ? Math.round((statusState.ok / statusState.checks) * 100) + '% (' + statusState.ok + '/' + statusState.checks + ' checks)' : '—';
    if (ping) ping.textContent = failed || statusState.lastPing == null ? '—' : statusState.lastPing + ' ms';
    if (checked) checked.textContent = 'Last checked ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    if (failed) {
      setDot(hDot, 'error'); if (hTxt) hTxt.textContent = 'Status unavailable — try again soon';
      setDot(dot, 'error'); if (label) label.textContent = 'Status unavailable';
      if (players) players.textContent = '—'; if (maxWrap) maxWrap.hidden = true;
      if (ver) ver.textContent = '—';
      if (note) note.textContent = 'Could not reach the Minecraft status API. This is usually temporary — press refresh in a moment.';
      return;
    }
    var online = !!(data && data.online === true);
    if (online) {
      var p = data.players && typeof data.players.online === 'number' ? data.players.online : 0;
      var mx = data.players && typeof data.players.max === 'number' ? data.players.max : 0;
      setDot(hDot, 'online'); if (hTxt) hTxt.textContent = p + (p === 1 ? ' player' : ' players') + ' online · server online';
      setDot(dot, 'online'); if (label) label.textContent = 'Online';
      if (players) players.textContent = String(p);
      if (maxWrap) maxWrap.hidden = !(mx > 0); if (max) max.textContent = String(mx);
      var v = data.version && (data.version.name_clean || data.version.name_raw);
      if (ver) ver.textContent = v || '—';
      if (note) note.textContent = 'Live data from the public Minecraft status API. See you in the arena!';
    } else {
      setDot(hDot, 'offline'); if (hTxt) hTxt.textContent = 'Server in development · opening date not announced';
      setDot(dot, 'offline'); if (label) label.textContent = 'Offline · in development';
      if (players) players.textContent = '0';
      if (maxWrap) maxWrap.hidden = true;
      if (ver) ver.textContent = '—';
      if (note) note.textContent = 'PegasusPvP is under development and the opening date has not been announced. The status API answered — the server simply is not open yet.';
    }
  }

  function scheduleStatus() {
    clearTimeout(statusState.timer);
    var sec = Math.max(15, Number((CONFIG.server || {}).statusPollSeconds) || 60);
    statusState.timer = setTimeout(function () {
      if (!document.hidden) fetchStatus(); else scheduleStatus();
    }, sec * 1000);
  }

  function fetchStatus() {
    if (statusState.busy) return;
    statusState.busy = true;
    statusState.lastTry = Date.now();
    var btn = $('#st-refresh'); if (btn) btn.classList.add('spinning');
    var api = (CONFIG.server || {}).statusApi || 'https://api.mcstatus.io/v2/status/java/{address}';
    var url = api.replace('{address}', encodeURIComponent((CONFIG.server || {}).ip || ''));
    var ctrl = null, to = 0;
    try { ctrl = new AbortController(); to = setTimeout(function () { ctrl.abort(); }, 9000); } catch (e) { ctrl = null; }
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    var failed = false, data = null;
    fetch(url, { signal: ctrl ? ctrl.signal : undefined, headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (j) { data = j; })
      .catch(function () { failed = true; })
      .then(function () {
        if (to) clearTimeout(to);
        var t1 = (window.performance && performance.now) ? performance.now() : Date.now();
        statusState.checks++;
        if (!failed) { statusState.ok++; statusState.lastPing = Math.round(t1 - t0); }
        renderStatus(data, failed);
        statusState.busy = false;
        if (btn) btn.classList.remove('spinning');
        scheduleStatus();
      });
  }

  function initStatus() {
    var btn = $('#st-refresh');
    if (btn) btn.addEventListener('click', function () { if (!statusState.busy) fetchStatus(); });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && !statusState.busy && Date.now() - statusState.lastTry > 20000) fetchStatus();
    });
    fetchStatus();
  }

  /* --------------------------------------------------------------------------
     VOTE & COMMUNITY — Discord widget (live if the invite API answers)
     -------------------------------------------------------------------------- */
  function discordWidgetHtml(name, sub, onlineTxt, membersTxt) {
    var srv = CONFIG.server || {};
    var stats = '';
    if (onlineTxt || membersTxt) {
      stats = '<div class="dw-stats">' +
        (onlineTxt ? '<div class="dw-stat"><span class="dw-stat-dot" aria-hidden="true"></span><div><p class="dw-stat-num">' + esc(onlineTxt) + '</p><p class="dw-stat-label">online now</p></div></div>' : '') +
        (membersTxt ? '<div class="dw-stat"><span class="dw-stat-dot members" aria-hidden="true"></span><div><p class="dw-stat-num">' + esc(membersTxt) + '</p><p class="dw-stat-label">members</p></div></div>' : '') +
      '</div>';
    }
    return '<div class="dw-top">' +
        '<span class="dw-logo" aria-hidden="true">' + ICON.discord + '</span>' +
        '<div><p class="dw-name">' + esc(name) + '</p><p class="dw-sub">' + esc(sub) + '</p></div>' +
      '</div>' + stats +
      '<a class="dw-join" href="' + esc(srv.discord || '#') + '" target="_blank" rel="noopener">' + ICON.discord + '<span>Join the Discord</span></a>';
  }

  function initDiscord() {
    var el = $('#discord-widget'); if (!el) return;
    var srv = CONFIG.server || {};
    el.innerHTML = discordWidgetHtml((srv.name || 'PegasusPvP') + ' Discord', 'Community hub · news, support & events', null, null);
    var code = srv.discordInviteCode; if (!code) return;
    var ctrl = null, to = 0;
    try { ctrl = new AbortController(); to = setTimeout(function () { ctrl.abort(); }, 7000); } catch (e) { ctrl = null; }
    fetch('https://discord.com/api/v9/invites/' + encodeURIComponent(code) + '?with_counts=true', { signal: ctrl ? ctrl.signal : undefined })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (d) {
        if (to) clearTimeout(to);
        if (!d || !d.guild) return;
        var members = typeof d.approximate_member_count === 'number' ? d.approximate_member_count.toLocaleString() : null;
        var online = typeof d.approximate_presence_count === 'number' ? d.approximate_presence_count.toLocaleString() : null;
        el.innerHTML = discordWidgetHtml(d.guild.name || ((srv.name || 'PegasusPvP') + ' Discord'), 'Official Discord community', online, members);
      })
      .catch(function () { if (to) clearTimeout(to); /* keep the static fallback */ });
  }

  /* --------------------------------------------------------------------------
     OTHER SECTIONS — staff, vote links, socials
     -------------------------------------------------------------------------- */
  function renderStaff() {
    var wrap = $('#staff-grid');
    if (wrap) {
      wrap.innerHTML = (CONFIG.staff || []).map(function (s, i) {
        var skin = encodeURIComponent(s.skin || s.name || '');
        var initial = String(s.name || '?').trim().charAt(0).toUpperCase() || '?';
        return '<article class="staff-card reveal" style="--d:' + (i * 0.08).toFixed(2) + 's">' +
          '<div class="staff-head">' +
            '<img src="https://mc-heads.net/avatar/' + skin + '/160" alt="' + esc(s.name) + '\'s Minecraft skin head" width="160" height="160" loading="lazy" decoding="async" ' +
              'onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'grid\';">' +
            '<div class="staff-fallback" style="display:none" aria-hidden="true">' + esc(initial) + '</div>' +
          '</div>' +
          '<h3 class="staff-name">' + esc(s.name) + '</h3>' +
          '<span class="staff-role' + (/owner/i.test(s.role || '') ? ' role-owner' : '') + '">' + esc(s.role) + '</span>' +
          '<span class="staff-tag">' + esc(s.tag || '') + '</span>' +
          '<p class="staff-desc">' + esc(s.desc || '') + '</p>' +
        '</article>';
      }).join('');
    }
    var rp = $('#recruit-panel'), r = CONFIG.recruitment;
    if (!rp || !r) return;
    rp.innerHTML = r.open
      ? '<section class="recruit-panel reveal">' +
          '<div class="recruit-info">' +
            '<h3 class="recruit-title">' + esc(r.title) + '</h3>' +
            '<p class="recruit-text">' + esc(r.text) + '</p>' +
            '<div class="recruit-roles">' + (r.roles || []).map(function (x) { return '<span class="recruit-role">' + esc(x) + '</span>'; }).join('') + '</div>' +
          '</div>' +
          '<a class="dl-notify" href="' + esc((CONFIG.server || {}).discord || '#') + '" target="_blank" rel="noopener">' + ICON.discord + '<span>Apply on Discord</span></a>' +
        '</section>'
      : '';
  }

  function renderVote() {
    var list = $('#vote-list');
    if (list) list.innerHTML = (CONFIG.voteSites || []).map(function (v) {
      var ok = v.url && /^https?:\/\//i.test(v.url);
      return '<div class="vote-item">' +
        '<div class="vote-info"><p class="vote-name">' + esc(v.name) + '</p><p class="vote-note-text">' + esc(v.note || '') + '</p></div>' +
        (ok
          ? '<a class="btn-vote" href="' + esc(v.url) + '" target="_blank" rel="noopener">Vote ↗</a>'
          : '<span class="btn-vote is-off" aria-disabled="true">Link coming soon</span>') +
      '</div>';
    }).join('');
    var socials = $('#social-links');
    if (socials) socials.innerHTML = (CONFIG.socials || []).map(function (s) {
      var ok = s.url && /^https?:\/\//i.test(s.url);
      var icon = /discord/i.test(s.name || '') ? ICON.discord : ICON.link;
      var inner = icon + '<span>' + esc(s.name) + '</span>';
      return ok
        ? '<a class="social-pill" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + inner + '</a>'
        : '<span class="social-pill">' + inner + '</span>';
    }).join('');
  }

  /* --------------------------------------------------------------------------
     ACCORDIONS — Rules (grouped) and FAQ (two columns)
     -------------------------------------------------------------------------- */
  function renderRules() {
    var wrap = $('#rules-accordion'); if (!wrap) return;
    wrap.innerHTML = (CONFIG.rules || []).map(function (cat, i) {
      var num = String(i + 1); if (num.length < 2) num = '0' + num;
      var pid = 'acc-rules-' + i;
      return '<div class="acc-item reveal" style="--d:' + (i * 0.05).toFixed(2) + 's">' +
        '<h3><button type="button" class="acc-btn" aria-expanded="false" aria-controls="' + pid + '">' +
          '<span class="acc-num">' + num + '</span>' +
          '<span class="acc-title">' + esc(cat.title) + '</span>' +
          (cat.tag ? '<span class="acc-tag">' + esc(cat.tag) + '</span>' : '') +
          '<span class="acc-icon" aria-hidden="true"></span>' +
        '</button></h3>' +
        '<div class="acc-panel" id="' + pid + '" role="region">' +
          '<div class="acc-inner"><div class="guide-list">' +
            (cat.items || []).map(function (it) { return '<div class="guide-item"><h4>' + esc(it.title) + '</h4><p>' + esc(it.text) + '</p></div>'; }).join('') +
          '</div></div>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function renderFaq() {
    var build = function (list, prefix) {
      return (list || []).map(function (f, i) {
        var pid = prefix + '-' + i;
        return '<div class="acc-item reveal" style="--d:' + (i * 0.03).toFixed(2) + 's">' +
          '<h3><button type="button" class="acc-btn" aria-expanded="false" aria-controls="' + pid + '">' +
            '<span class="acc-title">' + esc(f.q) + '</span>' +
            '<span class="acc-icon" aria-hidden="true"></span>' +
          '</button></h3>' +
          '<div class="acc-panel" id="' + pid + '" role="region">' +
            '<div class="acc-inner"><p class="faq-a">' + esc(f.a) + '</p></div>' +
          '</div>' +
        '</div>';
      }).join('');
    };
    var s = $('#faq-server'); if (s) s.innerHTML = build((CONFIG.faq || {}).server, 'faq-s');
    var g = $('#faq-guard'); if (g) g.innerHTML = build((CONFIG.faq || {}).guard, 'faq-g');
  }

  function wireAccordions() {
    document.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('.acc-btn'); if (!btn) return;
      var item = btn.closest('.acc-item'); var panel = item && item.querySelector('.acc-panel');
      if (!item || !panel) return;
      var open = !item.classList.contains('open');
      item.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
      if (open) {
        panel.style.maxHeight = panel.scrollHeight + 'px';
        var onEnd = function (ev) {
          if (ev.target !== panel || ev.propertyName !== 'max-height') return;
          panel.removeEventListener('transitionend', onEnd);
          if (item.classList.contains('open')) panel.style.maxHeight = 'none';
        };
        panel.addEventListener('transitionend', onEnd);
      } else {
        if (!panel.style.maxHeight || panel.style.maxHeight === 'none') panel.style.maxHeight = panel.scrollHeight + 'px';
        void panel.offsetHeight; // force reflow so the collapse animates
        panel.style.maxHeight = '0px';
      }
    });
  }

  /* --------------------------------------------------------------------------
     CHRISTMAS COUNTDOWN — next Dec 25 (local time)
     -------------------------------------------------------------------------- */
  function initCountdown() {
    var root = $('#countdown'), boxes = $('#countdown-boxes');
    var label = root && root.querySelector('.countdown-label');
    var dEl = $('#cd-days'), hEl = $('#cd-hours'), mEl = $('#cd-mins'), sEl = $('#cd-secs');
    if (!dEl || !hEl || !mEl || !sEl) return;
    var origLabel = label ? label.innerHTML : '';
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    function xmasWindow() {
      var now = new Date(), y = now.getFullYear();
      var start = new Date(y, 11, 25, 0, 0, 0), end = new Date(y, 11, 26, 0, 0, 0);
      if (now >= end) { y += 1; start = new Date(y, 11, 25, 0, 0, 0); end = new Date(y, 11, 26, 0, 0, 0); }
      return { start: start, end: end };
    }
    function tick() {
      var now = new Date(), w = xmasWindow();
      if (now >= w.start && now < w.end) {
        if (root) root.classList.add('is-xmas');
        if (label) label.innerHTML = '<span aria-hidden="true">🎄</span> MERRY CHRISTMAS! <span aria-hidden="true">🎄</span>';
        if (boxes) boxes.hidden = true;
        return;
      }
      if (root) root.classList.remove('is-xmas');
      if (label) label.innerHTML = origLabel;
      if (boxes) boxes.hidden = false;
      var ms = Math.max(0, w.start.getTime() - now.getTime());
      var days = Math.floor(ms / 86400000); ms -= days * 86400000;
      var hrs = Math.floor(ms / 3600000); ms -= hrs * 3600000;
      var mins = Math.floor(ms / 60000); ms -= mins * 60000;
      var secs = Math.floor(ms / 1000);
      dEl.textContent = pad(days); hEl.textContent = pad(hrs); mEl.textContent = pad(mins); sEl.textContent = pad(secs);
    }
    tick();
    setInterval(tick, 1000);
  }

  /* --------------------------------------------------------------------------
     SNOWFALL — full-page canvas (varied sizes/speeds, wind drift, toggle)
     -------------------------------------------------------------------------- */
  var SNOW_KEY = 'pg_site_snow';
  var snowOn = true, snowRAF = 0, snowFlakes = [], snowCtx = null, snowCanvas = null, snowW = 0, snowH = 0, snowLast = 0;

  function initSnow() {
    snowCanvas = $('#snow-canvas');
    if (!snowCanvas || !snowCanvas.getContext) return;
    snowCtx = snowCanvas.getContext('2d');
    var btn = $('#snow-toggle');
    var saved = null;
    try { saved = localStorage.getItem(SNOW_KEY); } catch (e) {}
    snowOn = saved === null ? !prefersReduced() : saved === '1';

    var sync = function () {
      if (btn) {
        btn.setAttribute('aria-pressed', String(snowOn));
        btn.title = snowOn ? 'Turn snow off' : 'Turn snow on';
        btn.setAttribute('aria-label', snowOn ? 'Turn snowfall off' : 'Turn snowfall on');
      }
      snowCanvas.style.display = snowOn ? 'block' : 'none';
    };
    var resize = function () {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      snowW = snowCanvas.clientWidth || window.innerWidth;
      snowH = snowCanvas.clientHeight || window.innerHeight;
      snowCanvas.width = Math.max(1, Math.floor(snowW * dpr));
      snowCanvas.height = Math.max(1, Math.floor(snowH * dpr));
      snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildFlakes();
    };
    sync(); resize();
    if (btn) btn.addEventListener('click', function () {
      snowOn = !snowOn;
      try { localStorage.setItem(SNOW_KEY, snowOn ? '1' : '0'); } catch (e) {}
      sync();
      if (snowOn) startSnow(); else { cancelAnimationFrame(snowRAF); if (snowCtx) snowCtx.clearRect(0, 0, snowW, snowH); }
    });
    window.addEventListener('resize', debounce(resize, 180));
    document.addEventListener('visibilitychange', function () { if (!document.hidden && snowOn) startSnow(); });
    if (snowOn) startSnow();
  }
  function makeFlake(anywhere) {
    var r = Math.random();
    var rad = r < 0.55 ? 0.8 + Math.random() * 0.9 : (r < 0.88 ? 1.7 + Math.random() * 1.1 : 2.7 + Math.random() * 1.4);
    return {
      x: Math.random() * snowW,
      y: anywhere ? Math.random() * snowH : -12,
      r: rad,
      vy: (0.35 + rad * 0.38) * (0.75 + Math.random() * 0.6),
      sway: 0.35 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.55,
      big: rad > 2.6
    };
  }
  function buildFlakes() {
    var count = Math.round(Math.min(120, Math.max(22, (snowW * snowH) / 16000)));
    snowFlakes = [];
    for (var i = 0; i < count; i++) snowFlakes.push(makeFlake(true));
  }
  function drawSnow(t) {
    if (!snowCtx) return;
    snowCtx.clearRect(0, 0, snowW, snowH);
    var dt = snowLast ? Math.min(2.5, (t - snowLast) / 16.67) : 1;
    snowLast = t;
    var wind = Math.sin(t * 0.00032) * 0.55 + 0.32;
    for (var i = 0; i < snowFlakes.length; i++) {
      var f = snowFlakes[i];
      f.phase += 0.018 * dt;
      f.x += (wind * 0.55 + Math.sin(f.phase) * f.sway * 0.4) * dt;
      f.y += f.vy * dt;
      if (f.y > snowH + 14 || f.x > snowW + 24 || f.x < -34) {
        var nf = makeFlake(false);
        if (f.x > snowW + 24) nf.x = -12;
        else if (f.x < -34) nf.x = snowW + 12;
        snowFlakes[i] = nf;
        continue;
      }
      snowCtx.globalAlpha = f.alpha;
      if (f.big) {
        // six-armed flake for the largest ones
        snowCtx.save();
        snowCtx.translate(f.x, f.y);
        snowCtx.rotate(f.phase * 0.35);
        snowCtx.strokeStyle = '#ffffff';
        snowCtx.lineWidth = 1;
        snowCtx.lineCap = 'round';
        var s = f.r * 1.5;
        snowCtx.beginPath();
        for (var a = 0; a < 3; a++) {
          var ang = a * Math.PI / 3;
          snowCtx.moveTo(-Math.cos(ang) * s, -Math.sin(ang) * s);
          snowCtx.lineTo(Math.cos(ang) * s, Math.sin(ang) * s);
        }
        snowCtx.stroke();
        snowCtx.restore();
      } else {
        snowCtx.fillStyle = '#ffffff';
        snowCtx.beginPath();
        snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        snowCtx.fill();
      }
    }
    snowCtx.globalAlpha = 1;
    snowRAF = requestAnimationFrame(drawSnow);
  }
  function startSnow() {
    if (!snowCtx || !snowOn) return;
    cancelAnimationFrame(snowRAF);
    snowLast = 0;
    snowRAF = requestAnimationFrame(drawSnow);
  }

  /* --------------------------------------------------------------------------
     SNOWFLAKE CURSOR TRAIL — small flakes that trail the mouse pointer
     -------------------------------------------------------------------------- */
  function initCursorFlakes() {
    if (prefersReduced()) return;
    if (window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches) return;
    if (typeof document.body.animate !== 'function' && !window.Element.prototype.animate) return;
    var last = 0;
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      var now = (window.performance && performance.now) ? performance.now() : Date.now();
      if (now - last < 52) return;
      last = now;
      var s = document.createElement('span');
      s.className = 'cursor-flake';
      s.textContent = '❄';
      s.setAttribute('aria-hidden', 'true');
      s.style.left = e.clientX + 'px';
      s.style.top = e.clientY + 'px';
      s.style.fontSize = (9 + Math.random() * 9).toFixed(1) + 'px';
      document.body.appendChild(s);
      var dx = (Math.random() - 0.5) * 46, dy = 26 + Math.random() * 34, rot = (Math.random() - 0.5) * 220;
      try {
        var anim = s.animate([
          { transform: 'translate(-50%, -50%) scale(1) rotate(0deg)', opacity: 0.9 },
          { transform: 'translate(calc(-50% + ' + dx.toFixed(1) + 'px), calc(-50% + ' + dy.toFixed(1) + 'px)) scale(.45) rotate(' + rot.toFixed(0) + 'deg)', opacity: 0 }
        ], { duration: 750 + Math.random() * 450, easing: 'cubic-bezier(.2,.6,.4,1)' });
        anim.onfinish = function () { s.remove(); };
        anim.oncancel = function () { s.remove(); };
      } catch (err) { s.remove(); return; }
      setTimeout(function () { if (s.parentNode) s.remove(); }, 1500);
    }, { passive: true });
  }

  /* --------------------------------------------------------------------------
     HERO PIXEL LANDSCAPE — four stacked canvases (stars, far/mid mountains,
     near snow hills + pines + cabin with glowing windows). Each canvas is drawn
     at a low internal resolution and scaled up with pixelated rendering.
     -------------------------------------------------------------------------- */
  var HERO_PIXEL = 4; // CSS pixels per pixel-art cell

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function prepLayer(id) {
    var c = document.getElementById(id);
    if (!c || !c.getContext) return null;
    var cw = c.clientWidth || (c.parentElement && c.parentElement.clientWidth) || 1400;
    var ch = c.clientHeight || (c.parentElement && c.parentElement.clientHeight) || 800;
    var w = Math.max(2, Math.ceil(cw / HERO_PIXEL));
    var h = Math.max(2, Math.ceil(ch / HERO_PIXEL));
    c.width = w; c.height = h;
    var ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { ctx: ctx, w: w, h: h };
  }

  function drawStars() {
    var L = prepLayer('hero-stars'); if (!L) return;
    var ctx = L.ctx, w = L.w, h = L.h;
    var rnd = mulberry32(1337);
    ctx.clearRect(0, 0, w, h);
    var n = Math.round(w * h * 0.0014);
    for (var i = 0; i < n; i++) {
      var x = Math.floor(rnd() * w), y = Math.floor(rnd() * h * 0.6);
      var r = rnd();
      if (r > 0.93) { // bright star with tiny cross
        ctx.fillStyle = 'rgba(205,240,255,' + (0.75 + rnd() * 0.25).toFixed(2) + ')';
        ctx.fillRect(x, y, 2, 2);
        ctx.fillStyle = 'rgba(190,235,255,.35)';
        ctx.fillRect(x - 1, y, 1, 2); ctx.fillRect(x + 2, y, 1, 2);
        ctx.fillRect(x, y - 1, 2, 1); ctx.fillRect(x, y + 2, 2, 1);
      } else {
        ctx.fillStyle = (r > 0.78 ? 'rgba(190,230,255,' : 'rgba(255,255,255,') + (0.25 + rnd() * 0.6).toFixed(2) + ')';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  // Fills a stepped mountain range. peaks: [{x:0..1, h:0..1, halfW:0..1, pow}]
  function drawMountainLayer(id, peaks, opts) {
    var L = prepLayer(id); if (!L) return null;
    var ctx = L.ctx, w = L.w, h = L.h;
    ctx.clearRect(0, 0, w, h);
    var baseY = Math.round(h * opts.baseY);
    var arr = new Array(w);
    var x, y;
    for (x = 0; x < w; x++) {
      var best = 0;
      for (var i = 0; i < peaks.length; i++) {
        var p = peaks[i];
        var d = Math.abs(x - p.x * w);
        var hw = p.halfW * w;
        if (d < hw) {
          var t = 1 - d / hw;
          var v = p.h * h * Math.pow(t, p.pow || 1.25);
          if (v > best) best = v;
        }
      }
      arr[x] = baseY - Math.round(best / opts.step) * opts.step;
    }
    for (x = 0; x < w; x++) {
      var y0 = arr[x];
      var xn = arr[Math.min(w - 1, x + 3)], xp = arr[Math.max(0, x - 3)];
      var rightFlank = xn > y0 + 1 || (Math.abs(xn - y0) <= 1 && xp < y0);
      var body = rightFlank ? opts.shade : opts.base;
      ctx.fillStyle = body;
      ctx.fillRect(x, y0, 1, h - y0);
      if (opts.ridge) { ctx.fillStyle = opts.ridge; ctx.fillRect(x, y0, 1, 1); }
      var elev = baseY - y0;
      if (opts.snow && elev > opts.snowAt * h) {
        var sn = Math.round(((elev - opts.snowAt * h) * opts.snowDepth) / opts.step) * opts.step + opts.step;
        ctx.fillStyle = rightFlank ? opts.snowShade : opts.snow;
        ctx.fillRect(x, y0, 1, sn);
        // jagged snow line
        if ((x + (rightFlank ? 2 : 0)) % 5 === 0) { ctx.fillStyle = body; ctx.fillRect(x, y0 + sn - opts.step, 1, opts.step); }
      }
    }
    return L;
  }

  // Tiered pixel pine. size = height in grid cells.
  function drawPine(ctx, cx, baseY, size, dark, snow, trunk) {
    size = Math.max(8, Math.round(size));
    var tiers = Math.max(3, Math.round(size / 9));
    var tierH = Math.max(3, Math.round(size / tiers));
    var y = Math.round(baseY - size);
    for (var i = 0; i < tiers; i++) {
      var maxHalf = Math.max(1, Math.round(((i + 1) / tiers) * (size * 0.42)));
      for (var r = 0; r < tierH; r++) {
        var half = Math.max(1, Math.round(((r + 1) / tierH) * maxHalf));
        ctx.fillStyle = dark;
        ctx.fillRect(cx - half, y + r, half * 2, 1);
        if (snow && r < 2) {
          var sh = r === 0 ? half : Math.max(1, half - 1);
          ctx.fillStyle = snow;
          ctx.fillRect(cx - sh, y + r, sh * 2, 1);
        }
      }
      y += tierH;
    }
    ctx.fillStyle = trunk || dark;
    var tw = Math.max(1, Math.round(size * 0.06));
    ctx.fillRect(cx - tw, baseY, tw * 2, Math.max(2, Math.round(size * 0.12)));
  }

  // Cozy log cabin: warm windows, snowy roof, chimney with smoke.
  function drawCabin(ctx, cx, gy, u) {
    var wallW = 22 * u, wallH = 11 * u;
    var wx = cx - Math.round(wallW / 2);
    var wy = gy - wallH;

    // warm window glow (drawn first so the walls stay crisp on top)
    [[cx - 6 * u, wy + 4.5 * u], [cx + 7 * u, wy + 4.5 * u]].forEach(function (pt) {
      var grd = ctx.createRadialGradient(pt[0], pt[1], 0, pt[0], pt[1], 15 * u);
      grd.addColorStop(0, 'rgba(255,205,110,.55)');
      grd.addColorStop(0.4, 'rgba(255,180,80,.2)');
      grd.addColorStop(1, 'rgba(255,170,70,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], 15 * u, 0, Math.PI * 2);
      ctx.fill();
    });

    // chimney (behind roof)
    var chX = cx + 6 * u, chTop = wy - 15 * u;
    ctx.fillStyle = '#7c4b3a'; ctx.fillRect(chX, chTop, 3 * u, 10 * u);
    ctx.fillStyle = '#5c3529'; ctx.fillRect(chX - Math.round(u * 0.5), chTop, 4 * u, u);
    ctx.fillStyle = '#f2f9ff'; ctx.fillRect(chX - Math.round(u * 0.5), chTop - u, 4 * u, u);
    // smoke puffs drifting right
    ctx.fillStyle = 'rgba(205,222,245,.34)'; ctx.fillRect(chX + u, chTop - 4 * u, 2 * u, 2 * u);
    ctx.fillStyle = 'rgba(205,222,245,.24)'; ctx.fillRect(chX + 2 * u, chTop - 7 * u, 3 * u, 2 * u);
    ctx.fillStyle = 'rgba(205,222,245,.15)'; ctx.fillRect(chX + 4 * u, chTop - 10 * u, 3 * u, 2 * u);

    // log wall
    ctx.fillStyle = '#6e4a33'; ctx.fillRect(wx, wy, wallW, wallH);
    ctx.fillStyle = '#573827';
    for (var ly = wy + 3 * u; ly < gy; ly += 3 * u) ctx.fillRect(wx, ly, wallW, Math.max(1, Math.round(u * 0.6)));
    ctx.fillStyle = 'rgba(25,14,9,.28)'; ctx.fillRect(wx + wallW - 3 * u, wy, 3 * u, wallH);
    ctx.fillStyle = '#4a2e20'; ctx.fillRect(wx, wy, u, wallH); ctx.fillRect(wx + wallW - u, wy, u, wallH);

    // door
    var dW = 4 * u, dH = 8 * u, dx = cx - Math.round(dW / 2);
    ctx.fillStyle = '#2c1a10'; ctx.fillRect(dx - Math.round(u * 0.5), gy - dH - Math.round(u * 0.5), dW + u, dH + Math.round(u * 0.5));
    ctx.fillStyle = '#3d2417'; ctx.fillRect(dx, gy - dH, dW, dH);
    ctx.fillStyle = '#f6c453'; ctx.fillRect(dx + dW - Math.round(1.4 * u), gy - Math.round(dH * 0.5), Math.max(1, Math.round(u * 0.8)), Math.max(1, Math.round(u * 0.8)));

    // glowing windows
    [[cx - 9 * u, wy + 2 * u], [cx + 4 * u, wy + 2 * u]].forEach(function (p) {
      var x0 = p[0], y0 = p[1], ww = 5 * u, wh = 5 * u;
      ctx.fillStyle = '#2c1a10'; ctx.fillRect(x0 - Math.round(u * 0.5), y0 - Math.round(u * 0.5), ww + u, wh + u);
      ctx.fillStyle = '#ffd76a'; ctx.fillRect(x0, y0, ww, wh);
      ctx.fillStyle = '#ffe9a8'; ctx.fillRect(x0, y0, ww, Math.round(wh / 2));
      ctx.fillStyle = '#2c1a10';
      var mw = Math.max(1, Math.round(u * 0.7));
      ctx.fillRect(x0 + Math.round(ww / 2) - Math.round(mw / 2), y0, mw, wh);
      ctx.fillRect(x0, y0 + Math.round(wh / 2) - Math.round(mw / 2), ww, mw);
    });

    // snowy stepped roof
    var rHalf = 14 * u, rH = 8 * u, rTop = wy - rH;
    for (var i = 0; i < rH; i++) {
      var half = Math.max(u, Math.round(((i + 1) / rH) * rHalf));
      ctx.fillStyle = '#f2f9ff'; ctx.fillRect(cx - half, rTop + i, half * 2, 1);
      ctx.fillStyle = '#c7def4'; ctx.fillRect(cx + Math.round(half * 0.5), rTop + i, half - Math.round(half * 0.5), 1);
    }
    ctx.fillStyle = '#16305a'; ctx.fillRect(cx - rHalf, wy - Math.max(1, Math.round(u * 0.6)), rHalf * 2, Math.max(1, Math.round(u * 0.6)));
    // icicles on the eave
    var rnd = mulberry32(7);
    for (var k = 0; k < 9; k++) {
      var ix = cx - rHalf + Math.round(rnd() * rHalf * 2);
      ctx.fillStyle = '#e6f3ff';
      ctx.fillRect(ix, wy, Math.max(1, Math.round(u * 0.5)), u + Math.round(rnd() * u));
    }

    // snow mound at the base + warm spill of light on the snow
    ctx.fillStyle = '#f3faff'; ctx.fillRect(cx - 12 * u, gy - u, 24 * u, u);
    ctx.fillStyle = '#ddeefc'; ctx.fillRect(cx - 15 * u, gy, 30 * u, u + Math.round(u * 0.5));
    ctx.fillStyle = 'rgba(255,199,100,.18)'; ctx.fillRect(cx - 10 * u, gy + u, 20 * u, Math.round(u * 1.6));
  }

  function drawFar() {
    drawMountainLayer('hero-far', [
      { x: 0.06, h: 0.30, halfW: 0.20, pow: 1.35 },
      { x: 0.20, h: 0.38, halfW: 0.18, pow: 1.30 },
      { x: 0.36, h: 0.26, halfW: 0.24, pow: 1.20 },
      { x: 0.52, h: 0.36, halfW: 0.20, pow: 1.35 },
      { x: 0.68, h: 0.27, halfW: 0.20, pow: 1.25 },
      { x: 0.84, h: 0.34, halfW: 0.20, pow: 1.30 },
      { x: 0.98, h: 0.24, halfW: 0.14, pow: 1.20 }
    ], {
      baseY: 0.70, step: 2, base: '#21417a', shade: '#152c56', ridge: '#33598f',
      snow: '#e9f5ff', snowShade: '#b6d6f5', snowAt: 0.16, snowDepth: 0.72
    });
  }

  function drawMid() {
    var L = drawMountainLayer('hero-mid', [
      { x: 0.14, h: 0.30, halfW: 0.22, pow: 1.30 },
      { x: 0.34, h: 0.20, halfW: 0.20, pow: 1.20 },
      { x: 0.58, h: 0.27, halfW: 0.24, pow: 1.25 },
      { x: 0.80, h: 0.32, halfW: 0.22, pow: 1.35 },
      { x: 0.97, h: 0.18, halfW: 0.14, pow: 1.20 }
    ], {
      baseY: 0.80, step: 2, base: '#122a52', shade: '#0c1f40', ridge: '#1d3b6c',
      snow: '#cfe6fb', snowShade: '#8fb8e3', snowAt: 0.13, snowDepth: 0.6
    });
    if (!L) return;
    var ctx = L.ctx, w = L.w, h = L.h;
    var rnd = mulberry32(4242);
    var count = Math.max(7, Math.round(w / 34));
    for (var i = 0; i < count; i++) {
      var x = Math.round((i + 0.2 + rnd() * 0.6) * (w / count));
      var size = Math.round(h * (0.07 + rnd() * 0.05));
      drawPine(ctx, x, Math.round(h * (0.86 + rnd() * 0.03)), size, '#0c1f40', '#a9cdf2', '#0a1630');
    }
  }

  function drawNear() {
    var L = prepLayer('hero-near'); if (!L) return;
    var ctx = L.ctx, w = L.w, h = L.h;
    ctx.clearRect(0, 0, w, h);
    var u = Math.max(1, Math.round(h / 112));

    // stepped snow bank
    var hillY = function (x) {
      return Math.round(h * 0.84 + Math.sin(x / (w * 0.21)) * h * 0.012 + Math.sin(x / (w * 0.065) + 1.7) * h * 0.006);
    };
    for (var x = 0; x < w; x++) {
      var y0 = hillY(x);
      ctx.fillStyle = '#f3faff'; ctx.fillRect(x, y0, 1, u);
      ctx.fillStyle = '#ddeefc'; ctx.fillRect(x, y0 + u, 1, u * 2);
      ctx.fillStyle = '#c3ddf5'; ctx.fillRect(x, y0 + u * 3, 1, h - y0 - u * 3);
      ctx.fillStyle = '#a4c8ea'; ctx.fillRect(x, Math.round(h * 0.955), 1, h);
    }
    // sparkle drifts on the snow
    var rnd = mulberry32(99);
    for (var i = 0; i < 28; i++) {
      var sx = Math.floor(rnd() * w), sy = Math.round(h * (0.87 + rnd() * 0.1));
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillRect(sx, sy, 2 + Math.floor(rnd() * 3), 1);
    }

    // cabin (right of centre)
    var cx = Math.round(w * 0.645);
    drawCabin(ctx, cx, hillY(cx) + u, u);

    // foreground pines (edges) + a couple of mid-ground ones
    var pineH = Math.round(h * 0.62);
    var px;
    px = Math.round(w * 0.045); drawPine(ctx, px, hillY(px) + u * 3, pineH, '#0c1f42', '#e9f5ff', '#2a1c14');
    px = Math.round(w * 0.115); drawPine(ctx, px, hillY(px) + u * 2, Math.round(pineH * 0.66), '#0e2348', '#dcefff', '#2a1c14');
    px = Math.round(w * 0.955); drawPine(ctx, px, hillY(px) + u * 3, Math.round(pineH * 1.05), '#0b1c3d', '#e9f5ff', '#2a1c14');
    px = Math.round(w * 0.885); drawPine(ctx, px, hillY(px) + u * 2, Math.round(pineH * 0.58), '#0e2348', '#dcefff', '#2a1c14');
    px = Math.round(w * 0.5);   drawPine(ctx, px, hillY(px) + u * 2, Math.round(h * 0.16), '#12305c', '#e2f2ff', '#2a1c14');
    px = Math.round(w * 0.77);  drawPine(ctx, px, hillY(px) + u * 2, Math.round(h * 0.2), '#0f2950', '#e2f2ff', '#2a1c14');
  }

  function drawHeroScene() {
    drawStars();
    drawFar();
    drawMid();
    drawNear();
  }

  function initHeroScene() {
    if (!document.getElementById('hero-near')) return;
    drawHeroScene();
    window.addEventListener('resize', debounce(function () { safe(drawHeroScene); }, 160));
  }

  /* --------------------------------------------------------------------------
     HERO PARALLAX — pointer + scroll drive CSS vars consumed by .hero-layer
     -------------------------------------------------------------------------- */
  function initParallax() {
    var hero = document.getElementById('home'); if (!hero) return;
    if (prefersReduced()) return;
    var raf = 0, tx = 0, ty = 0;
    var apply = function () {
      raf = 0;
      hero.style.setProperty('--pmx', tx.toFixed(3));
      hero.style.setProperty('--pmy', ty.toFixed(3));
    };
    var fine = !window.matchMedia || window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (fine) {
      hero.addEventListener('pointermove', function (e) {
        var r = hero.getBoundingClientRect();
        if (!r.width || !r.height) return;
        tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
        ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
        if (!raf) raf = requestAnimationFrame(apply);
      }, { passive: true });
      hero.addEventListener('pointerleave', function () { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(apply); });
    }
    var onScroll = function () {
      var hh = hero.offsetHeight || 1;
      var psy = Math.max(0, Math.min(0.7, window.scrollY / hh));
      hero.style.setProperty('--psy', psy.toFixed(3));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* --------------------------------------------------------------------------
     NAVBAR — blur-on-scroll, mobile menu, scroll-spy active link
     -------------------------------------------------------------------------- */
  function initNav() {
    var nav = $('#navbar'), links = $('#nav-links'), burger = $('#hamburger');
    var onScroll = function () { if (nav) nav.classList.toggle('scrolled', window.scrollY > 16); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    var closeMenu = function () {
      if (!links || !burger) return;
      links.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false');
      burger.setAttribute('aria-label', 'Open menu');
    };
    if (burger && links) {
      burger.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = !links.classList.contains('open');
        links.classList.toggle('open', open);
        burger.setAttribute('aria-expanded', String(open));
        burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      });
      links.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) closeMenu(); });
      document.addEventListener('click', function (e) {
        if (links.classList.contains('open') && !(e.target.closest && (e.target.closest('#nav-links') || e.target.closest('#hamburger')))) closeMenu();
      });
      window.addEventListener('resize', function () { if (window.innerWidth > 1020) closeMenu(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
    }

    var ids = ['home', 'downloads', 'store', 'shop', 'server', 'rules', 'staff', 'vote', 'faq'];
    var navLinks = $$('#nav-links .nav-link');
    var setActive = function (id) {
      navLinks.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + id); });
    };
    if ('IntersectionObserver' in window) {
      var obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) setActive(en.target.id); });
      }, { rootMargin: '-42% 0px -52% 0px', threshold: 0 });
      ids.forEach(function (id) { var s = document.getElementById(id); if (s) obs.observe(s); });
    }
  }

  /* --------------------------------------------------------------------------
     REVEAL ON SCROLL — adds .in-view once per element
     -------------------------------------------------------------------------- */
  function initReveal() {
    var els = $$('.reveal');
    if (!('IntersectionObserver' in window) || prefersReduced()) {
      els.forEach(function (el) { el.classList.add('in-view'); });
      return;
    }
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in-view'); obs.unobserve(en.target); }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -36px 0px' });
    els.forEach(function (el) { obs.observe(el); });
  }

  /* --------------------------------------------------------------------------
     BOOT
     -------------------------------------------------------------------------- */
  function init() {
    safe(applyBindings);
    safe(renderDownloads);
    safe(renderStore);
    safe(renderShop);
    safe(renderFeatures);
    safe(renderServerModes);
    safe(renderRules);
    safe(renderFaq);
    safe(renderStaff);
    safe(renderVote);
    safe(wireCart);
    safe(wireShop);
    safe(wireCopy);
    safe(wireAccordions);
    safe(initNav);
    safe(initCountdown);
    safe(initSnow);
    safe(initCursorFlakes);
    safe(initHeroScene);
    safe(initParallax);
    safe(initStatus);
    safe(initDiscord);
    safe(initReveal);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
