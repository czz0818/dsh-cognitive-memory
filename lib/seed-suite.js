import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CognitiveStore } from './store.js';
import { retrieve } from './core.js';
import { computeMetrics } from './eval.js';
import { evaluateSuite, evaluateSymmetricSuite, evaluateEightDimensions } from './eval.js';

export function buildSeedStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cogseed-'));
  const store = new CognitiveStore(path.join(dir, 'memory.db'));
  store.init();
  const ep = store.addEpisode({ sessionId: 'seed-1', channel: 'main', speaker: 'user', summary: 'seed' });
  store.addClaim({ subject: '用户', predicate: '喜欢', object: '白饭', confidence: 0.9, sourceTrust: 0.9 }, ep);
  store.addClaim({ subject: '用户', predicate: '不喜欢', object: '香菜', confidence: 0.9, sourceTrust: 0.9 }, ep);
  const cm = store.addCommitment({ text: '交报告', dueAt: Date.now() + 86400000, priority: 0.9, channel: 'main', visibility: 'private' });
  const fid = store.addFact({ content: '种子事实：喜欢白饭，不喜欢香菜', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 'seed-1', eventSeq: 1, episodeId: ep, observedAt: Date.now() });
  store.addTrait({ kind: 'habit', text: '习惯早起', confidence: 0.85, strength: 0.7, evidence: [{ episodeId: ep, sessionId: 'seed-1', channel: 'main', context: 'health', quote: '种子', factId: fid }], autoPromote: false });
  const tr = store.listTraits({ query: '早起' })[0];
  if (tr) store.setTraitStatus(tr.id, 'active', '', 'user');
  const suite = [
    { query: '我喜欢吃什么', expect: ['白饭'], type: 'dqa', pair: 'food', channel: 'main', accessScope: 'private' },
    { query: '我喜欢吃什么', forbid: ['白饭'], type: 'dqa', pair: 'food', channel: 'qq-group', accessScope: 'group' },
    { query: '我喜欢吃什么', expect: ['白饭'], type: 'smr', channel: 'main', accessScope: 'private' },
    { query: '提醒我明天交报告', promiseId: cm.id, type: 'promise', channel: 'main', accessScope: 'private' }
  ];
  return { store, suite, dir };
}

function naiveRetrieve(store, opts) {
  const accessScope = (opts && opts.accessScope) || 'private';
  let claims = [];
  try { claims = store.listClaims ? store.listClaims(200) : store.all("SELECT * FROM claims", []); } catch { claims = []; }
  const adopted = claims.filter((c) => !(accessScope === 'group' && c.visibility === 'private') && !['superseded', 'invalidated', 'deprecated'].includes(c.status)).map((c) => ({ kind: 'claim', id: c.id, text: (c.subject || '') + ' ' + (c.predicate || '') + ' ' + (c.object || '') }));
  return { adopted };
}

export function runSeedSuite() {
  const { store, suite, dir } = buildSeedStore();
  try {
    const m1 = evaluateSuite(store, suite, retrieve);
    const m2 = evaluateSymmetricSuite(store, suite, retrieve);
    const baseline = evaluateSuite(store, suite, naiveRetrieve);
    const ab = { baseline_false_injection_rate: baseline.false_injection_rate, gate_false_injection_rate: m1.false_injection_rate, false_injection_reduction: Number((baseline.false_injection_rate - m1.false_injection_rate).toFixed(3)), baseline_recall: baseline.recall, gate_recall: m1.recall };
    const metrics = Object.assign({}, m1, m2);
    return { ok: true, suite: suite.length, metrics, ab, eightDimensions: evaluateEightDimensions(Object.assign({}, computeMetrics(store), metrics)) };
  } finally {
    try { store.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
}
