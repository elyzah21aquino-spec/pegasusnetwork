import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const validation = fs.readFileSync(path.join(root, 'src/support-validation.js'), 'utf8');
const routes = fs.readFileSync(path.join(root, 'src/routes.js'), 'utf8');
const ticketMigration = fs.readFileSync(path.join(root, 'sql/support-tickets-migration.sql'), 'utf8');

test('support ticket schemas enforce bounded subjects, categories, and message bodies', () => {
  assert.match(validation, /subject: z\.string\(\)\.trim\(\)\.min\(5[\s\S]*?\.max\(100\)/);
  assert.match(validation, /message: z\.string\(\)\.trim\(\)\.min\(20[\s\S]*?\.max\(4000\)/);
  assert.match(validation, /export const supportCategories = \[/);
  assert.match(validation, /export const supportStatuses = \['Open', 'In Progress', 'Waiting on Player', 'Resolved', 'Closed'\]/);
  assert.match(validation, /export const supportPriorities = \['Low', 'Normal', 'High', 'Urgent'\]/);
});

test('player ticket APIs are authenticated and staff APIs use the established staff guard', () => {
  assert.match(routes, /router\.post\('\/tickets', requireUser/);
  assert.match(routes, /router\.get\('\/tickets\/mine', requireUser/);
  assert.match(routes, /router\.get\('\/tickets\/:id', requireUser/);
  assert.match(routes, /router\.post\('\/tickets\/:id\/messages', requireUser/);
  assert.match(routes, /router\.get\('\/staff\/tickets', requireUser, requireStaff/);
  assert.match(routes, /router\.patch\('\/staff\/tickets\/:id', requireUser, requireStaff/);
  assert.match(routes, /router\.post\('\/staff\/tickets\/:id\/messages', requireUser, requireStaff/);
});


test('staff report and appeal updates validate the record id and return 404 for missing rows', () => {
  assert.match(routes, /const staffRecordId = z\.string\(\)\.uuid/);
  assert.match(routes, /router\.patch\('\/staff\/reports\/:id', requireUser, requireStaff[\s\S]*?staffRecordId\.safeParse\(req\.params\.id\)[\s\S]*?\.maybeSingle\(\)[\s\S]*?status\(404\)/);
  assert.match(routes, /router\.patch\('\/staff\/appeals\/:id', requireUser, requireStaff[\s\S]*?staffRecordId\.safeParse\(req\.params\.id\)[\s\S]*?\.maybeSingle\(\)[\s\S]*?status\(404\)/);
  assert.match(routes, /includes\('ticket is closed'\)/);
});

test('standalone support migration contains the RLS-protected ticket tables and owner-checked functions', () => {
  assert.match(ticketMigration, /create table if not exists public\.support_tickets/i);
  assert.match(ticketMigration, /create table if not exists public\.support_ticket_messages/i);
  assert.match(ticketMigration, /create or replace function public\.create_support_ticket/i);
  assert.match(ticketMigration, /create or replace function public\.reply_support_ticket/i);
  assert.match(ticketMigration, /revoke all on public\.support_ticket_messages from anon, authenticated/i);
  assert.match(ticketMigration, /grant execute on function public\.create_support_ticket/i);
});
