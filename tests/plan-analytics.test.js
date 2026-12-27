import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN_METRICS, PLAN_PERIODS } from '../src/plan-metrics.js';

test('Plan leaderboard exposes the supported player analytics', () => {
  assert.deepEqual(Object.keys(PLAN_METRICS), ['playtime', 'kills', 'deaths', 'mob_kills', 'sessions']);
  assert.equal(PLAN_METRICS.playtime.unit, 'duration');
  assert.match(PLAN_METRICS.kills.description, /Plan/i);
});

test('Plan leaderboard periods are bounded and explicit', () => {
  assert.equal(PLAN_PERIODS.all, 0);
  assert.equal(PLAN_PERIODS['7d'], 7 * 86400000);
  assert.equal(PLAN_PERIODS['30d'], 30 * 86400000);
});
