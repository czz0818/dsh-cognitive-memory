export function computeMetrics(store) {
  const m = store.metrics();
  let decisions = [];
  try { decisions = store.all('SELECT chosen, cognitive_level FROM decisions ORDER BY id DESC LIMIT 500', []); } catch {}
  const total = decisions.length;
  const clarify = decisions.filter((d) => d.chosen === 'ask_clarify').length;
  const deep = decisions.filter((d) => Number(d.cognitive_level) >= 2).length;
  const audits = store.all ? store.all('SELECT action FROM audit ORDER BY id DESC LIMIT 500', []) : [];
  const reject = audits.filter((a) => String(a.action).includes('reject')).length;
  const feedback = store.listFeedback ? store.listFeedback(500) : [];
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
  return { ...m, ...corr, ...proact, ...v3, decision_count_recent: total, clarify_rate: total ? Number((clarify / total).toFixed(3)) : 0, deep_route_rate: total ? Number((deep / total).toFixed(3)) : 0, recent_rejects: reject, feedback_count: feedback.length, brier_score: brier, ece, latency_avg_ms, identity_drift_count: identityDrift, usage_today_tokens };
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
    dim('accuracy', '记忆准确/召回', has(m.recall) ? Number(m.recall) : (has(m.brier_score) ? 1 - Number(m.brier_score) : null), { recall: m.recall == null ? null : m.recall, brier_score: m.brier_score == null ? null : m.brier_score }, 'no_recall_or_brier'),
    dim('anti_false', '防污染/假阳性', has(m.false_injection_rate) ? 1 - Number(m.false_injection_rate) : (has(m.stale_contamination_rate) ? 1 - Number(m.stale_contamination_rate) : null), { false_injection_rate: m.false_injection_rate == null ? null : m.false_injection_rate, stale_contamination_rate: m.stale_contamination_rate == null ? null : m.stale_contamination_rate }, 'no_injection_or_stale'),
    dim('calibration', '校准度', has(m.ece) ? 1 - Number(m.ece) : null, { ece: m.ece == null ? null : m.ece, brier_score: m.brier_score == null ? null : m.brier_score }, 'no_ece'),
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

