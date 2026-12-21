const DEFAULTS = { da: 0.5, ne: 0.45, ach: 0.5, sht: 0.55, fatigue: 0.2, sleep_debt: 0.15, cognitive_load: 0.25, valence: 0.1, arousal: 0.3, boredom: 0.25, desire: 0.35, conflict: 0.1, idle_time: 0, self_confidence: 0.5, proactive_unanswered: 0 };
const NUM_KEYS = Object.keys(DEFAULTS);

function clamp01(v) { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0; }
function clampBipolar(v) { const n = Number(v); return Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0; }
function normalize(row, now) {
  const out = { id: 1 };
  for (const k of NUM_KEYS) out[k] = k === 'valence' ? clampBipolar(row ? row[k] : DEFAULTS[k]) : clamp01(row ? row[k] : DEFAULTS[k]);
  if (!row) for (const k of NUM_KEYS) out[k] = DEFAULTS[k];
  out.last_tick_at = Number((row && row.last_tick_at) || now || Date.now());
  out.last_user_at = Number((row && row.last_user_at) || 0);
  out.last_proactive_at = Number((row && row.last_proactive_at) || 0);
  out.last_proactive_response_at = Number((row && row.last_proactive_response_at) || 0);
  out.updated_at = Number((row && row.updated_at) || now || Date.now());
  return out;
}

export function ensureNeuromod(store, now) {
  const t = now || Date.now();
  try {
    store.run("INSERT OR IGNORE INTO neuromod_state(id, da, ne, ach, sht, fatigue, sleep_debt, cognitive_load, valence, arousal, boredom, desire, conflict, idle_time, self_confidence, proactive_unanswered, last_tick_at, last_user_at, last_proactive_at, last_proactive_response_at, updated_at) VALUES(1,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      [DEFAULTS.da, DEFAULTS.ne, DEFAULTS.ach, DEFAULTS.sht, DEFAULTS.fatigue, DEFAULTS.sleep_debt, DEFAULTS.cognitive_load, DEFAULTS.valence, DEFAULTS.arousal, DEFAULTS.boredom, DEFAULTS.desire, DEFAULTS.conflict, DEFAULTS.idle_time, DEFAULTS.self_confidence, DEFAULTS.proactive_unanswered, t, 0, 0, 0, t]);
  } catch {}
  return getNeuromodState(store, t);
}

export function getNeuromodState(store, now) {
  let row = null;
  try { row = store.get("SELECT * FROM neuromod_state WHERE id = 1", []); } catch { row = null; }
  if (!row) return ensureNeuromod(store, now);
  return normalize(row, now);
}

function writeState(store, s) {
  try {
    store.run("UPDATE neuromod_state SET da=?, ne=?, ach=?, sht=?, fatigue=?, sleep_debt=?, cognitive_load=?, valence=?, arousal=?, boredom=?, desire=?, conflict=?, idle_time=?, self_confidence=?, proactive_unanswered=?, last_tick_at=?, last_user_at=?, last_proactive_at=?, last_proactive_response_at=?, updated_at=? WHERE id = 1",
      [s.da, s.ne, s.ach, s.sht, s.fatigue, s.sleep_debt, s.cognitive_load, s.valence, s.arousal, s.boredom, s.desire, s.conflict, s.idle_time, s.self_confidence, s.proactive_unanswered, s.last_tick_at, s.last_user_at, s.last_proactive_at, s.last_proactive_response_at, s.updated_at]);
  } catch {}
  return s;
}

export function setNeuromodPaused(store, paused) {
  try { if (store.setSetting) store.setSetting('v3Paused', !!paused); } catch {}
  return { paused: !!paused };
}
export function isNeuromodPaused(store) {
  try { return store.getSetting && store.getSetting('v3Paused') === true; } catch { return false; }
}

export function noteUserActivity(store, ts) {
  const t = Number(ts) || Date.now();
  const s = getNeuromodState(store, t);
  s.ne = clamp01(s.ne + 0.12);
  s.ach = clamp01(s.ach + 0.08);
  s.da = clamp01(s.da + 0.04);
  s.arousal = clamp01(s.arousal + 0.10);
  s.valence = clampBipolar(s.valence + 0.03);
  s.boredom = clamp01(s.boredom - 0.2);
  s.idle_time = 0;
  s.last_user_at = t;
  s.last_proactive_response_at = t;
  s.proactive_unanswered = 0;
  s.updated_at = t;
  return writeState(store, s);
}

export function neuromodSummary(s) {
  const st = s || {};
  const tired = Number(st.fatigue || 0) > 0.75 || Number(st.sleep_debt || 0) > 0.8;
  const sleepy = !tired && Number(st.sleep_debt || 0) > 0.6;
  const focused = Number(st.ach || 0) > 0.7 && Number(st.cognitive_load || 0) > 0.5;
  const highPressure = tired || sleepy || Number(st.cognitive_load || 0) > 0.75;
  return {
    mode: tired ? 'tired' : sleepy ? 'sleepy' : 'awake',
    label: tired ? '困倦' : sleepy ? '有点困' : '清醒',
    high_sleep_pressure: highPressure,
    focused,
    quiet_window: Number(st.ne || 0) > 0.85 || Number(st.conflict || 0) > 0.7,
    unanswered_backoff: Number(st.proactive_unanswered || 0) >= 2,
    summary: 'DA ' + Number(st.da || 0).toFixed(2) + ' / NE ' + Number(st.ne || 0).toFixed(2) + ' / ACh ' + Number(st.ach || 0).toFixed(2) + ' / 5HT ' + Number(st.sht || 0).toFixed(2) + ' · 疲劳 ' + Number(st.fatigue || 0).toFixed(2) + ' · 睡债 ' + Number(st.sleep_debt || 0).toFixed(2)
  };
}

export function neuromodBias(s) {
  const st = s || {};
  const suppressProactive = Number(st.fatigue || 0) > 0.75 || Number(st.sleep_debt || 0) > 0.75 || Number(st.cognitive_load || 0) > 0.72 || Number(st.ne || 0) > 0.85 || Number(st.conflict || 0) > 0.7 || Number(st.proactive_unanswered || 0) >= 2;
  const depth = Number(st.ach || 0) > 0.65 ? 10 : 6;
  const noveltyThreshold = Number((0.25 + 0.2 * (1 - Number(st.boredom || 0)) + 0.15 * Number(st.ach || 0)).toFixed(2));
  const expressionThreshold = Number((0.35 + 0.25 * Number(st.fatigue || 0) + 0.2 * Number(st.sleep_debt || 0) + 0.15 * Number(st.conflict || 0) + (Number(st.proactive_unanswered || 0) >= 2 ? 0.2 : 0)).toFixed(2));
  return { retrievalDepth: depth, noveltyThreshold, expressionThreshold, suppressProactive, maxProactiveHint: suppressProactive ? 0 : (Number(st.boredom || 0) > 0.6 ? 2 : 1), stateOnly: true };
}

export function tickNeuromod(store, opts) {
  const o = opts || {};
  const now = Number(o.now) || Date.now();
  if (isNeuromodPaused(store)) return { paused: true, state: getNeuromodState(store, now), summary: neuromodSummary(getNeuromodState(store, now)), bias: neuromodBias(getNeuromodState(store, now)) };
  const s = getNeuromodState(store, now);
  const last = Number(s.last_tick_at) || now;
  const hours = Math.max(0, Math.min(6, (now - last) / 3600000));
  const ev = o.events || {};
  const move = (cur, target, rate) => clamp01(cur + (target - cur) * Math.min(1, rate * hours));
  const resting = !!ev.resting || !!ev.sleep;
  const sleepHours = Math.max(0, Number(ev.sleepHours || 0));
  s.da = move(s.da, 0.45, 0.15);
  s.ne = move(s.ne, resting ? 0.3 : 0.4, 0.3);
  s.ach = move(s.ach, resting ? 0.35 : 0.45, 0.2);
  s.sht = move(s.sht, 0.55, 0.12);
  s.idle_time = Number(s.idle_time || 0) + hours;
  s.fatigue = resting ? clamp01(s.fatigue - 0.05 * hours - 0.30 * sleepHours) : clamp01(s.fatigue + 0.012 * hours + 0.01 * Number(ev.workLoad || 0));
  s.sleep_debt = resting ? clamp01(s.sleep_debt - 0.05 * hours - 0.25 * sleepHours) : clamp01(s.sleep_debt + (s.fatigue > 0.7 ? 0.02 * hours : 0));
  s.cognitive_load = move(s.cognitive_load, ev.focus ? 0.65 : 0.25, 0.35);
  s.boredom = clamp01(s.boredom + (ev.userMessage ? -0.2 : 0.02 * hours));
  s.desire = move(s.desire, s.idle_time > 3 ? 0.55 : 0.35, 0.2);
  s.conflict = move(s.conflict, 0.1, 0.2);
  s.valence = clampBipolar(s.valence + (resting ? 0.01 : -0.002) * hours);
  s.arousal = move(s.arousal, resting ? 0.25 : 0.35, 0.3);
  s.self_confidence = move(s.self_confidence, 0.5, 0.05);
  if (ev.userMessage) { s.ne = clamp01(s.ne + 0.08); s.ach = clamp01(s.ach + 0.05); s.boredom = clamp01(s.boredom - 0.15); s.idle_time = 0; s.last_user_at = now; }
  if (ev.proactiveSent) { s.last_proactive_at = now; }
  if (ev.proactiveResponse) { s.last_proactive_response_at = now; s.proactive_unanswered = 0; }
  if (ev.proactiveUnanswered) { s.proactive_unanswered = Number(s.proactive_unanswered || 0) + 1; }
  s.last_tick_at = now;
  s.updated_at = now;
  writeState(store, s);
  return { paused: false, state: s, summary: neuromodSummary(s), bias: neuromodBias(s) };
}

export function resetNeuromod(store, now) {
  const t = Number(now) || Date.now();
  const s = normalize(null, t);
  s.last_tick_at = t; s.updated_at = t; s.last_user_at = 0; s.last_proactive_at = 0; s.last_proactive_response_at = 0;
  writeState(store, s);
  return s;
}

export function recordOutcome(store, opts) {
  const o = opts || {};
  const t = Number(o.now) || Date.now();
  const s = getNeuromodState(store, t);
  const success = !!o.success;
  const reward = clamp01(o.reward == null ? (success ? 0.7 : 0.2) : o.reward);
  s.da = clamp01(s.da + 0.1 * (reward - 0.5));
  s.sht = clamp01(s.sht + (success ? 0.03 : -0.03));
  s.self_confidence = clamp01(s.self_confidence + (success ? 0.04 : -0.05));
  s.updated_at = t;
  return writeState(store, s);
}

export function recordStateSnapshot(store, now) {
  const t = Number(now) || Date.now();
  try {
    const last = store.get("SELECT ts FROM state_snapshots ORDER BY id DESC LIMIT 1", []);
    if (last && t - Number(last.ts) < 6 * 3600000) return { recorded: false, reason: 'THROTTLED' };
    const s = getNeuromodState(store, t);
    store.run("INSERT INTO state_snapshots(ts, da, ne, ach, sht, fatigue, sleep_debt, cognitive_load, valence, arousal, boredom, conflict) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)", [t, s.da, s.ne, s.ach, s.sht, s.fatigue, s.sleep_debt, s.cognitive_load, s.valence, s.arousal, s.boredom, s.conflict]);
    return { recorded: true, ts: t };
  } catch { return { recorded: false, reason: 'ERR' }; }
}

export function stateDrift(store, days) {
  try {
    const now = Date.now(); const dd = Math.max(1, Number(days) || 7);
    const cur = getNeuromodState(store, now);
    const first = store.get("SELECT * FROM state_snapshots WHERE ts >= ? ORDER BY ts ASC LIMIT 1", [now - dd * 86400000]);
    if (!first) return { drift: null, n: 0, days: dd };
    const keys = ['da', 'ne', 'ach', 'sht', 'fatigue', 'sleep_debt', 'cognitive_load', 'valence', 'arousal', 'boredom', 'conflict'];
    let sum = 0; for (const k of keys) sum += Math.abs(Number(cur[k] || 0) - Number(first[k] || 0));
    return { drift: Number((sum / keys.length).toFixed(4)), n: 1, days: dd };
  } catch { return { drift: null, n: 0, days: Number(days) || 7 }; }
}

export { DEFAULTS as NEUROMOD_DEFAULTS };
