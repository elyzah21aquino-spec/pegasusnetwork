/* Shared presentation helpers only; no backend or API contracts are changed. */
(() => {
  'use strict';
  const strip = value => value.replace(/\.html$/i, '').replace(/^\.\/?$/, 'index').replace(/^gamemodes$/i, 'gamemode').toLowerCase() || 'index';
  if (/\.html$/i.test(location.pathname) && /^https?:$/.test(location.protocol)) {
    const clean = location.pathname.replace(/index\.html$/i, '').replace(/\.html$/i, '').replace(/gamemodes$/, 'gamemode') || '/';
    try { history.replaceState(null, '', clean + location.search + location.hash); } catch (_) {}
  }
  const current = strip(location.pathname.split('/').pop() || 'index');
  document.querySelectorAll('.nav-bar a[href]').forEach(link => {
    const raw = link.getAttribute('href') || '';
    if (!raw || raw.startsWith('#') || /^https?:/i.test(raw)) return;
    const target = strip(raw.split('#')[0].split('?')[0]);
    const active = target === current;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  document.querySelectorAll('[data-pg-toggle]').forEach(button => {
    const id = button.getAttribute('data-pg-toggle');
    const panel = id ? document.getElementById(id) : null;
    if (!panel) return;
    button.addEventListener('click', () => {
      const next = panel.hidden;
      panel.hidden = !next;
      button.setAttribute('aria-expanded', String(next));
    });
  });
})();
