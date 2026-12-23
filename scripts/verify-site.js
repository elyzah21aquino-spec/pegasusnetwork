#!/usr/bin/env node
/* Repository verification for the static site (Node >= 18, stdlib only).
   Usage: node scripts/verify-site.js
   Exits non-zero when any check fails. No network access. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SKIP_DIRS = new Set(['.git', 'node_modules', 'docs', 'api', 'minecraft', 'supabase', 'scripts', 'downloads', '_phase2']);
const ALLOW_MISSING = new Set(['/data/punishments.json']);
const failures = [];
const notes = [];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(path.join(dir, entry.name), out);
    } else {
      out.push(path.join(dir, entry.name));
    }
  }
  return out;
}

const allFiles = walk(ROOT);
const htmlFiles = allFiles.filter(f => f.endsWith('.html'));
const textFiles = allFiles.filter(f => /\.(html|js|css|json|webmanifest|txt|md|yml|yaml|php|sql)$/i.test(f) && path.basename(f) !== 'package-lock.json');

function fail(file, msg) {
  failures.push(`${path.relative(ROOT, file).replace(/\\/g, '/')}: ${msg}`);
}

function resolveTarget(fromFile, raw) {
  let target = raw.trim();
  if (!target || /^(https?:|\/\/|mailto:|tel:|javascript:|data:|#)/i.test(target)) return null;
  target = target.split('#')[0].split('?')[0];
  if (!target) return null;
  if (/^[a-z]+:/i.test(target)) return null;
  let file;
  if (target.startsWith('/')) {
    file = path.join(ROOT, target.slice(1));
  } else {
    file = path.join(path.dirname(fromFile), target);
  }
  const candidates = [];
  if (target.endsWith('/')) candidates.push(path.join(file, 'index.html'));
  else {
    candidates.push(file);
    if (!path.extname(file)) candidates.push(file + '.html');
    candidates.push(path.join(file, 'index.html'));
  }
  return { target, exists: candidates.some(c => fs.existsSync(c) && fs.statSync(c).isFile()) };
}

// 1. HTML structure, theme colour, single h1, local links/assets
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  if (!/<html[^>]+lang="en"/i.test(html)) fail(file, 'missing lang="en"');
  if (!/<title>[^<]{5,}<\/title>/i.test(html)) fail(file, 'missing or short <title>');
  // Legacy-URL redirect stubs are intentionally minimal (meta refresh + link only).
  const isRedirect = /http-equiv="refresh"/i.test(html);
  if (!isRedirect) {
    if (!/<meta\s+name="description"\s+content="[^"]{10,}"/i.test(html)) fail(file, 'missing meta description');
    const tc = html.match(/<meta\s+name="theme-color"\s+content="([^"]+)"/i);
    if (!tc || tc[1].toUpperCase() !== '#0A0809') fail(file, `theme-color is ${tc ? tc[1] : 'missing'} (expected #0A0809)`);
    const h1s = html.match(/<h1[\s>]/gi) || [];
    if (h1s.length !== 1) fail(file, `expected exactly one <h1>, found ${h1s.length}`);
  }

  const refs = [...html.matchAll(/\b(?:href|src)="([^"]+)"/gi)].map(m => m[1]);
  for (const ref of refs) {
    const res = resolveTarget(file, ref);
    if (!res || res.exists) continue;
    if (ALLOW_MISSING.has(res.target.split('?')[0])) { notes.push(`allowed missing: ${res.target} (${path.relative(ROOT, file)})`); continue; }
    fail(file, `broken local reference: ${ref}`);
  }
}

// 2. Single-source server IP and typo scan
const cfgFile = path.join(ROOT, 'js', 'site-config.js');
const cfg = fs.existsSync(cfgFile) ? fs.readFileSync(cfgFile, 'utf8') : '';
if (!/serverIp:\s*'play\.pegasuspvp\.net'/.test(cfg)) fail(cfgFile, "missing serverIp: 'play.pegasuspvp.net'");
if (!/activeSeason:\s*'none'/.test(cfg)) fail(cfgFile, "activeSeason should ship as 'none'");
for (const file of textFiles) {
  const text = fs.readFileSync(file, 'utf8');
  if (/peasuspvp\.net/i.test(text)) fail(file, 'server typo play.peasuspvp.net');
}

// 3. Palette + motion rules in css/theme.css
const themeFile = path.join(ROOT, 'css', 'theme.css');
const theme = fs.existsSync(themeFile) ? fs.readFileSync(themeFile, 'utf8') : '';
for (const [token, value] of [['--px-bg', '#0A0809'], ['--px-bg-2', '#110D0F'], ['--px-panel-solid', '#191316'], ['--px-ink', '#F4F0EC'], ['--px-muted', '#A69DA0'], ['--px-crimson', '#741E2C'], ['--px-crimson-deep', '#3B101A'], ['--px-gold', '#C9A24B'], ['--px-gold-hi', '#F0D78C']]) {
  if (!new RegExp(`${token}:\\s*${value}\\b`).test(theme)) fail(themeFile, `${token} is not ${value}`);
}
for (const sel of ['.px-orb-a', '.px-orb-b', '.px-orb-c']) {
  const line = theme.split('\n').find(l => l.includes(sel) && l.includes('animation'));
  if (line) fail(themeFile, `${sel} still animates`);
}
if (/@keyframes\s+pxDrift\b/.test(theme)) fail(themeFile, 'pxDrift keyframes still present');
if (/\.px-stars\s*\{[^}]*animation:/s.test(theme)) fail(themeFile, '.px-stars still animates');

// 4. Manifest colours
const manifestFile = path.join(ROOT, 'site.webmanifest');
if (fs.existsSync(manifestFile)) {
  const m = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  if (String(m.theme_color).toUpperCase() !== '#0A0809' || String(m.background_color).toUpperCase() !== '#0A0809') {
    fail(manifestFile, 'theme_color/background_color should be #0A0809');
  }
} else fail(manifestFile, 'missing site.webmanifest');

// 5. High-signal secret patterns across deployable text files (docs excluded by walk)
const SECRETS = [
  [/eyJhbGciOi[A-Za-z0-9_-]{20,}/, 'JWT-like token'],
  [/sk_live_[A-Za-z0-9]{16,}/, 'Stripe live secret key'],
  [/whsec_[A-Za-z0-9]{16,}/, 'webhook secret'],
  [/AKIA[0-9A-Z]{16}/, 'AWS access key id'],
  [/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, 'private key block'],
  [/service_role_key\s*[:=]\s*['"][A-Za-z0-9._-]{20,}/i, 'service-role key assignment'],
];
for (const file of textFiles) {
  const text = fs.readFileSync(file, 'utf8');
  for (const [re, label] of SECRETS) if (re.test(text)) fail(file, `possible secret: ${label}`);
}

if (failures.length) {
  console.error(`verify-site: ${failures.length} failure(s)`);
  for (const f of failures) console.error('  FAIL ' + f);
  process.exit(1);
}
console.log(`verify-site: OK — ${htmlFiles.length} HTML pages, ${textFiles.length} text files, 0 failures`);
console.log(`  links/assets: all local references resolve | server IP: single-source, 0 typos | palette: official | season default: none | motion: static backdrop | secrets: 0`);
if (notes.length) console.log(`  notes: ${[...new Set(notes)].slice(0, 5).join('; ')}`);
