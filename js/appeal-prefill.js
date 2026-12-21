/* Prefills the appeal form from non-sensitive query parameters: ?player=<name>&type=<ban|mute|...> */
(() => {
  'use strict';

  const NAME_RE = /^[A-Za-z0-9_]{1,16}$/;
  const TYPES = {
    ban: 'Ban', bans: 'Ban',
    mute: 'Mute', mutes: 'Mute',
    warning: 'Warning', warnings: 'Warning',
    'staff blacklist': 'Staff Blacklist', blacklist: 'Staff Blacklist',
    strike: 'Strike',
    vpn: 'VPN Blockage', 'vpn blockage': 'VPN Blockage'
  };

  let params;
  try { params = new URLSearchParams(location.search); } catch (_) { return; }

  const player = (params.get('player') || '').trim();
  if (player && NAME_RE.test(player)) {
    const user = document.getElementById('appealUsername');
    if (user) {
      user.value = player;
      user.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  const type = (params.get('type') || '').trim().toLowerCase();
  const mapped = TYPES[type];
  if (mapped) {
    const select = document.getElementById('appealType');
    if (select) {
      const has = Array.from(select.options).some(option => option.value === mapped);
      if (has) {
        select.value = mapped;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  }
})();
