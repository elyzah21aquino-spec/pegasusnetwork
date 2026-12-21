/* Leaderboards: real rankings computed from the published LiteBans export (data/punishments.json). */
(() => {
  'use strict';

  const PAGE_SIZE = 15;
  const NAME_RE = /^[A-Za-z0-9_]{1,16}$/;
  const BOARDS = {
    punished: { label: 'Most Punished Players', noun: 'player', unit: 'records' },
    staff: { label: 'Most Active Staff', noun: 'staff member', unit: 'actions' }
  };

  const $ = id => document.getElementById(id);
  const tabsEl = $('lbTabs');
  const searchEl = $('lbSearch');
  const podiumEl = $('lbPodium');
  const statusEl = $('lbStatus');
  const tableEl = $('lbTable');
  const emptyEl = $('lbEmpty');
  const pager = $('lbPager');
  const prevBtn = $('lbPrev');
  const nextBtn = $('lbNext');
  const pageLabel = $('lbPageLabel');
  const noteEl = $('lbNote');
  if (!tabsEl || !podiumEl || !tableEl) return;

  const TITLES = {
    punished: 'Most Punished Players — Hall of Fame — PEGASUSNETWORK | Minecraft PvP',
    staff: 'Most Active Staff — Hall of Fame — PEGASUSNETWORK | Minecraft PvP'
  };
  const initialBoard = document.body.dataset.board;
  const state = {
    board: (initialBoard && BOARDS[initialBoard]) ? initialBoard : 'punished',
    search: '',
    page: 1,
    loading: true,
    error: '',
    generatedAt: '',
    totals: null,
    boards: { punished: [], staff: [] }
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
    if (!value || Number.isNaN(d.getTime())) return '';
    try {
      return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(d);
    } catch (_) {
      return d.toLocaleString();
    }
  }

  /* ---------- Data ---------- */
  function countRows(records, nameKey, uuidKey) {
    const map = new Map();
    ['bans', 'mutes', 'warnings', 'kicks'].forEach(type => {
      const rows = Array.isArray(records && records[type]) ? records[type] : [];
      rows.forEach(r => {
        const raw = cleanText(r && r[nameKey]) && String(r[nameKey]).trim();
        if (!raw) return;
        const key = raw.toLowerCase();
        let entry = map.get(key);
        if (!entry) {
          entry = { name: raw, uuid: '', bans: 0, mutes: 0, warnings: 0, kicks: 0, total: 0 };
          map.set(key, entry);
        }
        entry[type] += 1;
        entry.total += 1;
        if (uuidKey && !entry.uuid) {
          const u = cleanText(r[uuidKey]);
          if (u && /^[0-9a-fA-F-]{32,36}$/.test(u) && !/^0{8}-?0{4}-?0{4}-?0{4}-?0{12}$/.test(u)) entry.uuid = u;
        }
        if (!entry.name && raw) entry.name = raw;
      });
    });
    return [...map.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  }

  async function load() {
    state.loading = true;
    state.error = '';
    render();
    let data;
    try {
      const res = await fetch('/data/punishments.json?t=' + Math.floor(Date.now() / 60000), { cache: 'no-store' });
      if (!res.ok) throw new Error('Leaderboard data has not been published yet.');
      data = await res.json();
      if (!data || typeof data !== 'object' || !data.records) throw new Error('The published data file is invalid.');
    } catch (error) {
      state.loading = false;
      state.error = (error && error.message) ? error.message : 'Could not load the published punishment data.';
      render();
      return;
    }
    state.generatedAt = data.generated_at || '';
    state.totals = data.counts || null;
    state.boards.punished = countRows(data.records, 'player_name', 'uuid');
    state.boards.staff = countRows(data.records, 'staff_name', null);
    state.loading = false;
    state.page = 1;
    render();
  }

  /* ---------- Render helpers ---------- */
  function avatarFor(name, rounded) {
    const wrap = el('span', rounded ? 'px-lb-avatar' : 'px-podium-avatar');
    const clean = String(name || '').trim();
    if (clean && clean.toLowerCase() !== 'console' && NAME_RE.test(clean)) {
      const img = document.createElement('img');
      img.src = 'https://mc-heads.net/avatar/' + encodeURIComponent(clean) + '/64';
      img.alt = '';
      img.width = 64;
      img.height = 64;
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => {
        img.remove();
        wrap.textContent = (clean.charAt(0) || '?').toUpperCase();
      });
      wrap.append(img);
    } else {
      wrap.textContent = clean.toLowerCase() === 'console' ? '>_' : (clean.charAt(0) || '?').toUpperCase();
    }
    return wrap;
  }

  function breakdownText(entry) {
    return 'Bans ' + entry.bans + ' · Mutes ' + entry.mutes + ' · Warnings ' + entry.warnings + ' · Kicks ' + entry.kicks;
  }

  function breakdownNode(entry) {
    const wrap = el('span', 'px-lb-breakdown');
    [['Bans', entry.bans], ['Mutes', entry.mutes], ['Warnings', entry.warnings], ['Kicks', entry.kicks]].forEach(([label, value]) => {
      const span = el('span');
      span.append(document.createTextNode(label + ' '), el('b', '', String(value)));
      wrap.append(span);
    });
    return wrap;
  }

  function currentList() {
    const board = BOARDS[state.board];
    const all = state.boards[state.board] || [];
    const q = state.search.trim().toLowerCase();
    const filtered = q ? all.filter(entry => entry.name.toLowerCase().includes(q)) : all;
    return { board, all, filtered };
  }

  function renderPodium(filtered) {
    podiumEl.replaceChildren();
    if (state.loading || state.error || !filtered.length) {
      podiumEl.hidden = true;
      return;
    }
    podiumEl.hidden = false;
    filtered.slice(0, 3).forEach((entry, index) => {
      const rank = index + 1;
      const card = el('div', 'px-panel px-podium-card is-' + rank);
      card.append(el('span', 'px-podium-medal', String(rank)));
      card.append(avatarFor(entry.name, false));
      card.append(el('span', 'px-podium-name', entry.name));
      card.append(el('span', 'px-podium-sub', breakdownText(entry)));
      const value = el('span', 'px-podium-value');
      value.append(document.createTextNode(String(entry.total)));
      value.append(el('small', '', BOARDS[state.board].unit));
      card.append(value);
      podiumEl.append(card);
    });
  }

  function renderTable(filtered, all) {
    tableEl.replaceChildren();
    if (state.loading) {
      for (let i = 0; i < 6; i++) {
        const row = el('div', 'px-lb-row');
        row.setAttribute('aria-hidden', 'true');
        row.append(el('div', 'px-skel'), el('div', 'px-skel'), el('div', 'px-skel'), el('div', 'px-skel'));
        tableEl.append(row);
      }
      return;
    }
    if (state.error || !filtered.length) return;

    const top = filtered[0] ? filtered[0].total : 1;
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page - 1) * PAGE_SIZE;
    const slice = filtered.slice(start, start + PAGE_SIZE);

    const head = el('div', 'px-lb-head');
    head.setAttribute('aria-hidden', 'true');
    head.append(el('span', '', '#'), el('span', '', 'Name'), el('span', '', 'Activity breakdown'), el('span', '', 'Total'));
    tableEl.append(head);

    slice.forEach((entry, index) => {
      const rank = start + index + 1;
      const row = el('div', 'px-lb-row');
      row.dataset.rank = String(rank);
      row.append(el('span', 'px-lb-rank', String(rank)));

      const player = el('div', 'px-lb-player');
      player.append(avatarFor(entry.name, true));
      const nameWrap = el('div');
      nameWrap.style.minWidth = '0';
      nameWrap.append(el('span', 'px-lb-name', entry.name));
      player.append(nameWrap);
      row.append(player);

      const barWrap = el('div', 'px-lb-barwrap');
      const bar = el('div', 'px-lb-bar');
      const fill = el('i');
      fill.style.width = Math.max(4, Math.round((entry.total / top) * 100)) + '%';
      bar.append(fill);
      barWrap.append(bar);
      barWrap.append(breakdownNode(entry));
      row.append(barWrap);

      const score = el('div', 'px-lb-score');
      score.append(document.createTextNode(String(entry.total)));
      score.append(el('small', '', BOARDS[state.board].unit));
      row.append(score);

      row.setAttribute('aria-label', 'Rank ' + rank + ': ' + entry.name + ', ' + entry.total + ' ' + BOARDS[state.board].unit + ' (' + breakdownText(entry) + ')');
      tableEl.append(row);
    });

    pager.hidden = totalPages <= 1;
    if (totalPages > 1) {
      pageLabel.textContent = 'Page ' + state.page + ' of ' + totalPages + ' · ' + filtered.length + ' ranked';
      prevBtn.disabled = state.page <= 1;
      nextBtn.disabled = state.page >= totalPages;
    }
  }

  function renderEmpty(filtered, all) {
    emptyEl.replaceChildren();
    if (state.loading || state.error || filtered.length) return;
    const box = el('div', 'px-empty');
    const icon = el('span', 'px-empty-icon', '∅');
    icon.setAttribute('aria-hidden', 'true');
    box.append(icon);
    if (state.search.trim() && all.length) {
      box.append(el('strong', '', 'No match for “' + state.search.trim() + '”'));
      box.append(el('p', '', 'No ' + BOARDS[state.board].noun + ' on this board matches that search. Try a different spelling or clear the search.'));
    } else {
      box.append(el('strong', '', 'No records to rank yet'));
      box.append(el('p', '', 'The published LiteBans export does not contain any records for this board yet. Rankings will appear automatically as soon as the server publishes records.'));
    }
    emptyEl.append(box);
  }

  function renderError() {
    const box = el('div', 'px-error');
    box.setAttribute('role', 'alert');
    const icon = el('span', 'px-error-icon', '!');
    icon.setAttribute('aria-hidden', 'true');
    box.append(icon, el('strong', '', 'Leaderboard data could not be loaded'), el('p', '', state.error));
    const retry = el('button', 'px-btn px-btn-ghost px-btn-sm', 'Try again');
    retry.type = 'button';
    retry.addEventListener('click', load);
    box.append(retry);
    emptyEl.append(box);
  }

  function renderNote() {
    if (!noteEl) return;
    const parts = [];
    parts.push('Source: the LiteBans punishment export published by the server (data/punishments.json).');
    if (state.generatedAt) parts.push('Export generated ' + niceDate(state.generatedAt) + '.');
    if (state.totals) {
      const c = state.totals;
      parts.push('Included in this export: ' + (c.bans || 0) + ' bans, ' + (c.mutes || 0) + ' mutes, ' + (c.warnings || 0) + ' warnings, ' + (c.kicks || 0) + ' kicks.');
    }
    parts.push('PvP match statistics are not shown because no game-stats source is connected to this website yet.');
    noteEl.textContent = parts.join(' ');
  }

  function render() {
    tabsEl.querySelectorAll('.px-lb-tab').forEach(tab => tab.setAttribute('aria-selected', String(tab.dataset.board === state.board)));
    const { filtered, all } = currentList();
    emptyEl.replaceChildren();

    if (state.error) {
      podiumEl.replaceChildren();
      podiumEl.hidden = true;
      tableEl.replaceChildren();
      pager.hidden = true;
    } else {
      renderPodium(filtered);
      renderTable(filtered, all);
      renderEmpty(filtered, all);
    }

    if (statusEl) {
      if (state.loading) statusEl.textContent = 'Loading rankings…';
      else if (state.error) statusEl.textContent = 'Rankings are unavailable right now.';
      else if (!all.length) statusEl.textContent = 'No published records yet.';
      else if (state.search.trim()) statusEl.textContent = filtered.length + ' of ' + all.length + ' ranked ' + (all.length === 1 ? BOARDS[state.board].noun : BOARDS[state.board].noun + 's') + ' match “' + state.search.trim() + '”';
      else statusEl.textContent = all.length + ' ranked ' + (all.length === 1 ? BOARDS[state.board].noun : BOARDS[state.board].noun + 's') + ' · counted from real LiteBans records';
    }
    if (state.error) renderError();
    renderNote();
  }

  tabsEl.addEventListener('click', event => {
    const tab = event.target.closest('.px-lb-tab');
    if (!tab || !tab.dataset.board || !BOARDS[tab.dataset.board] || tab.dataset.board === state.board) return;
    state.board = tab.dataset.board;
    state.page = 1;
    if (TITLES[state.board]) document.title = TITLES[state.board];
    try { history.replaceState(null, '', '/leaderboards/' + state.board); } catch (_) { /* keep current address */ }
    render();
  });

  searchEl?.addEventListener('input', () => {
    state.search = searchEl.value;
    state.page = 1;
    render();
  });

  prevBtn?.addEventListener('click', () => {
    if (state.page > 1) { state.page -= 1; render(); }
  });
  nextBtn?.addEventListener('click', () => {
    const totalPages = Math.max(1, Math.ceil(currentList().filtered.length / PAGE_SIZE));
    if (state.page < totalPages) { state.page += 1; render(); }
  });

  load();
})();
