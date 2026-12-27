(() => {
  'use strict';

  const serverAddress = 'play.pegasuspvp.net';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function renderSharedHeader() {
    document.querySelectorAll('[data-site-header]').forEach((mount) => {
      const section = mount.dataset.headerSection || 'CUSTOM KITPVP · JAVA 1.8.9';
      const header = document.createElement('header');
      header.className = 'hero-header site-header';
      header.setAttribute('role', 'banner');
      header.innerHTML = `
        <nav class="account-actions" aria-label="Account navigation">
          <a class="account-link login-link" href="/login">LOG IN</a>
          <a class="account-link register register-link" href="/register">REGISTER</a>
        </nav>
        <div class="hero-inner header-inner">
          <a class="brand-lockup" href="/" aria-label="PEGASUSPVP home">
            <img class="brand-emblem" src="/assets/pegasus-crest.svg" alt="" width="112" height="112" fetchpriority="high">
            <span class="brand-copy">
              <span class="brand-name">PEGASUSPVP</span>
              <span class="brand-caption">GRIND. DOMINATE.</span>
            </span>
          </a>
          <div class="server-callout">
            <span class="header-note"><b>${section}</b></span>
            <button class="play-button header-play-button" type="button" data-unified-copy-ip>
              <span class="play-button-icon" aria-hidden="true">▶</span> PLAY NOW
            </button>
            <span class="server-address-line"><span>SERVER IP</span><strong>play.pegasuspvp.net</strong></span>
          </div>
        </div>`;
      mount.replaceWith(header);
    });
  }

  function addAmbientStars() {
    if (reducedMotion || document.querySelector('.ambient-stars')) return;
    const layer = document.createElement('div');
    layer.className = 'ambient-stars';
    layer.setAttribute('aria-hidden', 'true');
    const total = window.innerWidth < 640 ? 12 : 24;
    for (let index = 0; index < total; index += 1) {
      const star = document.createElement('span');
      star.style.setProperty('--top', `${Math.random() * 100}%`);
      star.style.setProperty('--left', `${Math.random() * 100}%`);
      star.style.setProperty('--size', `${1.5 + Math.random() * 2.5}px`);
      star.style.setProperty('--opacity', `${0.16 + Math.random() * 0.34}`);
      star.style.setProperty('--duration', `${5 + Math.random() * 8}s`);
      star.style.setProperty('--delay', `${-Math.random() * 8}s`);
      star.style.setProperty('--drift', `${-12 + Math.random() * 24}px`);
      layer.appendChild(star);
    }
    document.body.prepend(layer);
  }

  function configureNavigation() {
    document.querySelectorAll('.main-nav').forEach((nav, index) => {
      if (!nav.id) nav.id = `pegasus-main-nav-${index + 1}`;
      if (!nav.querySelector('a[href="/support"]')) {
        const supportLink = document.createElement('a');
        supportLink.href = '/support';
        supportLink.textContent = 'Support';
        const punishmentsLink = [...nav.querySelectorAll('a[href]')].find((link) => {
          try { return new URL(link.getAttribute('href'), window.location.origin).pathname.replace(/\/$/, '') === '/punishments'; }
          catch (_) { return false; }
        });
        if (punishmentsLink) punishmentsLink.after(supportLink);
        else nav.append(supportLink);
      }
      const currentPath = window.location.pathname.replace(/\/$/, '') || '/';
      nav.querySelectorAll('a[href]').forEach((link) => {
        try {
          const target = new URL(link.getAttribute('href'), window.location.origin).pathname.replace(/\/$/, '') || '/';
          if (target === currentPath || (currentPath === '/index.html' && target === '/')) {
            link.setAttribute('aria-current', 'page');
          } else {
            link.removeAttribute('aria-current');
          }
        } catch (_) { /* Keep the authored link unchanged if it is not a URL. */ }
      });
      if (nav.parentElement && !nav.parentElement.querySelector('.nav-toggle')) {
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'nav-toggle';
        toggle.textContent = 'Navigation';
        toggle.setAttribute('aria-controls', nav.id);
        const mobile = window.matchMedia('(max-width: 640px)').matches;
        toggle.setAttribute('aria-expanded', String(!mobile));
        if (mobile) nav.classList.add('is-collapsed');
        toggle.addEventListener('click', () => {
          const expanded = toggle.getAttribute('aria-expanded') === 'true';
          toggle.setAttribute('aria-expanded', String(!expanded));
          nav.classList.toggle('is-collapsed', expanded);
        });
        const breakpoint = window.matchMedia('(max-width: 640px)');
        breakpoint.addEventListener?.('change', (event) => {
          nav.classList.toggle('is-collapsed', event.matches);
          toggle.setAttribute('aria-expanded', String(!event.matches));
        });
        nav.parentElement.insertBefore(toggle, nav);
      }
    });
  }

  async function copyServerAddress(button) {
    const original = button.textContent;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(serverAddress);
      } else {
        const input = document.createElement('textarea');
        input.value = serverAddress;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        const copied = document.execCommand('copy');
        input.remove();
        if (!copied) throw new Error('Clipboard unavailable');
      }
      button.textContent = 'IP COPIED';
    } catch (_) {
      button.textContent = serverAddress;
    }
    window.setTimeout(() => { button.textContent = original; }, 1600);
  }

  function configureCopyButtons() {
    document.querySelectorAll('[data-unified-copy-ip]').forEach((button) => {
      button.addEventListener('click', () => copyServerAddress(button));
    });
  }

  renderSharedHeader();
  addAmbientStars();
  configureNavigation();
  configureCopyButtons();
})();
