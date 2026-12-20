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
  return { ...m, ...corr, decision_count_recent: total, clarify_rate: total ? Number((clarify / total).toFixed(3)) : 0, deep_route_rate: total ? Number((deep / total).toFixed(3)) : 0, recent_rejects: reject, feedback_count: feedback.length, brier_score: brier, ece, latency_avg_ms, identity_drift_count: identityDrift, usage_today_tokens };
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

