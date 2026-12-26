/* PEGASUS GUARD website client for the Supabase Edge Functions.
   Uses only the public project URL and public anon key from js/supabase-config.js.
   Public endpoints are called with the anon key; admin endpoints are called with
   the signed-in administrator's Supabase Auth access token and are re-checked
   on the server (app_metadata.guard_admin = true). */
(() => {
  'use strict';

  const FUNCTION_PATH = '/functions/v1/';
  const URL_RE = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i;

  function configState() {
    const cfg = window.PEGASUS_SUPABASE_CONFIG || {};
    const url = String(cfg.url || '').trim().replace(/\/+$/, '');
    const anonKey = String(cfg.anonKey || '').trim();
    if (!URL_RE.test(url) || anonKey.length < 20) return { ok: false, code: 'missing-config' };
    if (/service_role/i.test(anonKey)) return { ok: false, code: 'unsafe-key' };
    return { ok: true, url, anonKey };
  }

  function notConfiguredText(code) {
    if (code === 'unsafe-key') {
      return 'The website configuration was rejected for safety reasons. Only the public anon key may be used in js/supabase-config.js — never a service-role key.';
    }
    if (code === 'library-blocked') {
      return 'The Supabase client library could not be loaded (network problem or ad-blocker), so accounts and the Guard admin are unavailable right now.';
    }
    return 'The PEGASUS GUARD licensing server is not connected to this website yet. Add your Supabase project URL and public anon key to js/supabase-config.js, then reload this page.';
  }

  function apiError(code, message, status) {
    const err = new Error(message || 'The licensing server could not complete the request.');
    err.code = code || 'server_error';
    err.status = status || 0;
    return err;
  }

  async function parse(res) {
    let body = null;
    try { body = await res.json(); } catch (_) { body = null; }
    if (!res.ok) {
      const code = body && typeof body.error === 'string' ? body.error : 'http_' + res.status;
      const message = body && typeof body.message === 'string' && body.message.trim()
        ? body.message
        : 'The licensing server could not complete the request (HTTP ' + res.status + ').';
      throw apiError(code, message, res.status);
    }
    return body || {};
  }

  async function request(fn, body, accessToken) {
    const state = configState();
    if (!state.ok) throw apiError(state.code, notConfiguredText(state.code));
    const headers = {
      'Content-Type': 'application/json',
      'apikey': state.anonKey,
      'Authorization': 'Bearer ' + (accessToken || state.anonKey)
    };
    let res;
    try {
      res = await fetch(state.url + FUNCTION_PATH + encodeURIComponent(fn), {
        method: 'POST',
        headers,
        body: JSON.stringify(body || {}),
        cache: 'no-store'
      });
    } catch (_) {
      throw apiError('network_error', 'Could not reach the licensing server. Check your connection and try again.');
    }
    return parse(res);
  }

  function callPublic(fn, body) {
    return request(fn, body, null);
  }

  async function adminToken() {
    const client = window.PEGASUS_SUPABASE_CLIENT;
    if (!client || !client.auth || typeof client.auth.getSession !== 'function') {
      const code = window.PEGASUS_SUPABASE_ERROR || 'missing-config';
      throw apiError(code, notConfiguredText(code));
    }
    let token = '';
    try {
      const { data } = await client.auth.getSession();
      token = data && data.session && data.session.access_token ? data.session.access_token : '';
    } catch (_) {
      token = '';
    }
    if (!token) throw apiError('not_signed_in', 'Sign in with a PEGASUS GUARD administrator account first.');
    return token;
  }

  async function callAdmin(fn, body) {
    const token = await adminToken();
    return request(fn, body, token);
  }

  /* ---------- Presentation helpers ---------- */

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function toast(message) {
    const node = document.getElementById('toast');
    if (!node) return;
    node.textContent = message;
    node.classList.add('show');
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => node.classList.remove('show'), 2600);
  }

  function money(cents, currency) {
    const amount = (Number(cents) || 0) / 100;
    try {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD' }).format(amount);
    } catch (_) {
      return '$' + amount.toFixed(2);
    }
  }

  function dateTime(value) {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    try {
      return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(d);
    } catch (_) {
      return d.toLocaleString();
    }
  }

  // Server-anchored countdown text: mm:ss below an hour, otherwise "H h MM m SS s".
  function countdown(totalSeconds) {
    const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const pad = n => String(n).padStart(2, '0');
    return h > 0 ? h + ' h ' + pad(m) + ' m ' + pad(sec) + ' s' : pad(m) + ':' + pad(sec);
  }

  function shortHash(value, keep) {
    const text = String(value || '');
    if (!text) return '—';
    const n = keep || 10;
    return text.length > n * 2 ? text.slice(0, n) + '…' + text.slice(-4) : text;
  }

  async function copy(text, label) {
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(String(text));
        ok = true;
      }
    } catch (_) { ok = false; }
    if (!ok) {
      try {
        const area = document.createElement('textarea');
        area.value = String(text);
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.append(area);
        area.select();
        ok = document.execCommand('copy');
        area.remove();
      } catch (_) { ok = false; }
    }
    toast(ok ? (label || 'Copied') : 'Could not copy — select the text and copy it manually.');
    return ok;
  }

  const PAYMENT_LABELS = {
    pending: ['Pending payment verification', 'px-pill-ice'],
    verified: ['Payment verified', 'px-pill-green'],
    rejected: ['Payment rejected', 'px-pill-crimson'],
    refunded: ['Refunded', 'px-pill-crimson']
  };
  const DELIVERY_LABELS = {
    not_ready: ['Delivery not started', 'px-pill-ice'],
    waiting: ['Waiting period', 'px-pill-gold'],
    processing: ['Preparing licence', 'px-pill-gold'],
    license_issued: ['Licence issued', 'px-pill-green'],
    delivered: ['Delivered', 'px-pill-green'],
    failed: ['Delivery failed', 'px-pill-crimson']
  };
  const LICENSE_STATUS_LABELS = {
    active: ['Active', 'px-pill-green'],
    revoked: ['Revoked', 'px-pill-crimson']
  };
  const ACTIVATION_LABELS = {
    inactive: ['Not activated', 'px-pill-ice'],
    active: ['Activated on a PC', 'px-pill-green'],
    revoked: ['Activation revoked', 'px-pill-crimson']
  };
  const AUDIT_ACTION_LABELS = {
    approve_payment: 'Approved payment',
    revoke_license: 'Revoked licence',
    resend_license: 'Resent licence e-mail',
    reveal_license_key: 'Revealed licence key',
    reset_device: 'Reset device binding'
  };

  function statusPill(map, key) {
    const entry = map[key] || [String(key || 'Unknown').replace(/_/g, ' '), 'px-pill-ice'];
    return el('span', 'px-pill ' + entry[1], entry[0]);
  }

  function errorText(error, fallback) {
    const msg = error && error.message ? String(error.message) : '';
    return msg || fallback || 'Something went wrong. Please try again.';
  }

  window.PEGASUS_GUARD = {
    configState,
    notConfiguredText,
    callPublic,
    callAdmin,
    apiError,
    el,
    toast,
    money,
    dateTime,
    countdown,
    shortHash,
    copy,
    statusPill,
    errorText,
    PAYMENT_LABELS,
    DELIVERY_LABELS,
    LICENSE_STATUS_LABELS,
    ACTIVATION_LABELS,
    AUDIT_ACTION_LABELS
  };
})();
