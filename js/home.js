/* Home page: live server status from the public mcstatus.io API. No fake numbers. */
(() => {
  'use strict';

  const STATUS_API = 'https://api.mcstatus.io/v2/status/java/';
  const SITE_CFG = window.PEGASUS_SITE_CONFIG || {};
  const SERVER_IP = SITE_CFG.serverIp || 'play.pegasuspvp.net';
  const POLL_SECONDS = 60;

  const card = document.getElementById('serverStatusCard');
  const body = document.getElementById('serverStatusBody');
  const updated = document.getElementById('serverStatusUpdated');
  const refresh = document.getElementById('serverStatusRefresh');
  if (!card || !body) return;

  let busy = false;
  let timer = 0;
  let lastOk = 0;

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function timeLabel(date) {
    try {
      return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(date);
    } catch (_) {
      return date.toLocaleTimeString();
    }
  }

  function setState(state) {
    card.dataset.state = state;
    card.setAttribute('aria-busy', String(state === 'loading'));
  }

  function renderSkeleton() {
    body.replaceChildren();
    const wrap = el('div', 'px-status-skel');
    wrap.setAttribute('aria-hidden', 'true');
    [['42%', '34px'], ['70%', '13px'], ['100%', '38px'], ['100%', '38px'], ['100%', '38px']].forEach(([w, h]) => {
      const bar = el('div', 'px-skel');
      bar.style.width = w;
      bar.style.height = h;
      wrap.append(bar);
    });
    body.append(wrap);
  }

  function renderRows(rows) {
    const list = el('div', 'px-status-rows');
    rows.forEach(([key, value]) => {
      const row = el('div', 'px-status-row');
      row.append(el('span', '', key), el('strong', '', value));
      list.append(row);
    });
    return list;
  }

  function renderOnline(data) {
    const players = data.players || {};
    const version = data.version || {};
    const onlineCount = Number.isFinite(Number(players.online)) ? Number(players.online) : null;
    const maxCount = Number.isFinite(Number(players.max)) ? Number(players.max) : null;
    const versionName = version.name_clean || version.name_raw || '—';

    body.replaceChildren();
    const main = el('div', 'px-status-main');
    main.append(el('span', 'px-status-players', onlineCount === null ? 'Online' : String(onlineCount)));
    if (onlineCount !== null) {
      main.append(el('span', 'px-status-max', maxCount === null ? 'players online' : '/ ' + maxCount + ' players online'));
    }
    body.append(main);
    body.append(el('p', 'px-status-label', 'The server is online and accepting connections right now.'));
    body.append(renderRows([
      ['Address', SERVER_IP],
      ['Version', versionName],
      ['Reported by', 'mcstatus.io public API']
    ]));
  }

  function renderOffline(data) {
    body.replaceChildren();
    const main = el('div', 'px-status-main');
    main.append(el('span', 'px-status-players', 'Offline'));
    body.append(main);
    body.append(el('p', 'px-status-label', data && data.online === false
      ? 'The public status API reports that ' + SERVER_IP + ' is offline at this moment.'
      : 'The public status API did not return an online server for ' + SERVER_IP + ' at this moment.'));
    body.append(renderRows([
      ['Address', SERVER_IP],
      ['Status', 'Offline'],
      ['Reported by', 'mcstatus.io public API']
    ]));
    body.append(el('p', 'px-plan-note', 'Follow the Discord for planned openings and maintenance windows.'));
  }

  function renderError() {
    body.replaceChildren();
    const box = el('div', 'px-error');
    box.setAttribute('role', 'alert');
    const icon = el('span', 'px-error-icon', '!');
    icon.setAttribute('aria-hidden', 'true');
    box.append(icon);
    box.append(el('strong', '', 'Server status is unavailable right now'));
    box.append(el('p', '', 'The public status service (mcstatus.io) could not be reached from your browser. This does not mean the server is offline — try Refresh in a moment.'));
    body.append(box);
  }

  async function load(manual) {
    if (busy) return;
    busy = true;
    if (refresh) refresh.disabled = true;
    if (manual || !lastOk) {
      setState('loading');
      renderSkeleton();
      if (updated) updated.textContent = 'Checking ' + SERVER_IP + '…';
    }
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch(STATUS_API + encodeURIComponent(SERVER_IP), {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      if (!data || typeof data.online !== 'boolean') throw new Error('Unexpected status response');
      if (data.online) {
        setState('online');
        renderOnline(data);
      } else {
        setState('offline');
        renderOffline(data);
      }
      lastOk = Date.now();
      if (updated) updated.textContent = 'Updated ' + timeLabel(new Date()) + ' · refreshes every ' + POLL_SECONDS + 's';
    } catch (_) {
      if (lastOk) {
        if (updated) updated.textContent = 'Last good update ' + timeLabel(new Date(lastOk)) + ' · retrying every ' + POLL_SECONDS + 's';
      } else {
        setState('error');
        renderError();
        if (updated) updated.textContent = 'Status check failed at ' + timeLabel(new Date());
      }
    } finally {
      window.clearTimeout(timeout);
      busy = false;
      if (refresh) refresh.disabled = false;
    }
  }

  refresh?.addEventListener('click', () => load(true));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) load(false);
  });
  load(true);
  timer = window.setInterval(() => { if (!document.hidden) load(false); }, POLL_SECONDS * 1000);
  window.addEventListener('pagehide', () => window.clearInterval(timer));
})();
