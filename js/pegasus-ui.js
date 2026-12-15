/* Shared presentation helpers only; no backend or API contracts are changed. */
(() => {
  'use strict';
  const current = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  document.querySelectorAll('.nav-bar a[href]').forEach(link => {
    const raw = link.getAttribute('href') || '';
    if (!raw || raw.startsWith('#') || /^https?:/i.test(raw)) return;
    const target = raw.split('#')[0].split('?')[0].toLowerCase() || 'index.html';
    const active = target === current || (current === '' && target === 'index.html');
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
