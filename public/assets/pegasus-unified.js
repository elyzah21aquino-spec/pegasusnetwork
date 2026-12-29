(() => {
  'use strict';

  const SERVER_ADDRESS = 'play.pegasuspvp.net';
  const STATUS_REFRESH_MS = 5 * 60 * 1000;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pagePath = (window.location.pathname.replace(/\/$/, '') || '/').replace(/\/index\.html$/i, '/');
  let sharedSupabasePromise;
  let soundEnabled = false;
  let statusTimer;
  let previousUserId = null;
  let loggingOut = false;

  const iconPaths = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    swords: '<path d="m14.5 5.5 4-4 4 4-4 4"/><path d="m2 22 11.5-11.5M7 7l10 10M3 3l6 6m8 8 4 4"/><path d="m5 14 5 5"/>',
    trophy: '<path d="M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4"/>',
    community: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    law: '<path d="m12 3 8 4v5c0 5-3.4 8-8 9-4.6-1-8-4-8-9V7z"/><path d="m9 12 2 2 4-4"/>',
    support: '<path d="M4 14v-3a8 8 0 0 1 16 0v3"/><path d="M4 14h3v6H6a2 2 0 0 1-2-2zm16 0h-3v6h1a2 2 0 0 0 2-2z"/><path d="M17 20a5 5 0 0 1-5 2"/>',
    store: '<path d="M3 9h18l-1.5-6h-15zM5 9v12h14V9"/><path d="M9 21v-7h6v7M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>',
    client: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4m-4-9 2-2 2 2 2-2"/>',
    shield: '<path d="M12 3 20 7v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/><path d="m9 12 2 2 4-4"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    x: '<path d="m6 6 12 12M18 6 6 18"/>',
    sound: '<path d="M4 10v4h4l5 4V6l-5 4z"/><path d="M17 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  };

  function icon(name, extraClass = '') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.65');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('pg-icon');
    if (extraClass) svg.classList.add(extraClass);
    svg.innerHTML = iconPaths[name] || iconPaths.user;
    return svg;
  }

  function getSharedSupabase() {
    if (!sharedSupabasePromise) {
      sharedSupabasePromise = (async () => {
        const response = await fetch('/api/config', { cache: 'no-store' });
        if (!response.ok) throw new Error('Supabase configuration could not be loaded.');
        const config = await response.json();
        if (!config.supabaseConfigured || !config.supabaseUrl || !config.supabasePublishableKey) return null;
        const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
        return createClient(config.supabaseUrl, config.supabasePublishableKey, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
        });
      })();
    }
    return sharedSupabasePromise;
  }

  // All browser pages share this one persistent Supabase client. Feature pages
  // consume it instead of initializing their own copies.
  window.PegasusSupabase = Object.freeze({ getClient: getSharedSupabase });
  window.dispatchEvent(new Event('pegasus-supabase-ready'));

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function makeAccountTrigger(className = '') {
    const button = node('button', `pg-account-trigger ${className}`.trim());
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'menu');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', 'pg-account-menu');
    button.dataset.accountToggle = '';
    button.append(node('img', 'pg-account-avatar'), node('span', 'pg-account-trigger-label', 'Account'), icon('chevron', 'pg-account-chevron'));
    button.querySelector('img').src = '/assets/pegasus-crest.svg';
    button.querySelector('img').alt = '';
    return button;
  }

  function renderSharedHeader() {
    document.querySelectorAll('[data-site-header]').forEach((mount) => {
      const section = mount.dataset.headerSection || 'THE PEGASUSPVP REALM';
      const header = node('header', 'pg-header hero-header site-header');
      header.setAttribute('role', 'banner');
      header.innerHTML = `
        <div class="pg-header-shade" aria-hidden="true"></div>
        <div class="pg-account-actions account-actions" role="group" aria-label="Account access">
          <span class="pg-auth-skeleton" role="status" aria-label="Loading account" aria-busy="true"><i></i><i></i></span>
          <a class="account-link pg-login-link" href="/login">Login</a>
          <a class="account-link register register-link pg-register-link" href="/register">Register</a>
          <button class="pg-header-account" type="button" data-account-toggle aria-haspopup="menu" aria-expanded="false" aria-controls="pg-account-menu" hidden>
            <img src="/assets/pegasus-crest.svg" alt="" width="32" height="32"><span>Account</span><span aria-hidden="true">⌄</span>
          </button>
        </div>
        <div class="pg-brand-lockup brand-lockup">
          <a class="pg-brand-link" href="/" aria-label="PEGASUSPVP home">
            <span class="pg-crest-aura" aria-hidden="true"></span>
            <img class="brand-emblem pg-brand-emblem" src="/assets/pegasus-crest.svg" alt="" width="104" height="104" fetchpriority="high">
            <span class="brand-copy pg-brand-copy"><span class="brand-name">PEGASUSPVP</span><span class="brand-caption">GRIND. DOMINATE. ASCEND.</span></span>
          </a>
        </div>
        <div class="pg-header-base">
          <span class="pg-section-label"></span>
          <div class="pg-server-cluster">
            <div class="pg-server-status" data-server-status aria-live="polite">
              <span class="pg-status-dot is-checking" data-server-dot aria-hidden="true"></span>
              <strong data-server-label>Checking</strong>
              <span class="pg-server-players" data-server-players>Player count checking</span>
            </div>
            <div class="pg-server-portal">
              <button class="pg-portal-button" type="button" data-unified-copy-ip aria-label="Copy play.pegasuspvp.net to clipboard">
                <span class="pg-portal-kicker">SERVER PORTAL · JAVA 1.8.9</span>
                <strong>play.pegasuspvp.net</strong>
                <span class="pg-portal-copy"><span class="pg-copy-label">COPY IP</span>${iconMarkup('copy')}</span>
              </button>
              <input class="pg-copy-fallback" type="text" readonly value="play.pegasuspvp.net" aria-label="Server IP selected for manual copying" hidden>
            </div>
          </div>
        </div>`;
      header.querySelector('.pg-section-label').textContent = section;
      mount.replaceWith(header);
    });
  }

  function iconMarkup(name) {
    return `<svg class="pg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || iconPaths.user}</svg>`;
  }

  function createDropdownItem({ label, description, href, iconName = 'lock', unavailable = false, featured = false, image = '' }) {
    const item = href ? node('a', `pg-dropdown-link${featured ? ' is-featured' : ''}`) : node('div', `pg-dropdown-link is-unavailable${featured ? ' is-featured' : ''}`);
    if (href) item.href = href;
    if (unavailable || !href) {
      item.setAttribute('role', 'menuitem');
      item.setAttribute('aria-disabled', 'true');
      item.setAttribute('tabindex', '-1');
    } else item.setAttribute('role', 'menuitem');
    const artwork = node('span', 'pg-dropdown-art');
    if (image) {
      const img = node('img');
      img.src = image;
      img.alt = '';
      img.loading = 'lazy';
      artwork.append(img);
    } else artwork.append(icon(iconName));
    const copy = node('span', 'pg-dropdown-copy');
    copy.append(node('strong', '', label), node('small', '', description));
    item.append(artwork, copy);
    if (!href) item.append(node('span', 'pg-coming-soon', 'Coming Soon'));
    return item;
  }

  function makeNavLink({ label, href, iconName, paths = [] }) {
    const link = node('a', 'pg-nav-link');
    link.href = href;
    link.dataset.navPath = paths.length ? paths.join('|') : new URL(href, window.location.origin).pathname;
    link.append(icon(iconName), node('span', 'pg-nav-label', label));
    return link;
  }

  function makeNavMenu({ label, iconName, key, items, paths = [] }) {
    const group = node('div', 'pg-nav-item');
    group.dataset.navGroup = key;
    if (paths.length) group.dataset.navPath = paths.join('|');
    const trigger = node('button', 'pg-nav-trigger');
    trigger.type = 'button';
    trigger.dataset.menuTrigger = key;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-haspopup', 'true');
    trigger.append(icon(iconName), node('span', 'pg-nav-label', label), icon('chevron', 'pg-nav-chevron'));
    const dropdown = node('div', 'pg-nav-dropdown');
    dropdown.id = `pg-menu-${key}`;
    dropdown.setAttribute('role', 'menu');
    dropdown.setAttribute('aria-label', `${label} menu`);
    items.forEach((item) => dropdown.append(createDropdownItem(item)));
    trigger.setAttribute('aria-controls', dropdown.id);
    group.append(trigger, dropdown);
    return group;
  }

  function buildNavigation(frame, header) {
    const nav = node('nav', 'main-nav pg-main-nav');
    nav.id = 'pg-main-navigation';
    nav.setAttribute('aria-label', 'Main navigation');

    const mobileAccount = node('div', 'pg-mobile-account');
    mobileAccount.append(node('img', 'pg-mobile-account-avatar'), node('span', 'pg-mobile-account-copy', 'Loading account…'));
    mobileAccount.querySelector('img').src = '/assets/pegasus-crest.svg';
    mobileAccount.querySelector('img').alt = '';
    const mobileAuth = node('span', 'pg-mobile-auth-links');
    const mobileLogin = node('a', '', 'Login'); mobileLogin.href = '/login';
    const mobileRegister = node('a', '', 'Register'); mobileRegister.href = '/register';
    mobileAuth.append(mobileLogin, mobileRegister);
    const mobileAccountTrigger = makeAccountTrigger('pg-mobile-account-trigger');
    mobileAccountTrigger.hidden = true;
    mobileAccount.append(mobileAuth, mobileAccountTrigger);
    nav.append(mobileAccount);

    const compactBrand = node('a', 'pg-compact-brand');
    compactBrand.href = '/';
    const crest = node('img'); crest.src = '/assets/pegasus-crest.svg'; crest.alt = '';
    compactBrand.append(crest, node('span', '', 'PEGASUSPVP'));
    nav.append(compactBrand);

    const mainEntries = [
      makeNavLink({ label: 'Home', href: '/', iconName: 'home', paths: ['/'] }),
      makeNavMenu({
        label: 'Games', iconName: 'swords', key: 'games', items: [
          { label: 'KitPvP', description: 'The current PEGASUSPVP battlefield.', href: '/', iconName: 'swords', featured: true, image: '/assets/pegasus-feature.webp' },
          { label: 'Other gamemodes', description: 'New realms are being prepared.', iconName: 'lock' },
        ],
      }),
      makeNavLink({ label: 'Leaderboards', href: '/leaderboard', iconName: 'trophy', paths: ['/leaderboard', '/leaderboards'] }),
      makeNavMenu({
        label: 'Community', iconName: 'community', key: 'community', paths: ['/leaderboard', '/leaderboards', '/rules.html'], items: [
          { label: 'Leaderboards', description: 'View player records and rankings.', href: '/leaderboard', iconName: 'trophy' },
          { label: 'Rules', description: 'Read the laws of the realm.', href: '/rules.html', iconName: 'law' },
          { label: 'Staff', description: 'No public staff directory is available yet.', iconName: 'lock' },
          { label: 'FAQ', description: 'A public FAQ page has not been added yet.', iconName: 'lock' },
        ],
      }),
      makeNavLink({ label: 'Punishments', href: '/punishments', iconName: 'law', paths: ['/punishments'] }),
      makeNavMenu({
        label: 'Support', iconName: 'support', key: 'support', paths: ['/support'], items: [
          { label: 'Create Support Ticket', description: 'Open a private case with the team.', href: '/support#create-ticket', iconName: 'support' },
          { label: 'My Tickets', description: 'Read your private support conversations.', href: '/support#my-ticket-list', iconName: 'community' },
          { label: 'Report Player', description: 'Send a report to the moderation team.', href: '/punishments#report', iconName: 'law' },
          { label: 'Punishment Appeal', description: 'Request a review of a punishment.', href: '/punishments#appeal', iconName: 'shield' },
        ],
      }),
      makeNavMenu({
        label: 'Store', iconName: 'store', key: 'store', paths: ['/store'], items: [
          { label: 'Legendary Armor Sets', description: 'Browse all 50 catalogued armor sets.', href: '/store#store-collections', iconName: 'store' },
          { label: 'Gold Currency', description: 'Gold top-up is not connected yet.', iconName: 'lock' },
          { label: 'Subscriptions', description: 'Subscription products are not available yet.', iconName: 'lock' },
          { label: 'Purchase History', description: 'Purchase history is not available yet.', iconName: 'lock' },
        ],
      }),
      makeNavLink({ label: 'Client', href: '/client', iconName: 'client', paths: ['/client'] }),
    ];
    mainEntries.forEach((entry) => nav.append(entry));

    const compactAccount = makeAccountTrigger('pg-compact-account');
    nav.append(compactAccount);

    const mobileQuick = node('div', 'pg-mobile-quick-actions');
    const mobileStore = node('a', 'pg-mobile-quick-store', 'Store'); mobileStore.href = '/store';
    const mobileSupport = node('a', 'pg-mobile-quick-support', 'Support'); mobileSupport.href = '/support';
    const mobileCopy = node('button', 'pg-mobile-copy', 'Copy IP'); mobileCopy.type = 'button'; mobileCopy.dataset.unifiedCopyIp = '';
    const mobileSound = node('button', 'pg-sound-toggle pg-mobile-sound', 'Sound: Off'); mobileSound.type = 'button'; mobileSound.dataset.soundToggle = '';
    const mobileFallback = node('input', 'pg-copy-fallback');
    mobileFallback.type = 'text'; mobileFallback.readOnly = true; mobileFallback.value = SERVER_ADDRESS; mobileFallback.setAttribute('aria-label', 'Server IP selected for manual copying'); mobileFallback.hidden = true;
    mobileQuick.append(mobileStore, mobileSupport, mobileCopy, mobileSound, mobileFallback);
    nav.append(mobileQuick);

    const mobileBar = node('div', 'pg-mobile-bar');
    const toggle = node('button', 'pg-mobile-toggle');
    toggle.type = 'button';
    toggle.setAttribute('aria-controls', nav.id);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.append(icon('menu', 'pg-mobile-toggle-icon'), node('span', '', 'Realm Navigation'));
    toggle.addEventListener('click', () => setMobileMenu(frame, !frame.classList.contains('is-open')));
    const mobileBarTools = node('div', 'pg-mobile-bar-tools');
    const barStore = node('a', '', 'Store'); barStore.href = '/store';
    const barSupport = node('a', '', 'Support'); barSupport.href = '/support';
    mobileBarTools.append(barStore, barSupport);
    mobileBar.append(toggle, mobileBarTools);

    const accountMenu = node('div', 'pg-account-menu');
    accountMenu.id = 'pg-account-menu';
    accountMenu.setAttribute('role', 'menu');
    accountMenu.setAttribute('aria-label', 'Player account');
    accountMenu.hidden = true;

    const soundTools = node('div', 'pg-nav-tools');
    const soundButton = node('button', 'pg-sound-toggle', 'Sound: Off');
    soundButton.type = 'button';
    soundButton.dataset.soundToggle = '';
    soundButton.append(icon('sound'));
    soundTools.append(soundButton);

    const sweep = node('span', 'pg-nav-forge-sweep');
    sweep.setAttribute('aria-hidden', 'true');
    const sweepClip = node('span', 'pg-nav-forge-clip');
    sweepClip.setAttribute('aria-hidden', 'true');
    sweepClip.append(sweep);
    const toast = node('div', 'pg-nav-toast');
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');

    const marker = node('span', 'pg-nav-sigil', '✦');
    marker.setAttribute('aria-hidden', 'true');
    nav.append(marker);

    frame.replaceChildren(mobileBar, nav, accountMenu, soundTools, sweepClip, toast);
    frame.classList.add('pg-navigation-frame');
    frame.dataset.navigationReady = 'true';
    frame._pgHeader = header;
    frame._pgNavigation = nav;
    return { nav, toggle, accountMenu, toast };
  }

  function alignAllDropdowns() {
    document.querySelectorAll('.pg-nav-dropdown').forEach(alignDropdown);
  }

  function renderNavigation() {
    document.querySelectorAll('.navigation-frame, .nav-frame').forEach((frame) => {
      const header = document.querySelector('.pg-header');
      const parts = buildNavigation(frame, header);
      configureNavigation(frame, parts);
    });
    alignAllDropdowns();
    window.addEventListener('resize', alignAllDropdowns);
  }

  function setMobileMenu(frame, open) {
    const toggle = frame.querySelector('.pg-mobile-toggle');
    if (!toggle) return;
    frame.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('svg').innerHTML = iconPaths[open ? 'x' : 'menu'];
    document.body.classList.toggle('pg-navigation-locked', open);
    if (open) {
      closeDropdowns(frame);
      const first = frame.querySelector('.pg-nav-trigger, .pg-nav-link, .pg-mobile-quick-actions a, .pg-mobile-quick-actions button');
      first?.focus({ preventScroll: true });
    } else {
      toggle.focus({ preventScroll: true });
    }
  }

  function closeDropdowns(frame) {
    frame.querySelectorAll('.pg-nav-item.is-open').forEach((item) => {
      item.classList.remove('is-open');
      item.querySelector('.pg-nav-trigger')?.setAttribute('aria-expanded', 'false');
    });
  }

  function alignDropdown(menu) {
    if (!menu) return;
    menu.classList.remove('is-flush-right');
    if (getComputedStyle(menu).position === 'static') return;
    if (menu.getBoundingClientRect().right > window.innerWidth - 8) {
      menu.classList.add('is-flush-right');
      if (menu.getBoundingClientRect().left < 8) menu.classList.remove('is-flush-right');
    }
  }

  function closeAccountMenu(frame) {
    const menu = frame.querySelector('.pg-account-menu');
    if (menu) menu.hidden = true;
    frame.querySelectorAll('[data-account-toggle]').forEach((button) => button.setAttribute('aria-expanded', 'false'));
  }

  function configureNavigation(frame, parts) {
    const { nav, toggle, accountMenu, toast } = parts;
    const currentLinks = [...nav.querySelectorAll('[data-nav-path]')];
    currentLinks.forEach((entry) => {
      const paths = (entry.dataset.navPath || '').split('|');
      const current = paths.includes(pagePath) || paths.some((path) => path === '/rules' && pagePath === '/rules.html');
      if (current) {
        entry.classList.add('is-current');
        entry.setAttribute('aria-current', 'page');
        const parent = entry.closest('.pg-nav-item');
        if (parent) parent.classList.add('is-current');
      }
    });

    nav.querySelectorAll('[data-menu-trigger]').forEach((button) => {
      button.addEventListener('click', () => {
        const group = button.closest('.pg-nav-item');
        const shouldOpen = !group.classList.contains('is-open');
        closeDropdowns(frame);
        if (shouldOpen) {
          closeAccountMenu(frame);
          group.classList.add('is-open');
          button.setAttribute('aria-expanded', 'true');
          alignDropdown(group.querySelector('.pg-nav-dropdown'));
          playInterfaceSound();
        }
      });
      button.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const group = button.closest('.pg-nav-item');
          group.classList.add('is-open');
          button.setAttribute('aria-expanded', 'true');
          alignDropdown(group.querySelector('.pg-nav-dropdown'));
          const items = [...group.querySelectorAll('.pg-dropdown-link[href]')];
          (event.key === 'ArrowDown' ? items[0] : items.at(-1))?.focus();
        }
      });
    });

    nav.querySelectorAll('.pg-nav-dropdown').forEach((menu) => {
      menu.addEventListener('keydown', (event) => {
        const focusable = [...menu.querySelectorAll('a[href]')];
        const index = focusable.indexOf(document.activeElement);
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const next = event.key === 'ArrowDown' ? (index + 1) % focusable.length : (index - 1 + focusable.length) % focusable.length;
          focusable[next]?.focus();
        }
      });
    });

    nav.querySelectorAll('a[href]').forEach((link) => link.addEventListener('click', () => {
      closeDropdowns(frame);
      if (frame.classList.contains('is-open')) setMobileMenu(frame, false);
    }));

    frame.querySelectorAll('[data-account-toggle]').forEach((button) => {
      button.addEventListener('click', () => {
        const opening = accountMenu.hidden;
        closeDropdowns(frame);
        accountMenu.hidden = !opening;
        frame.querySelectorAll('[data-account-toggle]').forEach((trigger) => trigger.setAttribute('aria-expanded', String(opening)));
        if (opening) accountMenu.querySelector('a[href],button:not(:disabled)')?.focus({ preventScroll: true });
        playInterfaceSound();
      });
    });

    accountMenu.addEventListener('click', async (event) => {
      const logout = event.target.closest('[data-logout]');
      if (!logout) return;
      logout.disabled = true;
      try {
        const client = await getSharedSupabase();
        if (!client) throw new Error('Authentication is not configured.');
        loggingOut = true;
        const { error } = await client.auth.signOut();
        if (error) throw error;
        closeAccountMenu(frame);
        showToast(frame, 'You have signed out of PEGASUSPVP.');
      } catch (error) {
        showToast(frame, error.message || 'Sign out failed. Please try again.');
      } finally {
        loggingOut = false;
        logout.disabled = false;
      }
    });

    frame.addEventListener('click', (event) => {
      if (frame.classList.contains('is-open') && event.target === frame) setMobileMenu(frame, false);
    });

    document.querySelectorAll('[data-unified-copy-ip]:not([data-copy-bound])').forEach((button) => {
      button.dataset.copyBound = 'true';
      button.addEventListener('click', () => copyServerAddress(button, frame));
    });

    frame.querySelectorAll('[data-sound-toggle]').forEach((button) => {
      button.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        try { localStorage.setItem('pegasus-sounds-enabled', soundEnabled ? 'true' : 'false'); } catch (_) { /* Private mode may block local storage. */ }
        updateSoundButtons();
        if (soundEnabled) playInterfaceSound();
      });
    });

    document.addEventListener('click', (event) => {
      if (!frame.contains(event.target) && !frame._pgHeader?.contains(event.target)) {
        closeDropdowns(frame);
        closeAccountMenu(frame);
        if (frame.classList.contains('is-open')) setMobileMenu(frame, false);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        const openMenuTrigger = frame.querySelector('.pg-nav-item.is-open .pg-nav-trigger');
        closeDropdowns(frame);
        openMenuTrigger?.focus({ preventScroll: true });
        if (!accountMenu.hidden) {
          const accountTrigger = frame.querySelector('[data-account-toggle][aria-expanded="true"]');
          closeAccountMenu(frame);
          accountTrigger?.focus({ preventScroll: true });
        }
        if (frame.classList.contains('is-open')) setMobileMenu(frame, false);
      }
      if (event.key === 'Tab' && frame.classList.contains('is-open')) {
        const focusables = [...frame.querySelectorAll('a[href],button:not(:disabled)')].filter((element) => element.getClientRects().length && !element.closest('[hidden]'));
        const first = focusables[0];
        const last = focusables.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    });

    const updateMarker = () => {
      const active = nav.querySelector('.pg-nav-link[aria-current="page"], .pg-nav-item.is-current .pg-nav-trigger') || nav.querySelector('.pg-nav-link');
      const marker = nav.querySelector('.pg-nav-sigil');
      if (!active || !marker) return;
      const navRect = nav.getBoundingClientRect();
      const rect = active.getBoundingClientRect();
      marker.style.left = `${rect.left - navRect.left + rect.width / 2}px`;
    };
    updateMarker();
    window.addEventListener('resize', updateMarker, { passive: true });
    window.addEventListener('scroll', () => {
      const compact = window.scrollY > 230;
      frame.classList.toggle('is-compact', compact);
      updateMarker();
    }, { passive: true });

    // Compact mode reveals the crest and account control without changing the
    // eight familiar navigation labels.
    if ('ResizeObserver' in window) {
      const compactObserver = new ResizeObserver(updateMarker);
      compactObserver.observe(nav);
    }
    toggle.setAttribute('aria-expanded', 'false');
  }

  function renderAccountMenu(frame, user, access) {
    const menu = frame.querySelector('.pg-account-menu');
    if (!menu) return;
    menu.replaceChildren();
    menu.append(node('div', 'pg-account-menu-heading', user?.user_metadata?.minecraft_username || 'Player Account'));
    menu.append(node('p', 'pg-account-menu-caption', 'Your account and realm records'));
    menu.append(accountMenuEntry('Profile', 'Profile page is not available yet.'));
    menu.append(accountMenuEntry('My Purchases', 'Purchase history is not available yet.'));
    menu.append(accountMenuEntry('My Subscriptions', 'Subscription records are not available yet.'));
    const tickets = node('a', 'pg-account-menu-link', 'My Support Tickets');
    tickets.href = '/support#my-ticket-list';
    tickets.setAttribute('role', 'menuitem');
    menu.append(tickets);
    if (access?.isStaff) {
      menu.append(node('div', 'pg-account-divider'));
      const councilLabel = node('div', 'pg-account-council-label', 'HIGH COUNCIL');
      menu.append(councilLabel);
      const staffDesk = node('a', 'pg-account-menu-link is-staff-link', 'Staff Operations Desk');
      staffDesk.href = '/support#staff-desk';
      staffDesk.setAttribute('role', 'menuitem');
      menu.append(staffDesk);
      if (access.isAdmin) menu.append(accountMenuEntry('Admin Dashboard', 'Admin dashboard route is not available yet.', true));
    }
    const divider = node('div', 'pg-account-divider');
    const logout = node('button', 'pg-account-menu-link pg-logout-button', 'Logout');
    logout.type = 'button'; logout.dataset.logout = ''; logout.setAttribute('role', 'menuitem');
    menu.append(divider, logout);
  }

  function accountMenuEntry(label, note, council = false) {
    const entry = node('div', `pg-account-menu-entry${council ? ' is-council-unavailable' : ''}`);
    entry.setAttribute('role', 'menuitem');
    entry.setAttribute('aria-disabled', 'true');
    entry.append(node('strong', '', label), node('small', '', note));
    return entry;
  }

  function setAccountState(user, access, loading = false) {
    document.querySelectorAll('.pg-header').forEach((header) => {
      const skeleton = header.querySelector('.pg-auth-skeleton');
      const login = header.querySelector('.pg-login-link');
      const register = header.querySelector('.pg-register-link');
      const account = header.querySelector('.pg-header-account');
      if (skeleton) skeleton.hidden = !loading;
      if (login) login.hidden = loading || Boolean(user);
      if (register) register.hidden = loading || Boolean(user);
      if (account) {
        account.hidden = loading || !user;
        const username = user?.user_metadata?.minecraft_username || 'Account';
        account.querySelector('span').textContent = username;
        const avatar = user?.user_metadata?.avatar_url;
        account.querySelector('img').src = typeof avatar === 'string' && /^https:\/\//i.test(avatar) ? avatar : '/assets/pegasus-crest.svg';
      }
    });

    document.querySelectorAll('.pg-navigation-frame').forEach((frame) => {
      const avatar = user?.user_metadata?.avatar_url;
      const safeAvatar = typeof avatar === 'string' && /^https:\/\//i.test(avatar) ? avatar : '/assets/pegasus-crest.svg';
      const trigger = frame.querySelector('.pg-compact-account');
      if (trigger) {
        trigger.hidden = loading || !user;
        const image = trigger.querySelector('img');
        if (image) image.src = safeAvatar;
        const label = trigger.querySelector('.pg-account-trigger-label');
        if (label) label.textContent = user?.user_metadata?.minecraft_username || 'Account';
      }
      const mobileAccount = frame.querySelector('.pg-mobile-account');
      if (mobileAccount) {
        mobileAccount.querySelector('img').src = safeAvatar;
        mobileAccount.querySelector('.pg-mobile-account-copy').textContent = loading ? 'Loading account…' : (user?.user_metadata?.minecraft_username || (user ? 'Account signed in' : 'Visitor · Explore the realm'));
        mobileAccount.querySelector('.pg-mobile-auth-links').hidden = loading || Boolean(user);
        const mobileTrigger = mobileAccount.querySelector('.pg-mobile-account-trigger');
        mobileTrigger.hidden = loading || !user;
        mobileTrigger.querySelector('img').src = safeAvatar;
        mobileTrigger.querySelector('.pg-account-trigger-label').textContent = user?.user_metadata?.minecraft_username || 'Account';
      }
      renderAccountMenu(frame, user, access);
    });
  }

  async function loadStaffAccess(session) {
    if (!session?.access_token) return { isStaff: false, isAdmin: false };
    try {
      const response = await fetch('/api/staff/me', {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: 'no-store',
      });
      if (!response.ok) return { isStaff: false, isAdmin: false };
      const payload = await response.json();
      return { isStaff: payload.isStaff === true, isAdmin: payload.isAdmin === true };
    } catch (_) {
      return { isStaff: false, isAdmin: false };
    }
  }

  async function initializeAccount() {
    let currentSession = null;
    let access = { isStaff: false, isAdmin: false };
    setAccountState(null, access, true);
    try {
      const client = await getSharedSupabase();
      if (!client) {
        setAccountState(null, access, false);
        return;
      }
      client.auth.onAuthStateChange((event, session) => {
        currentSession = session;
        const user = session?.user || null;
        if (!user) {
          access = { isStaff: false, isAdmin: false };
          setAccountState(null, access, false);
          if (previousUserId && event === 'SIGNED_OUT' && !loggingOut) showGlobalToast('Your session ended. Sign in again to access your account.');
          previousUserId = null;
          return;
        }
        previousUserId = user.id;
        setAccountState(user, access, false);
        // Do not await Supabase requests inside onAuthStateChange; query staff
        // permissions after the callback has returned.
        queueMicrotask(async () => {
          const nextAccess = await loadStaffAccess(session);
          if (currentSession?.user?.id !== user.id) return;
          access = nextAccess;
          setAccountState(user, access, false);
        });
      });
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      currentSession = data.session;
      if (currentSession?.user) {
        previousUserId = currentSession.user.id;
        setAccountState(currentSession.user, access, false);
        access = await loadStaffAccess(currentSession);
        setAccountState(currentSession.user, access, false);
      } else {
        setAccountState(null, access, false);
      }
    } catch (_) {
      setAccountState(null, { isStaff: false, isAdmin: false }, false);
    }
  }

  function showToast(frame, message, kind = '') {
    const toast = frame?.querySelector('.pg-nav-toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.toggle('is-error', kind === 'error');
    toast.classList.add('is-visible');
    window.clearTimeout(toast._hideTimer);
    toast._hideTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3400);
  }

  function showGlobalToast(message) {
    document.querySelectorAll('.pg-navigation-frame').forEach((frame) => showToast(frame, message, 'error'));
  }

  async function copyServerAddress(button, frame) {
    const portal = button.closest('.pg-server-portal');
    const fallback = portal?.querySelector('.pg-copy-fallback') || button.parentElement?.querySelector('.pg-copy-fallback');
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(SERVER_ADDRESS);
      } else {
        const helper = document.createElement('textarea');
        helper.value = SERVER_ADDRESS;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        const copied = document.execCommand('copy');
        helper.remove();
        if (!copied) throw new Error('Clipboard unavailable');
      }
      portal?.classList.add('is-copied');
      const label = button.querySelector('.pg-copy-label');
      if (label) label.textContent = 'IP COPIED';
      else button.textContent = 'IP COPIED';
      showToast(frame, 'IP Copied. See you on the battlefield.');
      window.setTimeout(() => {
        portal?.classList.remove('is-copied');
        if (label) label.textContent = 'COPY IP';
        else button.textContent = 'Copy IP';
      }, 1800);
    } catch (_) {
      if (fallback) {
        fallback.hidden = false;
        fallback.focus();
        fallback.select();
      }
      showToast(frame, 'Copy failed — the server IP is selected for manual copying.', 'error');
    }
  }

  function updateServerStatus(frame, data) {
    const dot = frame.querySelector('[data-server-dot]');
    const label = frame.querySelector('[data-server-label]');
    const players = frame.querySelector('[data-server-players]');
    if (!dot || !label || !players) return;
    const state = data?.state || (data?.online === true ? 'online' : data?.online === false ? 'offline' : 'unavailable');
    dot.className = `pg-status-dot is-${state}`;
    if (state === 'online' || state === 'offline') label.textContent = state === 'online' ? 'Online' : 'Offline';
    else label.textContent = state === 'checking' ? 'Checking' : 'Unavailable';
    const count = Number(data?.players?.online);
    const maximum = Number(data?.players?.max);
    if (Number.isFinite(count) && count >= 0 && data?.players?.online !== null) {
      players.textContent = Number.isFinite(maximum) && maximum > 0 ? `${count.toLocaleString()} / ${maximum.toLocaleString()} players` : `${count.toLocaleString()} players`;
    } else {
      players.textContent = 'Player count unavailable';
    }
    if (state === 'offline') players.textContent = '0 players';
  }

  async function refreshServerStatus() {
    const frames = [...document.querySelectorAll('.pg-header')];
    try {
      const response = await fetch('/api/server-status', { cache: 'no-store' });
      if (!response.ok) throw new Error('Server status unavailable');
      const data = await response.json();
      frames.forEach((header) => updateServerStatus(header, data));
    } catch (_) {
      frames.forEach((header) => updateServerStatus(header, { state: 'unavailable', players: { online: null, max: null } }));
    }
  }

  function updateSoundButtons() {
    document.querySelectorAll('[data-sound-toggle]').forEach((button) => {
      button.textContent = `Sound: ${soundEnabled ? 'On' : 'Off'}`;
      button.setAttribute('aria-pressed', String(soundEnabled));
      const svg = icon('sound');
      button.prepend(svg);
    });
  }

  function playInterfaceSound() {
    if (!soundEnabled) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      const context = new AudioContextClass();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(660, context.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(880, context.currentTime + 0.07);
      gain.gain.setValueAtTime(0.0001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.035, context.currentTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.12);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.13);
      oscillator.addEventListener('ended', () => context.close(), { once: true });
    } catch (_) { /* Audio is decorative; failure never affects navigation. */ }
  }

  function configureHeaderAccountTrigger() {
    document.querySelectorAll('.pg-header-account').forEach((button) => {
      button.addEventListener('click', () => {
        const frame = document.querySelector('.pg-navigation-frame');
        frame?.querySelector('[data-account-toggle]')?.click();
      });
    });
  }

  function addAmbientStars() {
    if (reducedMotion || document.querySelector('.ambient-stars')) return;
    const layer = node('div', 'ambient-stars');
    layer.setAttribute('aria-hidden', 'true');
    const total = window.innerWidth < 640 ? 10 : 18;
    for (let index = 0; index < total; index += 1) {
      const star = node('span');
      star.style.setProperty('--top', `${Math.random() * 100}%`);
      star.style.setProperty('--left', `${Math.random() * 100}%`);
      star.style.setProperty('--size', `${1.5 + Math.random() * 2}px`);
      star.style.setProperty('--opacity', `${0.12 + Math.random() * 0.3}`);
      star.style.setProperty('--duration', `${7 + Math.random() * 9}s`);
      star.style.setProperty('--delay', `${-Math.random() * 8}s`);
      layer.append(star);
    }
    document.body.prepend(layer);
  }

  function addSkipLink() {
    const main = document.querySelector('main');
    if (!main || document.getElementById('pg-main-content')) return;
    main.id = 'pg-main-content';
    main.setAttribute('tabindex', '-1');
    const link = node('a', 'pg-skip-link', 'Skip to main content');
    link.href = '#pg-main-content';
    document.body.prepend(link);
  }

  renderSharedHeader();
  renderNavigation();
  addSkipLink();
  configureHeaderAccountTrigger();
  addAmbientStars();
  try { soundEnabled = localStorage.getItem('pegasus-sounds-enabled') === 'true'; } catch (_) { soundEnabled = false; }
  updateSoundButtons();
  initializeAccount();
  refreshServerStatus();
  statusTimer = window.setInterval(refreshServerStatus, STATUS_REFRESH_MS);
  window.addEventListener('pagehide', () => window.clearInterval(statusTimer), { once: true });
})();
