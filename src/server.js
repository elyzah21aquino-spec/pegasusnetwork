import express from 'express';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import apiRoutes from './routes.js';
import { compression } from './compress.js';
import { config, hasMySqlConfig, hasSupabasePublicConfig } from './config.js';
import { LiteBansRepository } from './litebans.js';
import { PlanAnalyticsRepository } from './plan-analytics.js';
import { createAdminClient } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDirectory = path.resolve(__dirname, '../public');
const app = express();
const litebans = new LiteBansRepository();
const planAnalytics = new PlanAnalyticsRepository();

if (config.trustProxy) app.set('trust proxy', 1);
app.disable('x-powered-by');
app.locals.litebans = litebans;
app.locals.planAnalytics = planAnalytics;
app.locals.mysqlConfigured = hasMySqlConfig();
app.locals.supabaseConfigured = hasSupabasePublicConfig();
app.locals.getSupabaseAdmin = createAdminClient;

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", 'https://esm.sh'],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      fontSrc: ["'self'", 'data:'],
      connectSrc: ["'self'", 'https://*.supabase.co', 'wss://*.supabase.co', 'https://discord.com'],
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(compression());
app.use(express.json({ limit: '24kb', strict: true }));
app.use(express.urlencoded({ extended: false, limit: '8kb' }));

const SITEMAP_ROUTES = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/store', changefreq: 'weekly', priority: '0.9' },
  { path: '/punishments', changefreq: 'daily', priority: '0.8' },
  { path: '/leaderboard', changefreq: 'daily', priority: '0.8' },
  { path: '/support', changefreq: 'monthly', priority: '0.7' },
  { path: '/rules.html', changefreq: 'monthly', priority: '0.7' },
  { path: '/guard', changefreq: 'monthly', priority: '0.6' },
  { path: '/client', changefreq: 'monthly', priority: '0.5' },
];

function requestOrigin(req) {
  const host = String(req.get('host') || '');
  if (!/^[a-z0-9.-]+(?::\d{1,5})?$/i.test(host)) return '';
  return `${req.protocol}://${host}`;
}

function escapeXml(value) {
  return String(value).replace(/[<>&'"]/g, (character) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[character]));
}

app.get('/robots.txt', (req, res) => {
  const origin = requestOrigin(req);
  res.type('text/plain').send(['User-agent: *', 'Allow: /', 'Disallow: /api/', ...(origin ? ['', `Sitemap: ${origin}/sitemap.xml`] : [])].join('\n') + '\n');
});
app.get('/sitemap.xml', (req, res) => {
  const origin = requestOrigin(req);
  const urls = SITEMAP_ROUTES.map((route) => `  <url><loc>${escapeXml(origin + route.path)}</loc><changefreq>${route.changefreq}</changefreq><priority>${route.priority}</priority></url>`).join('\n');
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
});
app.get('/store', (_req, res) => res.sendFile(path.join(publicDirectory, 'store.html')));
app.get(['/armory', '/legendary-armory'], (_req, res) => res.redirect(308, '/store#store-collections'));
app.get('/punishments', (_req, res) => res.sendFile(path.join(publicDirectory, 'punishments.html')));
app.get('/support', (_req, res) => res.sendFile(path.join(publicDirectory, 'support.html')));
app.get(['/leaderboard', '/leaderboards'], (_req, res) => res.sendFile(path.join(publicDirectory, 'leaderboard.html')));
app.get('/guard', (_req, res) => res.sendFile(path.join(publicDirectory, 'guard.html')));
app.get('/client', (_req, res) => res.sendFile(path.join(publicDirectory, 'client.html')));
app.get('/login', (_req, res) => res.sendFile(path.join(publicDirectory, 'login.html')));
app.get('/register', (_req, res) => res.sendFile(path.join(publicDirectory, 'register.html')));
app.use(express.static(publicDirectory, {
  extensions: ['html'],
  maxAge: config.nodeEnv === 'production' ? '15m' : 0,
  setHeaders(res, filePath) {
    if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
  },
}));
app.use('/api', apiRoutes);
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }));
app.use((req, res) => {
  if (req.accepts('html')) return res.status(404).sendFile(path.join(publicDirectory, '404.html'), (error) => {
    if (error) res.status(404).send('Page not found.');
  });
  return res.status(404).json({ error: 'Not found.' });
});

app.use((error, _req, res, _next) => {
  const code = error?.code || 'INTERNAL_ERROR';
  // Body-parser failures are client errors; never log or echo the request body.
  if (error?.type === 'entity.parse.failed') {
    console.error('[api-error] BODY_PARSE_FAILED');
    return res.status(400).json({ error: 'The request body is not valid JSON.' });
  }
  if (error?.type === 'entity.too.large') {
    console.error('[api-error] BODY_TOO_LARGE');
    return res.status(413).json({ error: 'The request body is too large.' });
  }
  // Log only a safe diagnostic code; do not log connection strings, passwords, or SQL parameters.
  console.error(`[api-error] ${code}`);
  if (code === 'MYSQL_NOT_CONFIGURED') return res.status(503).json({ error: 'Punishment database is not configured yet.' });
  if (code === 'LITEBANS_SCHEMA_NOT_FOUND') return res.status(503).json({ error: 'The connected database does not expose a compatible LiteBans schema.' });
  if (code === 'PLAN_SCHEMA_NOT_FOUND') return res.status(503).json({ error: 'Plan analytics tables were not found. Confirm Plan is using this MySQL database and PLAN_TABLE_PREFIX is correct.' });
  if (code === 'PLAN_SERVER_NOT_FOUND') return res.status(503).json({ error: 'The configured Plan server name was not found. Check PLAN_SERVER_NAME against Server.ServerName in Plan config.yml.' });
  if (code === 'PLAN_METRIC_UNAVAILABLE') return res.status(400).json({ error: error.message });
  if (code.startsWith('ER_') || code.startsWith('PROTOCOL_') || code === 'ETIMEDOUT' || code === 'ECONNREFUSED') {
    return res.status(503).json({ error: 'Punishment data is temporarily unavailable.' });
  }
  if (code === 'SUPABASE_ADMIN_NOT_CONFIGURED' || code === 'SUPABASE_NOT_CONFIGURED') {
    return res.status(503).json({ error: 'Community account services are not configured yet.' });
  }
  return res.status(500).json({ error: 'The request could not be completed. Please try again later.' });
});

const server = app.listen(config.port, config.host, () => {
  console.log(`PEGASUSPVP site listening on ${config.host}:${config.port}`);
  console.log(`LiteBans MySQL: ${app.locals.mysqlConfigured ? 'environment configured' : 'awaiting MYSQL_PASSWORD'}`);
  console.log(`Plan Analytics: ${app.locals.mysqlConfigured ? `schema lookup for ${config.plan.serverName}` : 'awaiting MYSQL_PASSWORD'}`);
  console.log(`Supabase Auth: ${app.locals.supabaseConfigured ? 'public key configured' : 'awaiting project URL and publishable key'}`);
});

async function shutdown(signal) {
  console.log(`${signal}: shutting down HTTP server`);
  server.close(async () => {
    try {
      const { closePool } = await import('./mysql.js');
      await closePool();
    } finally {
      process.exit(0);
    }
  });
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export { app };
