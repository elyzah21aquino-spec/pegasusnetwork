import { config } from './config.js';
import { withReadOnlyConnection } from './mysql.js';
import { cached } from './cache.js';

const IDENTIFIER = /^[A-Za-z0-9_]+$/;
import { PLAN_METRICS as METRICS, PLAN_PERIODS as PERIODS } from './plan-metrics.js';

function quoteIdentifier(value) {
  if (!IDENTIFIER.test(value)) throw new Error('Unsafe Plan database identifier rejected');
  return `\`${value}\``;
}

function canonicalUuid(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(raw)) return raw;
  if (/^[0-9a-f]{32}$/.test(raw)) return `${raw.slice(0, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}-${raw.slice(16, 20)}-${raw.slice(20)}`;
  return raw || null;
}

function cleanName(value) {
  const name = String(value || '').trim();
  return /^[A-Za-z0-9_]{1,36}$/.test(name) ? name : 'Unknown';
}

function getServerJoin(sessions, servers, sessionAlias = 's', serverAlias = 'sv') {
  if (sessions.columns.has('server_id') && servers.columns.has('id')) {
    return `${sessionAlias}.${quoteIdentifier('server_id')} = ${serverAlias}.${quoteIdentifier('id')}`;
  }
  if (sessions.columns.has('server_uuid') && servers.columns.has('uuid')) {
    return `${sessionAlias}.${quoteIdentifier('server_uuid')} = ${serverAlias}.${quoteIdentifier('uuid')}`;
  }
  return null;
}

function getUserJoin(sessions, users, sessionAlias = 's', userAlias = 'u') {
  if (sessions.columns.has('user_id') && users.columns.has('id')) {
    return `${sessionAlias}.${quoteIdentifier('user_id')} = ${userAlias}.${quoteIdentifier('id')}`;
  }
  if (sessions.columns.has('user_uuid') && users.columns.has('uuid')) {
    return `${sessionAlias}.${quoteIdentifier('user_uuid')} = ${userAlias}.${quoteIdentifier('uuid')}`;
  }
  // Newer Plan schemas store the player UUID directly as plan_sessions.uuid.
  if (sessions.columns.has('uuid') && users.columns.has('uuid')) {
    return `${sessionAlias}.${quoteIdentifier('uuid')} = ${userAlias}.${quoteIdentifier('uuid')}`;
  }
  return null;
}

export class PlanAnalyticsRepository {
  constructor() {
    this.prefix = config.plan.tablePrefix;
    this.serverName = config.plan.serverName;
  }

  async getSchema() {
    return cached('plan:schema', 60_000, async () => {
      const names = ['users', 'servers', 'sessions', 'kills'].map((suffix) => `${this.prefix}${suffix}`);
      if (names.some((name) => !IDENTIFIER.test(name))) throw new Error('Invalid Plan table prefix');
      return withReadOnlyConnection(async (connection) => {
        const placeholders = names.map(() => '?').join(',');
        const [rows] = await connection.execute(
          `SELECT TABLE_NAME AS table_name, COLUMN_NAME AS column_name
             FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${placeholders})
            ORDER BY TABLE_NAME, ORDINAL_POSITION`,
          names,
        );
        const tables = new Map();
        for (const row of rows) {
          const name = String(row.table_name);
          const key = name.toLowerCase();
          if (!tables.has(key)) tables.set(key, { name, columns: new Set() });
          tables.get(key).columns.add(String(row.column_name).toLowerCase());
        }
        const find = (suffix) => tables.get(`${this.prefix}${suffix}`.toLowerCase()) || null;
        const schema = { users: find('users'), servers: find('servers'), sessions: find('sessions'), kills: find('kills') };
        const baseOk = schema.users?.columns.has('uuid') && schema.users?.columns.has('name')
          && schema.servers?.columns.has('name') && schema.sessions?.columns.has('session_start')
          && schema.sessions?.columns.has('id') && schema.sessions?.columns.has('session_end')
          && getUserJoin(schema.sessions, schema.users) && getServerJoin(schema.sessions, schema.servers);
        if (!baseOk) {
          const error = new Error('No compatible Plan analytics schema was found');
          error.code = 'PLAN_SCHEMA_NOT_FOUND';
          error.detectedTables = [...tables.values()].map((table) => table.name);
          throw error;
        }
        schema.hasPvpKills = Boolean(schema.kills?.columns.has('killer_uuid') && schema.kills?.columns.has('date')
          && ((schema.kills?.columns.has('server_uuid') && schema.servers.columns.has('uuid'))
            || (schema.kills?.columns.has('server_id') && schema.servers.columns.has('id'))));
        schema.metrics = {
          playtime: schema.sessions.columns.has('session_start') && schema.sessions.columns.has('session_end'),
          kills: schema.hasPvpKills,
          deaths: schema.sessions.columns.has('deaths'),
          mob_kills: schema.sessions.columns.has('mob_kills'),
          sessions: true,
        };
        schema.detectedTables = [...tables.values()].map((table) => ({ name: table.name, columns: [...table.columns] }));
        return schema;
      });
    });
  }

  async assertServerExists(connection, schema) {
    const [rows] = await connection.execute(
      `SELECT ${quoteIdentifier('id')} AS id FROM ${quoteIdentifier(schema.servers.name)} WHERE ${quoteIdentifier('name')} = ? LIMIT 1`,
      [this.serverName],
    );
    if (!rows.length) {
      const error = new Error(`Configured Plan server '${this.serverName}' was not found.`);
      error.code = 'PLAN_SERVER_NOT_FOUND';
      throw error;
    }
  }

  async ping() {
    const schema = await this.getSchema();
    return withReadOnlyConnection(async (connection) => {
      const [rows] = await connection.execute(
        `SELECT ${quoteIdentifier('id')} AS id, ${quoteIdentifier('name')} AS name
           FROM ${quoteIdentifier(schema.servers.name)} WHERE ${quoteIdentifier('name')} = ? LIMIT 2`,
        [this.serverName],
      );
      return {
        connected: true,
        compatible: true,
        serverFound: rows.length > 0,
        serverName: this.serverName,
        availableMetrics: Object.entries(schema.metrics).filter(([, available]) => available).map(([key]) => key),
      };
    });
  }

  async getOverview() {
    return cached(`plan:overview:${this.serverName}`, config.plan.cacheTtlMs, async () => {
      const schema = await this.getSchema();
      return withReadOnlyConnection(async (connection) => {
        await this.assertServerExists(connection, schema);
        const s = schema.sessions;
        const u = schema.users;
        const sv = schema.servers;
        const userJoin = getUserJoin(s, u);
        const serverJoin = getServerJoin(s, sv);
        const [rows] = await connection.execute(
          `SELECT COUNT(DISTINCT u.${quoteIdentifier('uuid')}) AS tracked_players,
                  COUNT(DISTINCT s.${quoteIdentifier('id')}) AS total_sessions,
                  MAX(COALESCE(NULLIF(s.${quoteIdentifier('session_end')}, 0), s.${quoteIdentifier('session_start')})) AS last_activity_ms
             FROM ${quoteIdentifier(s.name)} s
             JOIN ${quoteIdentifier(u.name)} u ON ${userJoin}
             JOIN ${quoteIdentifier(sv.name)} sv ON ${serverJoin}
            WHERE sv.${quoteIdentifier('name')} = ?`,
          [this.serverName],
        );
        const row = rows[0] || {};
        return {
          trackedPlayers: Number(row.tracked_players || 0),
          totalSessions: Number(row.total_sessions || 0),
          lastActivity: Number(row.last_activity_ms) > 0 ? new Date(Number(row.last_activity_ms)).toISOString() : null,
          serverName: this.serverName,
          updatedAt: new Date().toISOString(),
        };
      });
    });
  }

  async getLeaderboard({ metric = 'playtime', period = 'all', query = '', page = 1, limit = 25 } = {}) {
    const schema = await this.getSchema();
    if (!METRICS[metric] || !schema.metrics[metric]) {
      const error = new Error('The selected leaderboard metric is not available in this Plan database.');
      error.code = 'PLAN_METRIC_UNAVAILABLE';
      throw error;
    }
    if (!Object.hasOwn(PERIODS, period)) period = 'all';
    const q = String(query || '').trim().slice(0, 36);
    const safePage = Math.max(1, Math.min(10000, Number(page) || 1));
    const safeLimit = Math.max(5, Math.min(100, Number(limit) || 25));
    const cacheKey = `plan:leaderboard:${this.serverName}:${metric}:${period}:${q.toLowerCase()}:${safePage}:${safeLimit}`;

    return cached(cacheKey, config.plan.cacheTtlMs, async () => withReadOnlyConnection(async (connection) => {
      await this.assertServerExists(connection, schema);
      const s = schema.sessions;
      const u = schema.users;
      const sv = schema.servers;
      const userJoin = getUserJoin(s, u);
      const serverJoin = getServerJoin(s, sv);
      const params = [this.serverName];
      let periodClause = '';
      const cutoff = PERIODS[period] ? Date.now() - PERIODS[period] : 0;
      if (cutoff) {
        periodClause = ` AND s.${quoteIdentifier('session_start')} >= ?`;
        params.push(cutoff);
      }
      const searchClause = q ? ` AND (u.${quoteIdentifier('name')} LIKE ? OR u.${quoteIdentifier('uuid')} LIKE ?)` : '';
      if (q) params.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`, `%${q}%`);

      const sessionFields = [
        'u.' + quoteIdentifier('uuid') + ' AS uuid',
        'u.' + quoteIdentifier('name') + ' AS name',
        'COUNT(s.' + quoteIdentifier('id') + ') AS sessions',
        (s.columns.has('deaths') ? 'SUM(COALESCE(s.' + quoteIdentifier('deaths') + ',0))' : '0') + ' AS deaths',
        (s.columns.has('mob_kills') ? 'SUM(COALESCE(s.' + quoteIdentifier('mob_kills') + ',0))' : '0') + ' AS mob_kills',
        `SUM(GREATEST(0, (CASE WHEN s.${quoteIdentifier('session_end')} IS NULL OR s.${quoteIdentifier('session_end')} = 0 OR s.${quoteIdentifier('session_end')} < s.${quoteIdentifier('session_start')} THEN ? ELSE s.${quoteIdentifier('session_end')} END) - s.${quoteIdentifier('session_start')} - ${s.columns.has('afk_time') ? `COALESCE(s.${quoteIdentifier('afk_time')},0)` : '0'})) AS playtime_ms`,
        `MAX(CASE WHEN s.${quoteIdentifier('session_end')} IS NULL OR s.${quoteIdentifier('session_end')} = 0 OR s.${quoteIdentifier('session_end')} < s.${quoteIdentifier('session_start')} THEN ? ELSE s.${quoteIdentifier('session_end')} END) AS last_seen_ms`,
      ];
      const nowMs = Date.now();
      const sessionSql = `SELECT ${sessionFields.join(', ')}
                            FROM ${quoteIdentifier(s.name)} s
                            JOIN ${quoteIdentifier(u.name)} u ON ${userJoin}
                            JOIN ${quoteIdentifier(sv.name)} sv ON ${serverJoin}
                           WHERE sv.${quoteIdentifier('name')} = ?${periodClause}${searchClause}
                           GROUP BY u.${quoteIdentifier('uuid')}, u.${quoteIdentifier('name')}`;
      // The two CASE timestamp values are bound before server/period/search values.
      const sessionParams = [nowMs, nowMs, ...params];
      const [sessionRows] = await connection.execute(sessionSql, sessionParams);
      const players = new Map(sessionRows.map((row) => [canonicalUuid(row.uuid), {
        uuid: canonicalUuid(row.uuid),
        name: cleanName(row.name),
        playtimeMs: Math.max(0, Number(row.playtime_ms || 0)),
        pvpKills: 0,
        deaths: Math.max(0, Number(row.deaths || 0)),
        mobKills: Math.max(0, Number(row.mob_kills || 0)),
        sessions: Math.max(0, Number(row.sessions || 0)),
        lastSeen: Number(row.last_seen_ms) > 0 ? new Date(Number(row.last_seen_ms)).toISOString() : null,
      }]));

      if (schema.hasPvpKills && players.size) {
        const k = schema.kills;
        const killServerJoin = k.columns.has('server_uuid')
          ? `k.${quoteIdentifier('server_uuid')} = sv.${quoteIdentifier('uuid')}`
          : `k.${quoteIdentifier('server_id')} = sv.${quoteIdentifier('id')}`;
        const ids = [...players.keys()];
        const killParams = [this.serverName];
        let killPeriod = '';
        if (cutoff) { killPeriod = ` AND k.${quoteIdentifier('date')} >= ?`; killParams.push(cutoff); }
        killParams.push(...ids);
        const placeholders = ids.map(() => '?').join(',');
        const [killRows] = await connection.execute(
          `SELECT k.${quoteIdentifier('killer_uuid')} AS uuid, COUNT(*) AS total_kills
             FROM ${quoteIdentifier(k.name)} k
             JOIN ${quoteIdentifier(sv.name)} sv ON ${killServerJoin}
            WHERE sv.${quoteIdentifier('name')} = ?${killPeriod}
              AND k.${quoteIdentifier('killer_uuid')} IN (${placeholders})
            GROUP BY k.${quoteIdentifier('killer_uuid')}`,
          killParams,
        );
        for (const row of killRows) {
          const player = players.get(canonicalUuid(row.uuid));
          if (player) player.pvpKills = Math.max(0, Number(row.total_kills || 0));
        }
      }

      const rows = [...players.values()];
      const metricValue = (row) => ({
        playtime: row.playtimeMs,
        kills: row.pvpKills,
        deaths: row.deaths,
        mob_kills: row.mobKills,
        sessions: row.sessions,
      })[metric];
      rows.sort((a, b) => metricValue(b) - metricValue(a) || b.playtimeMs - a.playtimeMs || a.name.localeCompare(b.name));
      const total = rows.length;
      const start = (safePage - 1) * safeLimit;
      const items = rows.slice(start, start + safeLimit).map((row, index) => ({
        rank: start + index + 1,
        ...row,
        value: metricValue(row),
      }));
      return {
        metric,
        metricLabel: METRICS[metric].label,
        metricDescription: METRICS[metric].description,
        period,
        serverName: this.serverName,
        total,
        page: safePage,
        limit: safeLimit,
        pages: Math.ceil(total / safeLimit),
        availableMetrics: Object.entries(schema.metrics).filter(([, available]) => available).map(([key]) => key),
        players: items,
        updatedAt: new Date().toISOString(),
      };
    }));
  }
}

