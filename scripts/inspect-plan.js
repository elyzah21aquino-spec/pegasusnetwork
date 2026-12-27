import { PlanAnalyticsRepository } from '../src/plan-analytics.js';
import { closePool } from '../src/mysql.js';

try {
  const repository = new PlanAnalyticsRepository();
  const status = await repository.ping();
  console.log('Plan analytics database check');
  console.log(`MySQL connection: ${status.connected ? 'OK' : 'FAILED'}`);
  console.log(`Plan schema: ${status.compatible ? 'compatible' : 'not compatible'}`);
  console.log(`Configured server name: ${status.serverName}`);
  console.log(`Server found: ${status.serverFound ? 'yes' : 'no'}`);
  console.log(`Available metrics: ${status.availableMetrics.join(', ') || 'none'}`);
  if (!status.serverFound) process.exitCode = 2;
} catch (error) {
  console.error(`Plan inspection failed: ${error.code || 'UNKNOWN_ERROR'}`);
  if (error.code === 'PLAN_SCHEMA_NOT_FOUND') console.error('Plan tables were not found. Check Plan database selection and PLAN_TABLE_PREFIX.');
  process.exitCode = 1;
} finally {
  await closePool().catch(() => {});
}
