/* Shared page interactions for secondary routes. Never invents backend responses. */
(() => {
  'use strict';
  const toast = (message) => {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message; el.classList.add('show');
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => el.classList.remove('show'), 2300);
  };
  window.copyIp = async function copyIp() {
    const ip = (window.PEGASUS_SITE_CONFIG && window.PEGASUS_SITE_CONFIG.serverIp) || 'play.pegasuspvp.net';
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(ip);
      else {
        const helper = document.createElement('textarea'); helper.value = ip;
        helper.style.position = 'fixed'; helper.style.opacity = '0'; document.body.appendChild(helper);
        helper.select(); const copied = document.execCommand('copy'); helper.remove();
        if (!copied) throw new Error('Clipboard unavailable');
      }
      toast('Server IP copied: ' + ip);
    } catch (_) { toast('Server IP: ' + ip); }
  };
  document.querySelectorAll('[data-copy-ip]').forEach(button => {
    if (button.dataset.siteCopyBound) return;
    button.dataset.siteCopyBound = 'true';
    button.addEventListener('click', window.copyIp);
  });

  const toggle = document.getElementById('searchToggle');
  const form = document.getElementById('siteSearch');
  const input = document.getElementById('searchInput');
  if (toggle && form && input && !form.dataset.siteSearchBound) {
    form.dataset.siteSearchBound = 'true';
    toggle.addEventListener('click', () => {
      const open = form.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      if (open) input.focus();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const query = input.value.trim(); if (!query) return;
      if (window.PEGASUS_FORUM_UI?.search) { window.PEGASUS_FORUM_UI.search(query); return; }
      const punishmentInput = document.getElementById('punPlayerName');
      const punishmentForm = document.getElementById('punSearchForm');
      if (punishmentInput && punishmentForm) { punishmentInput.value = query; punishmentForm.requestSubmit(); return; }
      const searchable = [...document.querySelectorAll('[data-searchable]')];
      if (searchable.length) {
        let matches = 0;
        searchable.forEach(el => { const hit = el.textContent.toLowerCase().includes(query.toLowerCase()); el.hidden = !hit; if (hit) matches++; });
        const status = document.getElementById('pageSearchStatus');
        if (status) status.textContent = `${matches} matching section${matches === 1 ? '' : 's'}.`;
      } else {
        const target = new URL('/home', location.href); target.searchParams.set('q', query); target.hash = 'news'; location.href = target.toString();
      }
    });
  }

  // One browser preference key is shared by the homepage and secondary pages.
  // Older values are migrated in place; no analytics or advertising scripts are introduced.
  const banner = document.getElementById('cookieBanner');
  const cookieKey = 'pegasus.cookie-choice.v1';
  const legacyCookieKeys = ['pegasus-cookie-choice', 'pegasus-cookie-choice.v1', 'pegasuspvp.cookie-choice.v1'];
  let choice = null;
  try {
    choice = localStorage.getItem(cookieKey);
    if (!choice) {
      for (const key of legacyCookieKeys) {
        const legacy = localStorage.getItem(key);
        if (legacy) {
          choice = legacy === 'rejected' ? 'rejected-optional' : legacy;
          localStorage.setItem(cookieKey, choice);
          break;
        }
      }
    }
  } catch (_) {}
  if (banner && !choice) banner.hidden = false;
  function saveChoice(value) {
    try { localStorage.setItem(cookieKey, value); } catch (_) {}
    if (banner) banner.hidden = true;
  }
  document.getElementById('acceptCookies')?.addEventListener('click', () => saveChoice('accepted'));
  document.getElementById('rejectCookies')?.addEventListener('click', () => saveChoice('rejected-optional'));
  document.getElementById('cookiePreferenceReset')?.addEventListener('click', () => {
    try {
      localStorage.removeItem(cookieKey);
      legacyCookieKeys.forEach(key => localStorage.removeItem(key));
    } catch (_) {}
    if (banner) { banner.hidden = false; banner.scrollIntoView({ behavior: 'smooth', block: 'end' }); }
  });
})();
