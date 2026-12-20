import { extractClaims, norm, clip } from './text.js';

const PREF = new Set(['喜欢', '爱好', '兴趣', '口味']);
const TABOO = new Set(['不喜欢', '忌口', '讨厌']);
const HABIT = new Set(['习惯']);

export function isGroupChannel(ch) { return ch === 'qq-group' || ch === 'qq-unknown'; }
function looksLikeQuestion(t) { return /[?？]|什么|哪|谁|怎么|多少|几号|是不是|为什么|如何|吗|呢/.test(t); }

export function inferContext(text) {
  const t = norm(text);
  if (/(工作|项目|会议|老板|同事|客户|报价|合作|方案|需求|上线|发布)/.test(t)) return 'work';
  if (/(钱|预算|投资|购买|下单|价格|成本|工资|收入|贷款|理财|股票|基金)/.test(t)) return 'finance';
  if (/(健康|身体|睡|运动|跑步|健身|吃|喝|医院|体检|减肥|作息)/.test(t)) return 'health';
  if (/(情绪|难过|开心|焦虑|压力|关系|家人|父母|朋友|伴侣|沟通|吵架)/.test(t)) return 'relationship';
  if (/(学习|课程|书|考试|知识|研究|练习|技能)/.test(t)) return 'learning';
  return 'general';
}

export function extractTraitSignals(text) {
  const t = norm(text);
  if (!t || looksLikeQuestion(t)) return [];
  const out = [];
  const seen = new Set();
  const add = (kind, core) => {
    const c = norm(core).replace(/^[：:，,\s]+/, '').replace(/[。.!！?？]+$/, '');
    if (!c || c.length < 2 || c.length > 120) return;
    const pref = kind === 'preference' ? '喜欢' : kind === 'taboo' ? '不喜欢' : kind === 'habit' ? '习惯' : kind === 'decision_style' ? '倾向' : '';
    const label = pref + c;
    const k = kind + '|' + label;
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ kind, key: k, text: label, quote: clip(t, 160) });
  };
  for (const c of extractClaims(t)) {
    if (PREF.has(c.predicate)) add('preference', c.object);
    else if (TABOO.has(c.predicate)) add('taboo', c.object);
    else if (HABIT.has(c.predicate)) add('habit', c.object);
  }
  let m;
  if ((m = t.match(/(?:我|本人)(?:平时|一般|通常|总是|习惯|往往|做决定时|决策时|选择时)?(?:都|会|更)?先(.+?)(?:再|然后)(.+)/))) add('decision_style', '先' + m[1] + '再' + m[2]);
  if ((m = t.match(/(?:我|本人)(?:最|更)?(?:看重|重视|在意|优先考虑)(.+)/))) add('decision_style', '看重' + m[1]);
  if ((m = t.match(/(?:我|本人)(?:倾向于|偏向|更愿意|宁愿|宁可)(.+)/))) add('decision_style', '倾向' + m[1]);
  if ((m = t.match(/(?:我|本人)(?:做决定|决策|选择|判断)(?:时|的时候|通常|一般|总是|往往|更|会)?(.+)/))) add('decision_style', m[1]);
  if ((m = t.match(/(?:我|本人)(?:从不|绝不|坚决不|一定不)(.+)/))) add('decision_style', '从不' + m[1]);
  return out;
}

export function backfillClaimsFromFacts(store, limit) {
  let added = 0;
  try {
    const lim = Math.min(500, Math.max(1, Number(limit) || 50));
    const facts = store.all("SELECT id, content, episode_id, channel, visibility FROM facts WHERE status = 'active' AND source_type = 'user' AND episode_id IS NOT NULL ORDER BY id DESC LIMIT ?", [lim]);
    for (const f of facts) {
      const seen = store.get("SELECT id FROM claim_evidence WHERE episode_id = ? LIMIT 1", [f.episode_id]);
      if (seen) continue;
      const claims = extractClaims(String(f.content || ''), { channel: f.channel || 'main' });
      for (const c of claims) {
        const r = store.addClaim({ ...c, channel: f.channel || 'main', visibility: f.visibility || 'private' }, f.episode_id);
        if (r) added++;
      }
    }
  } catch {}
  return added;
}

export function distillTraits(store, opts) {
  const o = opts || {};
  const now = o.now || Date.now();
  const minEvidence = Number(o.minEvidence == null ? 2 : o.minEvidence);
  const minDecision = Number(o.minDecisionEvidence == null ? 3 : o.minDecisionEvidence);
  const minAction = Number(o.minActionEvidence == null ? 3 : o.minActionEvidence);
  const autoCount = Number(o.autoPromoteCount == null ? 3 : o.autoPromoteCount);
  const autoSessions = Number(o.autoPromoteSessions == null ? 2 : o.autoPromoteSessions);
  const maxEpisodes = Math.min(5000, Number(o.maxEpisodes || 2000));
  let episodes = [];
  try { episodes = store.all('SELECT e.id, e.session_id, e.channel, e.speaker, e.summary, e.ts, f.id AS fact_id FROM episodes e LEFT JOIN facts f ON f.episode_id = e.id ORDER BY e.id DESC LIMIT ?', [maxEpisodes]); } catch { episodes = []; }
  episodes.reverse();
  const groups = new Map();
  const push = (key, kind, text, ep, quote, context) => {
    let g = groups.get(key);
    if (!g) { g = { key, kind, text, items: [] }; groups.set(key, g); }
    g.items.push({ episodeId: ep.id, sessionId: ep.session_id || 'unknown', channel: ep.channel || 'main', context: context || 'general', quote: clip(quote || '', 160), ts: Number(ep.ts) || now, factId: ep.fact_id == null ? null : Number(ep.fact_id) });
  };
  for (const ep of episodes) {
    const sp = ep.speaker || 'user';
    const summary = String(ep.summary || '');
    const ctx = inferContext(summary);
    if (sp === 'user') {
      for (const s of extractTraitSignals(summary)) push(s.key, s.kind, s.text, ep, s.quote, ctx);
    } else if (sp === 'action') {
      const m = norm(summary).match(/^\[动作\]\s*([^\s]+)/);
      if (m && m[1]) {
        const name = m[1].slice(0, 40);
        const text = '常用动作：' + name;
        push('workflow|' + text, 'workflow', text, ep, summary, ctx);
      }
    }
  }
  const result = { scanned: episodes.length, created: 0, updated: 0, promoted: 0, contested: 0, hypotheses: 0, traits: [] };
  for (const g of groups.values()) {
    const evs = [];
    const seenEp = new Set();
    for (const it of g.items) { if (seenEp.has(it.episodeId)) continue; seenEp.add(it.episodeId); evs.push(it); }
    const minReq = g.kind === 'decision_style' ? minDecision : g.kind === 'workflow' ? minAction : minEvidence;
    const sessions = new Set(evs.map((e) => e.sessionId)).size;
    if (evs.length < minReq) {
      const h = store.addHypothesis({ key: g.key, kind: g.kind, text: g.text, confidence: Math.min(0.7, 0.35 + 0.08 * evs.length + (sessions >= 2 ? 0.1 : 0)), evidence: evs, now });
      if (h && h.created) result.hypotheses = (result.hypotheses || 0) + 1;
      continue;
    }
    const allGroup = evs.every((e) => isGroupChannel(e.channel));
    const visibility = allGroup ? 'group' : 'private';
    const confidence = Math.min(0.92, Number((0.5 + 0.06 * Math.min(evs.length, 6) + (sessions >= 2 ? 0.12 : 0)).toFixed(2)));
    const strength = g.kind === 'decision_style' ? 0.6 : g.kind === 'workflow' ? 0.55 : 0.7;
    const autoPromote = g.kind !== 'decision_style' && g.kind !== 'workflow' && evs.length >= autoCount && sessions >= autoSessions && confidence >= 0.8;
    const r = store.addTrait({ key: g.key, kind: g.kind, text: g.text, confidence, strength, visibility, evidence: evs, context: '', autoPromote, now });
    if (r) {
      if (r.created) result.created++;
      else if (r.updated) result.updated++;
      if (r.promoted) result.promoted++;
      if (r.contested) result.contested++;
      try { if (store.promoteHypothesis) store.promoteHypothesis(g.key); } catch {}
      result.traits.push({ id: r.id, key: g.key, kind: g.kind, text: g.text, status: r.status, confidence, evidenceCount: evs.length, sessions });
    }
  }
  return result;
}
