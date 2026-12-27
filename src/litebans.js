import { config } from './config.js';
import { withReadOnlyConnection } from './mysql.js';
import { cached } from './cache.js';
import { getPunishmentStatus } from './punishment-status.js';

const TYPES = Object.freeze([
  { key: 'ban', suffix: 'bans' },
  { key: 'mute', suffix: 'mutes' },
  { key: 'warning', suffix: 'warnings' },
  { key: 'kick', suffix: 'kicks' },
]);
const UUID_DASHED = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_COMPACT = /^[0-9a-f]{32}$/i;
const NAME_PATTERN = /^[A-Za-z0-9_]{1,16}$/;
const IDENTIFIER = /^[A-Za-z0-9_]+$/;

function compactUuidToDashed(value) {
  const v = value.toLowerCase();
  return `${v.slice(0, 8)}-${v.slice(8, 12)}-${v.slice(12, 16)}-${v.slice(16, 20)}-${v.slice(20)}`;
}

function canonicalUuid(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (UUID_DASHED.test(raw)) return raw;
  if (UUID_COMPACT.test(raw)) return compactUuidToDashed(raw);
  return null;
}

function databaseUuidVariants(uuids) {
  return [...new Set(uuids.flatMap((uuid) => {
    const canonical = canonicalUuid(uuid);
    return canonical ? [canonical, canonical.replaceAll('-', '')] : [];
  }))];
}

function quoteIdentifier(value) {
  if (!IDENTIFIER.test(value)) throw new Error('Unsafe database identifier rejected');
  return `\`${value}\``;
}

function columnExpr(columns, column, alias, fallback = 'NULL') {
  return columns.has(column) ? `${quoteIdentifier(column)} AS ${quoteIdentifier(alias)}` : `${fallback} AS ${quoteIdentifier(alias)}`;
}

function nullableText(value) {
  const text = value == null ? '' : String(value).trim();
  return !text || text === '#' || text.toLowerCase() === 'null' ? null : text;
}

function dateToIso(value) {
  if (value == null || value === '' || value === 0 || value === '0') return null;
  const numeric = Number(value);
  const date = Number.isFinite(numeric) && numeric > 0 ? new Date(numeric) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function normalizeRow(row, playerName) {
  return {
    id: String(row.id),
    key: `${row.type}:${row.id}`,
    type: row.type,
    playerName: playerName || canonicalUuid(row.uuid) || row.uuid || 'Unknown player',
    playerUuid: canonicalUuid(row.uuid) || row.uuid || null,
    reason: row.reason || 'No reason provided',
    staffName: nullableText(row.staff_name) || nullableText(row.staff_uuid) || 'Console',
    staffUuid: nullableText(row.staff_uuid),
    issuedAt: Number(row.issued_at_ms) > 0 ? new Date(Number(row.issued_at_ms)).toISOString() : null,
    expiresAt: Number(row.until_ms) > 0 ? new Date(Number(row.until_ms)).toISOString() : null,
    isPermanent: row.until_ms !== null && row.until_ms !== undefined && Number(row.until_ms) <= 0 && row.type !== 'kick',
    activeFlag: Number(row.active_flag ?? 1),
    revokedBy: nullableText(row.revoked_by_name) || nullableText(row.revoked_by_uuid),
    revokedReason: nullableText(row.revoked_reason),
    revokedAt: dateToIso(row.revoked_at_ms),
    status: getPunishmentStatus(row),
    server: row.server_scope || row.server_origin || null,
  };
}

export class LiteBansRepository {
  constructor() {
    this.prefix = config.mysql.tablePrefix;
  }

  async getSchema() {
    return cached('litebans:schema', 60_000, async () => {
      const candidates = [
        ...TYPES.map((type) => `${this.prefix}${type.suffix}`),
        `${this.prefix}history`,
      ];
      for (const table of candidates) {
        if (!IDENTIFIER.test(table)) throw new Error('Configured LiteBans table prefix contains invalid characters');
      }
      return withReadOnlyConnection(async (connection) => {
        const placeholders = candidates.map(() => '?').join(',');
        const [rows] = await connection.execute(
          `SELECT TABLE_NAME AS table_name, COLUMN_NAME AS column_name
             FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (${placeholders})
            ORDER BY TABLE_NAME, ORDINAL_POSITION`,
          candidates,
        );
        const tables = new Map();
        for (const row of rows) {
          const tableName = String(row.table_name);
          const key = tableName.toLowerCase();
          if (!tables.has(key)) tables.set(key, { name: tableName, columns: new Set() });
          tables.get(key).columns.add(String(row.column_name).toLowerCase());
        }
        const tableMap = {};
        for (const type of TYPES) {
          const found = tables.get(`${this.prefix}${type.suffix}`.toLowerCase());
          if (found) tableMap[type.key] = found;
        }
        const history = tables.get(`${this.prefix}history`.toLowerCase()) || null;
        const usable = Object.entries(tableMap).filter(([, table]) => table.columns.has('id') && table.columns.has('uuid') && table.columns.has('time'));
        if (!usable.length) {
          const names = [...tables.values()].map((table) => table.name);
          const error = new Error('No compatible LiteBans punishment tables were found');
          error.code = 'LITEBANS_SCHEMA_NOT_FOUND';
          error.detectedTables = names;
          throw error;
        }
        return { tableMap, history, detectedTables: [...tables.values()].map((table) => ({ name: table.name, columns: [...table.columns] })) };
      });
    });
  }

  async ping() {
    await withReadOnlyConnection(async (connection) => {
      await connection.query('SELECT 1 AS ok');
    });
    const schema = await this.getSchema();
    return {
      connected: true,
      compatible: true,
      punishmentTables: Object.keys(schema.tableMap),
      playerHistoryAvailable: Boolean(schema.history?.columns.has('uuid') && schema.history?.columns.has('name')),
    };
  }

  async lookupUUIDs(search, schema) {
    const q = String(search || '').trim();
    if (!q) return null;
    if (UUID_DASHED.test(q) || UUID_COMPACT.test(q)) return [canonicalUuid(q)];
    if (!NAME_PATTERN.test(q)) return [];
    if (!schema.history || !schema.history.columns.has('name') || !schema.history.columns.has('uuid')) return [];

    const history = schema.history;
    const orderColumn = history.columns.has('date') ? 'date' : history.columns.has('id') ? 'id' : null;
    const orderExpr = orderColumn ? `MAX(${quoteIdentifier(orderColumn)})` : quoteIdentifier('uuid');
    return withReadOnlyConnection(async (connection) => {
      const [rows] = await connection.execute(
        `SELECT ${quoteIdentifier('uuid')} AS uuid
           FROM ${quoteIdentifier(history.name)}
          WHERE ${quoteIdentifier('name')} LIKE ?
          GROUP BY ${quoteIdentifier('uuid')}
          ORDER BY ${orderExpr} DESC
          LIMIT 25`,
        [`${q.replace(/[\\%_]/g, '\\$&')}%`],
      );
      return [...new Set(rows.map((row) => canonicalUuid(row.uuid)).filter(Boolean))];
    });
  }

  async getPlayerNames(uuids, schema) {
    const clean = [...new Set(uuids.map(canonicalUuid).filter(Boolean))];
    if (!clean.length || !schema.history || !schema.history.columns.has('uuid') || !schema.history.columns.has('name')) return new Map();
    const history = schema.history;
    const databaseUuids = databaseUuidVariants(clean);
    const orderColumn = history.columns.has('date') ? 'date' : history.columns.has('id') ? 'id' : 'uuid';
    return withReadOnlyConnection(async (connection) => {
      const placeholders = databaseUuids.map(() => '?').join(',');
      const [rows] = await connection.execute(
        `SELECT ${quoteIdentifier('uuid')} AS uuid, ${quoteIdentifier('name')} AS player_name
           FROM ${quoteIdentifier(history.name)}
          WHERE ${quoteIdentifier('uuid')} IN (${placeholders})
          ORDER BY ${quoteIdentifier(orderColumn)} DESC`,
        databaseUuids,
      );
      const names = new Map();
      for (const row of rows) {
        const uuid = canonicalUuid(row.uuid);
        if (!names.has(uuid) && row.player_name && row.player_name !== '#') names.set(uuid, String(row.player_name));
      }
      return names;
    });
  }

  selectForType(type, table) {
    const columns = table.columns;
    if (!columns.has('id') || !columns.has('uuid') || !columns.has('time')) return null;
    const values = [
      `'${type.key}' AS type`,
      `CAST(${quoteIdentifier('id')} AS CHAR) AS id`,
      columnExpr(columns, 'uuid', 'uuid'),
      columnExpr(columns, 'reason', 'reason'),
      columnExpr(columns, 'banned_by_name', 'staff_name'),
      columnExpr(columns, 'banned_by_uuid', 'staff_uuid'),
      columnExpr(columns, 'time', 'issued_at_ms'),
      columnExpr(columns, 'until', 'until_ms', 'NULL'),
      columns.has('active') ? `CAST(${quoteIdentifier('active')} AS UNSIGNED) AS active_flag` : '1 AS active_flag',
      columnExpr(columns, 'removed_by_name', 'revoked_by_name'),
      columnExpr(columns, 'removed_by_uuid', 'revoked_by_uuid'),
      columnExpr(columns, 'removed_by_reason', 'revoked_reason'),
      columnExpr(columns, 'removed_by_date', 'revoked_at_ms'),
      columnExpr(columns, 'server_scope', 'server_scope'),
      columnExpr(columns, 'server_origin', 'server_origin'),
    ];
    return `SELECT ${values.join(', ')} FROM ${quoteIdentifier(table.name)}`;
  }

  async getStats() {
    return cached('litebans:stats', config.cacheTtlMs, async () => {
      const schema = await this.getSchema();
      return withReadOnlyConnection(async (connection) => {
        const totals = { totalBans: 0, activeBans: 0, activeMutes: 0, activeWarnings: 0, totalRecords: 0, availableTypes: [] };
        const now = Date.now();
        for (const type of TYPES) {
          const table = schema.tableMap[type.key];
          if (!table || !table.columns.has('id') || !table.columns.has('uuid') || !table.columns.has('time')) continue;
          const columns = table.columns;
          const activeExpr = columns.has('active') ? `CAST(${quoteIdentifier('active')} AS UNSIGNED) = 1` : '1 = 1';
          const untilExpr = columns.has('until') ? `(${quoteIdentifier('until')} <= 0 OR ${quoteIdentifier('until')} > ?)` : '1 = 1';
          const revokeChecks = [];
          if (columns.has('removed_by_name')) revokeChecks.push(`COALESCE(${quoteIdentifier('removed_by_name')}, '') IN ('', '#')`);
          if (columns.has('removed_by_uuid')) revokeChecks.push(`COALESCE(${quoteIdentifier('removed_by_uuid')}, '') IN ('', '#')`);
          if (columns.has('removed_by_date')) revokeChecks.push(`COALESCE(CAST(${quoteIdentifier('removed_by_date')} AS UNSIGNED), 0) = 0`);
          const revokeExpr = revokeChecks.length ? `(${revokeChecks.join(' AND ')})` : '1 = 1';
          const sql = `SELECT COUNT(*) AS total_count,
                              SUM(CASE WHEN ${activeExpr} AND ${untilExpr} AND ${revokeExpr} THEN 1 ELSE 0 END) AS active_count
                         FROM ${quoteIdentifier(table.name)}`;
          const params = columns.has('until') ? [now] : [];
          const [rows] = await connection.execute(sql, params);
          const total = Number(rows[0]?.total_count || 0);
          const active = Number(rows[0]?.active_count || 0);
          totals.totalRecords += total;
          totals.availableTypes.push(type.key);
          if (type.key === 'ban') { totals.totalBans = total; totals.activeBans = active; }
          if (type.key === 'mute') totals.activeMutes = active;
          if (type.key === 'warning') totals.activeWarnings = active;
        }
        return totals;
      });
    });
  }

  async getRecords({ type = 'all', status = 'all', search = '', page = 1, limit = 20, id = null } = {}) {
    const normalizedType = TYPES.some((entry) => entry.key === type) ? type : 'all';
    const normalizedStatus = ['all', 'active', 'expired', 'permanent', 'revoked', 'recorded', 'unknown'].includes(status) ? status : 'all';
    const normalizedPage = Math.max(1, Number(page) || 1);
    const normalizedLimit = Math.min(config.maxPageSize, Math.max(1, Number(limit) || 20));
    const cacheKey = `litebans:list:${normalizedType}:${normalizedStatus}:${String(search).toLowerCase()}:${normalizedPage}:${normalizedLimit}:${id || ''}`;

    return cached(cacheKey, config.cacheTtlMs, async () => {
      const schema = await this.getSchema();
      const uuids = search ? await this.lookupUUIDs(search, schema) : null;
      if (search && (!uuids || uuids.length === 0)) return { records: [], total: 0, page: normalizedPage, pageSize: normalizedLimit, pages: 0 };

      const chosenTypes = normalizedType === 'all' ? TYPES : TYPES.filter((entry) => entry.key === normalizedType);
      const unions = chosenTypes
        .map((entry) => ({ type: entry, table: schema.tableMap[entry.key] }))
        .filter(({ type: entry, table }) => table && this.selectForType(entry, table))
        .map(({ type: entry, table }) => this.selectForType(entry, table));
      if (!unions.length) return { records: [], total: 0, page: normalizedPage, pageSize: normalizedLimit, pages: 0 };

      const unionSql = unions.join(' UNION ALL ');
      const now = Date.now();
      const statusCase = `CASE
        WHEN p.type = 'kick' THEN 'Recorded'
        WHEN (COALESCE(p.revoked_by_name, '') NOT IN ('', '#')
           OR COALESCE(p.revoked_by_uuid, '') NOT IN ('', '#')
           OR COALESCE(CAST(p.revoked_at_ms AS UNSIGNED), 0) > 0) THEN 'Revoked'
        WHEN p.until_ms IS NULL AND COALESCE(p.active_flag, 1) = 0 THEN 'Revoked'
        WHEN p.until_ms IS NULL THEN 'Unknown'
        WHEN p.until_ms > 0 AND p.until_ms <= ? THEN 'Expired'
        WHEN COALESCE(p.active_flag, 1) = 0 THEN 'Revoked'
        WHEN p.until_ms <= 0 THEN 'Permanent'
        ELSE 'Active' END`;
      const base = `SELECT p.*, ${statusCase} AS status FROM (${unionSql}) p`;
      const where = [];
      const params = [now];
      if (normalizedStatus !== 'all') {
        where.push('status = ?');
        params.push(normalizedStatus[0].toUpperCase() + normalizedStatus.slice(1));
      }
      if (uuids) {
        const databaseUuids = databaseUuidVariants(uuids);
        where.push(`uuid IN (${databaseUuids.map(() => '?').join(',')})`);
        params.push(...databaseUuids);
      }
      if (id) {
        where.push('id = ?');
        params.push(String(id));
      }
      const finalBase = `SELECT * FROM (${base}) filtered ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`;
      const offset = (normalizedPage - 1) * normalizedLimit;

      const result = await withReadOnlyConnection(async (connection) => {
        const [countRows] = await connection.execute(`SELECT COUNT(*) AS total_count FROM (${finalBase}) countable`, params);
        const total = Number(countRows[0]?.total_count || 0);
        const [rows] = await connection.execute(
          `${finalBase} ORDER BY issued_at_ms DESC, id DESC LIMIT ? OFFSET ?`,
          [...params, normalizedLimit, offset],
        );
        return { rows, total };
      });

      const nameMap = await this.getPlayerNames(result.rows.map((row) => row.uuid), schema);
      const records = result.rows.map((row) => ({
        ...normalizeRow(row, nameMap.get(canonicalUuid(row.uuid))),
        status: row.status,
      }));
      return {
        records,
        total: result.total,
        page: normalizedPage,
        pageSize: normalizedLimit,
        pages: Math.ceil(result.total / normalizedLimit),
      };
    });
  }

  async getRecord(type, id) {
    if (!TYPES.some((entry) => entry.key === type) || !/^\d{1,20}$/.test(String(id))) return null;
    const result = await this.getRecords({ type, page: 1, limit: 1, id: String(id) });
    return result.records[0] || null;
  }
}

export { getPunishmentStatus };
