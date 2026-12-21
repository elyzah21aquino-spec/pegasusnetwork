/* Punishment Center: real LiteBans data through window.PEGASUS_PUNISHMENTS (js/punishments-static.js). */
(() => {
  'use strict';

  const API = window.PEGASUS_PUNISHMENTS || null;
  const PAGE_SIZE = 10;
  const REFRESH_MS = 5000;
  const TYPES = {
    bans: { label: 'Bans', one: 'Ban', cls: 'px-type-ban', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m5.7 5.7 12.6 12.6"/></svg>' },
    mutes: { label: 'Mutes', one: 'Mute', cls: 'px-type-mute', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3.5" width="6" height="10.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"/></svg>' },
    warnings: { label: 'Warnings', one: 'Warning', cls: 'px-type-warn', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5 2.8 19.5h18.4L12 3.5Z"/><path d="M12 9.5v4.5M12 16.7h.01"/></svg>' },
    kicks: { label: 'Kicks', one: 'Kick', cls: 'px-type-kick', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4.5"/><path d="m16 16.5 4.5-4.5L16 7.5M20.5 12H9"/></svg>' }
  };
  const STATUS_CLASS = { active: 'px-st-active', permanent: 'px-st-permanent', expired: 'px-st-expired', removed: 'px-st-removed', recorded: 'px-st-recorded' };
  const QUERY_RE = /^(#?\d{1,10}|[A-Za-z0-9_]{1,16}|[0-9a-fA-F]{8}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{12})$/;
  const NAME_RE = /^[A-Za-z0-9_]{1,16}$/;

  const $ = id => document.getElementById(id);
  const statsEl = $('punStats');
  const tabsEl = $('punTabs');
  const form = $('punForm');
  const input = $('punQuery');
  const statusFilter = $('punStatusFilter');
  const clearBtn = $('punClear');
  const statusEl = $('punStatus');
  const liveEl = $('punLive');
  const listEl = $('punList');
  const pager = $('punPager');
  const prevBtn = $('punPrev');
  const nextBtn = $('punNext');
  const pageLabel = $('punPageLabel');
  if (!statsEl || !tabsEl || !form || !input || !listEl) return;

  const state = {
    type: 'bans',
    query: '',
    status: '',
    rows: [],
    counts: null,
    generatedAt: null,
    page: 1,
    seq: 0,
    controller: null,
    hasData: false,
    loading: false
  };

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function cleanText(value) {
    return String(value == null ? '' : value).replace(/[\u00a7&][0-9a-fk-or]/gi, '').trim();
  }

  function niceDate(value) {
    const d = new Date(value);
    if (!value || Number.isNaN(d.getTime())) return '—';
    try {
      return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(d);
    } catch (_) {
      return d.toLocaleString();
    }
  }

  function toast(message) {
    const node = $('toast');
    if (!node) return;
    node.textContent = message;
    node.classList.add('show');
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => node.classList.remove('show'), 2200);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) { /* fall through */ }
    try {
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      const ok = document.execCommand('copy');
      helper.remove();
      return ok;
    } catch (_) { return false; }
  }

  /* ---------- Stats ---------- */
  function statCard(label, value, tone) {
    const card = el('div', 'px-panel px-stat-card' + (tone ? ' is-' + tone : ''));
    card.append(el('div', 'px-stat-value', value == null ? '—' : String(value)));
    card.append(el('div', 'px-stat-label', label));
    return card;
  }

  async function loadStats() {
    if (!API || typeof API.stats !== 'function') return;
    try {
      const s = await API.stats();
      if (!s || s.ok === false) return;
      const totals = s.totals || {};
      const active = s.active || {};
      const expired = s.expired || {};
      statsEl.replaceChildren(
        statCard('Total punishments', totals.all != null ? totals.all : '—', ''),
        statCard('Active bans', active.bans != null ? active.bans : '—', 'crimson'),
        statCard('Active mutes', active.mutes != null ? active.mutes : '—', ''),
        statCard('Warnings', totals.warnings != null ? totals.warnings : '—', 'ice'),
        statCard('Kicks', totals.kicks != null ? totals.kicks : '—', ''),
        statCard('Expired / removed', expired.total != null ? expired.total : '—', 'green')
      );
      if (s.generated_at) state.generatedAt = s.generated_at;
      renderStatusLine();
    } catch (error) {
      statsEl.replaceChildren();
      const box = el('div', 'px-error');
      box.style.gridColumn = '1 / -1';
      box.setAttribute('role', 'alert');
      box.append(el('strong', '', 'Punishment statistics are unavailable'));
      box.append(el('p', '', error && error.message ? cleanText(error.message) : 'Could not load punishment data. Check your connection and try again.'));
      const retry = el('button', 'px-btn px-btn-ghost px-btn-sm', 'Try again');
      retry.type = 'button';
      retry.dataset.retry = '';
      retry.addEventListener('click', () => { loadStats(); runSearch(false); });
      box.append(retry);
      statsEl.append(box);
      renderStatusLine(error && error.message ? cleanText(error.message) : 'Punishment data could not be loaded.');
    }
  }

  function updateTabCounts() {
    if (!state.counts) return;
    Object.keys(TYPES).forEach(key => {
      const badge = tabsEl.querySelector('[data-count="' + key + '"]');
      if (badge && state.counts[key] != null) badge.textContent = String(state.counts[key]);
    });
  }

  /* ---------- Status line ---------- */
  function renderStatusLine(override) {
    if (!statusEl) return;
    if (override) { statusEl.textContent = override; return; }
    if (!state.hasData) return;
    const t = TYPES[state.type];
    const parts = [];
    const filtered = filteredRows();
    if (state.query) {
      parts.push(filtered.length + ' ' + (filtered.length === 1 ? t.one.toLowerCase() : t.label.toLowerCase()) + ' matching “' + state.query + '”');
    } else {
      parts.push(state.rows.length + ' most recent ' + t.label.toLowerCase());
    }
    if (state.status) parts.push(state.status === 'active' ? 'active / permanent only' : 'expired / removed only');
    if (state.generatedAt) parts.push('data updated ' + niceDate(state.generatedAt));
    statusEl.textContent = parts.join(' · ');
  }

  /* ---------- Rendering ---------- */
  function filteredRows() {
    const q = state.query;
    return state.rows.filter(r => {
      if (q) {
        let m;
        if ((m = q.match(/^#?(\d{1,10})$/))) {
          if (Number(r.id) !== Number(m[1])) return false;
        } else if (/^[0-9a-fA-F]{8}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{12}$/.test(q)) {
          if (String(r.uuid || '').replace(/-/g, '').toLowerCase() !== q.replace(/-/g, '').toLowerCase()) return false;
        } else if (String(r.player_name || '').toLowerCase() !== q.toLowerCase()) {
          return false;
        }
      }
      const st = String(r.status || '');
      if (state.status === 'active' && !(st === 'active' || st === 'permanent')) return false;
      if (state.status === 'expired' && !(st === 'expired' || st === 'removed')) return false;
      return true;
    });
  }

  function statusInfo(r) {
    const s = String(r.status || '').toLowerCase();
    let label;
    if (s === 'active') label = r.type === 'warnings' ? 'Warned' : 'Active';
    else if (s === 'permanent') label = 'Permanent';
    else if (s === 'expired') label = 'Expired';
    else if (s === 'removed') label = 'Removed';
    else if (s === 'recorded') label = 'Kicked';
    else label = cleanText(r.status_label) || 'Recorded';
    return { cls: STATUS_CLASS[s] || 'px-st-recorded', label };
  }

  function iconSvg(kind) {
    const attrs = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
    if (kind === 'staff') return '<svg ' + attrs + '><circle cx="12" cy="8" r="3.4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>';
    if (kind === 'clock') return '<svg ' + attrs + '><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
    if (kind === 'server') return '<svg ' + attrs + '><rect x="3.5" y="4.5" width="17" height="6.5" rx="2"/><rect x="3.5" y="13" width="17" height="6.5" rx="2"/><path d="M7 7.8h.01M7 16.2h.01"/></svg>';
    return '<svg ' + attrs + '><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15h-.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/></svg>';
  }

  function buildCard(r) {
    const type = TYPES[r.type] || TYPES.bans;
    const card = el('article', 'px-pun-card');
    card.dataset.type = r.type || 'bans';

    const badge = el('span', 'px-pun-type ' + type.cls);
    const icon = el('span');
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = type.icon;
    badge.append(icon, document.createTextNode(type.one));

    const main = el('div', 'px-pun-main');
    const top = el('div', 'px-pun-top');
    const player = el('span', 'px-pun-player');
    const rawName = String(r.player_name || 'Unknown');
    if (NAME_RE.test(rawName) && r.type !== 'kicks') {
      const img = el('img', 'px-pun-avatar');
      img.src = 'https://mc-heads.net/avatar/' + encodeURIComponent(rawName) + '/40';
      img.alt = '';
      img.width = 28;
      img.height = 28;
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => img.remove());
      player.append(img);
    }
    player.append(el('strong', '', rawName));
    top.append(player);
    if (r.id != null) top.append(el('span', 'px-pun-id', '#' + r.id));

    const uuid = cleanText(r.uuid);
    if (uuid) {
      const uuidBtn = el('button', 'px-pun-uuid');
      uuidBtn.type = 'button';
      uuidBtn.title = 'Copy UUID';
      uuidBtn.setAttribute('aria-label', 'Copy UUID ' + uuid);
      const uIcon = el('span');
      uIcon.setAttribute('aria-hidden', 'true');
      uIcon.innerHTML = iconSvg('copy');
      uuidBtn.append(uIcon, el('span', '', uuid));
      uuidBtn.addEventListener('click', async () => {
        const ok = await copyText(uuid);
        toast(ok ? 'UUID copied: ' + uuid : 'UUID: ' + uuid);
      });
      top.append(uuidBtn);
    }
    main.append(top);

    const reasonText = cleanText(r.reason) || 'No reason provided';
    const reason = el('p', 'px-pun-reason', reasonText);
    main.append(reason);
    if (reasonText.length > 150) {
      const more = el('button', 'px-mini-btn', 'Show full reason');
      more.type = 'button';
      more.style.alignSelf = 'start';
      more.addEventListener('click', () => {
        const open = card.classList.toggle('is-expanded');
        more.textContent = open ? 'Show less' : 'Show full reason';
      });
      main.append(more);
    }

    const foot = el('div', 'px-pun-foot');
    const addFoot = (kind, label, value) => {
      const span = el('span');
      const ic = el('span');
      ic.setAttribute('aria-hidden', 'true');
      ic.innerHTML = iconSvg(kind);
      span.append(ic, document.createTextNode(label + ' '), el('b', '', value));
      foot.append(span);
    };
    addFoot('staff', 'Staff', cleanText(r.staff_name) || 'Console');
    addFoot('clock', 'Issued', niceDate(r.issued_at));
    const server = cleanText(r.server);
    addFoot('server', 'Scope', !server || server === '*' ? 'Global' : server);
    if (r.ip_punishment) foot.append(el('span', 'px-pun-flag', 'IP punishment'));
    main.append(foot);

    const side = el('div', 'px-pun-side');
    const info = statusInfo(r);
    side.append(el('span', 'px-pun-status ' + info.cls, info.label));
    const expLabel = cleanText(r.expires_at_label);
    let expText = '';
    if (r.expires_at && !expLabel) expText = 'Expires ' + niceDate(r.expires_at);
    else if (expLabel && expLabel !== '—') expText = expLabel;
    if (expText) {
      const exp = el('div', 'px-pun-expiry');
      if (/^Expires /.test(expText) || expText.startsWith('Expires')) {
        exp.textContent = expText;
      } else {
        exp.append(el('b', '', expText));
      }
      side.append(exp);
    }

    const rawStatus = String(r.status || '').toLowerCase();
    if ((r.type === 'bans' || r.type === 'mutes') && (rawStatus === 'active' || rawStatus === 'permanent') && NAME_RE.test(rawName)) {
      const appeal = el('a', 'px-pun-appeal', 'Appeal this ' + (r.type === 'bans' ? 'ban' : 'mute') + ' →');
      appeal.href = '/support/appeal?player=' + encodeURIComponent(rawName) + '&type=' + (r.type === 'bans' ? 'ban' : 'mute');
      side.append(appeal);
    }

    card.append(badge, main, side);
    return card;
  }

  function emptyState(title, text, withRetry) {
    const box = el('div', 'px-empty');
    const icon = el('span', 'px-empty-icon', '∅');
    icon.setAttribute('aria-hidden', 'true');
    box.append(icon, el('strong', '', title), el('p', '', text));
    if (withRetry) {
      const btn = el('button', 'px-btn px-btn-ghost px-btn-sm', 'Try again');
      btn.type = 'button';
      btn.addEventListener('click', () => { loadStats(); runSearch(false); });
      box.append(btn);
    }
    return box;
  }

  function errorState(message) {
    const box = el('div', 'px-error');
    box.setAttribute('role', 'alert');
    const icon = el('span', 'px-error-icon', '!');
    icon.setAttribute('aria-hidden', 'true');
    box.append(icon, el('strong', '', 'Punishment records could not be loaded'), el('p', '', message));
    const retry = el('button', 'px-btn px-btn-ghost px-btn-sm', 'Try again');
    retry.type = 'button';
    retry.dataset.retry = '';
    retry.addEventListener('click', () => { loadStats(); runSearch(false); });
    box.append(retry);
    return box;
  }

  function skeletonCards(n) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < n; i++) {
      const card = el('div', 'px-skel-card');
      card.setAttribute('aria-hidden', 'true');
      card.append(el('div', 'px-skel'), el('div', 'px-skel'), el('div', 'px-skel'), el('div', 'px-skel'));
      frag.append(card);
    }
    return frag;
  }

  function renderList() {
    const rows = filteredRows();
    const t = TYPES[state.type];
    const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    if (state.page < 1) state.page = 1;

    if (!rows.length) {
      pager.hidden = true;
      let title = 'No ' + t.label.toLowerCase() + ' found';
      let text = 'There are no ' + t.label.toLowerCase() + ' in the published LiteBans export for this view yet.';
      if (state.query) {
        title = 'No matching ' + t.label.toLowerCase();
        text = 'Nothing in the latest published records matches “' + state.query + '” as a ' + t.one.toLowerCase() + (state.status ? (state.status === 'active' ? ' with an active or permanent status' : ' with an expired or removed status') : '') + '. Try another type, clear the filter, or check the spelling.';
      } else if (state.status) {
        text = 'There are no ' + t.label.toLowerCase() + ' with this status in the latest published records. Choose “All statuses” to see everything.';
      }
      listEl.replaceChildren(emptyState(title, text, false));
      return;
    }

    const start = (state.page - 1) * PAGE_SIZE;
    const slice = rows.slice(start, start + PAGE_SIZE);
    const frag = document.createDocumentFragment();
    slice.forEach(r => frag.append(buildCard(r)));
    listEl.replaceChildren(frag);

    pager.hidden = totalPages <= 1;
    if (totalPages > 1) {
      pageLabel.textContent = 'Page ' + state.page + ' of ' + totalPages + ' · ' + rows.length + ' records';
      prevBtn.disabled = state.page <= 1;
      nextBtn.disabled = state.page >= totalPages;
    }
  }

  /* ---------- Search / refresh ---------- */
  async function runSearch(silent) {
    if (!API || typeof API.lookup !== 'function') {
      listEl.replaceChildren(errorState('The punishment lookup script did not load. Reload the page and try again.'));
      renderStatusLine('Punishment lookup is unavailable.');
      return;
    }
    const raw = input.value.trim();
    if (raw && !QUERY_RE.test(raw)) {
      state.query = raw;
      state.rows = [];
      state.hasData = false;
      pager.hidden = true;
      listEl.replaceChildren(emptyState(
        'Check the search',
        'Enter a Minecraft username (up to 16 letters, numbers or underscores), a UUID, or a punishment ID like #1234.'
      ));
      renderStatusLine('Invalid search — enter a username, UUID or #ID.');
      return;
    }
    state.query = raw;
    const seq = ++state.seq;
    if (state.controller) state.controller.abort();
    const controller = new AbortController();
    state.controller = controller;

    if (!silent) {
      state.loading = true;
      listEl.replaceChildren(skeletonCards(4));
      pager.hidden = true;
      renderStatusLine('Loading ' + TYPES[state.type].label.toLowerCase() + '…');
    }

    try {
      const result = await API.lookup({ type: state.type, username: state.query, status: state.status, signal: controller.signal });
      if (seq !== state.seq) return;
      if (!result || result.ok === false) throw new Error('The punishment lookup returned an invalid response.');
      state.rows = Array.isArray(result.punishments) ? result.punishments : [];
      state.counts = result.counts || state.counts;
      state.generatedAt = result.generated_at || state.generatedAt;
      state.hasData = true;
      state.loading = false;
      if (!silent) state.page = 1;
      updateTabCounts();
      renderList();
      renderStatusLine();
    } catch (error) {
      if (error && error.name === 'AbortError') return;
      if (seq !== state.seq) return;
      state.loading = false;
      const message = error && error.message ? cleanText(error.message) : 'Could not load punishment data. Check your connection and try again.';
      if (silent && state.hasData) {
        renderStatusLine('Auto-refresh failed — showing the last loaded records. ' + message);
      } else {
        state.hasData = false;
        pager.hidden = true;
        listEl.replaceChildren(errorState(message));
        renderStatusLine('Punishment records could not be loaded.');
      }
    }
  }

  /* ---------- Events ---------- */
  tabsEl.addEventListener('click', event => {
    const tab = event.target.closest('.px-pun-tab');
    if (!tab) return;
    const type = tab.dataset.type;
    if (!type || !TYPES[type] || type === state.type) return;
    state.type = type;
    state.page = 1;
    tabsEl.querySelectorAll('.px-pun-tab').forEach(btn => btn.setAttribute('aria-selected', String(btn === tab)));
    runSearch(false);
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    state.page = 1;
    runSearch(false);
  });

  statusFilter?.addEventListener('change', () => {
    state.status = statusFilter.value;
    state.page = 1;
    runSearch(false);
  });

  clearBtn?.addEventListener('click', () => {
    input.value = '';
    if (statusFilter) statusFilter.value = '';
    state.status = '';
    state.page = 1;
    runSearch(false);
    input.focus();
  });

  prevBtn?.addEventListener('click', () => {
    if (state.page > 1) { state.page -= 1; renderList(); renderStatusLine(); listEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  });
  nextBtn?.addEventListener('click', () => {
    const totalPages = Math.max(1, Math.ceil(filteredRows().length / PAGE_SIZE));
    if (state.page < totalPages) { state.page += 1; renderList(); renderStatusLine(); listEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  });

  document.addEventListener('visibilitychange', () => {
    if (liveEl) liveEl.classList.toggle('is-paused', document.hidden);
  });

  loadStats();
  try {
    const prefill = new URLSearchParams(location.search).get('player');
    if (prefill && NAME_RE.test(prefill.trim())) input.value = prefill.trim();
  } catch (_) { /* ignore malformed query strings */ }
  runSearch(false);
  window.setInterval(() => {
    if (document.hidden) return;
    loadStats();
    runSearch(true);
  }, REFRESH_MS);
})();
