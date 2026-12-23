export const ALLOWED_CAPTURE_EVENTS = ['message.user', 'message.assistant', 'decision', 'tool.call', 'tool.result', 'file.edit', 'commitment', 'correction', 'external.learn'];
export const DEFAULT_CAPTURE_POLICY = Object.freeze({ enabled: false, events: ALLOWED_CAPTURE_EVENTS.slice(), retentionDays: 30, maxContentChars: 1200, redact: true });

const SENSITIVE_KEY = /token|secret|password|passwd|api[_-]?key|authorization|cookie|credential|private[_-]?key|session/i;
const SAFE_META_KEYS = ['tool', 'path', 'outcome', 'source', 'channel', 'intent', 'chosen', 'tags'];

export function createCapturePolicy(input = {}) {
  const src = input || {};
  const events = Array.isArray(src.events) ? src.events.filter((e) => ALLOWED_CAPTURE_EVENTS.includes(e)) : DEFAULT_CAPTURE_POLICY.events.slice();
  return { enabled: src.enabled === true, events: events.length ? Array.from(new Set(events)) : [], retentionDays: Math.max(1, Math.min(365, Number(src.retentionDays) || DEFAULT_CAPTURE_POLICY.retentionDays)), maxContentChars: Math.max(100, Math.min(20000, Number(src.maxContentChars) || DEFAULT_CAPTURE_POLICY.maxContentChars)), redact: src.redact !== false };
}

export function sanitizeText(text, maxChars = 1200, redact = true) {
  let s = String(text == null ? '' : text);
  if (redact) {
    s = s.replace(/\b\d{17}[\dXx]\b/g, '[REDACTED_ID]')
      .replace(/\b1[3-9]\d{9}\b/g, '[REDACTED_PHONE]')
      .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]')
      .replace(/\b(sk|pk|ghp|gho|github_pat|xoxb|xoxp|AKIA)[A-Za-z0-9_-]{8,}\b/gi, '[REDACTED_TOKEN]')
      .replace(/\b(password|passwd|token|secret|api[_-]?key|authorization)\s*[:=]\s*['\"]?[^\s'\",;]+/gi, '$1=[REDACTED]');
  }
  const lim = Math.max(1, Number(maxChars) || 1200);
  if (s.length > lim) s = s.slice(0, lim - 1) + '…';
  return s;
}

export function sanitizeCaptureEvent(event, policyInput = DEFAULT_CAPTURE_POLICY) {
  const pol = createCapturePolicy(policyInput);
  if (!pol.enabled) return { captured: false, reason: 'DISABLED' };
  const ev = event || {};
  const type = String(ev.type || '');
  if (!ALLOWED_CAPTURE_EVENTS.includes(type)) return { captured: false, reason: 'EVENT_TYPE_NOT_ALLOWED' };
  if (!pol.events.includes(type)) return { captured: false, reason: 'EVENT_NOT_ALLOWED' };
  const meta = {};
  const rawMeta = ev.meta && typeof ev.meta === 'object' ? ev.meta : {};
  for (const k of SAFE_META_KEYS) {
    if (Object.prototype.hasOwnProperty.call(rawMeta, k)) { const v = rawMeta[k]; meta[k] = Array.isArray(v) ? v.slice(0, 12).map((x) => sanitizeText(x, 80, pol.redact)) : sanitizeText(v, 160, pol.redact); }
  }
  for (const k of Object.keys(rawMeta)) if (!SAFE_META_KEYS.includes(k) && !SENSITIVE_KEY.test(k)) { /* drop unknown keys by default */ }
  const content = ev.summary != null ? ev.summary : (ev.content != null ? ev.content : ev.text);
  return { captured: true, event: { type, ts: Number(ev.ts) || Date.now(), sessionId: sanitizeText(ev.sessionId || '', 80, pol.redact), summary: sanitizeText(content || '', pol.maxContentChars, pol.redact), meta } };
}

function captureTextOf(v) {
  if (typeof v === 'string') return v;
  if (!Array.isArray(v)) return '';
  return v.filter((b) => b && b.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('\n');
}

export function extractTurnCaptureEvents(events) {
  const evs = Array.isArray(events) ? events : [];
  const out = [];
  let lastUserIndex = -1, lastUserText = '', lastAssistantText = '';
  for (let i = evs.length - 1; i >= 0; i--) {
    const e = evs[i]; if (!e) continue; const d = e.data || {};
    if (!lastAssistantText && e.type === 'assistant/message') { const txt = captureTextOf(d.message && d.message.content !== undefined ? d.message.content : d.content); if (txt) lastAssistantText = txt; }
    if (lastUserIndex < 0 && e.type === 'user/message' && (!d.source || d.source.kind === 'user')) { const txt = captureTextOf(d.message && d.message.content !== undefined ? d.message.content : d.content); if (txt) { lastUserIndex = i; lastUserText = txt; } }
  }
  if (lastUserIndex >= 0) out.push({ type: 'message.user', summary: lastUserText, meta: { source: 'turn-stopping' } });
  const start = lastUserIndex >= 0 ? lastUserIndex : Math.max(0, evs.length - 20);
  const seen = new Set(); let toolCount = 0;
  for (let i = start; i < evs.length; i++) {
    const e = evs[i]; if (!e || e.type !== 'tool/call') continue;
    const d = e.data || {}; const name = String(d.name || 'tool'); const callId = d.callId != null ? String(d.callId) : ('idx:' + i);
    if (seen.has(callId)) continue; seen.add(callId);
    const rawArgs = typeof d.arguments === 'string' ? d.arguments : JSON.stringify(d.arguments || {});
    out.push({ type: 'tool.call', summary: '工具调用: ' + name + ' 参数: ' + rawArgs, meta: { tool: name, source: 'session-event' } });
    const lower = name.toLowerCase();
    if (/(write|edit|patch|replace|create|delete|file|apply)/.test(lower)) {
      let p = '';
      try { const parsed = JSON.parse(rawArgs); p = String(parsed.path || parsed.file_path || parsed.filePath || parsed.file || parsed.target || ''); } catch {}
      if (!p) { const m = /"(?:path|file_path|filePath|file)"\s*:\s*"([^"]+)"/.exec(rawArgs); if (m) p = m[1]; }
      if (p && p.length <= 300) out.push({ type: 'file.edit', summary: '文件编辑: ' + p, meta: { tool: name, path: p, source: 'session-event' } });
    }
    toolCount++; if (toolCount >= 20) break;
  }
  if (lastAssistantText) out.push({ type: 'message.assistant', summary: lastAssistantText, meta: { source: 'turn-stopping' } });
  return out;
}

export function filterRetention(events, policyInput = DEFAULT_CAPTURE_POLICY, now = Date.now()) {
  const pol = createCapturePolicy(policyInput);
  const cutoff = now - pol.retentionDays * 86400000;
  return (Array.isArray(events) ? events : []).filter((e) => e && Number(e.ts || 0) >= cutoff);
}

export function getCapturePolicy(store) {
  const raw = store && typeof store.getSetting === 'function' ? store.getSetting('capturePolicy') : null;
  return createCapturePolicy(raw || DEFAULT_CAPTURE_POLICY);
}

export function saveCapturePolicy(store, patch = {}) {
  const cur = getCapturePolicy(store);
  const next = createCapturePolicy({ ...cur, ...(patch || {}) });
  if (typeof store.setSetting === 'function') store.setSetting('capturePolicy', next);
  return next;
}

function ensureCaptureTable(store) {
  try { store.run('CREATE TABLE IF NOT EXISTS capture_events(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, type TEXT, session_id TEXT, summary TEXT, meta_json TEXT)'); } catch {}
}

export function recordCaptureEvent(store, event, policyInput) {
  const pol = policyInput ? createCapturePolicy(policyInput) : getCapturePolicy(store);
  const res = sanitizeCaptureEvent(event, pol);
  if (!res.captured) return res;
  try {
    ensureCaptureTable(store);
    const info = store.run('INSERT INTO capture_events(ts, type, session_id, summary, meta_json) VALUES(?,?,?,?,?)', [res.event.ts, res.event.type, res.event.sessionId, res.event.summary, JSON.stringify(res.event.meta || {})]);
    const id = Number(info.lastInsertRowid);
    try { purgeCaptureEvents(store, pol); } catch {}
    return { captured: true, id, event: { ...res.event, id } };
  } catch (e) { return { captured: false, reason: 'STORE_ERROR', error: String(e && e.message || e).slice(0, 160) }; }
}

export function listCaptureEvents(store, options = {}) {
  ensureCaptureTable(store);
  const limit = Math.max(1, Math.min(500, Number(options.limit) || 50));
  const type = options.type ? String(options.type) : null;
  const since = options.since != null ? Number(options.since) : null;
  let sql = 'SELECT id, ts, type, session_id, summary, meta_json FROM capture_events';
  const where = []; const params = [];
  if (type) { where.push('type = ?'); params.push(type); }
  if (since != null && Number.isFinite(since)) { where.push('ts >= ?'); params.push(since); }
  if (where.length) sql += ' WHERE ' + where.join(' AND ');
  sql += ' ORDER BY id DESC LIMIT ?'; params.push(limit);
  let rows = [];
  try { rows = store.all(sql, params) || []; } catch { rows = []; }
  return rows.map((r) => { let meta = {}; try { meta = JSON.parse(r.meta_json || '{}'); } catch {} return { id: r.id, ts: r.ts, type: r.type, sessionId: r.session_id, summary: r.summary, meta }; });
}

export function purgeCaptureEvents(store, policyInput, now = Date.now()) {
  const pol = createCapturePolicy(policyInput || getCapturePolicy(store));
  const cutoff = now - pol.retentionDays * 86400000;
  try { ensureCaptureTable(store); const info = store.run('DELETE FROM capture_events WHERE ts < ?', [cutoff]); return Number(info.changes || 0); } catch { return 0; }
}
