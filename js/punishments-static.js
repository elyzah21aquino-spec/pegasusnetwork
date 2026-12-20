/* Static punishment adapter: reads data/punishments.json (exported from LiteBans by GitHub Actions).
   Exposes window.PEGASUS_PUNISHMENTS.lookup() and .stats() used by punishment.html. */
(function () {
  var cache = null, cacheAt = 0;
  async function load(signal) {
    if (cache && Date.now() - cacheAt < 20000) return cache;
    var res;
    try { res = await fetch('data/punishments.json?t=' + Math.floor(Date.now() / 60000), { cache: 'no-store', signal: signal }); }
    catch (e) { if (e && e.name === 'AbortError') throw e; throw new Error('Could not load punishment data. Check your connection and try again.'); }
    if (!res.ok) throw new Error('Punishment data has not been published yet. Run the "Deploy website" workflow in GitHub Actions and check it passed.');
    var d; try { d = await res.json(); } catch (e) { throw new Error('Punishment data file is invalid. Re-run the "Deploy website" workflow.'); }
    cache = d; cacheAt = Date.now(); return d;
  }
  function fresh(r) { // statuses were computed at export time; re-check expiry now
    if (r.status === 'active' && r.expires_at && Date.parse(r.expires_at) <= Date.now()) {
      return Object.assign({}, r, { status: 'expired', status_label: 'Expired' });
    }
    return r;
  }
  window.PEGASUS_PUNISHMENTS = {
    lookup: async function (o) {
      var d = await load(o.signal), type = o.type || 'bans', q = String(o.username || '').trim(), rows = (d.records[type] || []).map(fresh), m;
      if (q) {
        if ((m = q.match(/^#?(\d{1,10})$/))) { var id = Number(m[1]); rows = rows.filter(function (r) { return r.id === id; }); }
        else if (/^[0-9a-fA-F]{8}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{12}$/.test(q)) {
          var u = q.replace(/-/g, '').toLowerCase(); rows = rows.filter(function (r) { return r.uuid.replace(/-/g, '').toLowerCase() === u; });
        } else { var n = q.toLowerCase(); rows = rows.filter(function (r) { return r.player_name.toLowerCase() === n; }); }
      }
      if (o.status === 'active') rows = rows.filter(function (r) { return r.status === 'active' || r.status === 'permanent'; });
      if (o.status === 'expired') rows = rows.filter(function (r) { return r.status === 'expired' || r.status === 'removed'; });
      var out = rows.slice(0, 50);
      return { ok: true, count: out.length, counts: d.counts, punishments: out, generated_at: d.generated_at };
    },
    stats: async function () { var d = await load(); return Object.assign({ ok: true, generated_at: d.generated_at }, d.stats); }
  };
})();
