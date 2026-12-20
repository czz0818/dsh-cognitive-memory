export function exportSyncSnapshot(store, since) {
  const t = Number(since || 0);
  const claims = store.all("SELECT * FROM claims WHERE recorded_at >= ? ORDER BY id", [t]).map((c) => { const x = Object.assign({}, c); delete x.vector; return x; });
  const facts = store.all("SELECT * FROM facts WHERE COALESCE(observed_at, 0) >= ? ORDER BY id", [t]);
  const traits = (store.listTraits({ limit: 1000 }) || []).filter((x) => Number(x.updated_at || x.created_at || 0) >= t);
  const anchors = (store.listAnchors(100) || []).filter((x) => Number(x.confirmed_at || 0) >= t);
  return { version: 1, since: t, exportedAt: new Date().toISOString(), claims, facts, traits, anchors };
}

export function importSnapshot(store, snapshot) {
  const s = snapshot || {};
  const counts = { facts: 0, claims: 0, traits: 0, commitments: 0, anchors: 0 };
  for (const f of (s.facts || [])) {
    if (!f || !f.fact_key) continue;
    const existing = store.get("SELECT id FROM facts WHERE fact_key = ?", [f.fact_key]);
    if (existing) continue;
    try {
      store.addFact({ key: f.fact_key, content: f.content, observedAt: f.observed_at, sourceType: f.source_type, sourceTrust: f.source_trust, channel: f.channel, visibility: f.visibility, sessionId: f.session_id, eventSeq: f.event_seq, rawRef: f.raw_ref, salience: f.salience, floor: f.floor });
      counts.facts++;
    } catch {}
  }
  for (const c of (s.claims || [])) {
    if (!c || !c.subject || !c.predicate || !c.object) continue;
    const key = c.claim_key || (c.subject + '|' + c.predicate + '|' + c.object);
    const existing = store.get("SELECT id FROM claims WHERE claim_key = ?", [key]);
    if (existing) continue;
    try {
      store.addClaim({ subject: c.subject, predicate: c.predicate, object: c.object, confidence: c.confidence, sourceTrust: c.source_trust, channel: c.origin_channel || c.channel || 'main', visibility: c.visibility || 'private' }, null);
      counts.claims++;
    } catch {}
  }
  for (const t of (s.traits || [])) {
    if (!t || !t.text) continue;
    const key = t.trait_key || (String(t.kind || 'preference') + '|' + t.text);
    const existing = store.get("SELECT id FROM traits WHERE trait_key = ?", [key]);
    if (existing) continue;
    let ev = [];
    try { ev = Array.isArray(t.evidence) ? t.evidence : JSON.parse(t.evidence_json || '[]'); } catch { ev = []; }
    try {
      store.addTrait({ key, kind: t.kind || 'preference', text: t.text, context: t.context || 'general', confidence: t.confidence, strength: t.strength, visibility: t.visibility || 'private', evidence: ev, autoPromote: false });
      const row = store.get("SELECT id FROM traits WHERE trait_key = ?", [key]);
      if (row && t.status && t.status !== 'candidate') store.setTraitStatus(row.id, t.status, t.reason || 'import', 'import');
      counts.traits++;
    } catch {}
  }
  for (const cm of (s.commitments || [])) {
    if (!cm || !cm.text) continue;
    const ex = store.get("SELECT id FROM commitments WHERE text = ? AND channel = ? AND status = 'open' LIMIT 1", [cm.text, cm.channel || 'main']);
    if (ex) continue;
    try { store.addCommitment({ text: cm.text, dueAt: cm.due_at, priority: cm.priority, channel: cm.channel || 'main', visibility: cm.visibility || 'private' }); counts.commitments++; } catch {}
  }
  for (const a of (s.anchors || [])) {
    if (!a || !a.content) continue;
    const ex = store.get("SELECT id FROM anchors WHERE content = ? LIMIT 1", [a.content]);
    if (ex) continue;
    try { store.addAnchor(a.content, a.confirmed_by || 'import'); counts.anchors++; } catch {}
  }
  try { store.audit('import_snapshot', 'snapshot', null, counts); } catch {}
  return counts;
}
