import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { config, publicConfig } from './config.js';
import { requireStaff, requireUser } from './auth.js';
import { createTicketSchema, ticketReplySchema, staffTicketUpdateSchema, supportStatuses, ticketIdSchema } from './support-validation.js';

const router = Router();
const punishmentTypes = ['ban', 'mute', 'warning', 'kick'];
const reportCategories = [
  'Hacking / Cheats', 'Kill Aura', 'Fly Hacks', 'Speed Hacks', 'Auto Clicker', 'Exploiting',
  'Abusing Bugs', 'Chat Abuse', 'Harassment', 'Scamming', 'Teaming / Cross-Teaming', 'Other',
];
const reportStatuses = ['Pending', 'Under Review', 'Accepted', 'Rejected', 'Resolved'];
const appealStatuses = ['Pending', 'Under Review', 'Accepted', 'Denied'];
const mcName = z.string().trim().regex(/^[A-Za-z0-9_]{3,16}$/, 'Use a valid Minecraft username.');
const isHttpsUrl = (value) => { try { return new URL(value).protocol === 'https:'; } catch { return false; } };
const httpsUrl = z.string().trim().url().refine(isHttpsUrl, 'Evidence links must use HTTPS.').optional().or(z.literal(''));

const readLimiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false });
const userLimiter = rateLimit({ windowMs: 10 * 60_000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many submissions. Please try again later.' } });
const staffLimiter = rateLimit({ windowMs: 60_000, limit: 90, standardHeaders: 'draft-8', legacyHeaders: false });

const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const publicRepository = (req) => req.app.locals.litebans;
const planRepository = (req) => req.app.locals.planAnalytics;

const SERVER_ADDRESS = 'play.pegasuspvp.net';
const SERVER_STATUS_TTL_MS = 60_000;
let cachedServerStatus = null;
let cachedServerStatusAt = 0;

router.get('/config', (_req, res) => res.json(publicConfig()));

// Public Java server status is fetched from the same real status provider already
// used by the homepage. Results are cached server-side to avoid a request per page.
router.get('/server-status', readLimiter, asyncRoute(async (_req, res) => {
  if (cachedServerStatus && Date.now() - cachedServerStatusAt < SERVER_STATUS_TTL_MS) {
    res.set('Cache-Control', 'public, max-age=20, stale-while-revalidate=40');
    return res.json(cachedServerStatus);
  }

  try {
    const response = await fetch(`https://api.mcsrvstat.us/3/${encodeURIComponent(SERVER_ADDRESS)}`, {
      headers: { Accept: 'application/json', 'User-Agent': 'PEGASUSPVP-Website/1.0' },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('STATUS_PROVIDER_UNAVAILABLE');
    const payload = await response.json();
    if (payload.online === true) {
      const online = Number(payload.players?.online);
      const maximum = Number(payload.players?.max);
      cachedServerStatus = {
        state: 'online',
        online: true,
        players: {
          online: Number.isFinite(online) && online >= 0 ? online : null,
          max: Number.isFinite(maximum) && maximum > 0 ? maximum : null,
        },
        checkedAt: new Date().toISOString(),
      };
    } else if (payload.online === false) {
      cachedServerStatus = {
        state: 'offline',
        online: false,
        players: { online: 0, max: null },
        checkedAt: new Date().toISOString(),
      };
    } else {
      throw new Error('STATUS_PROVIDER_INVALID_RESPONSE');
    }
    cachedServerStatusAt = Date.now();
    res.set('Cache-Control', 'public, max-age=20, stale-while-revalidate=40');
    return res.json(cachedServerStatus);
  } catch {
    const unavailable = {
      state: 'unavailable',
      online: null,
      players: { online: null, max: null },
      checkedAt: new Date().toISOString(),
    };
    res.set('Cache-Control', 'no-store');
    return res.json(unavailable);
  }
}));

router.get('/health', readLimiter, asyncRoute(async (req, res) => {
  const status = {
    app: 'ok',
    databaseConfigured: req.app.locals.mysqlConfigured,
    supabaseConfigured: req.app.locals.supabaseConfigured,
    litebans: 'not_checked',
    planAnalytics: 'not_checked',
  };
  if (req.app.locals.mysqlConfigured) {
    try {
      await publicRepository(req).ping();
      status.litebans = 'connected';
    } catch {
      status.litebans = 'unavailable';
    }
    try {
      const planStatus = await planRepository(req).ping();
      status.planAnalytics = planStatus.serverFound ? 'connected' : 'server_not_found';
    } catch {
      status.planAnalytics = 'unavailable';
    }
  }
  res.json(status);
}));

router.get('/leaderboards/summary', readLimiter, asyncRoute(async (req, res) => {
  const result = await planRepository(req).getOverview();
  res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=30');
  res.json(result);
}));

router.get('/leaderboards', readLimiter, asyncRoute(async (req, res) => {
  const metric = ['playtime', 'kills', 'deaths', 'mob_kills', 'sessions'].includes(String(req.query.metric))
    ? String(req.query.metric) : 'playtime';
  const period = ['all', '7d', '30d'].includes(String(req.query.period)) ? String(req.query.period) : 'all';
  const page = Math.max(1, Math.min(10000, Number(req.query.page) || 1));
  const limit = Math.max(5, Math.min(100, Number(req.query.limit) || 25));
  const query = String(req.query.q || '').trim().slice(0, 36);
  const result = await planRepository(req).getLeaderboard({ metric, period, query, page, limit });
  res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=30');
  res.json(result);
}));

router.get('/punishments/stats', readLimiter, asyncRoute(async (req, res) => {
  const stats = await publicRepository(req).getStats();
  res.set('Cache-Control', 'public, max-age=5, stale-while-revalidate=5');
  res.json(stats);
}));

router.get('/punishments/recent', readLimiter, asyncRoute(async (req, res) => {
  const limit = Math.min(10, Math.max(1, Number(req.query.limit) || 8));
  const result = await publicRepository(req).getRecords({ type: 'all', status: 'all', page: 1, limit });
  res.set('Cache-Control', 'public, max-age=5, stale-while-revalidate=5');
  res.json(result);
}));

router.get('/punishments', readLimiter, asyncRoute(async (req, res) => {
  const type = punishmentTypes.includes(String(req.query.type)) ? String(req.query.type) : 'all';
  const status = ['active', 'expired', 'permanent', 'revoked', 'recorded', 'unknown'].includes(String(req.query.status)) ? String(req.query.status) : 'all';
  const page = Math.max(1, Math.min(100000, Number(req.query.page) || 1));
  const limit = Math.min(config.maxPageSize, Math.max(1, Number(req.query.limit) || 20));
  const search = String(req.query.q || '').trim().slice(0, 64);
  const result = await publicRepository(req).getRecords({ type, status, search, page, limit });
  res.set('Cache-Control', 'public, max-age=5, stale-while-revalidate=5');
  res.json(result);
}));

router.get('/punishments/:type/:id', readLimiter, asyncRoute(async (req, res) => {
  const type = String(req.params.type).toLowerCase();
  if (!punishmentTypes.includes(type)) return res.status(400).json({ error: 'Unknown punishment type.' });
  const record = await publicRepository(req).getRecord(type, req.params.id);
  if (!record) return res.status(404).json({ error: 'Punishment record not found.' });
  res.set('Cache-Control', 'public, max-age=5, stale-while-revalidate=5');
  res.json(record);
}));

const reportSchema = z.object({
  reporter_minecraft_username: mcName,
  target_minecraft_username: mcName,
  category: z.enum(reportCategories),
  explanation: z.string().trim().min(20).max(2500),
  incident_at: z.string().min(10).max(40).refine((value) => Number.isFinite(Date.parse(value)), 'Enter a valid incident date and time.'),
  evidence_url: httpsUrl,
});

router.post('/reports', requireUser, userLimiter, asyncRoute(async (req, res) => {
  const parsed = reportSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Check the report fields.' });
  const body = parsed.data;
  if (body.reporter_minecraft_username.toLowerCase() === body.target_minecraft_username.toLowerCase()) {
    return res.status(400).json({ error: 'You cannot report your own Minecraft username.' });
  }
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const { data: duplicate, error: duplicateError } = await req.userSupabase
    .from('player_reports').select('id').eq('reporter_id', req.user.id)
    .eq('target_minecraft_username', body.target_minecraft_username)
    .eq('category', body.category).eq('status', 'Pending').gte('created_at', since).limit(1);
  if (duplicateError) throw duplicateError;
  if (duplicate?.length) return res.status(409).json({ error: 'You already have a recent pending report for this player and category.' });

  const { data, error } = await req.userSupabase.from('player_reports').insert({
    reporter_id: req.user.id,
    reporter_minecraft_username: body.reporter_minecraft_username,
    target_minecraft_username: body.target_minecraft_username,
    category: body.category,
    explanation: body.explanation,
    incident_at: new Date(body.incident_at).toISOString(),
    evidence_url: body.evidence_url || null,
  }).select('id, status, created_at').single();
  if (error) throw error;
  res.status(201).json({ report: data });
}));

router.get('/reports/mine', requireUser, readLimiter, asyncRoute(async (req, res) => {
  const { data, error } = await req.userSupabase.from('player_reports')
    .select('id, reporter_minecraft_username, target_minecraft_username, category, status, staff_response, created_at, updated_at')
    .eq('reporter_id', req.user.id).order('created_at', { ascending: false }).limit(50);
  if (error) throw error;
  res.json({ reports: data || [] });
}));

const appealSchema = z.object({
  minecraft_username: mcName,
  punishment_id: z.string().trim().regex(/^(ban|mute|warning|kick):\d{1,20}$/i, 'Use an ID such as ban:123.'),
  explanation: z.string().trim().min(30).max(3000),
  evidence_url: httpsUrl,
});

router.post('/appeals', requireUser, userLimiter, asyncRoute(async (req, res) => {
  const parsed = appealSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Check the appeal fields.' });
  const body = parsed.data;
  const [type, id] = body.punishment_id.toLowerCase().split(':');
  const punishment = await publicRepository(req).getRecord(type, id);
  if (!punishment) return res.status(404).json({ error: 'That LiteBans punishment ID could not be found.' });
  if (punishment.playerName && punishment.playerUuid && punishment.playerName !== punishment.playerUuid && punishment.playerName.toLowerCase() !== body.minecraft_username.toLowerCase()) {
    return res.status(400).json({ error: `That punishment belongs to ${punishment.playerName}. Check the in-game name and ID.` });
  }

  const { data: existing, error: existingError } = await req.userSupabase.from('punishment_appeals')
    .select('id').eq('appellant_id', req.user.id).eq('punishment_type', type)
    .eq('punishment_id', id).in('status', ['Pending', 'Under Review']).limit(1);
  if (existingError) throw existingError;
  if (existing?.length) return res.status(409).json({ error: 'You already have an open appeal for this punishment.' });

  const { data, error } = await req.userSupabase.from('punishment_appeals').insert({
    appellant_id: req.user.id,
    minecraft_username: body.minecraft_username,
    punishment_type: type,
    punishment_id: id,
    explanation: body.explanation,
    evidence_url: body.evidence_url || null,
  }).select('id, status, created_at, identity_verified').single();
  if (error) throw error;
  res.status(201).json({ appeal: data, identityNote: 'Staff will verify in-game ownership before making a decision.' });
}));

router.get('/appeals/mine', requireUser, readLimiter, asyncRoute(async (req, res) => {
  const { data, error } = await req.userSupabase.from('punishment_appeals')
    .select('id, minecraft_username, punishment_type, punishment_id, status, staff_response, identity_verified, created_at, updated_at')
    .eq('appellant_id', req.user.id).order('created_at', { ascending: false }).limit(50);
  if (error) throw error;
  res.json({ appeals: data || [] });
}));

router.get('/staff/me', requireUser, asyncRoute(async (req, res) => {
  // Return only navigation capability flags, never the staff roster or raw role.
  const admin = req.app.locals.getSupabaseAdmin();
  const { data, error } = await admin.from('staff_members').select('role').eq('user_id', req.user.id).maybeSingle();
  if (error) throw error;
  const role = String(data?.role || '').toLowerCase();
  res.set('Cache-Control', 'no-store');
  res.json({
    isStaff: ['owner', 'admin', 'manager', 'moderator', 'staff'].includes(role),
    isAdmin: ['owner', 'admin'].includes(role),
  });
}));

router.get('/staff/reports', requireUser, requireStaff, staffLimiter, asyncRoute(async (req, res) => {
  const page = Math.min(100000, Math.max(1, Number(req.query.page) || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const status = reportStatuses.includes(String(req.query.status)) ? String(req.query.status) : null;
  const category = reportCategories.includes(String(req.query.category)) ? String(req.query.category) : null;
  const q = String(req.query.q || '').trim().slice(0, 64);
  let query = req.supabaseAdmin.from('player_reports').select('*, report_private_notes(id, staff_user_id, note, created_at)', { count: 'exact' }).order('created_at', { ascending: false });
  if (status) query = query.eq('status', status);
  if (category) query = query.eq('category', category);
  if (q) {
    if (/^[0-9a-f-]{36}$/i.test(q)) query = query.eq('id', q);
    else {
      const safeQuery = q.replace(/[^A-Za-z0-9_ -]/g, '').slice(0, 16);
      if (!safeQuery) return res.json({ reports: [], total: 0, page, pages: 0 });
      const escapedQuery = safeQuery.replace(/[\\%_]/g, '\\$&');
      query = query.or(`target_minecraft_username.ilike.%${escapedQuery}%,reporter_minecraft_username.ilike.%${escapedQuery}%`);
    }
  }
  const from = (page - 1) * limit;
  const { data, error, count } = await query.range(from, from + limit - 1);
  if (error) throw error;
  res.json({ reports: data || [], total: count || 0, page, pages: Math.ceil((count || 0) / limit) });
}));

const staffReportUpdate = z.object({
  status: z.enum(reportStatuses),
  staff_response: z.string().trim().max(1500).optional().default(''),
  private_note: z.string().trim().max(2000).optional().default(''),
});

const staffRecordId = z.string().uuid('Invalid record reference.');

router.patch('/staff/reports/:id', requireUser, requireStaff, staffLimiter, asyncRoute(async (req, res) => {
  const validId = staffRecordId.safeParse(req.params.id);
  if (!validId.success) return res.status(400).json({ error: 'Invalid report reference.' });
  const parsed = staffReportUpdate.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid staff review fields.' });
  const { status, staff_response, private_note } = parsed.data;
  const { data, error } = await req.supabaseAdmin.from('player_reports').update({ status, staff_response, updated_at: new Date().toISOString() })
    .eq('id', validId.data).select('id, status, staff_response, updated_at').maybeSingle();
  if (error) throw error;
  if (!data) return res.status(404).json({ error: 'That report could not be found.' });
  if (private_note) {
    const noteResult = await req.supabaseAdmin.from('report_private_notes').insert({ report_id: validId.data, staff_user_id: req.user.id, note: private_note });
    if (noteResult.error) throw noteResult.error;
  }
  res.json({ report: data });
}));

router.get('/staff/appeals', requireUser, requireStaff, staffLimiter, asyncRoute(async (req, res) => {
  const page = Math.min(100000, Math.max(1, Number(req.query.page) || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const status = appealStatuses.includes(String(req.query.status)) ? String(req.query.status) : null;
  const q = String(req.query.q || '').trim().slice(0, 64);
  let query = req.supabaseAdmin.from('punishment_appeals').select('*, appeal_private_notes(id, staff_user_id, note, created_at)', { count: 'exact' }).order('created_at', { ascending: false });
  if (status) query = query.eq('status', status);
  if (q) {
    const safeQuery = q.replace(/[^A-Za-z0-9_ -]/g, '').slice(0, 16);
    if (!safeQuery) return res.json({ appeals: [], total: 0, page, pages: 0 });
    const escapedQuery = safeQuery.replace(/[\\%_]/g, '\\$&');
    query = query.ilike('minecraft_username', `%${escapedQuery}%`);
  }
  const from = (page - 1) * limit;
  const { data, error, count } = await query.range(from, from + limit - 1);
  if (error) throw error;
  res.json({ appeals: data || [], total: count || 0, page, pages: Math.ceil((count || 0) / limit) });
}));

const staffAppealUpdate = z.object({
  status: z.enum(appealStatuses),
  staff_response: z.string().trim().max(1500).optional().default(''),
  private_note: z.string().trim().max(2000).optional().default(''),
});

router.patch('/staff/appeals/:id', requireUser, requireStaff, staffLimiter, asyncRoute(async (req, res) => {
  const validId = staffRecordId.safeParse(req.params.id);
  if (!validId.success) return res.status(400).json({ error: 'Invalid appeal reference.' });
  const parsed = staffAppealUpdate.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid appeal review fields.' });
  const { status, staff_response, private_note } = parsed.data;
  const { data, error } = await req.supabaseAdmin.from('punishment_appeals').update({ status, staff_response, updated_at: new Date().toISOString() })
    .eq('id', validId.data).select('id, status, staff_response, updated_at').maybeSingle();
  if (error) throw error;
  if (!data) return res.status(404).json({ error: 'That appeal could not be found.' });
  if (private_note) {
    const noteResult = await req.supabaseAdmin.from('appeal_private_notes').insert({ appeal_id: validId.data, staff_user_id: req.user.id, note: private_note });
    if (noteResult.error) throw noteResult.error;
  }
  res.json({ appeal: data });
}));


// Support tickets are stored in Supabase. They are separate from LiteBans and never
// write to the game punishment database.
router.post('/tickets', requireUser, userLimiter, asyncRoute(async (req, res) => {
  const parsed = createTicketSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Check the ticket fields.' });
  const { subject, category, message } = parsed.data;
  const { data, error } = await req.userSupabase.rpc('create_support_ticket', {
    p_subject: subject,
    p_category: category,
    p_message: message,
  });
  if (error) throw error;
  const created = Array.isArray(data) ? data[0] : data;
  if (!created?.id) throw new Error('SUPPORT_TICKET_CREATE_FAILED');
  res.status(201).json({ ticket: { id: created.id, ticket_number: created.ticket_number } });
}));

router.get('/tickets/mine', requireUser, readLimiter, asyncRoute(async (req, res) => {
  const { data, error } = await req.userSupabase.from('support_tickets')
    .select('id, ticket_number, subject, category, status, priority, created_at, updated_at, last_message_at')
    .eq('user_id', req.user.id).order('updated_at', { ascending: false }).limit(50);
  if (error) throw error;
  res.json({ tickets: data || [] });
}));

router.get('/tickets/:id', requireUser, readLimiter, asyncRoute(async (req, res) => {
  const validId = ticketIdSchema.safeParse(req.params.id);
  if (!validId.success) return res.status(400).json({ error: 'Invalid ticket reference.' });
  const { data: ticket, error: ticketError } = await req.userSupabase.from('support_tickets')
    .select('id, ticket_number, subject, category, status, priority, created_at, updated_at, last_message_at')
    .eq('id', validId.data).eq('user_id', req.user.id).maybeSingle();
  if (ticketError) throw ticketError;
  if (!ticket) return res.status(404).json({ error: 'That support ticket could not be found.' });
  const { data: messages, error: messageError } = await req.userSupabase.from('support_ticket_messages')
    .select('id, sender_id, sender_role, body, created_at')
    .eq('ticket_id', validId.data).order('created_at', { ascending: true }).limit(200);
  if (messageError) throw messageError;
  res.json({ ticket, messages: messages || [] });
}));

router.post('/tickets/:id/messages', requireUser, userLimiter, asyncRoute(async (req, res) => {
  const validId = ticketIdSchema.safeParse(req.params.id);
  const parsed = ticketReplySchema.safeParse(req.body);
  if (!validId.success) return res.status(400).json({ error: 'Invalid ticket reference.' });
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Write a message before sending.' });
  const { data, error } = await req.userSupabase.rpc('reply_support_ticket', {
    p_ticket_id: validId.data,
    p_message: parsed.data.message,
  });
  if (error) {
    if (String(error.message || '').toLowerCase().includes('ticket is closed')) return res.status(409).json({ error: 'This ticket is closed. Create a new ticket for a follow-up.' });
    throw error;
  }
  res.status(201).json({ messageId: data });
}));

router.get('/staff/tickets', requireUser, requireStaff, staffLimiter, asyncRoute(async (req, res) => {
  const page = Math.min(100000, Math.max(1, Number(req.query.page) || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const status = supportStatuses.includes(String(req.query.status)) ? String(req.query.status) : null;
  const category = String(req.query.category || '').trim();
  const q = String(req.query.q || '').trim().slice(0, 60);
  let query = req.supabaseAdmin.from('support_tickets')
    .select('id, ticket_number, user_id, subject, category, status, priority, created_at, updated_at, last_message_at', { count: 'exact' })
    .order('updated_at', { ascending: false });
  if (status) query = query.eq('status', status);
  if (category && ['Account & Login', 'Store & Payments', 'Website / Technical Issue', 'Server Gameplay', 'Purchase Delivery', 'Other'].includes(category)) query = query.eq('category', category);
  if (q) {
    const safeQuery = q.replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 60);
    if (!safeQuery) return res.json({ tickets: [], total: 0, page, pages: 0 });
    if (/^\d+$/.test(safeQuery)) {
      const ticketNumber = Number(safeQuery);
      if (!Number.isSafeInteger(ticketNumber)) return res.json({ tickets: [], total: 0, page, pages: 0 });
      query = query.eq('ticket_number', ticketNumber);
    } else query = query.ilike('subject', `%${safeQuery.replace(/[\\%_]/g, '\\$&')}%`);
  }
  const from = (page - 1) * limit;
  const { data, error, count } = await query.range(from, from + limit - 1);
  if (error) throw error;
  res.json({ tickets: data || [], total: count || 0, page, pages: Math.ceil((count || 0) / limit) });
}));

router.get('/staff/tickets/:id', requireUser, requireStaff, staffLimiter, asyncRoute(async (req, res) => {
  const validId = ticketIdSchema.safeParse(req.params.id);
  if (!validId.success) return res.status(400).json({ error: 'Invalid ticket reference.' });
  const { data: ticket, error: ticketError } = await req.supabaseAdmin.from('support_tickets')
    .select('id, ticket_number, user_id, subject, category, status, priority, created_at, updated_at, last_message_at')
    .eq('id', validId.data).maybeSingle();
  if (ticketError) throw ticketError;
  if (!ticket) return res.status(404).json({ error: 'That support ticket could not be found.' });
  const { data: messages, error: messageError } = await req.supabaseAdmin.from('support_ticket_messages')
    .select('id, sender_id, sender_role, body, created_at')
    .eq('ticket_id', validId.data).order('created_at', { ascending: true }).limit(200);
  if (messageError) throw messageError;
  res.json({ ticket, messages: messages || [] });
}));

router.patch('/staff/tickets/:id', requireUser, requireStaff, staffLimiter, asyncRoute(async (req, res) => {
  const validId = ticketIdSchema.safeParse(req.params.id);
  const parsed = staffTicketUpdateSchema.safeParse(req.body);
  if (!validId.success) return res.status(400).json({ error: 'Invalid ticket reference.' });
  if (!parsed.success) return res.status(400).json({ error: 'Choose a valid ticket status and priority.' });
  const updates = { status: parsed.data.status, updated_at: new Date().toISOString() };
  if (parsed.data.priority) updates.priority = parsed.data.priority;
  const { data, error } = await req.supabaseAdmin.from('support_tickets').update(updates)
    .eq('id', validId.data).select('id, ticket_number, status, priority, updated_at').single();
  if (error) throw error;
  res.json({ ticket: data });
}));

router.post('/staff/tickets/:id/messages', requireUser, requireStaff, staffLimiter, asyncRoute(async (req, res) => {
  const validId = ticketIdSchema.safeParse(req.params.id);
  const parsed = ticketReplySchema.safeParse(req.body);
  if (!validId.success) return res.status(400).json({ error: 'Invalid ticket reference.' });
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Write a message before sending.' });
  const { data: ticket, error: ticketError } = await req.supabaseAdmin.from('support_tickets')
    .select('id, status').eq('id', validId.data).maybeSingle();
  if (ticketError) throw ticketError;
  if (!ticket) return res.status(404).json({ error: 'That support ticket could not be found.' });
  if (ticket.status === 'Closed') return res.status(409).json({ error: 'Reopen this ticket before sending a response.' });
  const { data: message, error: messageError } = await req.supabaseAdmin.from('support_ticket_messages').insert({
    ticket_id: validId.data,
    sender_id: req.user.id,
    sender_role: 'staff',
    body: parsed.data.message,
  }).select('id, created_at').single();
  if (messageError) throw messageError;
  if (ticket.status === 'Open' || ticket.status === 'Waiting on Player' || ticket.status === 'Resolved') {
    const updateResult = await req.supabaseAdmin.from('support_tickets').update({ status: 'In Progress', updated_at: new Date().toISOString() }).eq('id', validId.data);
    if (updateResult.error) throw updateResult.error;
  }
  res.status(201).json({ message });
}));

export default router;
