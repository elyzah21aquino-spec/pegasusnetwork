import mysql from 'mysql2/promise';
import { config, hasMySqlConfig } from './config.js';

let pool;

export function getPool() {
  if (!hasMySqlConfig()) {
    const error = new Error('MYSQL_NOT_CONFIGURED');
    error.code = 'MYSQL_NOT_CONFIGURED';
    throw error;
  }
  if (!pool) {
    pool = mysql.createPool({
      host: config.mysql.host,
      port: config.mysql.port,
      database: config.mysql.database,
      user: config.mysql.user,
      password: config.mysql.password,
      waitForConnections: true,
      connectionLimit: config.mysql.connectionLimit,
      queueLimit: 30,
      connectTimeout: config.mysql.connectTimeout,
      charset: 'utf8mb4',
      timezone: 'Z',
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
      multipleStatements: false,
      decimalNumbers: false,
      namedPlaceholders: false,
    });
  }
  return pool;
}

// Every LiteBans query runs inside an explicitly read-only transaction.
// The connected MySQL account should also be granted SELECT-only permissions.
export async function withReadOnlyConnection(callback) {
  const currentPool = getPool();
  const connection = await currentPool.getConnection();
  let transactionStarted = false;
  try {
    await connection.query('SET TRANSACTION READ ONLY');
    await connection.beginTransaction();
    transactionStarted = true;
    const result = await callback(connection);
    await connection.commit();
    transactionStarted = false;
    return result;
  } catch (error) {
    if (transactionStarted) {
      try { await connection.rollback(); } catch { /* keep original error */ }
    }
    throw error;
  } finally {
    connection.release();
  }
}

export async function closePool() {
  if (pool) {
    const oldPool = pool;
    pool = undefined;
    await oldPool.end();
  }
}
