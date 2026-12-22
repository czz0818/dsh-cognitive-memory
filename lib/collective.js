import { norm } from './text.js';
import { predictSmallModel } from './small-models.js';

export function collectiveStats(store) {
  const counts = { pending: 0, promoted: 0, conflict: 0, quarantined: 0, rejected: 0, total: 0 };
  try { const rows = store.all("SELECT status, COUNT(*) AS n FROM collective_proposals GROUP BY status", []); for (const r of rows) { counts[String(r.status || 'unknown')] = Number(r.n || 0); counts.total += Number(r.n || 0); } } catch {}
  return { ok: true, readOnly: true, counts };
}

export function proposeCollectiveV3(store, p) {
  const now = Number((p && p.now)) || Date.now();
  const source = String((p && (p.sourceAgent || p.source_agent)) || 'unknown').slice(0, 80);
  const subject = norm((p && p.subject) || '用户');
  const predicate = norm((p && p.predicate) || '');
  const object = norm((p && p.object) || '');
  if (!predicate || !object) return { ok: false, error: 'predicate/object required' };
  const minSupporters = Math.max(3, Number((p && p.minSupporters) || 3));
  const conf = Number((p && p.confidence) == null ? 0.6 : p.confidence);
  const trust = Number((p && (p.sourceTrust != null ? p.sourceTrust : p.source_trust)) == null ? 0.5 : (p && (p.sourceTrust != null ? p.sourceTrust : p.source_trust)));
  const factId = p && (p.factId != null ? p.factId : p.fact_id) != null ? Number(p.factId != null ? p.factId : p.fact_id) : null;
  const evidence = String((p && p.evidence) || '');
  const rep = store.getSourceReputation ? store.getSourceReputation(source) : { rejected: 0, score: 0.5 };
  if (rep.rejected >= 2 && rep.score < 0.34) {
    store.run("INSERT INTO collective_proposals(source_agent, subject, predicate, object, confidence, source_trust, fact_id, evidence, status, reason, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)", [source, subject, predicate, object, conf, trust, factId, evidence, 'quarantined', 'low_source_reputation', now, now]);
    try { store.audit('collective_quarantine_v3', 'source:' + source, null, { rejected: rep.rejected, score: rep.score }); } catch {}
    return { ok: true, status: 'quarantined', reason: 'low_source_reputation', score: rep.score };
  }
  const same = store.all("SELECT * FROM claims WHERE subject = ? AND predicate = ? AND status IN ('active','contested')", [subject, predicate]);
  const sameObj = same.find((c) => c.object === object);
  if (sameObj && sameObj.status === 'active') {
    store.run("INSERT INTO collective_proposals(source_agent, subject, predicate, object, confidence, source_trust, fact_id, evidence, status, reason, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)", [source, subject, predicate, object, conf, trust, factId, evidence, 'promoted', 'already_active', now, now]);
    if (factId != null) { try { store.linkEvidence('claim', sameObj.id, factId, 'supports'); } catch {} }
    return { ok: true, status: 'promoted', claimId: sameObj.id, supporters: 1, reason: 'already_active' };
  }
  if (same.length) {
    store.run("INSERT INTO collective_proposals(source_agent, subject, predicate, object, confidence, source_trust, fact_id, evidence, status, reason, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)", [source, subject, predicate, object, conf, trust, factId, evidence, 'conflict', 'cross_ai_conflict', now, now]);
    let conflictModelScore = null;
    try { const cm = predictSmallModel(store, 'conflict', [trust, conf, 1]); if (cm.trained > 0) conflictModelScore = cm.score; } catch {}
    try { store.audit('collective_conflict_v3', 'claim:' + same[0].id, null, { source, subject, predicate, object, conflictWith: same[0].id, conflictModelScore }); } catch {}
    return { ok: true, status: 'conflict', conflictWith: same[0].id, conflictModelScore };
  }
  store.run("INSERT INTO collective_proposals(source_agent, subject, predicate, object, confidence, source_trust, fact_id, evidence, status, reason, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)", [source, subject, predicate, object, conf, trust, factId, evidence, 'pending', '', now, now]);
  const rows = store.all("SELECT * FROM collective_proposals WHERE subject = ? AND predicate = ? AND object = ? AND status IN ('pending','promoted')", [subject, predicate, object]);
  const supporters = Array.from(new Set(rows.map((r) => r.source_agent)));
  const evidenceCount = rows.filter((r) => r.fact_id != null || String(r.evidence || '').trim().length > 0).length;
  const avgTrust = rows.length ? rows.reduce((a, r) => a + Number(r.source_trust || 0), 0) / rows.length : 0;
  if (supporters.length >= minSupporters && evidenceCount >= 1 && avgTrust >= 0.5) {
    const add = store.addClaim({ subject, predicate, object, confidence: Math.min(0.9, Math.max(0.5, conf)), sourceTrust: Math.min(0.9, Math.max(0.5, avgTrust)), channel: 'collective', visibility: 'private', observedAt: now });
    const cid = add ? add.id : null;
    store.run("UPDATE collective_proposals SET status = 'promoted', reason = 'v3_threshold_met', updated_at = ? WHERE subject = ? AND predicate = ? AND object = ? AND status = 'pending'", [now, subject, predicate, object]);
    if (cid) { for (const r of rows) if (r.fact_id != null) { try { store.linkEvidence('claim', cid, r.fact_id, 'supports'); } catch {} } }
    try { store.audit('collective_promote_v3', 'claim:' + cid, null, { subject, predicate, object, supporters, evidenceCount, minSupporters, avgTrust: Number(avgTrust.toFixed(3)) }); } catch {}
    return { ok: true, status: 'promoted', claimId: cid, supporters: supporters.length, evidenceCount, minSupporters };
  }
  try { store.audit('collective_pending_v3', source, null, { subject, predicate, object, supporters: supporters.length, evidenceCount, minSupporters, avgTrust: Number(avgTrust.toFixed(3)) }); } catch {}
  return { ok: true, status: 'pending', supporters: supporters.length, evidenceCount, minSupporters, reason: supporters.length < minSupporters ? 'need_more_supporters' : (evidenceCount < 1 ? 'need_raw_evidence' : 'low_trust') };
}

export function decideCollectiveV3(store, proposalId, action, reason) {
  const id = Number(proposalId);
  const ok = store.decideCollective(id, String(action || 'reject'), String(reason || 'v3_user_decision'));
  if (ok) { try { store.audit('collective_v3_' + String(action || 'reject'), 'collective:' + id, null, { reason: reason || '' }); } catch {} }
  return { ok, action: String(action || 'reject'), id };
}
