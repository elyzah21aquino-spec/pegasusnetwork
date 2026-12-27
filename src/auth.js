import { createClient } from '@supabase/supabase-js';
import { config, hasSupabaseAdminConfig, hasSupabasePublicConfig } from './config.js';

let adminClient;

function makeClient(token = null) {
  if (!hasSupabasePublicConfig()) {
    const error = new Error('SUPABASE_NOT_CONFIGURED');
    error.code = 'SUPABASE_NOT_CONFIGURED';
    throw error;
  }
  const global = token ? { headers: { Authorization: `Bearer ${token}` } } : undefined;
  return createClient(config.supabase.url, config.supabase.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    ...(global ? { global } : {}),
  });
}

export function createAdminClient() {
  if (!hasSupabaseAdminConfig()) {
    const error = new Error('SUPABASE_ADMIN_NOT_CONFIGURED');
    error.code = 'SUPABASE_ADMIN_NOT_CONFIGURED';
    throw error;
  }
  if (!adminClient) {
    adminClient = createClient(config.supabase.url, config.supabase.secretKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return adminClient;
}

export async function requireUser(req, res, next) {
  try {
    const authorization = req.get('authorization') || '';
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (!match) return res.status(401).json({ error: 'Sign in to continue.' });
    const token = match[1].trim();
    const authClient = makeClient();
    const { data, error } = await authClient.auth.getUser(token);
    if (error || !data?.user) return res.status(401).json({ error: 'Your session is invalid or expired. Sign in again.' });
    req.user = data.user;
    req.userToken = token;
    req.userSupabase = makeClient(token);
    return next();
  } catch (error) {
    if (error.code === 'SUPABASE_NOT_CONFIGURED') return res.status(503).json({ error: 'Authentication is not configured yet.' });
    return res.status(503).json({ error: 'Authentication could not be verified right now.' });
  }
}

export async function requireStaff(req, res, next) {
  try {
    if (!req.user) return res.status(401).json({ error: 'Sign in to continue.' });
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('staff_members')
      .select('role')
      .eq('user_id', req.user.id)
      .maybeSingle();
    if (error) throw error;
    if (!data || !['owner', 'admin', 'manager', 'moderator', 'staff'].includes(String(data.role).toLowerCase())) {
      return res.status(403).json({ error: 'Staff access is required.' });
    }
    req.staffRole = String(data.role).toLowerCase();
    req.supabaseAdmin = admin;
    return next();
  } catch (error) {
    if (error.code === 'SUPABASE_ADMIN_NOT_CONFIGURED') return res.status(503).json({ error: 'Staff tools are not configured yet.' });
    return res.status(503).json({ error: 'Staff permissions could not be checked.' });
  }
}

export { makeClient };
