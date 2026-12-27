import test from 'node:test';
import assert from 'node:assert/strict';
import { getPunishmentStatus } from '../src/punishment-status.js';

const now = 1_800_000_000_000;

test('temporary punishment is active while expiry is in the future', () => {
  assert.equal(getPunishmentStatus({ type: 'ban', until_ms: now + 60_000, active_flag: 1 }, now), 'Active');
});

test('a punishment with a positive elapsed expiry is expired even if LiteBans active flag has not refreshed yet', () => {
  assert.equal(getPunishmentStatus({ type: 'ban', until_ms: now - 60_000, active_flag: 1 }, now), 'Expired');
});

test('a non-expiring punishment is permanent when not revoked', () => {
  assert.equal(getPunishmentStatus({ type: 'ban', until_ms: -1, active_flag: 1 }, now), 'Permanent');
});

test('a punishment with a revoking staff member is revoked', () => {
  assert.equal(getPunishmentStatus({ type: 'mute', until_ms: now + 60_000, active_flag: 0, revoked_by_name: 'Moderator' }, now), 'Revoked');
});

test('kicks are records rather than active restrictions', () => {
  assert.equal(getPunishmentStatus({ type: 'kick', until_ms: -1, active_flag: 1 }, now), 'Recorded');
});

test('a removal UUID marks a punishment as revoked when the staff name is unavailable', () => {
  assert.equal(getPunishmentStatus({ type: 'ban', until_ms: now + 60_000, active_flag: 1, revoked_by_uuid: 'staff-uuid' }, now), 'Revoked');
});

test('a removal timestamp marks a punishment as revoked', () => {
  assert.equal(getPunishmentStatus({ type: 'ban', until_ms: now + 60_000, active_flag: 1, revoked_at: '2026-12-23 12:00:00' }, now), 'Revoked');
});

test('missing expiry data is not guessed as a permanent punishment', () => {
  assert.equal(getPunishmentStatus({ type: 'ban', until_ms: null, active_flag: 1 }, now), 'Unknown');
});
