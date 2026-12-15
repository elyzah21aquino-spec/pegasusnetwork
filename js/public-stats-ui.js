/* Optional public stats UI adapter. Only records returned by
   window.PEGASUS_PUBLIC_STATS are rendered; this file never invents data. */
(() => {
  'use strict';

  const service = () => window.PEGASUS_PUBLIC_STATS || null;
  const el = id => document.getElementById(id);
  const node = (tag, cls, value) => {
    const item = document.createElement(tag);
    if (cls) item.className = cls;
    if (value !== undefined && value !== null) item.textContent = String(value);
    return item;
  };
  const validUsername = value => /^[A-Za-z0-9_]{1,16}$/.test(String(value || ''));
  const safeText = (value, fallback = '—', max = 120) => {
    if (typeof value === 'string') return value.trim().slice(0, max) || fallback;
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    return fallback;
  };
  const safeDate = (value, prefix = '') => {
    if (!value) return `${prefix}${prefix ? ' ' : ''}Date unavailable`;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? `${prefix}${prefix ? ' ' : ''}Date unavailable` : `${prefix}${prefix ? ' ' : ''}${date.toLocaleDateString()}`;
  };
  const safeImageUrl = value => {
    if (typeof value !== 'string') return null;
    try {
      const url = new URL(value, location.href);
      return url.protocol === 'https:' ? url.href : null;
    } catch (_) { return null; }
  };

  const leaderboardForm = el('leaderboardSearchForm');
  if (leaderboardForm) {
    const search = el('leaderboardSearch');
    const rows = el('leaderboardRows');
    const status = el('leaderboardStatus');
    const total = el('leaderboardTotal');
    const title = el('leaderboardMetricTitle');
    const pagination = el('leaderboardPagination');
    const previous = el('leaderboardPrevious');
    const next = el('leaderboardNext');
    const pageLabel = el('leaderboardPageLabel');
    let page = 1;
    let pageCount = 1;
    let currentQuery = '';
    let requestSequence = 0;

    const setStatus = (heading, copy) => {
      status.hidden = false;
      status.replaceChildren(node('strong', '', heading), node('p', '', copy));
      rows.replaceChildren();
      pagination.hidden = true;
    };
    const setBusy = busy => {
      leaderboardForm.querySelector('button[type="submit"]').disabled = busy;
      if (previous) previous.disabled = busy || page <= 1;
      if (next) next.disabled = busy || page >= pageCount;
      if (search) search.disabled = busy;
    };
    const load = async () => {
      const requestId = ++requestSequence;
      const api = service();
      if (typeof api?.getLeaderboard !== 'function') {
        setStatus('Statistics service not connected', 'This project does not currently expose a public leaderboard data adapter. No sample names, positions, or scores are shown as real results.');
        total.textContent = 'Data unavailable';
        return;
      }

      setBusy(true);
      setStatus('Loading verified rankings…', 'Waiting for the configured player statistics service.');
      try {
        const result = await api.getLeaderboard({ query: currentQuery, page, pageSize: 25 });
        if (requestId !== requestSequence) return;
        const list = Array.isArray(result?.rows) ? result.rows.slice(0, 25) : [];
        rows.replaceChildren();

        list.forEach((entry, index) => {
          const tr = document.createElement('tr');
          const rawRank = Number(entry?.rank);
          const rankValue = Number.isSafeInteger(rawRank) && rawRank > 0 ? rawRank : ((page - 1) * 25 + index + 1);
          const rankCell = node('td');
          const rankChip = node('span', `pg-rank-chip${rankValue <= 3 ? ` is-top-${rankValue}` : ''}`, rankValue);
          rankChip.setAttribute('aria-label', `Rank ${rankValue}`);
          rankCell.append(rankChip);

          const playerCell = node('td');
          const playerWrap = node('span', 'pg-leaderboard-player');
          const avatarUrl = safeImageUrl(entry?.avatarUrl);
          if (avatarUrl) {
            const avatar = node('img', 'pg-leaderboard-avatar');
            avatar.src = avatarUrl;
            avatar.alt = '';
            avatar.loading = 'lazy';
            avatar.referrerPolicy = 'no-referrer';
            avatar.addEventListener('error', () => avatar.remove(), { once: true });
            playerWrap.append(avatar);
          }
          if (validUsername(entry?.username)) {
            const link = node('a', '', entry.username);
            link.href = `player.html?username=${encodeURIComponent(entry.username)}`;
            playerWrap.append(link);
          } else {
            playerWrap.append(node('span', 'pg-muted', 'Unknown player'));
          }
          playerCell.append(playerWrap);
          const statCell = node('td', '', safeText(entry?.statValue));
          tr.append(rankCell, playerCell, statCell);
          rows.append(tr);
        });

        title.textContent = result?.metricLabel ? `Top players · ${safeText(result.metricLabel, 'Verified rankings', 48)}` : 'Verified rankings';
        const totalValue = Number(result?.total);
        total.textContent = Number.isSafeInteger(totalValue) && totalValue >= 0
          ? `${totalValue.toLocaleString()} players`
          : `${list.length} shown`;
        const rawPageCount = Number(result?.pageCount);
        pageCount = Number.isSafeInteger(rawPageCount) && rawPageCount > 0 ? Math.min(rawPageCount, 10000) : 1;
        const hasRows = list.length > 0;
        status.hidden = hasRows;
        if (!hasRows) setStatus('No matching players', 'The connected statistics service returned no rankings for this search.');
        pagination.hidden = pageCount <= 1 || !hasRows;
        if (pageLabel) pageLabel.textContent = `Page ${page} of ${pageCount}`;
      } catch (error) {
        if (requestId !== requestSequence) return;
        setStatus('Rankings could not be loaded', error?.message || 'The statistics service returned an error. No results are displayed as verified.');
        total.textContent = 'Unavailable';
      } finally {
        if (requestId === requestSequence) setBusy(false);
      }
    };

    leaderboardForm.addEventListener('submit', event => {
      event.preventDefault();
      currentQuery = search.value.trim().slice(0, 32);
      page = 1;
      load();
    });
    previous?.addEventListener('click', () => { if (page > 1) { page--; load(); } });
    next?.addEventListener('click', () => { if (page < pageCount) { page++; load(); } });
    load();
  }

  const profileRoot = document.querySelector('[data-page="player-profile"]');
  if (profileRoot) {
    const params = new URLSearchParams(location.search);
    const username = params.get('username') || '';
    const title = el('playerProfileTitle');
    const name = el('playerProfileName');
    const status = el('playerProfileStatus');
    const avatar = el('playerProfileAvatar');
    const setState = (heading, copy) => {
      status.hidden = false;
      status.replaceChildren(node('strong', '', heading), node('p', '', copy));
    };

    if (!validUsername(username)) {
      title.textContent = 'Player profile';
      name.textContent = 'No player selected';
      el('playerProfileSubtitle').textContent = 'Open a player profile from a verified leaderboard result.';
      setState('A valid Minecraft username is required', 'Profile URLs accept a Minecraft username containing 1–16 letters, numbers, or underscores.');
    } else {
      title.textContent = username;
      name.textContent = username;
      avatar.textContent = username.slice(0, 1).toUpperCase();
      el('playerProfileSubtitle').textContent = `Public information for ${username}, when available from the network profile service.`;
      const api = service();
      if (typeof api?.getPlayerProfile !== 'function') {
        setState('Profile service not connected', 'No player statistics, roles, join dates, biography, or activity are fabricated. This page will populate when the official public profile adapter is supplied.');
      } else {
        setState('Loading player profile…', 'Retrieving public profile information.');
        Promise.resolve().then(() => api.getPlayerProfile(username)).then(profile => {
          if (!profile || !validUsername(profile.username || username)) throw new Error('The profile service returned an invalid player record.');
          const display = safeText(profile.displayName || profile.username || username, username, 32);
          title.textContent = display;
          name.textContent = display;
          avatar.textContent = display.slice(0, 1).toUpperCase();
          const avatarUrl = safeImageUrl(profile.avatarUrl);
          if (avatarUrl) {
            const image = node('img', 'pg-profile-avatar-image');
            image.src = avatarUrl;
            image.alt = `${display} profile avatar`;
            image.loading = 'lazy';
            image.referrerPolicy = 'no-referrer';
            image.addEventListener('error', () => image.remove(), { once: true });
            avatar.append(image);
          }
          el('playerProfileRole').textContent = safeText(profile.role, 'Rank or role not available', 48);
          el('playerProfileJoined').textContent = profile.joinedAt ? safeDate(profile.joinedAt, 'Joined') : 'Join date unavailable';
          el('playerProfileBio').textContent = safeText(profile.bio, 'No public biography has been provided.', 500);

          const stats = el('playerProfileStats');
          stats.replaceChildren();
          (Array.isArray(profile.stats) ? profile.stats : []).slice(0, 16).forEach(stat => {
            const line = node('div', 'pg-profile-stat');
            line.append(node('span', '', safeText(stat?.label, 'Statistic', 48)), node('strong', '', safeText(stat?.value)));
            stats.append(line);
          });
          if (!stats.children.length) stats.append(node('p', 'pg-muted', 'No public statistics are available.'));

          const activity = el('playerProfileActivity');
          activity.replaceChildren();
          (Array.isArray(profile.activity) ? profile.activity : []).slice(0, 10).forEach(item => {
            const line = node('div', 'forum-activity-item');
            line.append(node('strong', '', safeText(item?.title, 'Community activity', 100)), node('small', '', item?.createdAt ? safeDate(item.createdAt) : 'Date unavailable'));
            activity.append(line);
          });
          if (!activity.children.length) activity.append(node('p', 'pg-muted', 'No public activity is available.'));
          status.hidden = true;
        }).catch(error => setState('Profile could not be loaded', error?.message || 'The statistics service returned an error.'));
      }
    }
  }
})();
