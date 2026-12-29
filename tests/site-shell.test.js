import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STORE_PRICE_TIERS } from '../public/assets/pegasus-store-catalog.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pages = [
  'index.html', 'store.html', 'armory.html', 'punishments.html', 'leaderboard.html', 'rules.html',
  'login.html', 'register.html', 'guard.html', 'client.html', 'support.html', '404.html',
];

test('every shipped page mounts the shared header and loads common assets', () => {
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, 'public', page), 'utf8');
    assert.match(html, /data-site-header/, `${page} should use the shared header component`);
    assert.match(html, /\/assets\/pegasus-unified\.css/, `${page} should load the shared theme`);
    assert.match(html, /\/assets\/pegasus-unified\.js/, `${page} should load shared behavior`);
  }
});

test('shared header artwork exists and is referenced by the shared stylesheet', () => {
  const imagePath = path.join(root, 'public/assets/pegasus-landscape-header.webp');
  const css = fs.readFileSync(path.join(root, 'public/assets/pegasus-unified.css'), 'utf8');
  assert.ok(fs.statSync(imagePath).size > 100_000, 'landscape asset should not be an empty placeholder');
  assert.match(css, /pegasus-landscape-header\.webp/);
});

test('shared visual system applies the uploaded landscape and dark glass surfaces', () => {
  const css = fs.readFileSync(path.join(root, 'public/assets/pegasus-unified.css'), 'utf8');
  assert.match(css, /background-image:\s*url\("\/assets\/pegasus-landscape-header\.webp"\)/);
  assert.match(css, /Final component pass: keep every page surface in the same dark-glass realm/);
  assert.match(css, /prefers-reduced-motion/);
});

test('shared header renderer and server IP copy behavior are present', () => {
  const js = fs.readFileSync(path.join(root, 'public/assets/pegasus-unified.js'), 'utf8');
  assert.match(js, /function renderSharedHeader/);
  assert.match(js, /data-unified-copy-ip/);
  assert.match(js, /pegasus-crest\.svg/);
  assert.match(js, /SERVER PORTAL/);
  assert.match(js, /COPY IP/);
});


test('keyboard and screen-reader affordances: skip link, labelled groups, and heading order', () => {
  const js = fs.readFileSync(path.join(root, 'public/assets/pegasus-unified.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'public/assets/pegasus-unified.css'), 'utf8');
  assert.match(js, /pg-skip-link/);
  assert.match(js, /main\.id = 'pg-main-content'/);
  assert.match(css, /\.pg-skip-link:focus/);
  assert.match(js, /class="pg-account-actions account-actions" role="group"/);
  assert.match(js, /class="pg-auth-skeleton" role="status"/);
  assert.match(fs.readFileSync(path.join(root, 'public/index.html'), 'utf8'), /class="community-metrics" role="group"/);
  assert.match(fs.readFileSync(path.join(root, 'public/store.html'), 'utf8'), /class="store-hero-stats" role="group"/);
  assert.match(fs.readFileSync(path.join(root, 'public/guard.html'), 'utf8'), /class="hero-emblem" role="img"/);
  const punishments = fs.readFileSync(path.join(root, 'public/punishments.html'), 'utf8');
  assert.match(punishments, /id="staff-status" aria-label=/);
  assert.match(punishments, /id="staff-appeal-status" aria-label=/);
  const rules = fs.readFileSync(path.join(root, 'public/rules.html'), 'utf8');
  assert.doesNotMatch(rules, /<h4>Penalty steps<\/h4>/);
  assert.match(rules, /<h3>Penalty steps<\/h3>/);
  for (const page of ['login.html', 'register.html', '404.html']) {
    assert.match(fs.readFileSync(path.join(root, 'public', page), 'utf8'), /<meta name="description"/, `${page} should describe itself`);
  }
});

test('support portal uses the shared header, theme and dedicated responsive styles', () => {
  const html = fs.readFileSync(path.join(root, 'public/support.html'), 'utf8');
  assert.match(html, /data-site-header/);
  assert.match(html, /pegasus-support\.css/);
  assert.match(html, /create-ticket-form/);
  assert.match(html, /player-reply-form/);
  assert.match(html, /staff-desk/);
});

test('shared navigation exposes the support portal across the shipped site', () => {
  const js = fs.readFileSync(path.join(root, 'public/assets/pegasus-unified.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'public/assets/pegasus-unified.css'), 'utf8');
  assert.match(js, /Create Support Ticket/);
  assert.match(js, /My Tickets/);
  assert.match(js, /Report Player/);
  assert.match(js, /Punishment Appeal/);
  assert.match(js, /Coming Soon/);
  assert.match(css, /repeat\(8, minmax\(0, 1fr\)\)/);
});

test('Supabase migration includes private ticket tables and owner-bound ticket RPCs', () => {
  const sql = fs.readFileSync(path.join(root, 'sql/supabase-migration.sql'), 'utf8');
  assert.match(sql, /create table if not exists public\.support_tickets/i);
  assert.match(sql, /create table if not exists public\.support_ticket_messages/i);
  assert.match(sql, /create or replace function public\.create_support_ticket/i);
  assert.match(sql, /create or replace function public\.reply_support_ticket/i);
  assert.match(sql, /alter table public\.support_ticket_messages enable row level security/i);
});


test('classic masthead includes the Pegasus crest and raised gold navigation styling', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const logo = fs.readFileSync(path.join(root, 'public/assets/pegasus-crest.svg'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'public/assets/pegasus-unified.css'), 'utf8');
  assert.match(logo, /Pegasus crest/);
  assert.match(css, /Hypixel-inspired realm masthead/);
  assert.match(css, /\.main-nav a[\s\S]*?linear-gradient\(180deg, #f8e2a5/);
  assert.match(css, /@media \(max-width: 640px\)/);
});


test('store route serves the new 50-set Gold catalog and shared PEGASUSPVP shell', () => {
  const html = fs.readFileSync(path.join(root, 'public/store.html'), 'utf8');
  const js = fs.readFileSync(path.join(root, 'public/assets/pegasus-store.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'public/assets/pegasus-store.css'), 'utf8');
  const server = fs.readFileSync(path.join(root, 'src/server.js'), 'utf8');
  assert.match(server, /app\.get\('\/store'/);
  assert.match(html, /data-site-header/);
  assert.match(html, /pegasus-store\.css/);
  assert.match(html, /pegasus-store\.js/);
  assert.match(html, /aria-current="page">Store/);
  assert.match(css, /@media \(max-width:480px\)/);
  assert.match(html, /pegasus-armor-set\.webp/);
  assert.match(js, /className = 'set-thumbnail'/);
  assert.match(js, /className = 'set-name'/);
  assert.match(js, /title\.textContent = product\.name/);
  const expected = [
    ['Common', 150, ['Wayfarer','Mariner','Aegis','Bulwark','Sentinel']],
    ['Uncommon', 300, ['Ironclad','Emberguard','Nightwatch','Lifeward','Duelist','Stormguard']],
    ['Rare', 500, ['Revenant','Blight','Glacier','Frostbite','Phantom','Venomstrike','Bloodfang']],
    ['Epic', 750, ['Magnate','Soulkeeper','Thunderborn','Voidwalker','Warbringer','Seraphim','Arcane','Dreadlord']],
    ['Legendary', 1000, ['Phoenix','Astral','Bloodmoon','Infernal','Eternal','Sovereign','Chronos','Olympus']],
    ['Mythic', 1500, ['Dragonsoul','Titanborn','Apocalypse','Ragnarok','Oblivion','Excalibur','Immortal','Annihilator']],
    ['Divine', 2000, ['Shadowreaper','Deathwish','Pegasus','Celestial','Godslayer','Eclipse','Genesis','Infinity']],
  ];
  assert.deepEqual(STORE_PRICE_TIERS.map((tier) => [tier.rarity, tier.price, tier.names]), expected);
  assert.match(js, /armorByName/);
  assert.match(js, /function matchesFilters/);
  assert.match(js, /set\?\.abilities/);
  assert.match(html, /data-progression-filter="5"/);
  assert.match(html, /id="store-ability-filter"/);
  assert.match(html, /id="dialog-set-abilities"/);
  assert.match(css, /\.dialog-abilities/);
  assert.equal(STORE_PRICE_TIERS.reduce((sum, tier) => sum + tier.names.length, 0), 50);
  assert.match(html, /Online checkout, Gold balance deductions, and automatic in-game delivery are not connected/);
});


test('Ascension navigation preserves the eight requested labels and real destinations only', () => {
  const js = fs.readFileSync(path.join(root, 'public/assets/pegasus-unified.js'), 'utf8');
  for (const label of ['Home', 'Games', 'Leaderboards', 'Community', 'Punishments', 'Support', 'Store', 'Client']) {
    assert.match(js, new RegExp(`label: '${label}'`), `${label} should be in the primary navigation`);
  }
  assert.match(js, /href: '\/support#create-ticket'/);
  assert.match(js, /href: '\/support#my-ticket-list'/);
  assert.match(js, /href: '\/punishments#report'/);
  assert.match(js, /href: '\/punishments#appeal'/);
  assert.match(js, /href: '\/store#store-collections'/);
  assert.match(js, /No public staff directory is available yet/);
  assert.match(js, /FAQ page has not been added yet/);
});

test('browser pages share one persistent Supabase client and subscribe to auth changes', () => {
  const shared = fs.readFileSync(path.join(root, 'public/assets/pegasus-unified.js'), 'utf8');
  assert.equal((shared.match(/createClient\(/g) || []).length, 1, 'shared shell should initialize one browser client');
  assert.match(shared, /persistSession: true/);
  assert.match(shared, /autoRefreshToken: true/);
  assert.match(shared, /onAuthStateChange/);
  for (const page of ['login.html', 'register.html', 'support.html', 'punishments.html']) {
    const html = fs.readFileSync(path.join(root, 'public', page), 'utf8');
    assert.doesNotMatch(html, /createClient\(/, `${page} should reuse the shared client`);
  }
});

test('performance and discovery: no inlined data URIs, compressed responses, robots and sitemap routes', () => {
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, 'public', page), 'utf8');
    assert.doesNotMatch(html, /data:image\/[a-z+]+;base64,/i, `${page} should not inline base64 images`);
  }
  const rules = fs.readFileSync(path.join(root, 'public/rules.html'), 'utf8');
  assert.match(rules, /url\("\/assets\/pegasus-hero\.webp"\) center 46% \/ cover/);
  const server = fs.readFileSync(path.join(root, 'src/server.js'), 'utf8');
  assert.match(server, /app\.use\(compression\(\)\)/);
  assert.match(server, /app\.get\('\/robots\.txt'/);
  assert.match(server, /app\.get\('\/sitemap\.xml'[\s\S]*?escapeXml\(origin \+ route\.path\)/);
  assert.match(server, /filePath\.endsWith\('\.html'\)\) res\.setHeader\('Cache-Control', 'no-cache'\)/);
  const index = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
  assert.match(index, /class="welcome-feature-image"[^>]*width="1672" height="941" loading="lazy" decoding="async"/);
  assert.match(fs.readFileSync(path.join(root, 'public/store.html'), 'utf8'), /id="dialog-set-art"[^>]*loading="lazy" decoding="async"/);
});

test('server status and staff capabilities come from server-side endpoints', () => {
  const routes = fs.readFileSync(path.join(root, 'src/routes.js'), 'utf8');
  assert.match(routes, /router\.get\('\/server-status'/);
  assert.match(routes, /api\.mcsrvstat\.us\/3/);
  assert.match(routes, /isAdmin: \['owner', 'admin'\]\.includes\(role\)/);
  assert.match(routes, /isStaff: \['owner', 'admin', 'manager', 'moderator', 'staff'\]\.includes\(role\)/);
});
