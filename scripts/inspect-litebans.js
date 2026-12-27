import { config, hasMySqlConfig } from '../src/config.js';
import { LiteBansRepository } from '../src/litebans.js';
import { closePool } from '../src/mysql.js';

if (!hasMySqlConfig()) {
  console.error('MYSQL_PASSWORD is missing. Set it in the server-side .env file first.');
  process.exit(2);
}

try {
  const repository = new LiteBansRepository();
  const health = await repository.ping();
  const schema = await repository.getSchema();
  console.log('LiteBans read-only connection: OK');
  console.log(`Database: ${config.mysql.database}`);
  console.log(`Table prefix: ${config.mysql.tablePrefix}`);
  console.log(`Compatible punishment tables: ${health.punishmentTables.join(', ')}`);
  console.log(`Player history mapping: ${health.playerHistoryAvailable ? 'available' : 'not available'}`);
  console.log('Detected schema (table and columns only; no punishment rows are printed):');
  for (const table of schema.detectedTables) {
    console.log(`- ${table.name}: ${table.columns.join(', ')}`);
  }
  console.log('Inspection complete. No database rows were modified.');
} catch (error) {
  console.error(`LiteBans inspection failed: ${error.code || 'UNKNOWN_ERROR'}`);
  process.exitCode = 1;
} finally {
  await closePool();
}
