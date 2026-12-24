import { hashVec, cosine, tokens, clip } from './text.js';

const clamp01 = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0; };
const clampBipolar = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0; };
const parseJson = (s, d) => { try { const v = JSON.parse(s == null ? '' : s); return v == null ? d : v; } catch { return d; } };

export function getSoma(store, id) {
  const row = store.get("SELECT * FROM somas WHERE id = ?", [Number(id)]);
  if (!row) return null;
  return { ...row, embedding: parseJson(row.embedding_json, []), regionTags: parseJson(row.region_tags, []) };
}

export function listSomas(store, opts) {
  const o = opts || {};
  const lim = Math.min(500, Math.max(1, Number(o.limit) || 50));
  const rows = o.status ? store.all("SELECT * FROM somas WHERE status = ? ORDER BY id DESC LIMIT ?", [String(o.status), lim]) : store.all("SELECT * FROM somas ORDER BY id DESC LIMIT ?", [lim]);
  return rows.map((r) => ({ id: r.id, fact_id: r.fact_id, summary: r.summary, modality: r.modality, created_at: r.created_at, last_accessed_at: r.last_accessed_at, current_strength: r.current_strength, stability: r.stability, confidence: r.confidence, status: r.status, region_tags: parseJson(r.region_tags, []), source_event_seq: r.source_event_seq, floor_protected: r.floor_protected, version: r.version }));
}

export function somaStats(store) {
  const counts = { active: 0, dormant: 0, forgotten: 0 };
  try { for (const r of store.all("SELECT status, COUNT(*) AS n FROM somas GROUP BY status", [])) counts[r.status] = Number(r.n); } catch {}
  let tunnels = 0;
  try { tunnels = Number(store.get("SELECT COUNT(*) AS n FROM tunnels", []).n); } catch {}
  return { counts, total: (counts.active || 0) + (counts.dormant || 0) + (counts.forgotten || 0), tunnels };
}

function upsertTunnel(store, fromId, toId, type, weight, now, inhibitory) {
  if (!fromId || !toId || fromId === toId) return;
  try {
    store.run("INSERT INTO tunnels(from_id, to_id, weight, tunnel_type, last_co_activation, inhibitory, updated_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(from_id, to_id, tunnel_type) DO UPDATE SET weight = MIN(1.0, tunnels.weight + excluded.weight * 0.3), last_co_activation = excluded.last_co_activation, updated_at = excluded.updated_at",
      [Number(fromId), Number(toId), clamp01(weight), String(type), now, clamp01(inhibitory || 0), now]);
  } catch {}
}

export const TUNNEL_TYPES = ['semantic', 'temporal', 'causal', 'affective', 'self'];

export function addTunnel(store, fromId, toId, type, weight, opts) {
  const t = String(type || 'semantic');
  if (!TUNNEL_TYPES.includes(t)) return false;
  const o = opts || {};
  upsertTunnel(store, fromId, toId, t, weight == null ? 0.2 : weight, Number(o.now) || Date.now(), o.inhibitory || 0);
  return true;
}

export function createSoma(store, opts) {
  const o = opts || {};
  const summary = clip(String(o.summary || o.text || ''), 800);
  if (!summary) return null;
  const createdAt = Number(o.createdAt) || Date.now();
  const vec = Array.isArray(o.embedding) && o.embedding.length ? o.embedding : hashVec(summary, 64);
  const floorProtected = (o.floorProtected || o.floor_protected) ? 1 : 0;
  const emotionValence = clampBipolar(o.emotionValence == null ? 0 : o.emotionValence);
  const emotionArousal = clamp01(o.emotionArousal == null ? 0.2 : o.emotionArousal);
  const regionTags = Array.isArray(o.regionTags) ? o.regionTags : [];
  const strength = Number(o.currentStrength == null ? (floorProtected ? 1 : 0.85) : o.currentStrength);
  const info = store.run("INSERT INTO somas(fact_id, summary, embedding_json, modality, created_at, last_accessed_at, current_strength, stability, difficulty, emotion_valence, emotion_arousal, confidence, status, region_tags, source_event_seq, floor_protected, version, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    [o.factId == null ? null : Number(o.factId), summary, JSON.stringify(vec), String(o.modality || 'text'), createdAt, createdAt, clamp01(strength), clamp01(o.stability == null ? 0.5 : o.stability), clamp01(o.difficulty == null ? 0.3 : o.difficulty), emotionValence, emotionArousal, clamp01(o.confidence == null ? 0.7 : o.confidence), o.status || 'active', JSON.stringify(regionTags), o.sourceEventSeq == null ? null : Number(o.sourceEventSeq), floorProtected, 1, createdAt]);
  const id = Number(info.lastInsertRowid);
  if (o.factId != null) { try { store.linkEvidence('soma', id, Number(o.factId), 'derived_from'); } catch {} }
  const recent = store.all("SELECT * FROM somas WHERE id != ? AND status IN ('active','dormant') ORDER BY id DESC LIMIT 40", [id]);
  const all = [getSoma(store, id)];
  const STOP_TOKENS = new Set(['用户', '今天', '什么', '可以', '一个', '这种', '这个', '那个', '我们', '他们', '自己', '没有', '不是', '就是', '还是', '已经', '因为', '所以', '现在', '时候', '东西', '事情']);
  let sem = 0; let causalN = 0;
  const causalCue = /(因为|所以|导致|为了|造成|结果|决定|计划)/.test(summary);
  for (const r of recent) {
    const ov = getSoma(store, r.id);
    if (!ov) continue;
    let sim = 0;
    if (Array.isArray(ov.embedding) && ov.embedding.length === vec.length) sim = Math.max(0, cosine(vec, ov.embedding));
    let inter = 0; let tokSim = 0;
    const ta = tokens(summary).filter((t) => !STOP_TOKENS.has(t));
    const tb = new Set(tokens(ov.summary).filter((t) => !STOP_TOKENS.has(t)));
    for (const t of ta) if (tb.has(t)) inter++;
    tokSim = inter / Math.max(1, Math.min(ta.length, tb.size));
    if (sim < 0.35) sim = Math.max(sim, tokSim);
    const semanticLink = sim >= 0.35 || (inter >= 1 && tokSim >= 0.09);
    if (semanticLink && sem < 8) {
      upsertTunnel(store, id, ov.id, 'semantic', clamp01(sim), createdAt, 0);
      upsertTunnel(store, ov.id, id, 'semantic', clamp01(sim * 0.85), createdAt, 0);
      sem++;
    }
    const dt = Math.abs(Number(ov.created_at || 0) - createdAt);
    if (dt <= 6 * 3600000) upsertTunnel(store, id, ov.id, 'temporal', 0.2, createdAt, 0);
    if (Math.abs(Number(ov.emotion_valence || 0) - emotionValence) < 0.25 && (Number(ov.emotion_arousal || 0) + emotionArousal) > 0.4) upsertTunnel(store, id, ov.id, 'affective', 0.18, createdAt, 0);
    if (regionTags.includes('self') && parseJson(ov.region_tags, []).includes('self')) { upsertTunnel(store, id, ov.id, 'self', 0.2, createdAt, 0); upsertTunnel(store, ov.id, id, 'self', 0.18, createdAt, 0); }
    if (causalCue && causalN < 4 && dt <= 24 * 3600000) { upsertTunnel(store, id, ov.id, 'causal', 0.16, createdAt, 0); upsertTunnel(store, ov.id, id, 'causal', 0.12, createdAt, 0); causalN++; }
  }
  all.push(...recent.map((r) => ({ id: r.id })));
  return getSoma(store, id);
}

function inferEmotion(text) {
  const t = String(text || '');
  const pos = (t.match(/开心|高兴|喜欢|棒|成功|惊喜|满足|感谢/g) || []).length;
  const neg = (t.match(/难过|焦虑|生气|烦|崩溃|压力|失败|害怕|委屈/g) || []).length;
  let valence = clampBipolar((pos - neg) * 0.15);
  let arousal = clamp01(0.2 + (pos + neg) * 0.12);
  return { valence, arousal };
}

export function createSomaFromFact(store, fact, opts) {
  if (!fact) return null;
  try {
    const existing = store.get("SELECT id FROM somas WHERE fact_id = ?", [Number(fact.id)]);
    if (existing) return getSoma(store, existing.id);
    const text = String(fact.content || '').trim();
    if (!text) return null;
    const eo = inferEmotion(text);
    const floorProtected = Number(fact.floor_protected || 0) === 1 || Number(fact.floor || 0) >= 0.5;
    const regionTags = /(我|自己|作者|身份)/.test(text) ? ['self'] : [];
    const soma = createSoma(store, { factId: fact.id, summary: clip(text, 240), createdAt: Number(fact.observed_at) || Date.now(), sourceEventSeq: fact.event_seq, floorProtected, regionTags, emotionValence: eo.valence, emotionArousal: eo.arousal, confidence: Number(fact.source_trust == null ? 0.7 : fact.source_trust), modality: 'text', ...(opts || {}) });
    if (soma && floorProtected) { try { store.run("UPDATE facts SET floor_protected = 1 WHERE id = ?", [Number(fact.id)]); } catch {} }
    return soma;
  } catch { return null; }
}

export function decayScore(strength, days, stability, floor, floorProtected) {
  const fl = floorProtected ? Math.max(0.6, Number(floor || 0.05)) : Math.max(0.05, Number(floor || 0.05));
  const s = Math.max(0.1, Number(stability || 0.5));
  const d = Math.max(0, Number(days || 0));
  const next = fl + (Math.max(fl, Number(strength || 0)) - fl) * Math.pow(1 + d / (9 * s), -1);
  return { strength: clamp01(next), floor: fl, retrievability: clamp01(Math.pow(1 + d / (9 * s), -1)) };
}

export function tickSomas(store, now, opts) {
  const t = Number(now) || Date.now();
  const lim = Math.min(3000, Math.max(1, Number((opts || {}).limit) || 1500));
  const rows = store.all("SELECT * FROM somas WHERE status IN ('active','dormant') ORDER BY id DESC LIMIT ?", [lim]);
  let decayed = 0; let dormant = 0; let forgotten = 0;
  for (const r of rows) {
    const last = Math.max(Number(r.last_accessed_at || 0), Number(r.updated_at || 0), Number(r.created_at || 0), 0) || t;
    const days = Math.max(0, (t - last) / 86400000);
    if (days < 0.01) continue;
    const fp = Number(r.floor_protected || 0) === 1;
    const wasDormant = r.status === 'dormant';
    const res = decayScore(r.current_strength, days, r.stability, 0.05, fp);
    let status = r.status;
    if (!fp && res.strength < 0.25 && status === 'active') { status = 'dormant'; dormant++; }
    if (!fp && wasDormant && res.strength < 0.12) { status = 'forgotten'; forgotten++; }
    if (fp) status = 'active';
    store.run("UPDATE somas SET current_strength = ?, status = ?, updated_at = ? WHERE id = ?", [res.strength, status, t, r.id]);
    decayed++;
  }
  return { decayed, dormant, forgotten };
}

export function forgetSoma(store, somaId, opts) {
  const o = opts || {}; const id = Number(somaId); const now = Number(o.now) || Date.now();
  const r = store.get("SELECT * FROM somas WHERE id = ?", [id]);
  if (!r) return { ok: false, reason: 'NOT_FOUND' };
  if (Number(r.floor_protected || 0) === 1) return { ok: false, reason: 'FLOOR_PROTECTED', soma: getSoma(store, id) };
  if (r.status === 'forgotten') return { ok: true, alreadyForgotten: true, soma: getSoma(store, id) };
  store.run("UPDATE somas SET status = 'forgotten', updated_at = ? WHERE id = ?", [now, id]);
  if (typeof store.logForget === 'function') store.logForget('soma', id, o.mode || 'forget', o.reason || 'user_forget', o.actor || 'user', JSON.stringify({ previousStatus: r.status, summary: String(r.summary || '').slice(0, 80) }));
  return { ok: true, soma: getSoma(store, id) };
}

export function restoreSoma(store, somaId, opts) {
  const o = opts || {}; const id = Number(somaId); const now = Number(o.now) || Date.now();
  const r = store.get("SELECT * FROM somas WHERE id = ?", [id]);
  if (!r) return { ok: false, reason: 'NOT_FOUND' };
  const strength = Math.max(0.3, Number(r.current_strength || 0));
  store.run("UPDATE somas SET status = 'active', current_strength = ?, stability = MAX(COALESCE(stability, 0.5), 0.5), last_accessed_at = ?, updated_at = ? WHERE id = ?", [strength, now, now, id]);
  if (typeof store.logForget === 'function') store.logForget('soma', id, o.mode || 'restore', o.reason || 'user_restore', o.actor || 'user', JSON.stringify({ previousStatus: r.status, strengthBefore: r.current_strength }));
  return { ok: true, soma: getSoma(store, id) };
}

export function repairAutoForgottenSomas(store, opts = {}) {
  const now = Number(opts.now) || Date.now();
  const rows = store.all("SELECT id, current_strength FROM somas WHERE status = 'forgotten' AND COALESCE(floor_protected, 0) = 0", []);
  let logged = new Set();
  try { logged = new Set(store.all("SELECT DISTINCT target_id FROM forget_log WHERE target_type = 'soma'", []).map((r) => Number(r.target_id))); } catch {}
  let restored = 0; let skipped = 0;
  for (const r of rows) {
    if (logged.has(Number(r.id))) { skipped++; continue; }
    store.run("UPDATE somas SET status = 'active', current_strength = MAX(COALESCE(current_strength, 0), 0.3), stability = MAX(COALESCE(stability, 0.5), 0.5), updated_at = ? WHERE id = ?", [now, r.id]);
    restored++;
  }
  if (restored > 0) { try { store.audit('soma_decay_repair', 'somas', null, { restored, skipped, at: now }); } catch {} }
  return { restored, skipped, at: now };
}

export function pruneTunnels(store, opts) {
  const o = opts || {};
  const now = Number(o.now) || Date.now();
  const maxPerSoma = Math.max(1, Number(o.maxPerSoma == null ? 16 : o.maxPerSoma));
  const maxTotal = Math.max(0, Number(o.maxTotal == null ? 40000 : o.maxTotal));
  const count = () => { try { return Number(store.get("SELECT COUNT(*) AS n FROM tunnels", []).n || 0); } catch { return 0; } };
  const before = count();
  let removedForgotten = 0, trimmedPerSoma = 0, removedGlobal = 0; const errors = [];
  try {
    const forgotten = new Set(store.all("SELECT id FROM somas WHERE status = 'forgotten'", []).map((r) => Number(r.id)));
    if (forgotten.size) {
      const edges = store.all("SELECT id, from_id, to_id FROM tunnels", []);
      for (const e of edges) {
        if (forgotten.has(Number(e.from_id)) || forgotten.has(Number(e.to_id))) {
          store.run("DELETE FROM tunnels WHERE id = ?", [e.id]); removedForgotten++;
        }
      }
    }
  } catch (e) { errors.push(String(e && e.message || e).slice(0, 160)); }
  try {
    const ids = store.all("SELECT id FROM somas", []).map((r) => Number(r.id));
    for (const id of ids) {
      const edges = store.all("SELECT id FROM tunnels WHERE from_id = ? AND COALESCE(inhibitory, 0) = 0 ORDER BY weight DESC, updated_at DESC, id DESC", [id]);
      if (edges.length > maxPerSoma) {
        for (const e of edges.slice(maxPerSoma)) { store.run("DELETE FROM tunnels WHERE id = ?", [e.id]); trimmedPerSoma++; }
      }
    }
  } catch (e) { errors.push(String(e && e.message || e).slice(0, 160)); }
  try {
    const total = count();
    if (total > maxTotal) {
      const extra = store.all("SELECT id FROM tunnels WHERE COALESCE(inhibitory, 0) = 0 ORDER BY weight ASC, updated_at ASC, id ASC LIMIT ?", [total - maxTotal]);
      for (const e of extra) { store.run("DELETE FROM tunnels WHERE id = ?", [e.id]); removedGlobal++; }
    }
  } catch (e) { errors.push(String(e && e.message || e).slice(0, 160)); }
  const after = count();
  try { store.audit('tunnels_prune', 'tunnels', { before }, { after, removedForgotten, trimmedPerSoma, removedGlobal, maxPerSoma, maxTotal }); } catch {}
  return { ok: errors.length === 0, at: now, before, after, removed: before - after, removedForgotten, trimmedPerSoma, removedGlobal, maxPerSoma, maxTotal, errors };
}

export function backfillSomas(store, limit) {
  let created = 0;
  try {
    const lim = Math.min(500, Math.max(1, Number(limit) || 30));
    const facts = store.all("SELECT f.* FROM facts f WHERE f.status = 'active' AND NOT EXISTS (SELECT 1 FROM somas s WHERE s.fact_id = f.id) ORDER BY f.id DESC LIMIT ?", [lim]);
    for (const f of facts) { if (createSomaFromFact(store, f)) created++; }
  } catch {}
  return created;
}

export function coactivate(store, ids, opts) {
  const now = Number((opts || {}).now) || Date.now();
  const uniq = Array.from(new Set((ids || []).map(Number).filter((x) => Number.isFinite(x) && x > 0))).slice(0, 8);
  for (let i = 0; i < uniq.length; i++) {
    for (let j = i + 1; j < uniq.length; j++) {
      upsertTunnel(store, uniq[i], uniq[j], 'semantic', 0.12, now, 0);
      upsertTunnel(store, uniq[j], uniq[i], 'semantic', 0.12, now, 0);
    }
  }
  return uniq.length;
}

export function strengthenRecall(store, ids, opts) {
  const now = Number((opts || {}).now) || Date.now();
  const uniq = Array.from(new Set((ids || []).map(Number).filter((x) => Number.isFinite(x) && x > 0)));
  for (const id of uniq) {
    const r = store.get("SELECT * FROM somas WHERE id = ?", [id]);
    if (!r) continue;
    const strength = clamp01(Number(r.current_strength || 0) + 0.12);
    const stability = clamp01(Number(r.stability || 0.5) + 0.08);
    store.run("UPDATE somas SET current_strength = ?, stability = ?, last_accessed_at = ?, updated_at = ? WHERE id = ?", [strength, stability, now, now, id]);
  }
  coactivate(store, uniq, { now });
  return uniq.length;
}

export function pprRecall(store, queryText, opts) {
  const o = opts || {};
  const topM = Math.min(20, Math.max(1, Number(o.topM) || 8));
  const damping = Math.min(0.95, Math.max(0.1, Number(o.damping == null ? 0.85 : o.damping)));
  const iterations = Math.min(30, Math.max(2, Number(o.iterations) || 12));
  const qText = String(queryText || '').trim();
  const qVec = Array.isArray(o.clueVec) ? o.clueVec : hashVec(qText, 64);
  const qTok = tokens(qText);
  const qSet = new Set(qTok);
  const rows = store.all("SELECT * FROM somas WHERE status IN ('active','dormant') ORDER BY id DESC LIMIT ?", [Math.min(3000, Number(o.limit) || 1500)]);
  if (!rows.length) return [];
  const nodes = new Map();
  for (const r of rows) {
    const vec = parseJson(r.embedding_json, []);
    const sumTok = new Set(tokens(r.summary));
    const overlap = qTok.filter((t) => sumTok.has(t)).length;
    const tokSim = overlap / Math.max(1, Math.min(qSet.size, sumTok.size));
    let sim = 0;
    if (Array.isArray(vec) && vec.length === qVec.length) sim = Math.max(0, cosine(qVec, vec));
    const statusBoost = r.status === 'active' ? 0.05 : -0.05;
    const seed = Math.max(0, sim * 0.7 + tokSim * 0.3 + statusBoost) * (0.6 + 0.4 * clamp01(r.current_strength));
    nodes.set(r.id, { id: r.id, row: r, vec, sim, tokSim, seed });
  }
  const seedCandidates = Array.from(nodes.values()).map((n) => ({ id: n.id, seed: n.seed })).filter((x) => x.seed > 0).sort((a, b) => b.seed - a.seed).slice(0, Math.max(8, topM * 4));
  const seedSum = seedCandidates.reduce((s, x) => s + x.seed, 0);
  if (seedSum <= 0.001) return [];
  const seeds = new Map(seedCandidates.map((x) => [x.id, x.seed / seedSum]));
  const edgeLimit = Math.max(500, Math.min(12000, Number(o.edgeLimit) || 12000));
  const edges = store.all("SELECT * FROM tunnels ORDER BY weight DESC, id DESC LIMIT ?", [edgeLimit]);
  const out = new Map(); const inc = new Map(); const inhibitory = [];
  for (const e of edges) {
    if (!nodes.has(e.from_id) || !nodes.has(e.to_id)) continue;
    if (Number(e.inhibitory || 0) > 0) { inhibitory.push(e); continue; }
    if (!out.has(e.from_id)) out.set(e.from_id, []);
    out.get(e.from_id).push(e);
    if (!inc.has(e.to_id)) inc.set(e.to_id, []);
    inc.get(e.to_id).push(e);
  }
  let score = new Map(seeds);
  const prev = new Map();
  for (let it = 0; it < iterations; it++) {
    const next = new Map();
    for (const [id, s] of seeds) next.set(id, (1 - damping) * s);
    for (const [u, s] of score) {
      if (s <= 1e-6) continue;
      const list = out.get(u) || [];
      const sumW = list.reduce((a, e) => a + Math.max(0, Number(e.weight || 0)), 0) || 1;
      for (const e of list) {
        const v = e.to_id; const w = Math.max(0, Number(e.weight || 0));
        const add = damping * s * (w / sumW);
        next.set(v, (next.get(v) || 0) + add);
        if (s * w > (prev.get(v)?.s || 0)) prev.set(v, { u, s: s * w, type: e.tunnel_type });
      }
    }
    let diff = 0;
    for (const [id, v] of next) diff += Math.abs((score.get(id) || 0) - v);
    score = next;
    if (diff < 1e-4) break;
  }
  const maxAct = Math.max(...Array.from(score.values()), 1e-9);
  for (const e of inhibitory) {
    if (!nodes.has(e.from_id) || !nodes.has(e.to_id)) continue;
    const u = score.get(e.from_id) || 0; const v = score.get(e.to_id) || 0;
    if (u <= v) continue;
    const factor = 1 - clamp01(e.inhibitory) * 0.6 * (u / maxAct);
    score.set(e.to_id, v * factor);
  }
  const sorted = Array.from(score.entries()).filter(([id, s]) => s > 0.005 && nodes.has(id)).sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((s, [, v]) => s + v, 0) || 1;
  const picked = []; let cum = 0;
  for (const [id, act] of sorted) {
    if (picked.length >= topM) break;
    picked.push({ id, activation: Number(act.toFixed(6)) });
    cum += act;
    if (cum / total >= 0.95 && picked.length >= 1) break;
  }
  const guaranteed = seedCandidates.slice(0, Math.min(2, topM));
  const guardIds = new Set(guaranteed.map((x) => x.id));
  const missing = guaranteed.filter((sc) => !picked.some((p) => p.id === sc.id));
  while (picked.length + missing.length > topM) {
    let dropIdx = -1;
    for (let i = picked.length - 1; i >= 0; i--) { if (!guardIds.has(picked[i].id)) { dropIdx = i; break; } }
    if (dropIdx < 0) break;
    picked.splice(dropIdx, 1);
  }
  for (const sc of guaranteed) {
    if (picked.some((p) => p.id === sc.id)) continue;
    picked.push({ id: sc.id, activation: Number((score.get(sc.id) || sc.seed || 0).toFixed(6)) });
  }
  const outList = [];
  for (const p of picked) {
    const n = nodes.get(p.id); const r = n.row;
    const path = [p.id]; let cur = p.id; let guard = 0;
    while (guard++ < 10) {
      const pv = prev.get(cur);
      if (!pv || path.includes(pv.u)) break;
      path.unshift(pv.u); cur = pv.u;
    }
    outList.push({ somaId: p.id, id: p.id, summary: r.summary, status: r.status, current_strength: r.current_strength, floor_protected: r.floor_protected, activation: p.activation, seedSim: Number(n.sim.toFixed(4)), tokenOverlap: Number(n.tokSim.toFixed(4)), path });
  }
  return outList;
}

export function recallWithPath(store, queryText, opts) {
  const o = opts || {};
  const activated = pprRecall(store, queryText, o);
  if (activated.length && o.strengthen !== false) strengthenRecall(store, activated.slice(0, 5).map((x) => x.somaId), { now: o.now });
  return { query: String(queryText || ''), activated: activated.map((x) => ({ ...x, pathSummaries: x.path.map((id) => { try { const r = store.get("SELECT summary FROM somas WHERE id = ?", [id]); return r ? clip(r.summary, 80) : ''; } catch { return ''; } }) })), total: activated.length };
}
