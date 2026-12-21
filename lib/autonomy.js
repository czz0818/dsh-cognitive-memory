import { createCandidate } from './actions.js';
import { generateSpontaneousCandidates } from './dmn.js';
import { writeNotebookEntry, addAsset } from './notebook.js';
import { recordOutcome, getNeuromodState, neuromodSummary, stateDrift } from './neuromod.js';
import { listSomas } from './experience.js';
import { clip } from './text.js';

function escapeXml(s) { return String(s || '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c])); }
export function selfTimeEnabled(store) { try { return store.getSetting && store.getSetting('v3SelfTimeEnabled') === true; } catch { return false; } }

export function recordConsequence(store, opts) {
  const o = opts || {};
  const now = Number(o.now) || Date.now();
  const success = o.success !== false;
  const reward = Number.isFinite(Number(o.reward)) ? Number(o.reward) : (success ? 0.7 : 0.2);
  const kind = String(o.kind || 'action').slice(0, 60);
  const sourceId = String(o.sourceId != null ? o.sourceId : (o.source_id != null ? o.source_id : '')).slice(0, 120);
  const note = clip(String(o.note || ''), 300);
  let traitAdjusted = null;
  if (o.traitId != null) {
    try {
      const tr = store.getTrait ? store.getTrait(Number(o.traitId)) : null;
      if (tr) {
        const delta = success ? 0.03 : -0.08;
        const nc = Math.max(0.1, Math.min(1, Number(tr.confidence || 0.5) + delta));
        store.run("UPDATE traits SET confidence = ?, updated_at = ? WHERE id = ?", [nc, now, Number(o.traitId)]);
        traitAdjusted = { traitId: Number(o.traitId), before: Number(tr.confidence || 0.5), after: Number(nc.toFixed(3)), lowConfidence: nc < 0.4 };
        try { store.audit('consequence_trait', 'trait:' + o.traitId, { confidence: tr.confidence }, { confidence: nc, success, note }); } catch {}
      }
    } catch {}
  }
  const info = store.run("INSERT INTO consequences(ts, kind, source_id, success, reward, note, created_at) VALUES(?,?,?,?,?,?,?)", [now, kind, sourceId, success ? 1 : 0, reward, note, now]);
  try { store.audit('consequence', kind + ':' + sourceId, null, { success, reward, note: clip(note, 120) }); } catch {}
  let nm = null; try { nm = recordOutcome(store, { success, reward, now }); } catch {}
  return { ok: true, id: Number(info.lastInsertRowid), success, reward, note, trait: traitAdjusted, neuromod: nm ? { da: nm.da, ne: nm.ne, sht: nm.sht, self_confidence: nm.self_confidence } : null };
}

export function runSelfTime(store, opts) {
  const o = opts || {};
  const now = Number(o.now) || Date.now();
  if (!o.force && !selfTimeEnabled(store)) return { ok: false, disabled: true, reason: 'SELF_TIME_DISABLED' };
  const modes = ['wander', 'notebook', 'sandbox', 'draw', 'learn'];
  let count = 0; try { count = Number(store.get("SELECT COUNT(*) AS n FROM self_time_log", []).n || 0); } catch {}
  const mode = String(o.mode || modes[(count + Math.floor(now / 600000)) % modes.length]);
  let result = { ok: true, mode, now };
  if (mode === 'wander') {
    const dmn = generateSpontaneousCandidates(store, { now, limit: o.limit == null ? 1 : Number(o.limit), trigger: 'self_time' });
    result.summary = '走神联想生成候选 ' + dmn.generated + ' 个';
    result.detail = { generated: dmn.generated, candidates: dmn.candidates.map((c) => ({ id: c.id, target: c.target })) };
  } else if (mode === 'notebook') {
    const somas = listSomas(store, { limit: 5 });
    let sleepNote = ''; try { const r = store.get("SELECT summary FROM sleep_summaries ORDER BY id DESC LIMIT 1", []); if (r) sleepNote = clip(r.summary || '', 200); } catch {}
    const body = '自主时间随记：' + somas.slice(0, 3).map((s) => clip(s.summary || '', 60)).join('；') + (sleepNote ? (' | 最近睡眠：' + sleepNote) : '');
    const e = writeNotebookEntry(store, { ts: now, kind: 'self_time', title: '自主时间随记', body, tags: ['self_time'], sourceSomaIds: somas.slice(0, 3).map((s) => s.id) });
    result.summary = '写入本子：' + clip(body, 80);
    result.detail = { entryId: e ? e.id : null };
  } else if (mode === 'sandbox') {
    const somas = listSomas(store, { limit: 3 });
    const seed = somas[0];
    const target = '沙盒假设：' + (seed ? clip(seed.summary || '', 40) : '观察自己的一个惯性');
    const c = createCandidate(store, { action_type: 'sandbox_experiment', target, params: { sandbox: true, seedSoma: seed ? seed.id : null, hypothesis: '如果我在不同情境尝试新做法，结果会如何？' }, motivation: 0.5, expected_reward: 0.5, cost: 0.2, risk: 0.1, social_cost: 0.1, urgency: 0.3, expiry: now + 3600000, source_memory: seed ? { somaId: seed.id } : null, now });
    result.summary = '生成受控沙盒候选：' + target;
    result.detail = { candidateId: c ? c.id : null };
  } else if (mode === 'draw') {
    const somas = listSomas(store, { limit: 3 });
    const seed = somas[0];
    const color = ['#7cc7ff', '#ffd36e', '#ff9d6c', '#8ef0c0', '#9b8cff'][count % 5];
    const seedText = seed ? clip(seed.summary || '', 30) : '空白';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><rect width="120" height="80" fill="#071226"/><circle cx="40" cy="40" r="22" fill="' + color + '" opacity="0.7"/><circle cx="80" cy="36" r="16" fill="#5fe8ff" opacity="0.5"/><text x="8" y="74" fill="#d7ecff" font-size="7">' + escapeXml(seedText) + '</text></svg>';
    const a = addAsset(store, { path: 'sandbox://drawing/self-' + now + '.svg', modality: 'image', caption: '自主时间绘画：' + seedText, region_tags: seed ? ['temporal'] : [], meta: { sandbox: true, svg }, soma_id: seed ? seed.id : null, ts: now });
    result.summary = '沙盒绘画生成资产：' + seedText;
    result.detail = { assetId: a ? a.id : null };
  } else if (mode === 'learn') {
    let topic = '';
    try { const cm = store.get("SELECT text FROM commitments WHERE status = 'open' ORDER BY due_at IS NULL, due_at ASC LIMIT 1", []); if (cm) topic = clip(cm.text || '', 40); } catch {}
    if (!topic) { try { const t = store.all("SELECT text FROM traits WHERE status = 'active' ORDER BY strength DESC LIMIT 1", []); if (t[0]) topic = clip(t[0].text || '', 40); } catch {} }
    if (!topic) { const so = listSomas(store, { limit: 1 }); if (so[0]) topic = clip(so[0].summary || '', 40); }
    const target = '学习：' + (topic || '当前关注主题');
    const c = createCandidate(store, { action_type: 'learn_topic', target, params: { topic: topic || 'general', mode: 'sandbox_learning' }, motivation: 0.5, expected_reward: 0.6, cost: 0.2, risk: 0.1, social_cost: 0.1, urgency: 0.3, expiry: now + 3600000, now });
    result.summary = '生成学习候选：' + target;
    result.detail = { candidateId: c ? c.id : null };
  } else {
    result = { ok: false, mode, reason: 'UNKNOWN_MODE' };
  }
  try {
    store.run("INSERT INTO self_time_log(ts, mode, summary, detail_json) VALUES(?,?,?,?)", [now, mode, clip(result.summary || '', 300), JSON.stringify(result.detail || {})]);
    store.audit('self_time', mode, null, { summary: clip(result.summary || '', 120) });
  } catch {}
  result.logged = true;
  return result;
}

export function getSelfMetaMemory(store) {
  const now = Date.now();
  const nm = getNeuromodState(store, now);
  const sm = neuromodSummary(nm);
  const d7 = stateDrift(store, 7);
  const d30 = stateDrift(store, 30);
  const counts = {};
  for (const t of ['somas', 'tunnels', 'candidates', 'tickets', 'consequences', 'self_time_log', 'notebook', 'multimodal_assets', 'sleep_summaries', 'dmn_logs']) {
    try { counts[t] = Number(store.get("SELECT COUNT(*) AS n FROM " + t, []).n || 0); } catch { counts[t] = 0; }
  }
  let traitActive = 0; let traitLowConfidence = 0;
  try { const rows = store.all("SELECT confidence FROM traits WHERE status = 'active'", []); traitActive = rows.length; traitLowConfidence = rows.filter((r) => Number(r.confidence || 0) < 0.4).length; } catch {}
  const alert = d7.drift != null && d7.drift > 0.25;
  return { generatedAt: now, readOnly: true, mode: sm.mode, label: sm.label, summary: sm.summary, drift7d: d7.drift, drift30d: d30.drift, driftAlert: !!alert, traitActive, traitLowConfidence, counts, neuromod: { da: nm.da, ne: nm.ne, ach: nm.ach, sht: nm.sht, fatigue: nm.fatigue, sleep_debt: nm.sleep_debt, cognitive_load: nm.cognitive_load, self_confidence: nm.self_confidence } };
}
