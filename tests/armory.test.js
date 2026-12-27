import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARMOR_SETS, ARMORY_TIERS } from '../public/assets/pegasus-armory-data.js';
import { STORE_PRICE_TIERS } from '../public/assets/pegasus-store-catalog.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const expectedTiers = [
  ['Aegis','Wayfarer','Bulwark','Revenant','Mariner','Sentinel','Magnate','Stormguard','Ironclad','Emberguard'],
  ['Nightwatch','Lifeward','Duelist','Blight','Glacier','Phantom','Bloodfang','Soulkeeper','Thunderborn','Voidwalker'],
  ['Shadowreaper','Dragonsoul','Frostbite','Warbringer','Seraphim','Venomstrike','Titanborn','Phoenix','Dreadlord','Astral'],
  ['Apocalypse','Ragnarok','Celestial','Oblivion','Infernal','Bloodmoon','Eternal','Sovereign','Deathwish','Arcane'],
  ['Pegasus','Excalibur','Olympus','Chronos','Immortal','Annihilator','Godslayer','Eclipse','Genesis','Infinity'],
];

test('Legendary Armory contains exactly 50 unique sets in five exact ten-set tiers', () => {
  assert.equal(ARMORY_TIERS.length, 5);
  assert.equal(ARMOR_SETS.length, 50);
  assert.equal(new Set(ARMOR_SETS.map((set) => set.name)).size, 50);
  expectedTiers.forEach((expected, index) => {
    const actual = ARMOR_SETS.filter((set) => set.tier === index + 1).map((set) => set.name);
    assert.equal(actual.length, 10, `Tier ${index + 1} should contain ten sets`);
    assert.deepEqual(actual, expected, `Tier ${index + 1} names and order should match the supplied collection`);
  });
});

test('every set has a unique identity, abilities, ability type, and correct collection number', () => {
  ARMOR_SETS.forEach((set, index) => {
    assert.equal(set.number, index + 1);
    assert.ok(set.lore?.trim(), `${set.name} needs a short identity description`);
    assert.ok(set.abilities.length > 0, `${set.name} needs ability information`);
    assert.ok(set.types.length > 0 && set.types.every((type) => ['Passive', 'Active'].includes(type)));
    assert.ok(set.abilities.every((ability) => typeof ability === 'string' && ability.trim().length > 0));
    if (set.cooldown) assert.ok(set.abilities.some((ability) => ability.includes(`Cooldown: ${set.cooldown}.`)), `${set.name} cooldown metadata should match its exact ability text`);
    if (set.duration) assert.ok(set.abilities.some((ability) => ability.includes(set.duration)), `${set.name} duration metadata should be present in ability text`);
  });
});

test('all 50 individual armor placeholder illustrations exist and are distinct assets', () => {
  const assetDir = path.join(root, 'public/assets/armor');
  const files = fs.readdirSync(assetDir).filter((file) => file.endsWith('.svg'));
  assert.equal(files.length, 50);
  ARMOR_SETS.forEach((set) => {
    const filename = `${String(set.number).padStart(2, '0')}-${set.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`;
    const content = fs.readFileSync(path.join(assetDir, filename), 'utf8');
    assert.match(content, new RegExp(`${String(set.number).padStart(2, '0')} · ${set.name.toUpperCase()}`));
    assert.match(content, /<svg[\s\S]*?<path/);
    assert.ok(content.includes(`<title id="title">${set.name} Minecraft armor placeholder</title>`));
  });
});

test('the Store contains all 50 sets once with the selected Gold rarity prices', () => {
  const expectedPrices = { Common: 150, Uncommon: 300, Rare: 500, Epic: 750, Legendary: 1000, Mythic: 1500, Divine: 2000 };
  const names = STORE_PRICE_TIERS.flatMap((tier) => tier.names);
  assert.equal(names.length, 50);
  assert.equal(new Set(names).size, 50);
  assert.deepEqual([...names].sort(), ARMOR_SETS.map((set) => set.name).sort());
  STORE_PRICE_TIERS.forEach((tier) => assert.equal(tier.price, expectedPrices[tier.rarity]));
});

test('Legendary Armory is integrated into Store with tier filters, pricing, artwork, and full ability details', () => {
  const server = fs.readFileSync(path.join(root, 'src/server.js'), 'utf8');
  const nav = fs.readFileSync(path.join(root, 'public/assets/pegasus-unified.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'public/store.html'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'public/assets/pegasus-store.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'public/assets/pegasus-store.css'), 'utf8');
  assert.match(server, /app\.get\(\['\/armory', '\/legendary-armory'\].*res\.redirect\(308, '\/store#store-collections'\)/);
  assert.doesNotMatch(nav, /armoryLink\.href/);
  assert.match(html, /data-progression-filter="5"/);
  assert.match(html, /id="store-ability-filter"/);
  assert.match(html, /id="dialog-set-abilities"/);
  assert.match(html, /id="dialog-set-art"/);
  assert.match(html, /id="store-collections"/);
  assert.match(app, /import \{ ARMOR_SETS, ARMORY_TIERS \}/);
  assert.match(app, /function matchesFilters/);
  assert.match(app, /set\?\.abilities/);
  assert.match(app, /dialog\.showModal\(\)/);
  assert.match(app, /armorImagePath/);
  assert.match(css, /\.progression-filters/);
  assert.match(css, /\.dialog-abilities/);
});
