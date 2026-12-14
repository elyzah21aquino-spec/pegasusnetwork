/* Session bridge for existing Supabase deployments. Does not create a client. */
(() => {
  'use strict';
  const client = window.PEGASUS_SUPABASE_CLIENT;
  if (!client?.auth) return;

  function publish(user) {
    const existing = window.PEGASUS_AUTH && typeof window.PEGASUS_AUTH === 'object' ? window.PEGASUS_AUTH : {};
    if (user) {
      const metadata = user.user_metadata || {};
      window.PEGASUS_AUTH = {
        ...existing,
        authenticated: true,
        id: user.id,
        user,
        username: metadata.username || metadata.display_name || existing.username || 'Player',
        displayName: metadata.username || metadata.display_name || existing.displayName || 'Player'
      };
    } else {
      window.PEGASUS_AUTH = { ...existing, authenticated: false, id: null, user: null };
    }
    window.dispatchEvent(new CustomEvent('pegasus:auth-changed'));
  }

  client.auth.getSession().then(({ data, error }) => {
    if (error) console.warn('[PegasusPvP] Could not restore the existing session.', error);
    publish(data?.session?.user || null);
  }).catch(error => console.warn('[PegasusPvP] Session check failed.', error));

  client.auth.onAuthStateChange((_event, session) => publish(session?.user || null));
})();
