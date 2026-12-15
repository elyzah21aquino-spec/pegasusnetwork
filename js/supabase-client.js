/* Creates the ONE Supabase client the whole site shares and exposes it as window.PEGASUS_SUPABASE_CLIENT.
   Must load (not deferred) before the adapter scripts. Credentials come from js/supabase-config.js. */
(() => {
  'use strict';
  if (window.PEGASUS_SUPABASE_CLIENT) return;
  const cfg = window.PEGASUS_SUPABASE_CONFIG || {};
  const url = String(cfg.url || '').trim();
  const key = String(cfg.anonKey || '').trim();
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url) || key.length < 20) {
    window.PEGASUS_SUPABASE_ERROR = 'missing-config';
    console.warn('[PegasusPvP] Add your Supabase URL and public anon key to js/supabase-config.js.');
    return;
  }
  if (/service_role/i.test(key)) { window.PEGASUS_SUPABASE_ERROR = 'unsafe-key'; console.error('[PegasusPvP] Never use a service_role key in the browser.'); return; }
  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    window.PEGASUS_SUPABASE_ERROR = 'library-blocked';
    console.warn('[PegasusPvP] The Supabase library did not load (network or ad-blocker).');
    return;
  }
  window.PEGASUS_SUPABASE_CLIENT = window.supabase.createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
})();
