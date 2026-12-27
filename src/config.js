import 'dotenv/config';

const numberFromEnv = (name, fallback, min, max) => {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
};

export const config = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  host: process.env.HOST || '0.0.0.0',
  port: numberFromEnv('PORT', 3000, 1, 65535),
  trustProxy: process.env.TRUST_PROXY === '1',
  mysql: {
    host: process.env.MYSQL_HOST || '',
    port: numberFromEnv('MYSQL_PORT', 3306, 1, 65535),
    database: process.env.MYSQL_DATABASE || '',
    user: process.env.MYSQL_USER || '',
    password: process.env.MYSQL_PASSWORD || '',
    connectionLimit: numberFromEnv('MYSQL_CONNECTION_LIMIT', 5, 1, 20),
    connectTimeout: numberFromEnv('MYSQL_CONNECT_TIMEOUT_MS', 8000, 1000, 30000),
    tablePrefix: process.env.LITEBANS_TABLE_PREFIX ?? 'litebans_',
  },
  plan: {
    tablePrefix: process.env.PLAN_TABLE_PREFIX ?? 'plan_',
    serverName: process.env.PLAN_SERVER_NAME || 'Plan',
    cacheTtlMs: numberFromEnv('PLAN_CACHE_TTL_MS', 30000, 5000, 300000),
  },
  supabase: {
    url: process.env.SUPABASE_URL || '',
    publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || '',
    secretKey: process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  },
  cacheTtlMs: numberFromEnv('PUBLIC_CACHE_TTL_MS', 5000, 1000, 30000),
  maxPageSize: numberFromEnv('MAX_PAGE_SIZE', 50, 10, 100),
});

export function hasMySqlConfig() {
  return Boolean(config.mysql.host && config.mysql.database && config.mysql.user && config.mysql.password);
}

export function hasSupabasePublicConfig() {
  return Boolean(config.supabase.url && config.supabase.publishableKey);
}

export function hasSupabaseAdminConfig() {
  return Boolean(config.supabase.url && config.supabase.secretKey);
}

export function publicConfig() {
  return {
    supabaseConfigured: hasSupabasePublicConfig(),
    supabaseUrl: hasSupabasePublicConfig() ? config.supabase.url : null,
    supabasePublishableKey: hasSupabasePublicConfig() ? config.supabase.publishableKey : null,
  };
}
