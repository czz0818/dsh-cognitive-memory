const PATCH_VALIDATORS = {
  correctionMinScore: (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= 1 ? n : null; },
  budgetChars: (v) => { const n = Number(v); return Number.isFinite(n) && n >= 400 && n <= 8000 ? n : null; },
  correctionEnabled: (v) => typeof v === 'boolean' ? v : null
};

export function generateImprovementProposals(store) {
  const out = { ok: true, created: [] };
  try {
    const corrections = store.listCorrections ? store.listCorrections(500) : [];
    const cAccepted = corrections.filter((c) => c.outcome === "accepted").length;
    const cIgnored = corrections.filter((c) => c.outcome === "ignored").length;
    const cNegative = corrections.filter((c) => c.outcome === "negative").length;
    const cSelf = corrections.filter((c) => c.outcome === "self_found").length;
    const cFb = cAccepted + cIgnored + cNegative + cSelf;
    const acceptRate = cFb ? cAccepted / cFb : null;
    const curRaw = store.getSetting ? store.getSetting("correctionMinScore") : undefined;
    const cur = Number(curRaw == null ? 0.6 : curRaw);
    if (cFb >= 3 && acceptRate != null) {
      let target = null; let rationale = "";
      if (acceptRate < 0.3 && cur < 0.85) {
        target = Number(Math.min(0.85, cur + 0.1).toFixed(2));
        rationale = "纠偏反馈 " + cFb + " 次，接受率 " + acceptRate.toFixed(2) + " 偏低；建议提高纠偏阈值以减少误纠，先保证准确性。";
      } else if (acceptRate >= 0.8 && cur > 0.5) {
        target = Number(Math.max(0.5, cur - 0.05).toFixed(2));
        rationale = "纠偏反馈 " + cFb + " 次，接受率 " + acceptRate.toFixed(2) + " 较高；建议小幅降低阈值以覆盖更多情境，保留人工确认。";
      }
      if (target != null && target !== cur) {
        const p = store.addImprovementProposal({ area: "correction_gate", key: "correctionMinScore", title: "调整纠偏门控阈值 correctionMinScore", rationale, evidence: { feedback: cFb, acceptRate: Number(acceptRate.toFixed(3)), accepted: cAccepted, ignored: cIgnored, negative: cNegative, selfFound: cSelf, current: cur, proposed: target }, patch: { correctionMinScore: target }, createdBy: "system" });
        if (p) out.created.push(p);
      }
    }
  } catch (e) { out.ok = false; out.error = String(e && e.message || e); }
  return out;
}

export function applyImprovementProposal(store, id, reason, actor) {
  const p = store.getImprovementProposal ? store.getImprovementProposal(id) : null;
  if (!p) return { ok: false, error: "proposal not found" };
  if (p.status !== "pending") return { ok: false, error: "proposal is not pending" };
  const patch = (p.patch && typeof p.patch === "object" && !Array.isArray(p.patch)) ? p.patch : {};
  const applied = {};
  for (const k of Object.keys(patch)) {
    const validate = PATCH_VALIDATORS[k];
    if (!validate) return { ok: false, error: "patch key not allowed: " + k };
    const v = validate(patch[k]);
    if (v === null || v === undefined) return { ok: false, error: "invalid value for " + k };
    applied[k] = v;
  }
  for (const [k, v] of Object.entries(applied)) store.setSetting(k, v);
  store.updateImprovementProposal(id, { status: "applied", decided_by: actor || "user", decided_at: Date.now(), applied_at: Date.now(), reason: String(reason || ""), result_json: JSON.stringify(applied) });
  store.audit("improvement_apply", "proposal:" + Number(id), null, { applied });
  return { ok: true, applied };
}

export function rejectImprovementProposal(store, id, reason, actor) {
  const p = store.getImprovementProposal ? store.getImprovementProposal(id) : null;
  if (!p) return { ok: false, error: "proposal not found" };
  if (p.status !== "pending") return { ok: false, error: "proposal is not pending" };
  store.updateImprovementProposal(id, { status: "rejected", decided_by: actor || "user", decided_at: Date.now(), reason: String(reason || "") });
  store.audit("improvement_reject", "proposal:" + Number(id), null, { reason: reason || "" });
  return { ok: true };
}
