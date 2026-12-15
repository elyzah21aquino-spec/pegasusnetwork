'use strict';
/**
 * Exports LiteBans punishments from MySQL to data/punishments.json for the static GitHub Pages site.
 * Runs inside GitHub Actions. Credentials come from repository secrets (env vars) only.
 * SELECT-only, session forced READ ONLY. IP addresses are never written to the file.
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const e = process.env;
let host = e.LITEBANS_DB_HOST || '', port = parseInt(e.LITEBANS_DB_PORT || '3306', 10);
if ((host.match(/:/g) || []).length === 1) { const [h, p] = host.split(':'); if (/^\d+$/.test(p)) { host = h; port = +p; } }
const cfg = {
  host, port, user: e.LITEBANS_DB_USER || '', password: e.LITEBANS_DB_PASS || '', database: e.LITEBANS_DB_NAME || '',
  px: (e.LITEBANS_TABLE_PREFIX || 'litebans_').replace(/[^A-Za-z0-9_]/g, ''),
  consoleName: e.LITEBANS_CONSOLE_NAME || 'Console',
  perType: Math.max(50, Math.min(20000, parseInt(e.LITEBANS_EXPORT_LIMIT || '5000', 10) || 5000)),
};
const TABLES = ['bans', 'mutes', 'warnings', 'kicks'];
const bit = v => (Buffer.isBuffer(v) ? v[0] === 1 : v === true || Number(v) === 1);
const clean = v => String(v == null ? '' : v).replace(/[\x00-\x1f]/g, ' ').trim();
const iso = ms => { ms = Number(ms) || 0; return ms > 0 ? new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z') : null; };

function explain(err) {
  const c = err && err.code;
  if (c === 'ER_ACCESS_DENIED_ERROR') return 'auth_failed: wrong database username or password (check the LITEBANS_DB_USER / LITEBANS_DB_PASS secrets).';
  if (c === 'ER_BAD_DB_ERROR') return 'unknown_database: LITEBANS_DB_NAME does not exist on the server.';
  if (c === 'ER_NO_SUCH_TABLE') return 'missing_tables: LiteBans tables not found (check LITEBANS_TABLE_PREFIX and that LiteBans has started once on this database).';
  if (c === 'ER_TABLEACCESS_DENIED_ERROR' || c === 'ER_DBACCESS_DENIED_ERROR') return 'permission_denied: the database user cannot read the LiteBans tables.';
  if (['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'EHOSTUNREACH', 'ER_HOST_NOT_PRIVILEGED'].includes(c))
    return 'connection_failed: cannot reach the database. In the Shockbyte panel allow remote connections for the database user (allowed host "%"), and check LITEBANS_DB_HOST / PORT.';
  return 'db_error: ' + (c || 'unknown') + ' (see logs above).';
}

(async () => {
  if (!cfg.host || !cfg.user || !cfg.database) { console.error('not_configured: set the LITEBANS_DB_* repository secrets.'); process.exit(1); }
  const now = Date.now();
  let conn;
  try {
    conn = await mysql.createConnection({ host: cfg.host, port: cfg.port, user: cfg.user, password: cfg.password, database: cfg.database, charset: 'utf8mb4', connectTimeout: 15000 });
    await conn.query('SET SESSION TRANSACTION READ ONLY');
    const nameSub = `(SELECT h.\`name\` FROM \`${cfg.px}history\` h WHERE h.\`uuid\` = t.\`uuid\` ORDER BY h.\`date\` DESC LIMIT 1) AS player_name`;
    const one = async sql => Number((await conn.query(sql))[0][0].n);
    const act = `(\`active\` = 1 AND (\`until\` <= 0 OR \`until\` > ${now}))`;

    const shape = (r, ty) => {
      const until = r.until != null ? Number(r.until) : 0;
      const permanent = ty !== 'kicks' && until < 0, hasExpiry = until > 0;
      const activeFlag = r.active == null || bit(r.active);
      const removedBy = String(r.removed_by_name || '');
      const auto = removedBy === '#expired';
      const manual = (removedBy !== '' && !auto) || (!!r.removed_by_date && !auto);
      let st, label;
      if (ty === 'kicks') { st = 'recorded'; label = 'Kicked'; }
      else if (manual) { st = 'removed'; label = 'Removed'; }
      else if (auto || (hasExpiry && until <= now) || !activeFlag) { st = 'expired'; label = 'Expired'; }
      else if (permanent) { st = 'permanent'; label = 'Permanent'; }
      else { st = 'active'; label = ty === 'warnings' ? 'Warned' : 'Active'; }
      let staff = clean(r.banned_by_name);
      if (!staff || staff.toLowerCase() === cfg.consoleName.toLowerCase()) staff = cfg.consoleName;
      const word = { bans: 'Ban', mutes: 'Mute', warnings: 'Warning' }[ty] || '';
      const undo = { bans: 'Unbanned', mutes: 'Unmuted', warnings: 'Removed' }[ty] || 'Removed';
      let exp = null;
      if (ty === 'kicks') exp = '—';
      else { if (permanent) exp = 'Permanent ' + word; if (manual) { const by = clean(removedBy || cfg.consoleName); exp = permanent ? `${exp} (${undo} by ${by})` : `${undo} by ${by}`; } }
      return {
        id: r.id != null ? Number(r.id) : null, type: ty, ip_punishment: ty === 'bans' && bit(r.ipban),
        player_name: clean(r.player_name) || 'Unknown', uuid: clean(r.uuid),
        reason: clean(r.reason) || 'No reason provided', staff_name: staff,
        issued_at: iso(r.time), expires_at: hasExpiry ? iso(until) : null, expires_at_label: exp,
        server: clean(r.server_scope || '*') || '*', status: st, status_label: label,
      };
    };

    const counts = {}, records = {};
    for (const t of TABLES) {
      counts[t] = await one(`SELECT COUNT(*) AS n FROM \`${cfg.px}${t}\``);
      const [rows] = await conn.query(`SELECT t.*, ${nameSub} FROM \`${cfg.px}${t}\` t ORDER BY t.\`time\` DESC LIMIT ${cfg.perType}`);
      records[t] = rows.map(r => shape(r, t));
    }
    const activeBans = await one(`SELECT COUNT(*) AS n FROM \`${cfg.px}bans\` WHERE ${act}`);
    const activeMutes = await one(`SELECT COUNT(*) AS n FROM \`${cfg.px}mutes\` WHERE ${act}`);
    const latest = TABLES.flatMap(t => records[t].slice(0, 10)).sort((a, b) => String(b.issued_at).localeCompare(String(a.issued_at))).slice(0, 10);
    const seen = new Set(), recent = [];
    for (const r of latest) { if (!r.uuid || seen.has(r.uuid)) continue; seen.add(r.uuid); recent.push({ player_name: r.player_name, uuid: r.uuid, type: r.type, issued_at: r.issued_at }); }

    const out = {
      ok: true, generated_at: new Date(now).toISOString(), counts,
      stats: {
        totals: { ...counts, all: TABLES.reduce((s, t) => s + counts[t], 0) },
        active: { bans: activeBans, mutes: activeMutes },
        expired: { bans: counts.bans - activeBans, mutes: counts.mutes - activeMutes, total: counts.bans - activeBans + counts.mutes - activeMutes },
        recent_players: recent, latest_activity: latest,
      },
      records,
    };
    fs.mkdirSync('data', { recursive: true });
    fs.writeFileSync(path.join('data', 'punishments.json'), JSON.stringify(out));
    console.log('Exported', TABLES.map(t => `${t}: ${records[t].length}/${counts[t]}`).join(', '));
  } catch (err) {
    console.error('::error::' + explain(err));
    console.error(err && err.code, err && err.message && err.message.replace(cfg.password || '\u0000', '***'));
    process.exit(1);
  } finally { if (conn) conn.end().catch(() => {}); }
})();
