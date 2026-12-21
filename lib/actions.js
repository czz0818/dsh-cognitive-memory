import { randomUUID } from 'node:crypto';
import { recordOutcome } from './neuromod.js';
import { createSomaFromFact } from './experience.js';

const clamp01 = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0; };
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : (d == null ? 0 : d); };
const parseJson = (s, d) => { try { const v = JSON.parse(s == null ? '' : s); return v == null ? d : v; } catch { return d; } };
function parseList(v) {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  if (typeof v === 'string') return v.split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);
  return [];
}

export function computeUtility(c, opts) {
  const o = opts || {};
  const x = c || {};
  const wm = num(o.wMotivation, 1), wr = num(o.wReward, 1), wc = num(o.wCost, 1), ws = num(o.wSocial, 1), wk = num(o.wRisk, 1.5);
  const noise = num(o.noise, x.noise == null ? 0 : x.noise);
  return Number((wm * num(x.motivation, 0.5) + wr * num(x.expected_reward == null ? x.expectedReward : x.expected_reward, 0.5) - wc * num(x.cost, 0.1) - ws * num(x.social_cost == null ? x.socialCost : x.social_cost, 0.1) - wk * num(x.risk, 0.1) + noise).toFixed(4));
}

export function getCandidate(store, id) {
  const r = store.get("SELECT * FROM candidates WHERE id = ?", [String(id)]);
  if (!r) return null;
  return { ...r, params: parseJson(r.params_json, {}), source_memory: parseJson(r.source_memory_json, null) };
}
export function listCandidates(store, opts) {
  const o = opts || {};
  const lim = Math.min(200, Math.max(1, Number(o.limit) || 50));
  const rows = o.status ? store.all("SELECT * FROM candidates WHERE status = ? ORDER BY created_at DESC LIMIT ?", [String(o.status), lim]) : store.all("SELECT * FROM candidates ORDER BY created_at DESC LIMIT ?", [lim]);
  return rows.map((r) => ({ ...r, params: parseJson(r.params_json, {}), source_memory: parseJson(r.source_memory_json, null) }));
}

export function createCandidate(store, c) {
  const x = c || {};
  const actionType = String(x.action_type || x.actionType || '').trim();
  if (!actionType) return null;
  const now = Number(x.now) || Date.now();
  const id = x.id || ('c_' + randomUUID().slice(0, 8));
  const utility = computeUtility(x);
  const base = Number(x.baseThreshold == null ? (store.getSetting ? store.getSetting('v3BaseThreshold') : null) || 0.55 : x.baseThreshold);
  const threshold = Number(base.toFixed(4));
  store.run("INSERT OR REPLACE INTO candidates(id, action_type, target, params_json, motivation, expected_reward, cost, risk, social_cost, urgency, expiry, source_memory_json, utility, conflict, threshold, status, created_at, decided_at, reason) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    [id, actionType, String(x.target || ''), JSON.stringify(x.params || {}), num(x.motivation, 0.5), num(x.expected_reward == null ? x.expectedReward : x.expected_reward, 0.5), num(x.cost, 0.1), num(x.risk, 0.1), num(x.social_cost == null ? x.socialCost : x.social_cost, 0.1), clamp01(x.urgency == null ? 0.5 : x.urgency), x.expiry == null ? null : Number(x.expiry), JSON.stringify(x.source_memory || x.sourceMemory || null), utility, 0, threshold, 'proposed', now, null, '']);
  try { store.audit('candidate_create', 'candidate:' + id, null, { actionType, utility, target: String(x.target || '') }); } catch {}
  return getCandidate(store, id);
}

function softmaxEntropy(cands) {
  const us = cands.map((c) => num(c.utility, 0));
  const max = Math.max(...us);
  const exps = us.map((u) => Math.exp((u - max) / 0.5));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  let h = 0;
  for (const e of exps) { const p = e / sum; if (p > 0) h -= p * Math.log(p); }
  const maxH = Math.log(Math.max(2, us.length));
  return clamp01(maxH > 0 ? h / maxH : 0);
}

export function issueTicket(store, candidateId, opts) {
  const o = opts || {};
  const c = getCandidate(store, candidateId);
  if (!c) return null;
  const now = Number(o.now) || Date.now();
  const id = 'tk_' + randomUUID().slice(0, 8);
  const expiry = o.expiry == null ? now + 10 * 60 * 1000 : Number(o.expiry);
  const expectedCost = num(o.expectedCost == null ? c.cost : o.expectedCost, 0);
  store.run("INSERT INTO tickets(id, candidate_id, action_type, target, params_json, issued_by, expected_cost, expiry, status, created_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
    [id, c.id, c.action_type, c.target || '', c.params_json || '{}', o.issuedBy || 'competition', expectedCost, expiry, 'issued', now]);
  store.run("UPDATE candidates SET status = 'ticketed', decided_at = ?, reason = 'TICKET_ISSUED' WHERE id = ?", [now, c.id]);
  try { store.audit('ticket_issue', 'ticket:' + id, null, { candidateId: c.id, actionType: c.action_type, expectedCost, shadow: !isTicketExecuteEnabled(store) }); } catch {}
  return getTicket(store, id);
}

export function getTicket(store, id) {
  const r = store.get("SELECT * FROM tickets WHERE id = ?", [String(id)]);
  if (!r) return null;
  return { ...r, params: parseJson(r.params_json, {}), result: parseJson(r.result_json, null) };
}
export function listTickets(store, opts) {
  const o = opts || {};
  const lim = Math.min(200, Math.max(1, Number(o.limit) || 50));
  const rows = o.status ? store.all("SELECT * FROM tickets WHERE status = ? ORDER BY created_at DESC LIMIT ?", [String(o.status), lim]) : store.all("SELECT * FROM tickets ORDER BY created_at DESC LIMIT ?", [lim]);
  return rows.map((r) => ({ ...r, params: parseJson(r.params_json, {}), result: parseJson(r.result_json, null) }));
}

export function runCompetition(store, opts) {
  const o = opts || {};
  const now = Number(o.now) || Date.now();
  const base = Number(o.baseThreshold == null ? (store.getSetting ? store.getSetting('v3BaseThreshold') : null) || 0.55 : o.baseThreshold);
  const wc = Number(o.conflictWeight == null ? 0.5 : o.conflictWeight);
  try { store.run("UPDATE candidates SET status = 'expired', decided_at = ?, reason = 'EXPIRED' WHERE status = 'proposed' AND expiry IS NOT NULL AND expiry < ?", [now, now]); } catch {}
  const pending = store.all("SELECT * FROM candidates WHERE status = 'proposed' ORDER BY created_at DESC LIMIT 50", []);
  if (!pending.length) return { ok: true, selected: null, ticket: null, threshold: Number(base.toFixed(4)), conflict: 0, candidates: [] };
  for (const c of pending) { c.utility = computeUtility(c, o); }
  const conflict = pending.length > 1 ? softmaxEntropy(pending) : 0;
  const threshold = Number((base + wc * conflict).toFixed(4));
  for (const c of pending) { c.conflict = conflict; c.threshold = threshold; store.run("UPDATE candidates SET utility = ?, conflict = ?, threshold = ? WHERE id = ?", [c.utility, conflict, threshold, c.id]); }
  pending.sort((a, b) => b.utility - a.utility);
  const best = pending[0];
  let ticket = null; let selected = null;
  if (best.utility >= threshold) {
    ticket = issueTicket(store, best.id, { now, expectedCost: best.cost, expiry: now + (o.ticketTtlMs == null ? 10 * 60 * 1000 : Number(o.ticketTtlMs)), issuedBy: o.issuedBy || 'competition' });
    selected = getCandidate(store, best.id);
  } else {
    store.run("UPDATE candidates SET reason = 'BELOW_THRESHOLD' WHERE id = ?", [best.id]);
  }
  return { ok: true, selected, ticket, threshold, conflict, candidates: pending.map((c) => getCandidate(store, c.id)) };
}

export function isTicketExecuteEnabled(store, opts) {
  if (opts && opts.execute === true) return true;
  try { return store.getSetting && store.getSetting('v3TicketsExecute') === true; } catch { return false; }
}

export async function executeTicket(store, ticketId, opts) {
  const o = opts || {};
  const now = Number(o.now) || Date.now();
  const tk = getTicket(store, ticketId);
  if (!tk) return { ok: false, reason: 'TICKET_NOT_FOUND' };
  if (!['issued', 'approved'].includes(tk.status)) return { ok: false, reason: 'TICKET_STATUS_' + tk.status, ticket: tk };
  if (tk.expiry != null && now > Number(tk.expiry)) {
    store.run("UPDATE tickets SET status = 'expired' WHERE id = ?", [ticketId]);
    return { ok: false, reason: 'TICKET_EXPIRED', ticket: getTicket(store, ticketId) };
  }
  if (!isTicketExecuteEnabled(store, o)) {
    try { store.audit('ticket_shadow', 'ticket:' + ticketId, null, { actionType: tk.action_type, target: tk.target }); } catch {}
    return { ok: false, shadow: true, reason: 'SHADOW_MODE', ticket: tk };
  }
  const wl = parseList(o.whitelist != null ? o.whitelist : (store.getSetting ? store.getSetting('v3TicketWhitelist') : []));
  if (!wl.includes(tk.action_type)) {
    try { store.audit('ticket_deny', 'ticket:' + ticketId, null, { actionType: tk.action_type, reason: 'NOT_WHITELISTED' }); } catch {}
    return { ok: false, reason: 'NOT_WHITELISTED', ticket: tk };
  }
  const linkedCand = tk.candidate_id ? getCandidate(store, tk.candidate_id) : null;
  const highRisk = num(tk.risk != null ? tk.risk : (linkedCand && linkedCand.risk), 0) >= 0.7 || !!(tk.params && tk.params.highRisk);
  if (highRisk && o.confirmed !== true) {
    try { store.audit('ticket_deny', 'ticket:' + ticketId, null, { actionType: tk.action_type, reason: 'CONFIRM_REQUIRED' }); } catch {}
    return { ok: false, reason: 'CONFIRM_REQUIRED', ticket: tk };
  }
  let result = null; let ok = false; let error = null;
  try {
    if (typeof o.executor === 'function') { result = await o.executor({ ticket: tk, params: tk.params || {} }); ok = result == null ? true : (result.ok !== false); }
    else error = 'NO_EXECUTOR';
  } catch (e) { error = String(e && e.message || e).slice(0, 200); }
  const outcome = ok ? 'success' : (error || 'failed');
  const content = '执行结果[' + tk.action_type + '] ' + outcome + (result && result.output ? '：' + String(result.output).slice(0, 200) : '') + (tk.target ? '（目标：' + tk.target + '）' : '');
  let factId = null;
  try { factId = store.addFact({ content, sourceType: 'execution', sourceTrust: 0.6, channel: 'main', visibility: 'private', sessionId: 'ticket', eventSeq: now, salience: 0.6, floor: 0.3, meta: JSON.stringify({ ticketId, actionType: tk.action_type, outcome, confirmed: o.confirmed === true }) }); } catch {}
  if (factId != null) { try { const f = store.getFact(factId); if (f) createSomaFromFact(store, f); } catch {} }
  store.run("UPDATE tickets SET status = ?, executed_at = ?, fact_id = ?, result_json = ? WHERE id = ?", [ok ? 'done' : 'failed', now, factId, JSON.stringify({ ok, outcome, output: result && result.output ? String(result.output).slice(0, 300) : null, error }), ticketId]);
  try { store.audit(ok ? 'ticket_execute_ok' : 'ticket_execute_fail', 'ticket:' + ticketId, null, { actionType: tk.action_type, factId, outcome, error, confirmed: o.confirmed === true }); } catch {}
  try { recordOutcome(store, { success: ok, reward: ok ? 0.75 : 0.2, now }); } catch {}
  return { ok, status: ok ? 'done' : 'failed', factId, result: result || null, error, ticket: getTicket(store, ticketId) };
}
