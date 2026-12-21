import { createCandidate } from './actions.js';
import { getSoma, listSomas, pprRecall } from './experience.js';
import { waitConditionMet } from './core.js';
import { clip } from './text.js';

function idleDays(s, now) { return Math.max(0, (Number(now) - Number(s.last_accessed_at || s.created_at || now)) / 86400000); }

export function generateSpontaneousCandidates(store, opts) {
  const o = opts || {};
  const now = Number(o.now) || Date.now();
  const limit = Math.min(5, Math.max(1, Number(o.limit) || 2));
  let used = new Set();
  try { for (const r of store.all("SELECT DISTINCT seed_soma FROM dmn_logs WHERE ts > ?", [now - 24 * 3600000])) if (r.seed_soma != null) used.add(Number(r.seed_soma)); } catch {}
  const somas = listSomas(store, { limit: 120 }).filter((s) => s.status === 'active');
  const ranked = somas.map((s) => { const st = getSoma(store, s.id); let emo = 0; try { emo = Number(store.get("SELECT emotion_arousal FROM somas WHERE id = ?", [s.id]).emotion_arousal || 0); } catch {} const idle = idleDays(s, now); return { s, score: Number(((Number(s.current_strength) || 0) * 0.6 + emo * 0.2 + Math.min(1, idle / 7) * 0.3 + (s.floor_protected ? 0.1 : 0)).toFixed(4)) }; }).sort((a, b) => b.score - a.score);
  const picked = [];
  for (const x of ranked) { if (picked.length >= limit) break; if (!used.has(Number(x.s.id))) picked.push(x.s); }
  const out = [];
  for (const s of picked) {
    let assoc = [];
    try { assoc = pprRecall(store, s.summary, { topM: 3, now }).filter((x) => x.id !== s.id); } catch {}
    const path = [s.id, ...assoc.slice(0, 2).map((x) => x.id)];
    const assocText = assoc.slice(0, 2).map((x) => clip(x.summary, 50)).join('；');
    const c = createCandidate(store, {
      action_type: o.actionType || 'share_thought',
      target: clip(s.summary || '', 60),
      params: { seedSoma: s.id, path, association: assocText },
      motivation: Number((0.45 + Math.min(0.25, idleDays(s, now) / 14)).toFixed(3)),
      expected_reward: Number((0.4 + 0.2 * (Number(s.current_strength) || 0)).toFixed(3)),
      cost: 0.2, risk: 0.1, social_cost: 0.35, urgency: 0.3,
      expiry: now + 30 * 60 * 1000,
      source_memory: { somaId: s.id, path, association: assocText },
      now
    });
    try { store.run("INSERT INTO dmn_logs(ts, trigger, seed_soma, association_path_json, outcome, created_at) VALUES(?,?,?,?,?,?)", [now, o.trigger || 'idle', s.id, JSON.stringify(path), c ? 'candidate' : 'failed', now]); } catch {}
    if (c) out.push(c);
  }
  return { generated: out.length, candidates: out, readOnlyExecution: true };
}

export function generateOpportunityCandidates(store, opts) {
  const o = opts || {};
  const now = Number(o.now) || Date.now();
  const out = [];
  try {
    const due = store.all("SELECT * FROM commitments WHERE status = 'open' AND due_at IS NOT NULL AND due_at <= ? ORDER BY due_at ASC LIMIT 5", [now + 24 * 3600000]);
    for (const cm of due) {
      const c = createCandidate(store, { action_type: o.commitmentAction || 'reminder', target: clip(cm.text, 60), params: { commitmentId: cm.id, dueAt: cm.due_at }, motivation: 0.75, expected_reward: 0.7, cost: 0.15, risk: 0.1, social_cost: 0.2, urgency: 0.8, expiry: now + 60 * 60 * 1000, source_memory: { commitmentId: cm.id }, now });
      if (c) out.push(c);
    }
  } catch {}
  try {
    const tensions = store.listTensions ? store.listTensions('open', 3) : [];
    for (const t of tensions) {
      const c = createCandidate(store, { action_type: o.tensionAction || 'clarify_tension', target: clip(t.text, 60), params: { tensionId: t.id }, motivation: 0.55, expected_reward: 0.55, cost: 0.2, risk: 0.1, social_cost: 0.25, urgency: 0.5, expiry: now + 60 * 60 * 1000, source_memory: { tensionId: t.id }, now });
      if (c) out.push(c);
    }
  } catch {}
  return { generated: out.length, candidates: out };
}

export function reevaluateStandby(store, opts) {
  const o = opts || {};
  const now = Number(o.now) || Date.now();
  const contextText = String(o.contextText || '');
  const waits = store.all("SELECT * FROM wait_queue WHERE status = 'waiting' ORDER BY id DESC LIMIT 20", []);
  const out = [];
  for (const w of waits) {
    if (!waitConditionMet(w.trigger_condition, now, contextText)) continue;
    const c = createCandidate(store, { action_type: o.actionType || 'standby_expression', target: clip(w.text, 60), params: { waitId: w.id }, motivation: 0.5, expected_reward: 0.5, cost: 0.4, risk: 0.1, social_cost: 0.3, urgency: 0.5, expiry: now + 30 * 60 * 1000, source_memory: { waitId: w.id }, now });
    if (c) out.push(c);
  }
  return { evaluated: waits.length, generated: out.length, candidates: out };
}

export function runDmnCycle(store, opts) {
  const o = opts || {};
  const now = Number(o.now) || Date.now();
  const spontaneous = generateSpontaneousCandidates(store, { now, limit: o.limit == null ? 2 : o.limit, trigger: o.trigger || 'idle' });
  const opportunities = generateOpportunityCandidates(store, { now });
  const standby = reevaluateStandby(store, { now, contextText: o.contextText || '' });
  return { generated: spontaneous.generated + opportunities.generated + standby.generated, spontaneous, opportunities, standby, execution: 'none' };
}
