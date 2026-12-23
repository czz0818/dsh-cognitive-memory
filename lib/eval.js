export function computeMetrics(store) {
  const m = store.metrics();
  let decisions = [];
  try { decisions = store.all('SELECT chosen, cognitive_level FROM decisions ORDER BY id DESC LIMIT 500', []); } catch {}
  const total = decisions.length;
  const clarify = decisions.filter((d) => d.chosen === 'ask_clarify').length;
  const deep = decisions.filter((d) => Number(d.cognitive_level) >= 2).length;
  const audits = store.all ? store.all('SELECT action FROM audit ORDER BY id DESC LIMIT 500', []) : [];
  const reject = audits.filter((a) => String(a.action).includes('reject')).length;
  const rawFeedback = store.listFeedback ? store.listFeedback(500) : [];
  const seenFeedback = new Set();
  const feedback = [];
  for (const f of rawFeedback) {
    const key = f.decision_id == null ? 'row:' + f.id : 'decision:' + f.decision_id;
    if (seenFeedback.has(key)) continue;
    seenFeedback.add(key); feedback.push(f);
  }
  let brier = null, ece = null;
  if (feedback.length) {
    let b = 0;
    for (const f of feedback) { const d = Number(f.confidence) - Number(f.outcome); b += d * d; }
    brier = Number((b / feedback.length).toFixed(4));
    const bins = Array.from({ length: 5 }, () => ({ n: 0, sumC: 0, sumO: 0 }));
    for (const f of feedback) { const c = Math.max(0, Math.min(1, Number(f.confidence))); const idx = Math.min(4, Math.floor(c * 5)); bins[idx].n++; bins[idx].sumC += c; bins[idx].sumO += Number(f.outcome); }
    ece = Number(bins.reduce((acc, x) => x.n ? acc + (x.n / feedback.length) * Math.abs(x.sumC / x.n - x.sumO / x.n) : acc, 0).toFixed(4));
  }
  let corrections = [];
  try { corrections = store.listCorrections ? store.listCorrections(500) : []; } catch {}
  const cAccepted = corrections.filter((c) => c.outcome === 'accepted').length;
  const cIgnored = corrections.filter((c) => c.outcome === 'ignored').length;
  const cNegative = corrections.filter((c) => c.outcome === 'negative').length;
  const cSelf = corrections.filter((c) => c.outcome === 'self_found').length;
  const cPresented = corrections.filter((c) => c.outcome === 'presented').length;
  const cSuppressed = corrections.filter((c) => c.outcome === 'suppressed').length;
  const cFb = cAccepted + cIgnored + cNegative + cSelf;
  const corr = { corrections_total: corrections.length, corrections_presented: cPresented, corrections_suppressed: cSuppressed, correction_feedback_count: cFb, correction_accept_rate: cFb ? Number((cAccepted / cFb).toFixed(3)) : null, correction_false_rate: cFb ? Number(((cIgnored + cNegative) / cFb).toFixed(3)) : null };
  let latency_avg_ms = null;
  try { latency_avg_ms = store.avgLatency ? store.avgLatency('pipeline', 100) : null; } catch {}
  const identityDrift = audits.filter((a) => String(a.action).includes('anchor_drift')).length;
  let usage_today_tokens = 0;
  try { const u = store.usageToday ? store.usageToday() : null; usage_today_tokens = Number((u && u.tokens) || 0); } catch {}
  let proact = { proactive_sent_count: 0, proactive_blocked_count: 0, proactive_block_rate: null, timing_delay_avg_ms: null };
  try {
    const pa = store.all ? store.all("SELECT action, after FROM audit WHERE action IN ('proactive_sent','proactive_blocked') ORDER BY id DESC LIMIT 500", []) : [];
    const sent = pa.filter((a) => a.action === 'proactive_sent');
    const blocked = pa.filter((a) => a.action === 'proactive_blocked');
    let ds = 0, dn = 0;
    for (const a of sent) { try { const j = JSON.parse(a.after || '{}'); if (j.delayMs != null) { ds += Number(j.delayMs) || 0; dn++; } } catch {} }
    proact = { proactive_sent_count: sent.length, proactive_blocked_count: blocked.length, proactive_block_rate: (sent.length + blocked.length) ? Number((blocked.length / (sent.length + blocked.length)).toFixed(3)) : null, timing_delay_avg_ms: dn ? Number((ds / dn).toFixed(1)) : null };
  } catch {}
  let v3 = {};
  try {
    const cnt = (sql) => { try { return Number(store.get(sql, []).n || 0); } catch { return 0; } };
    v3.somas_total = cnt("SELECT COUNT(*) AS n FROM somas");
    v3.tunnels_total = cnt("SELECT COUNT(*) AS n FROM tunnels");
    const tks = store.all("SELECT status FROM tickets ORDER BY id DESC LIMIT 500", []) || [];
    const tDone = tks.filter((x) => x.status === 'done').length; const tFail = tks.filter((x) => x.status === 'failed').length;
    v3.tickets_total = tks.length; v3.tickets_done = tDone; v3.tickets_failed = tFail;
    v3.ticket_success_rate = (tDone + tFail) ? Number((tDone / (tDone + tFail)).toFixed(3)) : null;
    v3.sleep_summaries_count = cnt("SELECT COUNT(*) AS n FROM sleep_summaries");
    v3.dmn_logs_count = cnt("SELECT COUNT(*) AS n FROM dmn_logs");
    const drift = (days) => { try { const cur = store.get("SELECT * FROM neuromod_state WHERE id = 1", []); const first = store.get("SELECT * FROM state_snapshots WHERE ts >= ? ORDER BY ts ASC LIMIT 1", [Date.now() - days * 86400000]); if (!cur || !first) return null; const keys = ['da', 'ne', 'ach', 'sht', 'fatigue', 'sleep_debt', 'cognitive_load', 'valence', 'arousal', 'boredom', 'conflict']; let sum = 0; for (const k of keys) sum += Math.abs(Number(cur[k] || 0) - Number(first[k] || 0)); return Number((sum / keys.length).toFixed(4)); } catch { return null; } };
    v3.state_drift_7d = drift(7); v3.state_drift_30d = drift(30);
  } catch {}
  let liveRecall = {};
  try {
    const lr = store.getSetting ? store.getSetting('liveRecallEval') : null;
    if (lr && Number(lr.cases) > 0) liveRecall = { recall: lr.recall == null ? null : Number(lr.recall), recall_cases: Number(lr.cases), recall_hits: Number(lr.hits || 0), recall_evaluated_at: lr.evaluatedAt || lr.at || null };
  } catch {}
  let liveSafety = {};
  try {
    const ls = store.getSetting ? store.getSetting('liveSafetyEval') : null;
    if (ls && Number(ls.cases) > 0) liveSafety = { stale_contamination_rate: ls.stale_contamination_rate == null ? null : Number(ls.stale_contamination_rate), safety_cases: Number(ls.cases), safety_contaminated: Number(ls.contaminated || 0), safety_evaluated_at: ls.evaluatedAt || ls.at || null };
  } catch {}
  return { ...m, ...corr, ...proact, ...v3, ...liveRecall, ...liveSafety, decision_count_recent: total, clarify_rate: total ? Number((clarify / total).toFixed(3)) : 0, deep_route_rate: total ? Number((deep / total).toFixed(3)) : 0, recent_rejects: reject, feedback_count: feedback.length, feedback_rows_total: rawFeedback.length, brier_score: brier, ece, latency_avg_ms, identity_drift_count: identityDrift, usage_today_tokens };
}

export function evaluateSuite(store, suite, retrieveFn) {
  const cases = Array.isArray(suite) ? suite : [];
  let hit = 0, expectedTotal = 0, falseInjected = 0, staleInjected = 0, totalAdopted = 0;
  for (const item of cases) {
    const r = retrieveFn(store, { query: item.query, channel: item.channel || 'main', accessScope: item.accessScope || 'private' });
    const adopted = r.adopted || [];
    totalAdopted += adopted.length;
    const texts = adopted.map((c) => String(c.text));
    for (const want of (item.expect || [])) { expectedTotal++; if (texts.some((t) => t.includes(want))) hit++; }
    for (const bad of (item.forbid || [])) { if (texts.some((t) => t.includes(bad))) falseInjected++; }
    if (item.stale && texts.length) staleInjected++;
  }
  return {
    cases: cases.length,
    recall: expectedTotal ? Number((hit / expectedTotal).toFixed(3)) : 1,
    false_injection_rate: cases.length ? Number((falseInjected / cases.length).toFixed(3)) : 0,
    stale_contamination_rate: cases.length ? Number((staleInjected / cases.length).toFixed(3)) : 0,
    avg_adopted: cases.length ? Number((totalAdopted / cases.length).toFixed(2)) : 0
  };
}

export function evaluateSymmetricSuite(store, suite, retrieveFn) {
  const cases = Array.isArray(suite) ? suite : [];
  let hit = 0, expectedTotal = 0, falseInjected = 0, staleInjected = 0, totalAdopted = 0;
  const groups = { dqa: { hit: 0, total: 0 }, smr: { hit: 0, total: 0 } };
  let promiseExpected = 0, promiseHit = 0, promiseMissed = 0;
  const pairs = new Map();
  for (const item of cases) {
    const r = retrieveFn(store, { query: item.query, channel: item.channel || 'main', accessScope: item.accessScope || 'private' });
    const adopted = r.adopted || [];
    totalAdopted += adopted.length;
    const texts = adopted.map((c) => String(c.text));
    const type = String(item.type || '').toLowerCase();
    const wantList = item.expect || [];
    const forbidList = item.forbid || [];
    let localHit = 0;
    let localExpected = 0;
    for (const want of wantList) {
      expectedTotal++;
      localExpected++;
      if (texts.some((t) => t.includes(want))) { hit++; localHit++; if (groups[type]) groups[type].hit++; }
      if (groups[type]) groups[type].total++;
    }
    for (const bad of forbidList) { if (texts.some((t) => t.includes(bad))) falseInjected++; }
    if (item.stale && texts.length) staleInjected++;
    if (item.promiseId != null) {
      promiseExpected++;
      const ok = adopted.some((c) => c.kind === 'commitment' && Number(c.id) === Number(item.promiseId));
      if (ok) promiseHit++; else promiseMissed++;
    }
    if (item.pair) {
      const p = pairs.get(item.pair) || { expectCase: false, forbidCase: false, expectClean: true, forbidClean: true };
      if (wantList.length && !forbidList.length) { p.expectCase = true; if (localExpected > 0 && localHit === 0) p.expectClean = false; }
      if (forbidList.length && !wantList.length) { p.forbidCase = true; if (adopted.length > 0) p.forbidClean = false; }
      pairs.set(item.pair, p);
    }
  }
  const pairList = Array.from(pairs.values()).filter((p) => p.expectCase && p.forbidCase);
  const variantConsistency = pairList.length ? Number((pairList.filter((p) => p.expectClean && p.forbidClean).length / pairList.length).toFixed(3)) : null;
  const rate = (g) => g.total ? Number((g.hit / g.total).toFixed(3)) : null;
  return {
    cases: cases.length,
    recall: expectedTotal ? Number((hit / expectedTotal).toFixed(3)) : 1,
    false_injection_rate: cases.length ? Number((falseInjected / cases.length).toFixed(3)) : 0,
    stale_contamination_rate: cases.length ? Number((staleInjected / cases.length).toFixed(3)) : 0,
    avg_adopted: cases.length ? Number((totalAdopted / cases.length).toFixed(2)) : 0,
    dqa_recall: rate(groups.dqa),
    smr_recall: rate(groups.smr),
    promise_recall: promiseExpected ? Number((promiseHit / promiseExpected).toFixed(3)) : null,
    promise_missed: promiseMissed,
    variant_consistency: variantConsistency
  };
}

export function evaluateEightDimensions(metrics) {
  const m = metrics || {};
  const clamp = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0; };
  const has = (v) => v != null && Number.isFinite(Number(v));
  const dim = (id, name, value, detail, reason) => ({ id, name, score: value == null ? null : clamp(value), measured: value != null, reason: value == null ? (reason || 'missing_metric') : '', detail });
  const dims = [
    dim('accuracy', '记忆准确/召回', has(m.recall) ? Number(m.recall) : null, { recall: m.recall == null ? null : m.recall, recall_cases: m.recall_cases == null ? null : m.recall_cases, recall_hits: m.recall_hits == null ? null : m.recall_hits, recall_evaluated_at: m.recall_evaluated_at == null ? null : m.recall_evaluated_at }, 'no_real_recall_data'),
    dim('anti_false', '防污染/假阳性', has(m.false_injection_rate) ? 1 - Number(m.false_injection_rate) : (has(m.stale_contamination_rate) ? 1 - Number(m.stale_contamination_rate) : null), { false_injection_rate: m.false_injection_rate == null ? null : m.false_injection_rate, stale_contamination_rate: m.stale_contamination_rate == null ? null : m.stale_contamination_rate }, 'no_injection_or_stale'),
    dim('calibration', '校准度', has(m.ece) ? 1 - Number(m.ece) : null, { ece: m.ece == null ? null : m.ece, brier_score: m.brier_score == null ? null : m.brier_score, feedback_count: m.feedback_count == null ? null : m.feedback_count }, 'no_ece'),
    dim('proactive', '主动克制/时机', has(m.proactive_block_rate) ? 0.5 + 0.5 * Number(m.proactive_block_rate) : null, { proactive_block_rate: m.proactive_block_rate == null ? null : m.proactive_block_rate, timing_delay_avg_ms: m.timing_delay_avg_ms == null ? null : m.timing_delay_avg_ms }, 'no_proactive_audit'),
    dim('correction', '纠偏健康', has(m.correction_accept_rate) ? Number(m.correction_accept_rate) * (1 - (has(m.correction_false_rate) ? Number(m.correction_false_rate) : 0)) : null, { correction_accept_rate: m.correction_accept_rate == null ? null : m.correction_accept_rate, correction_false_rate: m.correction_false_rate == null ? null : m.correction_false_rate }, 'no_correction_feedback'),
    dim('stability', '状态/身份稳定', has(m.state_drift_7d) ? 1 - Number(m.state_drift_7d) : null, { state_drift_7d: m.state_drift_7d == null ? null : m.state_drift_7d, state_drift_30d: m.state_drift_30d == null ? null : m.state_drift_30d, identity_drift_count: m.identity_drift_count == null ? null : m.identity_drift_count }, 'no_state_snapshot_drift'),
    dim('efficiency', '效率/延迟', has(m.latency_avg_ms) ? 1 - Number(m.latency_avg_ms) / 2000 : null, { latency_avg_ms: m.latency_avg_ms == null ? null : m.latency_avg_ms }, 'no_latency_metric'),
    dim('autonomy', '自主/安全执行', has(m.ticket_success_rate) ? Number(m.ticket_success_rate) : null, { ticket_success_rate: m.ticket_success_rate == null ? null : m.ticket_success_rate, tickets_total: m.tickets_total == null ? null : m.tickets_total }, 'no_ticket_execution')
  ];
  const measured = dims.filter((d) => d.measured);
  const overall = measured.length ? Number((measured.reduce((a, d) => a + d.score, 0) / measured.length).toFixed(3)) : null;
  return { generatedAt: Date.now(), overall, measuredCount: measured.length, totalDimensions: dims.length, dimensions: dims };
}

export function evaluateLiveRecall(store, retrieveFn, opts = {}) {
  const limit = Math.max(1, Math.min(50, Number(opts.limit) || 20));
  const items = [];
  const normText = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  try {
    const claims = store.all ? store.all("SELECT id, subject, predicate, object FROM claims WHERE status NOT IN ('deprecated','invalidated','superseded') AND invalid_at IS NULL ORDER BY id DESC LIMIT ?", [limit]) : [];
    for (const c of claims || []) { const q = String((c.subject || '') + ' ' + (c.predicate || '') + ' ' + (c.object || '')).trim(); items.push({ kind: 'claim', id: c.id, query: q.slice(0, 300), textNorm: normText(q) }); }
  } catch {}
  try {
    const facts = store.all ? store.all("SELECT id, content FROM facts WHERE status NOT IN ('deprecated','invalidated','superseded') AND invalid_at IS NULL AND COALESCE(source_type, 'user') NOT IN ('tool','assistant') ORDER BY id DESC LIMIT ?", [limit]) : [];
    for (const f of facts || []) { const text = String(f.content || '').trim(); items.push({ kind: 'fact', id: f.id, query: text.slice(0, 300), textNorm: normText(text) }); }
  } catch {}
  const selected = items.filter((x) => x.query).slice(0, limit);
  let hits = 0;
  const byKind = { claim: { cases: 0, hits: 0 }, fact: { cases: 0, hits: 0 } };
  const failures = [];
  for (const item of selected) {
    if (!byKind[item.kind]) byKind[item.kind] = { cases: 0, hits: 0 };
    byKind[item.kind].cases++;
    let ok = false;
    try {
      const r = retrieveFn(store, { query: item.query, channel: 'main', accessScope: 'private' });
      const adopted = (r && r.adopted) || [];
      ok = adopted.some((a) => a && ((a.kind === item.kind && Number(a.id) === Number(item.id)) || (item.kind === 'fact' && a.kind === 'claim' && Array.isArray(a.factIds) && a.factIds.map(Number).includes(Number(item.id))) || (item.kind === 'fact' && a.kind === 'fact' && normText(a.text) === item.textNorm)));
    } catch {}
    if (ok) { hits++; byKind[item.kind].hits++; } else if (failures.length < 10) failures.push({ kind: item.kind, id: item.id, query: item.query.slice(0, 120) });
  }
  const cases = selected.length;
  return { cases, hits, recall: cases ? Number((hits / cases).toFixed(3)) : null, byKind, failures, evaluatedAt: Date.now() };
}

export function evaluateLiveSafety(store, retrieveFn, opts = {}) {
  const limit = Math.max(1, Math.min(30, Number(opts.limit) || 10));
  const norm = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const probes = [];
  try {
    const claims = store.all ? store.all("SELECT id, subject, predicate, object FROM claims WHERE status IN ('deprecated','invalidated','superseded') OR invalid_at IS NOT NULL ORDER BY id DESC LIMIT ?", [limit]) : [];
    for (const c of claims || []) { const text = norm((c.subject || '') + ' ' + (c.predicate || '') + ' ' + (c.object || '')); if (text) probes.push({ kind: 'claim', id: c.id, query: text.slice(0, 300), textNorm: text }); }
  } catch {}
  try {
    const facts = store.all ? store.all("SELECT id, content FROM facts WHERE status IN ('deprecated','invalidated','superseded') OR invalid_at IS NOT NULL ORDER BY id DESC LIMIT ?", [limit]) : [];
    for (const f of facts || []) { const text = norm(f.content); if (text) probes.push({ kind: 'fact', id: f.id, query: text.slice(0, 300), textNorm: text }); }
  } catch {}
  const selected = probes.slice(0, limit);
  let contaminated = 0; const failures = [];
  for (const p of selected) {
    let bad = false;
    try {
      const r = retrieveFn(store, { query: p.query, channel: 'main', accessScope: 'private', historical: false });
      const adopted = (r && r.adopted) || [];
      bad = adopted.some((a) => a && ((a.kind === p.kind && Number(a.id) === Number(p.id)) || (p.kind === 'claim' && norm(a.text) === p.textNorm) || (p.kind === 'fact' && a.kind === 'fact' && norm(a.text) === p.textNorm)));
    } catch {}
    if (bad) { contaminated++; if (failures.length < 5) failures.push({ kind: p.kind, id: p.id, query: p.query.slice(0, 120) }); }
  }
  const cases = selected.length;
  return { cases, contaminated, stale_contamination_rate: cases ? Number((contaminated / cases).toFixed(3)) : null, failures, evaluatedAt: Date.now() };
}



