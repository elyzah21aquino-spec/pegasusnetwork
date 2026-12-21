/* Festive audio: original, synthesized bell tones via Web Audio (no copyrighted recordings).
   Nothing is created or scheduled until enable() is called from a user gesture. */
(() => {
  'use strict';
  const RATE_LIMIT_MS = 8000;
  let ctx = null, master = null, ambientTimer = 0, step = 0, lastAccent = 0, volume = 0.15, enabled = false;
  const NOTES = [523.25, 659.25, 587.33, 783.99, 659.25, 880.0, 783.99, 587.33, 659.25, 523.25, 587.33, 659.25]; /* C5 E5 D5 G5 E5 A5 G5 D5 ... original phrase */
  const clampVol = v => Math.max(0, Math.min(1, Number(v) || 0));

  function suppressed() {
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return true;
    if (document.querySelector('dialog[open]')) return true;
    return document.body && document.body.dataset.audioSuppress === '1';
  }

  function bell(freq, when, gain, dur) {
    if (!ctx || ctx.state !== 'running') return;
    const t = Math.max(when, ctx.currentTime + 0.01);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.setValueAtTime(freq, t);
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.setValueAtTime(freq * 2.01, t);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.28, t);
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(master);
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    o1.onended = () => { try { g.disconnect(); g2.disconnect(); } catch (_) {} };
  }

  function ambientTick() {
    if (!enabled || !ctx || ctx.state !== 'running' || document.hidden || suppressed()) return;
    const now = ctx.currentTime + 0.03;
    const a = NOTES[step % NOTES.length];
    const b = NOTES[(step + 3) % NOTES.length];
    step++;
    bell(a, now, 0.32, 2.4);
    bell(b, now + 0.42, 0.2, 2.1);
  }

  function enable(v) {
    if (typeof v === 'number') volume = clampVol(v);
    enabled = true;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { enabled = false; return false; }
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = volume * 0.5;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
      window.clearInterval(ambientTimer);
      ambientTimer = window.setInterval(ambientTick, 2600);
      return true;
    } catch (_) { enabled = false; return false; }
  }

  function disable() {
    enabled = false;
    window.clearInterval(ambientTimer); ambientTimer = 0;
    if (master && ctx) { try { master.gain.setTargetAtTime(0, ctx.currentTime, 0.04); } catch (_) {} }
    const closing = ctx;
    ctx = null; master = null;
    if (closing) window.setTimeout(() => { try { closing.close(); } catch (_) {} }, 180);
  }

  function setVolume(v) {
    volume = clampVol(v);
    if (master && ctx) { try { master.gain.setTargetAtTime(volume * 0.5, ctx.currentTime, 0.05); } catch (_) {} }
  }

  function accent() {
    if (!enabled || !ctx || ctx.state !== 'running' || document.hidden || suppressed()) return false;
    const nowMs = Date.now();
    if (nowMs - lastAccent < RATE_LIMIT_MS) return false;
    lastAccent = nowMs;
    const t = ctx.currentTime + 0.02;
    bell(783.99, t, 0.34, 0.9);
    bell(1046.5, t + 0.13, 0.3, 1.2);
    return true;
  }

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    try { if (document.hidden) ctx.suspend(); else if (enabled) ctx.resume(); } catch (_) {}
  });

  window.PEGASUS_FESTIVE_AUDIO = {
    enable, disable, setVolume, accent,
    get enabled() { return enabled; },
    get supported() { return !!(window.AudioContext || window.webkitAudioContext); }
  };
})();
