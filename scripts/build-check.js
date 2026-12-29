import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARMOR_SETS, ARMORY_TIERS } from '../public/assets/pegasus-armory-data.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const requiredFiles = [
  'src/server.js',
  'src/compress.js',
  'src/routes.js',
  'src/support-validation.js',
  'public/index.html',
  'public/store.html',
  'public/armory.html',
  'public/punishments.html',
  'public/support.html',
  'public/assets/pegasus-support.css',
  'public/leaderboard.html',
  'public/rules.html',
  'public/login.html',
  'public/register.html',
  'public/guard.html',
  'public/client.html',
  'public/404.html',
  'public/assets/pegasus-unified.css',
  'public/assets/pegasus-unified.js',
  'public/assets/pegasus-store.css',
  'public/assets/pegasus-store.js',
  'public/assets/pegasus-store-catalog.js',
  'public/assets/pegasus-armory.css',
  'public/assets/pegasus-armory.js',
  'public/assets/pegasus-armory-data.js',
  'public/assets/pegasus-armor-set.webp',
  'public/assets/pegasus-landscape-header.webp',
  'public/assets/pegasus-crest.svg',
  'public/assets/armor/01-aegis.svg',
  'public/assets/armor/50-infinity.svg',
  'sql/supabase-migration.sql',
  'sql/support-tickets-migration.sql',
];

const missing = requiredFiles.filter((file) => !fs.existsSync(path.join(root, file)));
if (missing.length) {
  console.error(`Build package is incomplete. Missing: ${missing.join(', ')}`);
  process.exit(1);
}

const htmlFiles = requiredFiles.filter((file) => file.startsWith('public/') && file.endsWith('.html'));
const invalidPages = [];
for (const file of htmlFiles) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  if (!html.includes('data-site-header')) invalidPages.push(`${file}: shared header mount missing`);
  if (!html.includes('/assets/pegasus-unified.css')) invalidPages.push(`${file}: shared stylesheet missing`);
  if (!html.includes('/assets/pegasus-unified.js')) invalidPages.push(`${file}: shared behavior script missing`);
}

const css = fs.readFileSync(path.join(root, 'public/assets/pegasus-unified.css'), 'utf8');
const js = fs.readFileSync(path.join(root, 'public/assets/pegasus-unified.js'), 'utf8');
if (!css.includes('/assets/pegasus-landscape-header.webp')) invalidPages.push('shared stylesheet: landscape artwork reference missing');
if (!js.includes('function renderSharedHeader')) invalidPages.push('shared script: shared header renderer missing');
if (!js.includes('/assets/pegasus-crest.svg')) invalidPages.push('shared script: Pegasus crest logo reference missing');

const armorAssetDirectory = path.join(root, 'public/assets/armor');
const armorAssets = fs.existsSync(armorAssetDirectory) ? fs.readdirSync(armorAssetDirectory).filter((file) => file.endsWith('.svg')) : [];
if (ARMORY_TIERS.length !== 5) invalidPages.push('Legendary Armory must contain exactly five tiers');
if (ARMOR_SETS.length !== 50) invalidPages.push(`Legendary Armory must contain exactly 50 sets (found ${ARMOR_SETS.length})`);
if (armorAssets.length !== 50) invalidPages.push(`Legendary Armory must contain 50 individual armor illustrations (found ${armorAssets.length})`);
for (const tier of ARMORY_TIERS) {
  const count = ARMOR_SETS.filter((set) => set.tier === tier.id).length;
  if (count !== 10) invalidPages.push(`${tier.label} must contain exactly ten sets (found ${count})`);
}

if (invalidPages.length) {
  console.error(`Build validation failed:\n- ${invalidPages.join('\n- ')}`);
  process.exit(1);
}

console.log(`Build validation passed: ${htmlFiles.length} pages, shared header assets, and Express entry points are present.`);
