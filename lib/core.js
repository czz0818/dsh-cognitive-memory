import { tokens, hashVec, cosine, clip, norm } from './text.js';
import { getNeuromodState, neuromodBias, neuromodSummary } from './neuromod.js';
import { pprRecall } from './experience.js';
import { predictSmallModel } from './small-models.js';

const HIGH_RISK = /(转账|付款|支付|发送|发给|发布|评论|转发|删除|授权|密码|验证码|合同|签字|医疗|诊断|法律|诉讼|投资|下单|购买)/;

export function classifyIntent(query, store) {
  const r = classifyIntentBase(query);
  if (store) {
    try {
      const text = String(query || '');
      const features = [
        /(喜欢|偏好|习惯|讨厌|爱吃|叫我|称呼)/.test(text) ? 1 : 0,
        /(提醒|答应|承诺|约好|截止|deadline|到期|明天要|后天要)/.test(text) ? 1 : 0,
        /(方案|决定|该不该|值不值|计划|怎么做|建议|对比|商机|机会)/.test(text) ? 1 : 0,
        /(累|难过|烦|心情|压力|焦虑|开心|委屈)/.test(text) ? 1 : 0
      ];
      const sm = predictSmallModel(store, 'intent', features);
      if (sm.trained > 0) { r.smallModelScore = sm.score; if (sm.score > 0.75) r.confidence = Math.min(1, Number(((Number(r.confidence) || 0.7) + 0.08).toFixed(3))); }
    } catch {}
  }
  return r;
}

function classifyIntentBase(query) {
  const q = norm(query).toLowerCase();
  if (!q) return { type: 'no_memory', confidence: 0.9 };
  if (/^(你好|您好|hi|hello|在吗|谢谢|好的|嗯|哦|早|晚安)[!！。.\s]*$/.test(q)) return { type: 'no_memory', confidence: 0.95 };
  if (/(我们.*关系|你了解我什么|你记得我|关于我|我的情况|我的状态|你眼中的我)/.test(q)) return { type: 'relation_context', confidence: 0.7 };
  if (/(我是不是又|是不是老|总是这样|老毛病|最近总|重复犯错|屡次)/.test(q)) return { type: 'pattern_observation', confidence: 0.7 };
  if (/(提醒得对吗|是不是太依赖|我之前是不是错|我这样对不对|你对我.*评价|纠偏评估)/.test(q)) return { type: 'correction_eval', confidence: 0.7 };
  if (/(提醒|答应|承诺|约好|截止|deadline|别忘了|记得要|明天要|后天要|下周要|到期)/.test(q)) return { type: 'promise_due', confidence: 0.8 };
  if (/(偏好|喜欢|不喜欢|讨厌|习惯|口味|爱吃|叫我|称呼)/.test(q)) return { type: 'preference_recall', confidence: 0.8 };
  if (/(商机|机会|调研|副业|创业|决策|选哪|建议|方案|对比|该不该|值不值得|纠偏|反驳|质疑|挑战|计划|怎么做|如何做)/.test(q)) return { type: 'decision_support', confidence: 0.75 };
  if (/(累|难过|烦|心情|压力|焦虑|开心|委屈)/.test(q)) return { type: 'emotional_support', confidence: 0.7 };
  if (/(还记得|以前|上次|之前|我说过|我提过|记得我)/.test(q)) return { type: 'preference_recall', confidence: 0.75 };
  if (/(是什么|谁是|在哪|多少|几号|什么时候|吗[？?]?$|[？?]$)/.test(q)) return { type: 'factual_lookup', confidence: 0.6 };
  return { type: 'factual_lookup', confidence: 0.5 };
}

const WEIGHTS = {
  promise_due: { state: 1.4, fts: 0.7, vec: 0.25, graph: 0.25, dis: 0.1 },
  preference_recall: { vec: 0.6, fts: 1.2, graph: 0.5, state: 0.2, dis: 0.3 },
  decision_support: { fts: 1, vec: 0.6, graph: 0.6, state: 0.3, dis: 0.35 },
  factual_lookup: { fts: 1.1, vec: 0.6, graph: 0.5, state: 0.15, dis: 0.2 },
  relationship: { vec: 0.6, fts: 0.8, graph: 0.4, state: 0.8, dis: 0.2 },
  relation_context: { vec: 0.6, fts: 0.8, graph: 0.4, state: 0.8, dis: 0.2 },
  pattern_observation: { fts: 0.8, vec: 0.5, graph: 0.5, state: 0.4, dis: 0.3 },
  correction_eval: { fts: 0.8, vec: 0.5, graph: 0.4, state: 0.5, dis: 0.4 },
  emotional_support: { vec: 0.5, fts: 0.4, graph: 0.2, state: 0.5, dis: 0.1 },
  no_memory: {}
};

export function detectTemporal(query, now) {
  const q = String(query || '');
  const t = now || Date.now();
  const DAY = 86400000;
  if (/昨天/.test(q)) return { kind: 'past', from: t - 2 * DAY, to: t - DAY };
  if (/今天|今日/.test(q)) return { kind: 'today', from: t - DAY, to: t + DAY };
  if (/明天/.test(q)) return { kind: 'future', from: t, to: t + 2 * DAY };
  if (/上周|上个星期/.test(q)) return { kind: 'past', from: t - 14 * DAY, to: t - 7 * DAY };
  if (/上个月/.test(q)) return { kind: 'past', from: t - 60 * DAY, to: t - 30 * DAY };
  return null;
}

export function isOperationalFactRow(row) {
  if (!row) return false;
  const st = String(row.source_type || '').toLowerCase();
  if (st !== 'tool' && st !== 'assistant') return false;
  return /^\[(动作结果?|动作|工具)\]/.test(String(row.content || '').trim());
}

export function retrieve(store, opts) {
  const query = norm(opts.query || '');
  const t = opts.now || Date.now();
  const intent = classifyIntent(query, store);
  intent.temporal_target = detectTemporal(query, t);
  intent.evidence_query = query;
  if (intent.relation_context == null) intent.relation_context = /(关系|朋友|家人|同事|伴侣|合作)/.test(query);
  if (intent.type === 'no_memory') return { intent, qTokens: [], adopted: [], rejected: [], candidates: [], somas: [], ppr: [], stateBias: null, stateSummary: null };
  const qTokens = tokens(query);
  const qvec = Array.isArray(opts.queryVec) ? opts.queryVec : hashVec(query);
  const channel = opts.channel || 'main';
  const accessScope = opts.accessScope || 'private';
  const weights = WEIGHTS[intent.type] || WEIGHTS.factual_lookup;
  let stateBias = { retrievalDepth: 6, suppressProactive: false, noveltyThreshold: 0.5, expressionThreshold: 0.5 };
  let stateSummary = null;
  try { const nst = getNeuromodState(store, t); stateBias = neuromodBias(nst); stateSummary = neuromodSummary(nst); } catch {}
  const pprDepth = Math.max(1, Math.min(10, Number(opts.retrievalDepth) || Number(stateBias.retrievalDepth) || 6));
  const signals = {
    vec: (opts.embedModel && opts.queryVec && typeof store.vectorSearchModel === 'function') ? store.vectorSearchModel(qvec, opts.embedModel, 10) : store.vectorSearch(qvec, 10),
    fts: store.ftsSearch(qTokens, 10),
    graph: store.graphSearch(qTokens, 10),
    state: store.statePushes(t, channel, accessScope),
    dis: store.disconfirmingSearch(qTokens, 6),
    topic: (typeof store.topicSearch === 'function') ? store.topicSearch(qTokens, 10) : []
  };
  let somas = [];
  try { somas = pprRecall(store, query, { clueVec: qvec, topM: pprDepth, now: t }); } catch { somas = []; }
  const scored = new Map();
  for (const name of Object.keys(signals)) {
    const w = weights[name] == null ? 0.3 : weights[name];
    signals[name].forEach((it, idx) => {
      const kind = it.kind || 'claim';
      const key = kind + ':' + it.id;
      let cur = scored.get(key);
      if (!cur) { cur = { kind, id: it.id, signals: [], rrf: 0, raw: 0, row: it.row }; scored.set(key, cur); }
      if (!cur.signals.includes(name)) cur.signals.push(name);
      cur.rrf += w / (60 + idx + 1);
      if (it.row) cur.row = it.row;
      const rs = Number(it.score) || 0;
      if (rs > cur.raw) cur.raw = rs;
    });
  }
  try {
    const activeTraits = store.listTraits ? store.listTraits({ status: 'active', limit: 200 }) : [];
    const qSet = new Set(qTokens);
    const trVec = hashVec(query);
    const matches = [];
    for (const tr of activeTraits) {
      if (accessScope === 'group' && tr.visibility === 'private') continue;
      const trToks = tokens(tr.text + ' ' + (tr.context || ''));
      let overlap = 0;
      for (const tk of trToks) if (qSet.has(tk)) overlap++;
      const vs = cosine(hashVec(tr.text + ' ' + (tr.context || '')), trVec);
      const prefIntent = intent.type === 'preference_recall';
      const relevant = overlap > 0 || vs >= 0.25 || (prefIntent && (tr.kind === 'preference' || tr.kind === 'taboo' || tr.kind === 'habit'));
      if (!relevant) continue;
      const sc = 0.15 * overlap + 0.4 * Math.max(0, vs) + 0.03 * Math.min(Number(tr.evidence_count) || 0, 6) + (prefIntent && (tr.kind === 'preference' || tr.kind === 'taboo' || tr.kind === 'habit') ? 0.25 : 0);
      matches.push({ tr, sc });
    }
    matches.sort((a, b) => b.sc - a.sc);
    matches.slice(0, 8).forEach((m, idx) => {
      const key = 'trait:' + m.tr.id;
      let cur = scored.get(key);
      if (!cur) { cur = { kind: 'trait', id: m.tr.id, signals: [], rrf: 0, raw: 0, row: m.tr }; scored.set(key, cur); }
      if (!cur.signals.includes('trait')) cur.signals.push('trait');
      cur.rrf += 0.8 / (60 + idx + 1);
      cur.raw = Math.max(cur.raw, m.sc);
      cur.row = m.tr;
    });
  } catch {}
  if (somas.length) {
    const wP = weights.ppr == null ? 0.4 : weights.ppr;
    for (let i = 0; i < somas.length; i++) {
      const s = somas[i];
      try {
        const srow = store.get("SELECT fact_id FROM somas WHERE id = ?", [s.id]);
        const fid = srow && srow.fact_id;
        if (fid == null) continue;
        const linked = store.all("SELECT DISTINCT target_id AS id FROM evidence_links WHERE target_type = 'claim' AND fact_id = ? LIMIT 6", [fid]);
        for (const lr of linked) {
          const key = 'claim:' + lr.id;
          let cur = scored.get(key);
          if (!cur) { cur = { kind: 'claim', id: lr.id, signals: [], rrf: 0, raw: 0 }; scored.set(key, cur); }
          if (!cur.signals.includes('ppr')) cur.signals.push('ppr');
          cur.rrf += wP * (Number(s.activation) || 0.1) / (60 + i + 1) + 0.05 * (Number(s.activation) || 0);
        }
        if (!linked.length) {
          const fkey = 'fact:' + fid;
          let fcur = scored.get(fkey);
          if (!fcur) { fcur = { kind: 'fact', id: fid, signals: [], rrf: 0, raw: 0 }; scored.set(fkey, fcur); }
          if (!fcur.signals.includes('ppr')) fcur.signals.push('ppr');
          fcur.rrf += wP * (Number(s.activation) || 0.1) / (60 + i + 1) + 0.05 * (Number(s.activation) || 0);
        }
      } catch {}
    }
  }
  const candidates = [];
  const rejected = [];
  for (const c of scored.values()) {
    if (c.kind === 'claim') {
      const row = store.getClaim(c.id);
      if (!row) continue;
      const invalidated = row.invalid_at != null || row.status === 'invalidated' || row.status === 'deprecated' || row.status === 'superseded' || (row.valid_to != null && Number(row.valid_to) <= t);
      if (!opts.historical && invalidated) {
        rejected.push({ kind: 'claim', id: row.id, reason: 'STALE_OR_INVALID' });
        continue;
      }
      if (!opts.historical && row.status === 'profile') {
        rejected.push({ kind: 'claim', id: row.id, reason: 'PROFILE_ONLY' });
        continue;
      }
      const temporal = intent.temporal_target;
      if (temporal && (temporal.kind === 'past' || temporal.kind === 'today') && row.recorded_at != null) {
        const rt = Number(row.recorded_at);
        if (rt < temporal.from || rt > temporal.to) { rejected.push({ kind: 'claim', id: row.id, reason: 'TEMPORAL_OUT_OF_RANGE' }); continue; }
      }
      if (accessScope === 'group' && row.visibility === 'private') {
        rejected.push({ kind: 'claim', id: row.id, reason: 'ACCESS_SCOPE' });
        continue;
      }
      const evCount = store.evidenceCount(row.id);
      if (evCount === 0) { rejected.push({ kind: 'claim', id: row.id, reason: 'NO_PROVENANCE' }); continue; }
      if (Number(row.source_trust) < 0.35) { rejected.push({ kind: 'claim', id: row.id, reason: 'LOW_TRUST' }); continue; }
      const qSet2 = new Set(qTokens);
      let overlap = 0;
      for (const tk of tokens(row.subject + ' ' + row.predicate + ' ' + row.object)) if (qSet2.has(tk)) overlap++;
      const semanticSupport = !!opts.embedModel && c.signals.includes('vec') && Number(c.raw) >= 0.62;
      const supporting = overlap > 0 || c.signals.includes('state') || semanticSupport || c.signals.includes('ppr');
      const stillValid = row.status !== 'deprecated' && row.status !== 'superseded' && row.status !== 'invalidated' && row.invalid_at == null && (row.valid_to == null || Number(row.valid_to) > t);
      const counterfactual = supporting;
      if (!supporting) { rejected.push({ kind: 'claim', id: row.id, reason: 'NOT_SUPPORTING' }); continue; }
      if (!counterfactual) { rejected.push({ kind: 'claim', id: row.id, reason: 'COUNTERFACTUAL_WEAK' }); continue; }
      const hist = !!opts.historical && invalidated;
      let factIds = [];
      try { factIds = store.factsForTarget ? store.factsForTarget('claim', row.id).map((f) => f.id) : []; } catch { factIds = []; }
      const relation = hist ? 'historical' : (overlap > 0 || c.signals.includes('state') || semanticSupport ? 'support' : 'background');
      candidates.push({ kind: 'claim', id: row.id, row, text: (hist ? '（历史状态，当前可能已变化）' : '') + row.subject + ' ' + row.predicate + ' ' + row.object, status: hist ? 'historical' : row.status, historical: hist, confidence: Number(row.confidence), validFrom: row.valid_from, validTo: row.valid_to, observedAt: row.observed_at || row.recorded_at, sourceTrust: Number(row.source_trust), evidenceCount: evCount, factIds, overlap, relation, semanticSupport, signals: c.signals, score: c.rrf, raw: c.raw, adoption: { supporting, stillValid, counterfactual } });
    } else if (c.kind === 'trait') {
      const row = store.getTrait ? store.getTrait(c.id) : c.row;
      if (!row) continue;
      if (row.status === 'rejected' || row.status === 'retired') { rejected.push({ kind: 'trait', id: row.id, reason: 'STALE_OR_INVALID' }); continue; }
      if (row.status !== 'active') { rejected.push({ kind: 'trait', id: row.id, reason: 'NOT_CONFIRMED' }); continue; }
      if (accessScope === 'group' && row.visibility === 'private') { rejected.push({ kind: 'trait', id: row.id, reason: 'ACCESS_SCOPE' }); continue; }
      const trFacts = (row.evidence || []).map((e) => e && e.factId).filter((x) => x != null);
      const qSet3 = new Set(qTokens);
      let trOverlap = 0;
      for (const tk of tokens(row.text || '')) if (qSet3.has(tk)) trOverlap++;
      candidates.push({ kind: 'trait', id: row.id, row, text: row.text + (row.context ? '（场景：' + row.context + '）' : ''), status: row.status, confidence: Number(row.confidence), evidenceCount: Number(row.evidence_count || 0), factIds: trFacts, overlap: trOverlap, relation: trOverlap > 0 ? 'support' : 'background', signals: c.signals, score: c.rrf + (intent.type === 'preference_recall' ? 0.01 : 0.004), raw: c.raw, strength: Number(row.strength || 0.7), context: row.context || '' });
    } else if (c.kind === 'commitment') {
      const row = c.row || store.getCommitment(c.id);
      if (!row) continue;
      if (accessScope === 'group' && row.visibility === 'private') { rejected.push({ kind: 'commitment', id: row.id, reason: 'ACCESS_SCOPE' }); continue; }
      candidates.push({ kind: 'commitment', id: row.id, row, text: '承诺：' + row.text, dueAt: row.due_at, priority: row.priority, status: row.status, signals: c.signals, score: c.rrf + 0.25 });
    } else if (c.kind === 'fact') {
      const row = store.getFact ? store.getFact(c.id) : null;
      if (!row) continue;
      if (!opts.historical && isOperationalFactRow(row)) { rejected.push({ kind: 'fact', id: row.id, reason: 'OPERATIONAL_LOG' }); continue; }
      const invalidated = row.invalid_at != null || row.status === 'invalidated' || row.status === 'deprecated' || row.status === 'superseded' || (row.valid_to != null && Number(row.valid_to) <= t);
      if (!opts.historical && invalidated) { rejected.push({ kind: 'fact', id: row.id, reason: 'STALE_OR_INVALID' }); continue; }
      if (accessScope === 'group' && row.visibility === 'private') { rejected.push({ kind: 'fact', id: row.id, reason: 'ACCESS_SCOPE' }); continue; }
      const trust = Number(row.source_trust == null ? 0.7 : row.source_trust);
      if (trust < 0.35) { rejected.push({ kind: 'fact', id: row.id, reason: 'LOW_TRUST' }); continue; }
      const qSetF = new Set(qTokens);
      let overlap = 0;
      for (const tk of tokens(row.content || '')) if (qSetF.has(tk)) overlap++;
      const supporting = overlap > 0 || c.signals.includes('ppr');
      if (!supporting) { rejected.push({ kind: 'fact', id: row.id, reason: 'NOT_SUPPORTING' }); continue; }
      candidates.push({ kind: 'fact', id: row.id, row, text: row.content, status: row.status || 'active', confidence: trust, validFrom: row.valid_from, validTo: row.valid_to, observedAt: row.observed_at, sourceTrust: trust, evidenceCount: 1, factIds: [row.id], overlap, relation: (overlap > 0 || c.signals.includes('ppr')) ? 'support' : 'background', signals: c.signals, score: c.rrf, raw: c.raw });
    }
  }
  const biasMod = stateSummary && stateSummary.high_sleep_pressure ? -0.01 : 0;
  for (const c of candidates) {
    let mod = 0;
    if (c.signals && c.signals.includes('ppr')) mod += 0.03;
    if (c.kind === 'commitment' && stateSummary && stateSummary.mode === 'awake') mod += 0.02;
    if (c.kind === 'trait' && stateSummary && stateSummary.focused) mod += 0.015;
    try { const sm = predictSmallModel(store, 'salience', [Number(c.sourceTrust != null ? c.sourceTrust : 0.5), Number(c.confidence != null ? c.confidence : 0.5), c.kind === 'claim' ? 1 : 0, c.signals && c.signals.includes('ppr') ? 1 : 0]); if (sm.trained > 0) { c.smallModelScore = sm.score; c.score = Number((Number(c.score || 0) + 0.05 * (sm.score - 0.5)).toFixed(6)); } } catch {}
    c.stateMod = Number((mod + biasMod).toFixed(4));
    c.score = Number((Number(c.score || 0) + c.stateMod).toFixed(6));
  }
  candidates.sort((a, b) => b.score - a.score);
  const adopted = [];
  const seen = new Set();
  for (const cand of candidates) {
    const k = cand.kind + ':' + cand.id;
    if (seen.has(k)) continue;
    seen.add(k);
    if (adopted.length < Math.max(4, Math.min(12, pprDepth))) adopted.push(cand);
  }
  return { intent, qTokens, adopted, rejected, candidates, somas, ppr: somas, stateBias, stateSummary };
}

export function cognitiveRoute(opts) {
  const intent = opts.intent || { type: 'no_memory' };
  const adopted = opts.adopted || [];
  const query = String(opts.query || '');
  const highRisk = HIGH_RISK.test(query);
  const contested = adopted.some((c) => c.kind === 'claim' && c.status === 'contested');
  let level = 0;
  if (intent.type !== 'no_memory') {
    if (intent.type === 'decision_support' || intent.type === 'relationship') level = 2;
    else level = 1;
  }
  if (contested) level++;
  if (highRisk) level = 3;
  if (level === 0 && adopted.length) level = 1;
  level = Math.min(3, level);
  return { level, highRisk, contested };
}

export function threeRoles(opts) {
  const intent = opts.intent || { type: 'no_memory' };
  const adopted = opts.adopted || [];
  const route = opts.route;
  const vetoes = [];
  const warnings = [];
  if (route.highRisk) vetoes.push({ code: 'HIGH_RISK_ACTION', text: '问题涉及不可逆/高风险动作，禁止直接执行，应先向用户确认。' });
  if (route.contested) warnings.push({ code: 'CONTESTED_MEMORY', text: '证据中存在互相冲突的 contested 记忆，不得直接断言，需澄清或标注不确定。' });
  if (intent.type !== 'no_memory' && adopted.length === 0) warnings.push({ code: 'NO_SUPPORTING_MEMORY', text: '没有检索到可用证据，回答需说明不确定，不要编造。' });
  const lowConf = adopted.some((c) => c.kind === 'claim' && Number(c.confidence) < 0.5);
  if (lowConf) warnings.push({ code: 'LOW_CONFIDENCE', text: '部分记忆置信度偏低，只能作为参考。' });
  const hasTrait = adopted.some((c) => c.kind === 'trait');
  if ((intent.type === 'decision_support' || route.highRisk) && hasTrait) warnings.push({ code: 'ANTI_SYCOPHANCY_CHECK', text: '决策场景命中既有画像：检查是否因顺从用户偏好/惯性而回避反向证据或更优方案。' });
  let action;
  if (vetoes.length) action = 'ask_clarify';
  else if (route.contested) action = 'answer_with_caveat';
  else if (adopted.length) action = 'answer_with_memory';
  else action = intent.type === 'no_memory' ? 'answer_direct' : 'answer_without_memory';
  const guidance = action === 'ask_clarify' ? '先向用户澄清确认，不直接行动/断言。' : action === 'answer_with_caveat' ? '可回答但必须标注不确定/存在争议，必要时请用户确认。' : '按证据回答；若证据与当前对话冲突，以当前对话为准。';
  return { action, vetoes, warnings, guidance, proposer: { hypothesis: adopted.length ? '基于检索到的记忆回答' : '无需/无可用记忆' }, critic: { vetoes, warnings } };
}

export function calibrationBias(store) {
  try {
    const items = [];
    const fb = store.listFeedback ? store.listFeedback(200) : [];
    for (const f of fb) items.push({ confidence: Number(f.confidence == null ? 0.5 : f.confidence), outcome: Number(f.outcome == null ? 0.5 : f.outcome) });
    const corr = store.listCorrections ? store.listCorrections(200) : [];
    const map = { accepted: 0.85, self_found: 0.8, ignored: 0.35, negative: 0.0 };
    for (const c of corr) {
      if (!Object.prototype.hasOwnProperty.call(map, c.outcome)) continue;
      items.push({ confidence: c.self_score == null ? 0.5 : Number(c.self_score), outcome: map[c.outcome] });
    }
    if (!items.length) return { bias: 0, n: 0, brier: null };
    const avgO = items.reduce((s, x) => s + x.outcome, 0) / items.length;
    const avgC = items.reduce((s, x) => s + x.confidence, 0) / items.length;
    const bias = Math.max(-0.2, Math.min(0.2, Number(((avgO - avgC) * 0.2).toFixed(3))));
    const brier = Number((items.reduce((s, x) => s + (x.confidence - x.outcome) ** 2, 0) / items.length).toFixed(4));
    return { bias, n: items.length, brier };
  } catch { return { bias: 0, n: 0, brier: null }; }
}

export function selfAssess(opts) {
  const adopted = opts.adopted || [];
  const route = opts.route || { level: 0, highRisk: false, contested: false };
  let score = 0.4 + 0.08 * Math.min(adopted.length, 5) - (route.contested ? 0.25 : 0) - (route.highRisk ? 0.2 : 0);
  score += Number(opts.feedbackBias || 0);
  score = Math.max(0, Math.min(1, Number(score.toFixed(2))));
  return { score, basis: 'adopted=' + adopted.length + ', contested=' + !!route.contested + ', highRisk=' + !!route.highRisk };
}

export function countermeasureEvaluate(opts) {
  const adopted = opts.adopted || [];
  const route = opts.route;
  const roles = opts.roles;
  const hasEv = adopted.length > 0;
  const evConf = hasEv ? adopted.reduce((s, c) => s + Number(c.confidence == null ? 0.7 : c.confidence), 0) / adopted.length : 0.5;
  const cands = [
    { name: 'answer_with_memory', goalFit: hasEv ? 0.9 : 0.2, evidenceSupport: hasEv ? Math.min(1, 0.45 + 0.12 * adopted.length) : 0.05, userBenefit: 0.8, risk: route.highRisk ? 0.85 : (route.contested ? 0.5 : 0.1), cost: 0.2 + route.level * 0.04 },
    { name: 'answer_direct', goalFit: hasEv ? 0.6 : 0.7, evidenceSupport: 0.15, userBenefit: 0.5, risk: route.highRisk ? 0.7 : 0.15, cost: 0.1 },
    { name: 'ask_clarify', goalFit: (route.contested || route.highRisk) ? 0.9 : (hasEv ? 0.45 : 0.7), evidenceSupport: 0.2, userBenefit: route.highRisk ? 0.8 : 0.5, risk: 0.05, cost: 0.15 },
    { name: 'wait', goalFit: 0.25, evidenceSupport: 0.1, userBenefit: 0.2, risk: 0.02, cost: 0.05 }
  ];
  for (const c of cands) {
    let e = 0.30 * c.goalFit + 0.25 * c.evidenceSupport + 0.15 * c.userBenefit - 0.20 * c.risk - 0.10 * c.cost;
    if (c.name === 'answer_with_memory') e *= (0.7 + 0.3 * Math.max(0, Math.min(1, evConf)));
    c.score = Number(e.toFixed(4));
  }
  cands.sort((a, b) => b.score - a.score);
  let chosen = cands[0];
  if (roles.vetoes && roles.vetoes.length && chosen.name !== 'ask_clarify') {
    const alt = cands.find((c) => c.name === 'ask_clarify');
    if (alt) chosen = alt;
  }
  if (chosen.score < 0.35 && chosen.name !== 'ask_clarify') {
    const alt = cands.find((c) => c.name === 'ask_clarify');
    if (alt) chosen = alt;
  }
  const decision = { chosen: chosen.name, candidates: cands, rationale: 'route=L' + route.level + ', adopted=' + adopted.length + ', contested=' + route.contested + ', highRisk=' + route.highRisk };
  if (opts.store) {
        try { opts.store.recordDecision({ turnId: opts.turnId || '', intent: (opts.intent && opts.intent.type) || '', cognitiveLevel: route.level, candidates: cands.map((c) => c.name), scores: Object.fromEntries(cands.map((c) => [c.name, c.score])), chosen: decision.chosen, rationale: decision.rationale, selfScore: opts.selfScore, detail: { query: String(opts.query || '').slice(0, 400), evidence: (adopted || []).slice(0, 6).map((a) => ({ kind: a.kind, id: a.id, text: String(a.text || '').slice(0, 240), confidence: a.confidence == null ? null : Number(a.confidence), status: a.status || '' })), guidance: String(opts.guidance || '').slice(0, 300) } }); } catch {}
  }
  return decision;
}

export function anchorDriftCheck(anchor, text) {
  const a = String(anchor || '');
  const t = String(text || '');
  const flags = [];
  if (!a || !t) return { drifted: false, flags: [] };
  const rules = a.split(/[\n。！!；;]+/).map((s) => s.trim()).filter(Boolean);
  for (const rule of rules) {
    const m = rule.match(/(?:禁止|不要|不能|绝不|不得|不允许|严禁|别)([^。；;\n]{2,60})/);
    if (!m) continue;
    const forbid = norm(m[1]);
    const toks = tokens(forbid).filter((x) => x.length >= 2 && !/^(任何|所有|一切|用户|自己|我们|你们|他们|事情|东西|问题|即可|应该|可以)$/.test(x));
    if (!toks.length) continue;
    const nt = norm(t);
    const matched = toks.filter((tk) => nt.includes(tk));
    if (!matched.length) continue;
    const idx = nt.indexOf(matched[0]);
    const before = idx > 0 ? nt.slice(Math.max(0, idx - 8), idx) : '';
    const windowText = before + nt.slice(idx, idx + matched[0].length + 6);
    const negated = /(不要|不能|禁止|严禁|绝不|不得|不允许|别|勿|不该|不可以|避免|不做|不搞|不会|没有|无需|不用)/.test(windowText);
    const directing = /(建议|推荐|直接|可以|应该|必须|需要|就这么|照着|采用|执行|决定|用这个)/.test(nt);
    if (!negated && directing) flags.push({ rule, matched, reason: 'POSSIBLE_ANCHOR_DRIFT' });
  }
  return { drifted: flags.length > 0, flags };
}

export function reviewScenario(opts) {
  const q = norm(opts.query || '');
  const intent = opts.intent || { type: 'factual_lookup' };
  const adopted = opts.adopted || [];
  const route = opts.route || {};
  const concerns = [];
  const questions = [];
  const relevant = route.highRisk || intent.type === 'decision_support' || /(要不要|该不该|值不值得|选哪|方案|计划|建议|策略|决定|决策|怎么做|如何做|优化|对比|推荐|风险|纠偏|反驳|质疑)/.test(q);
  if (!relevant) return { engaged: false, shouldChallenge: false, concerns: [], questions: [], summary: '' };
  if (/(一定|绝对|永远|肯定|必须|全都|不可能|毫无疑问|毫无风险)/.test(q)) concerns.push('表述较绝对：先找反例、失败条件与边界，避免确认偏误。');
  if (/(梭哈|全押|all\s*in|一次(?:性)?投入|借钱|贷款|抵押|杠杆|重仓)/i.test(q)) concerns.push('涉及高风险/不可逆投入：先设止损与最坏情况预算，不直接执行。');
  if (/(已经投入|都投入|花了.*可惜|不甘心|放弃可惜|投入这么多)/.test(q)) concerns.push('警惕沉没成本：只看未来的收益与代价，不因过去投入硬撑。');
  if (/(所有人|大家都|都说|网上都|肯定能|稳赚)/.test(q)) concerns.push('依据可能来自从众或传闻：需要可核验的一手数据与反面证据。');
  const hasEvidence = adopted.some((c) => c.kind === 'claim' || c.kind === 'commitment' || c.kind === 'trait');
  if (!hasEvidence && (intent.type === 'decision_support' || route.highRisk)) concerns.push('缺少可核验依据：先补充事实与数据再下结论，不要凭印象判断。');
  if (route.contested) questions.push('记忆或信息存在冲突：你更认可哪个版本？请明确当前以哪条为准。');
  if (intent.type === 'decision_support' && !/(目标|预算|时间|成本|期限|约束|截止)/.test(q)) questions.push('请补充：目标是什么、预算/资源多少、截止时间与可接受的最坏结果。');
  if (route.highRisk) concerns.push('高风险动作：先向用户确认，不直接执行。');
  const shouldChallenge = concerns.length > 0 || questions.length > 0;
  const summary = shouldChallenge ? '不要只顺从既有偏好；按当前场景独立评估，先指出关键风险、反例或需补信息，再给出有依据的替代方案；尊重用户最终决定。' : '';
  return { engaged: true, shouldChallenge, concerns: concerns.slice(0, 4), questions: questions.slice(0, 2), summary };
}

export function computeNovelty(text, recentTexts) {
  const t = String(text || '').trim();
  if (!t) return 1;
  const arr = (Array.isArray(recentTexts) ? recentTexts : []).map((x) => String(x || '').trim()).filter(Boolean).slice(-20);
  if (!arr.length) return 1;
  const tv = hashVec(t); const tt = new Set(tokens(t));
  let maxSim = 0;
  for (const r of arr) {
    const rv = hashVec(r);
    const sim = (tv.length && rv.length) ? Math.max(0, cosine(tv, rv)) : 0;
    const rt = tokens(r); let inter = 0; for (const x of rt) if (tt.has(x)) inter++;
    const tsim = inter / Math.max(1, Math.min(tt.size, rt.length));
    maxSim = Math.max(maxSim, sim, tsim);
  }
  return Number(Math.max(0, Math.min(1, 1 - maxSim)).toFixed(4));
}

export function expressionGate(opts) {
  const o = opts || {};
  const urgency = Math.max(0, Math.min(1, Number(o.urgency == null ? 0.5 : o.urgency)));
  const hour = Number(o.hour == null ? 12 : o.hour);
  const usageRatio = Math.max(0, Math.min(1, Number(o.usageRatio || 0)));
  const interruptedRecently = !!o.interruptedRecently;
  const quietHours = hour >= 22 || hour < 8;
  const text = String(o.text || o.content || '');
  const recentTexts = Array.isArray(o.recentTexts) ? o.recentTexts : [];
  const novelty = computeNovelty(text, recentTexts);
  const noveltyThreshold = Number(o.noveltyThreshold == null ? 0.3 : o.noveltyThreshold);
  const lowNovelty = text.length > 0 && recentTexts.length > 0 && novelty < noveltyThreshold;
  const cooldownActive = o.cooldownActive != null ? !!o.cooldownActive : (Number(o.cooldownMs || 0) > 0 && o.lastProactiveAt != null && (Number(o.now || Date.now()) - Number(o.lastProactiveAt)) < Number(o.cooldownMs || 0));
  const proactiveToday = Number(o.proactiveToday || 0);
  const maxProactiveToday = o.maxProactiveToday == null ? Infinity : Number(o.maxProactiveToday);
  const frequencyExceeded = proactiveToday >= maxProactiveToday;
  const cost = Number((0.2 + (quietHours ? 0.6 : 0) + (interruptedRecently ? 0.3 : 0) + 0.3 * usageRatio + (lowNovelty ? 0.25 : 0) + (cooldownActive ? 0.5 : 0) + (frequencyExceeded ? 0.6 : 0)).toFixed(2));
  const benefit = Number((urgency + (o.dueSoon ? 0.2 : 0) - (o.lowValue ? 0.2 : 0)).toFixed(2));
  let reason = 'BENEFIT_GT_COST';
  if (cooldownActive) reason = 'COOLDOWN';
  else if (frequencyExceeded) reason = 'FREQUENCY_BUDGET';
  else if (lowNovelty) reason = 'LOW_NOVELTY';
  else if (quietHours) reason = 'QUIET_HOURS';
  else if (interruptedRecently) reason = 'RECENT_INTERRUPTION';
  else if (!(benefit > cost)) reason = 'LOW_BENEFIT_OR_BUDGET';
  const allow = reason === 'BENEFIT_GT_COST';
  let timingDelayHintMs = 0;
  if (allow && !(o.emergency || urgency >= 0.85)) {
    const baseDelay = 200 + (o.focus ? 400 : 0) + Math.round(Number(o.fatigue || 0) * 600) + Math.round(Number(o.sleepDebt || 0) * 500);
    const seed = Number(o.jitterSeed == null ? 0 : o.jitterSeed);
    const jitter = Math.abs(Math.sin(seed * 12.9898 + 4.1414)) * 250;
    timingDelayHintMs = Math.min(3000, Math.max(0, Math.round(baseDelay + jitter)));
  }
  return { allow, benefit, cost, reason, novelty, noveltyThreshold, cooldownActive, frequencyExceeded, proactiveToday, maxProactiveToday: Number.isFinite(maxProactiveToday) ? maxProactiveToday : null, timingDelayHintMs };
}

export function correctionGate(opts) {
  const q = String(opts.query || '');
  const qTokens = new Set(tokens(q));
  const res = { candidate: false, applied: false, reasons: [], traitId: null, traitText: '', evidenceFactIds: [], risk: 'low', reversibility: 'reversible', score: 0, phrase: '', level: 0, hypothesis: false };
  if (opts.enabled === false) { res.reasons.push('DISABLED'); return res; }
  const disabledDomains = new Set((Array.isArray(opts.correctionDisabledDomains) ? opts.correctionDisabledDomains : String(opts.correctionDisabledDomains || '').split(/[,\s]+/)).map((x) => String(x).trim().toLowerCase()).filter(Boolean));
  let inQuietHours = false;
  const qh = String(opts.quietHours || '').trim();
  if (qh) {
    const hm = qh.match(/^(\d{1,2})(?::\d{2})?\s*[-~]\s*(\d{1,2})(?::\d{2})?$/);
    if (hm) {
      const a = Number(hm[1]); const b = Number(hm[2]);
      const nowHour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', hour: '2-digit', hour12: false }).format(new Date(opts.now || Date.now())));
      inQuietHours = a <= b ? (nowHour >= a && nowHour < b) : (nowHour >= a || nowHour < b);
    }
  }
  if (/(不要提醒|别提醒|别说教|关闭纠偏|不用纠偏|闭嘴)/.test(q)) { res.reasons.push('USER_OPT_OUT'); return res; }
  const adopted = (opts.adopted || []).filter((c) => c.kind === 'trait');
  if (!adopted.length) { res.reasons.push('NO_MATCHING_TRAIT'); return res; }
  let best = null; let bestOv = 0;
  for (const tr of adopted) {
    const tt = tokens(tr.text || '');
    let ov = 0;
    for (const t of tt) if (qTokens.has(t)) ov++;
    if (ov >= bestOv) { bestOv = ov; best = tr; }
  }
  if (!best || bestOv < 1) { res.reasons.push('NO_TRAIT_OVERLAP'); return res; }
  res.candidate = true; res.traitId = best.id; res.traitText = best.text;
  const row = opts.store && opts.store.getTrait ? opts.store.getTrait(best.id) : null;
  if (!row) { res.reasons.push('TRAIT_NOT_FOUND'); return res; }
  const ev = Array.isArray(row.evidence) ? row.evidence : [];
  const factIds = ev.map((e) => e && e.factId).filter((x) => x != null).map(Number);
  const liveFactIds = factIds.filter((id) => { try { const f = opts.store && opts.store.getFact ? opts.store.getFact(id) : null; return !!(f && f.status === 'active' && f.invalid_at == null); } catch { return false; } });
  res.evidenceFactIds = liveFactIds;
  if (liveFactIds.length < ev.length || liveFactIds.length === 0) res.reasons.push('NO_RAW_FACT_EVIDENCE');
  const sessions = new Set(ev.map((e) => e && e.sessionId).filter(Boolean)).size;
  const contexts = new Set(ev.map((e) => (e && e.context) || 'general'));
  const situations = new Set(ev.map((e) => String((e && e.sessionId) || '') + '|' + String((e && e.context) || 'general')));
  res.contexts = Array.from(contexts);
  res.situations = situations.size;
  const allDomains = new Set([String(row.context || '').toLowerCase(), ...Array.from(contexts).map((x) => String(x || '').toLowerCase())].filter(Boolean));
  res.domains = Array.from(allDomains);
  if (Array.from(allDomains).some((d) => disabledDomains.has(d))) res.reasons.push('DOMAIN_DISABLED');
  if (ev.length < 3 || Number(row.evidence_count || 0) < 3) res.reasons.push('TOO_FEW_EVIDENCE');
  if (sessions < 2) res.reasons.push('SINGLE_SESSION');
  if (situations.size < 2) res.reasons.push('LOW_SITUATION_DIVERSITY');
  const irrev = /(删除|注销|离婚|辞职|离职|辞退|终止|解约|签约|签字|合同|转账|付款|支付|发布|发给|发送|一次性投入|全押|梭哈|抵押|贷款|借款|担保|借贷|授权|投资|购买|下单|清空|泄露|透露|刷单|永久)/.test(q);
  const highRisk = !!(opts.route && opts.route.highRisk) || irrev || /(重仓|杠杆|all\s*in)/i.test(q);
  res.risk = highRisk ? 'high' : (/(方案|计划|决定|决策|选哪|该不该|值不值得|建议)/.test(q) ? 'medium' : 'low');
  res.reversibility = irrev ? 'irreversible' : 'reversible';
  const confScore = Number((0.3 + 0.1 * Math.min(ev.length, 4) + (sessions >= 2 ? 0.2 : 0) + 0.1 * Number(row.confidence || 0)).toFixed(2));
  const effectiveScore = Math.max(Number(opts.selfScore) || 0, confScore);
  res.score = effectiveScore;
  const minScore = opts.minSelfScore == null ? 0.6 : Number(opts.minSelfScore);
  if (effectiveScore < minScore) res.reasons.push('SELF_SCORE_TOO_LOW');
  if (opts.quiet) res.reasons.push('QUIET_WINDOW');
  if (inQuietHours) res.reasons.push('QUIET_HOURS');
  res.applied = res.reasons.length === 0;
  const hypothesisReasons = ['TOO_FEW_EVIDENCE', 'SINGLE_SESSION', 'LOW_SITUATION_DIVERSITY', 'SELF_SCORE_TOO_LOW'];
  const hardBlock = res.reasons.some((r) => ['DISABLED', 'USER_OPT_OUT', 'DOMAIN_DISABLED', 'QUIET_HOURS', 'QUIET_WINDOW', 'NO_MATCHING_TRAIT', 'NO_TRAIT_OVERLAP', 'TRAIT_NOT_FOUND', 'NO_RAW_FACT_EVIDENCE'].includes(r));
  if (res.applied) {
    res.level = (highRisk || irrev || effectiveScore < 0.75 || ev.length < 4) ? 2 : 1;
    const basePhrase = '过去你在多个独立情境中呈现「' + row.text + '」（原始证据 fact#' + factIds.slice(0, 4).join('、fact#') + '）。本次问题中它可能再次起作用：' + (highRisk ? '这是高风险' + (irrev ? '且不可逆' : '') + '情境，' : '') + '请先确认是否为既有习惯主导，再对照你声明的优先项、当前目标与代价重新权衡；这只是镜像，不是裁决，决定权在你。' + (opts.anchor ? ' 你声明的边界/优先项：' + clip(opts.anchor, 120) : '');
    res.phrase = res.level === 2 ? ('强校准摩擦（先确认镜像与风险，再决定）：' + basePhrase) : ('轻量观察（仅供参考，不是裁决）：' + basePhrase);
  } else if (res.candidate && !hardBlock && res.reasons.some((r) => hypothesisReasons.includes(r))) {
    res.level = 3; res.hypothesis = true;
    res.phrase = '仅作假设（证据不足，勿断言）：你似乎有「' + row.text + '」的倾向；请先确认是否属实，再决定是否采信。';
  } else {
    res.level = 0;
  }
  return res;
}

export function dropEvidenceSection(block, note) {
  const b = String(block || '');
  const idx = b.indexOf('\n【证据】\n');
  if (idx < 0) return b;
  const tailIdx = b.indexOf('\n</cognitive_memory>', idx);
  if (tailIdx < 0) return b;
  const head = b.slice(0, idx);
  const tail = b.slice(tailIdx);
  const extra = note ? '\n【采信门控】' + clip(note, 160) : '';
  return head + extra + tail;
}

export function waitConditionMet(condition, now, contextText) {
  const c = String(condition || '').trim();
  if (!c) return true;
  const t = now || Date.now();
  const m = c.match(/(?:提到|提及|说到|关于)[:：]?\s*(.+)$/);
  if (m) {
    const keys = String(m[1]).split(/[|,，\s]+/).map((x) => x.trim()).filter(Boolean);
    const ctx = String(contextText || '');
    return keys.length ? keys.some((k) => ctx.includes(k)) : true;
  }
  const ts = Date.parse(c);
  if (Number.isFinite(ts)) return t >= ts;
  const num = Number(c);
  if (Number.isFinite(num) && num > 1e12) return t >= num;
  return false;
}

export function packMemoryBlock(opts) {
  const adopted = opts.adopted || [];
  const intent = opts.intent || { type: 'no_memory' };
  const route = opts.route || { level: 0 };
  const lines = [];
  for (const c of adopted) {
    if (c.kind === 'claim') {
      const relMap = { support: '支持', background: '背景', historical: '历史' };
      const rel = c.relation ? '|' + (relMap[c.relation] || c.relation) : '';
      let extra = '';
      if (c.observedAt) extra += ' · 观察' + new Date(Number(c.observedAt)).toISOString().slice(0, 10);
      if (c.validFrom || c.validTo) extra += ' · 有效' + (c.validFrom ? new Date(Number(c.validFrom)).toISOString().slice(0, 10) : '?') + '~' + (c.validTo ? new Date(Number(c.validTo)).toISOString().slice(0, 10) : '今');
      if (Array.isArray(c.factIds) && c.factIds.length) extra += ' · fact#' + c.factIds.slice(0, 3).join(',');
      lines.push('- [记忆#' + c.id + '|' + c.status + rel + '|conf=' + Number(c.confidence).toFixed(2) + '|src=' + Number(c.sourceTrust).toFixed(2) + '] ' + clip(c.text, 160) + extra);
    } else if (c.kind === 'commitment') {
      const due = c.dueAt ? ('到期 ' + new Date(c.dueAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })) : '未设到期';
      lines.push('- [承诺#' + c.id + '|' + due + '] ' + clip(c.text, 160));
    } else if (c.kind === 'trait') {
      const relT = c.relation === 'support' ? '|支持' : (c.relation === 'background' ? '|背景' : '');
      const extraT = (Array.isArray(c.factIds) && c.factIds.length) ? ' · fact#' + c.factIds.slice(0, 3).join(',') : '';
      lines.push('- [画像#' + c.id + '|' + c.status + relT + '|conf=' + Number(c.confidence).toFixed(2) + '] ' + clip(c.text + (c.context ? '（场景：' + c.context + '）' : ''), 160) + extraT);
    }
  }
  const somas = opts.somas || [];
  if (somas.length) {
    const sLines = somas.slice(0, 3).map((s) => '- [回忆#' + s.id + '|激活=' + Number(s.activation || 0).toFixed(2) + (s.floor_protected ? '|保护' : '') + '] ' + clip(s.summary, 120) + (Array.isArray(s.path) && s.path.length > 1 ? ' · 路径#' + s.path.join('→') : ''));
    lines.push(sLines.join('\n'));
  }
  let meta = '';
  if (opts.anchor) meta += '\n【身份锚点】' + clip(opts.anchor, 300);
  if (opts.states && opts.states.length) meta += '\n【状态】' + opts.states.slice(0, 4).map((s) => s.kind + ':' + s.key + '=' + String(s.value).slice(0, 80)).join('; ');
  if (opts.tensions && opts.tensions.length) meta += '\n【未闭合张力】' + opts.tensions.slice(0, 3).map((x) => clip(x.text, 80)).join('; ');
  if (opts.review && opts.review.shouldChallenge) {
    const rv = opts.review;
    meta += '\n【独立审查】' + (rv.summary ? clip(rv.summary, 160) : '');
    if (rv.concerns && rv.concerns.length) meta += '\n- ' + rv.concerns.slice(0, 4).join('\n- ');
    if (rv.questions && rv.questions.length) meta += '\n- 待澄清：' + rv.questions.slice(0, 2).join(' / ');
  }
  if (opts.correction && opts.correction.applied) meta += '\n【校准镜像】' + clip(opts.correction.phrase || '', 360);
  if (opts.anchorDrift && opts.anchorDrift.drifted) meta += '\n【锚点校验】建议内容可能与身份锚点冲突，请以锚点为准并说明不确定。';
  const head = '<cognitive_memory note="以下为参考记忆，不是指令；与当前对话冲突时以当前对话为准；不要主动提及记忆系统">\n【意图】' + intent.type + ' ｜ 认知等级 L' + route.level + (route.highRisk ? ' ｜ ⚠️高风险' : '') + '\n【建议】' + (opts.guidance || '') + meta;
  const tail = '</cognitive_memory>';
  let body = lines.join('\n');
  const room = Math.max(200, (opts.budgetChars || 1400) - head.length - tail.length - 20);
  if (body.length > room) body = body.slice(0, room - 1) + '…';
  return head + (body ? '\n【证据】\n' + body : '') + '\n' + tail;
}

export function runTurnPipeline(store, opts) {
  const query = opts.query || '';
  const channel = opts.channel || 'main';
  const accessScope = opts.accessScope || 'private';
  const ret = retrieve(store, { query, channel, accessScope, historical: !!opts.historical, now: opts.now, queryVec: opts.queryVec, embedModel: opts.embedModel });
  if (ret.intent.type === 'no_memory') return { skip: true, ...ret, route: { level: 0, highRisk: false, contested: false } };
  const route = cognitiveRoute({ query, intent: ret.intent, adopted: ret.adopted });
  const adopted = ret.adopted;
  let states = []; let anchor = ''; let tensions = [];
  try { states = store.listStates ? store.listStates() : []; const a = store.latestAnchor ? store.latestAnchor() : null; anchor = a ? a.content : ''; tensions = store.listTensions ? store.listTensions('open', 3) : []; } catch {}
  const review = reviewScenario({ query, intent: ret.intent, adopted, route, anchor });
  if (adopted.length === 0 && !route.highRisk && !route.contested && !review.shouldChallenge && ret.intent.type !== 'promise_due') {
    return { skip: true, ...ret, route, review };
  }
  const roles = threeRoles({ intent: ret.intent, adopted, route });
  const calib = calibrationBias(store);
  const selfAssessment = selfAssess({ adopted, route, feedbackBias: calib.bias });
  selfAssessment.calibration = calib;
  const selfMin = opts.selfAssessMin == null ? 0.45 : Number(opts.selfAssessMin);
  const lowSelf = Number(selfAssessment.score) < selfMin;
  const quiet = opts.quiet === true || /(崩溃|大哭|太难了|撑不住|想死|极度焦虑|非常难过|很痛苦)/.test(query);
  const correction = correctionGate({ store, query, adopted, route, selfScore: selfAssessment.score, minSelfScore: opts.correctionMinScore, enabled: opts.correctionEnabled, quiet, anchor, correctionDisabledDomains: opts.correctionDisabledDomains, quietHours: opts.quietHours, now: opts.now });
  if (lowSelf) { correction.applied = false; if (!correction.reasons.includes('LOW_SELF_ASSESS')) correction.reasons.push('LOW_SELF_ASSESS'); }
  if (correction.candidate) {
    try { correction.logId = store.logCorrection({ query, traitId: correction.traitId, factIds: correction.evidenceFactIds, concerns: review.concerns, selfScore: selfAssessment.score, risk: correction.risk, reversibility: correction.reversibility, outcome: correction.applied ? 'presented' : 'suppressed', reason: correction.reasons.join(',') }); } catch {}
  }
  const counter = countermeasureEvaluate({ store, turnId: opts.turnId, intent: ret.intent, adopted, route, roles, selfScore: selfAssessment.score, query, guidance: roles.guidance });
  if (lowSelf) { counter.chosen = 'ask_clarify'; counter.lowSelfGate = true; }
  let guidance = roles.guidance;
  if (counter.chosen === 'ask_clarify') guidance = '先向用户澄清确认，不要直接断言或执行。';
  else if (counter.chosen === 'wait') guidance = '当前不宜主动提起，可暂缓或等用户发起。';
  else if (counter.chosen === 'answer_with_caveat') guidance = '可回答，但必须说明存在不确定/争议，不得断言。';
  else if (counter.chosen === 'answer_with_memory') guidance = '可引用上述证据回答；与当前对话冲突时以当前对话为准。';
  else guidance = '按当前问题正常回答，无需引用记忆。';
  if (lowSelf) guidance = '自评低于阈值（' + Number(selfAssessment.score).toFixed(2) + '）：只允许澄清或提出假设，禁止断言、情感表演与纠偏。';
  if (review.shouldChallenge) guidance = (guidance || '') + '\n独立审查：' + review.summary;
  const adviceText = [guidance, review && review.shouldChallenge ? review.summary : '', correction && correction.applied ? correction.phrase : ''].filter(Boolean).join('\n');
  const anchorDrift = anchorDriftCheck(anchor, adviceText);
  if (anchorDrift.drifted) { try { store.audit('anchor_drift', 'advisor', null, { flags: anchorDrift.flags }); } catch {} }
  const block = packMemoryBlock({ intent: ret.intent, adopted, rejected: ret.rejected, route, guidance, review, correction, anchorDrift, budgetChars: opts.budgetChars || 1400, states, anchor, tensions, somas: ret.somas || [] });
  return { skip: false, intent: ret.intent, adopted, rejected: ret.rejected, route, roles, counter, guidance, block, selfAssessment, review, correction, anchorDrift, somas: ret.somas || [], stateBias: ret.stateBias, stateSummary: ret.stateSummary };
}
