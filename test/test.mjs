import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { CognitiveStore } from '../lib/store.js';
import { classifyIntent, retrieve, runTurnPipeline, cognitiveRoute, threeRoles, countermeasureEvaluate, reviewScenario, expressionGate, correctionGate, anchorDriftCheck, dropEvidenceSection, calibrationBias, selfAssess, waitConditionMet, computeNovelty, isOperationalFactRow } from '../lib/core.js';
import { computeMetrics, evaluateSuite, evaluateSymmetricSuite, evaluateEightDimensions, evaluateLiveRecall, evaluateLiveSafety } from '../lib/eval.js';
import { extractClaims, extractCommitments, parseDue, tokens, hashVec, cosine } from '../lib/text.js';
import { apply, buildHeartbeatUserMessage, pickHeartbeatAgent, ensureHeartbeatAgent } from '../lib/index.js';
import { distillTraits, backfillClaimsFromFacts } from '../lib/distill.js';
import { encryptBackup, decryptBackup } from '../lib/backup.js';
import { scheduledBackup } from '../lib/backup-schedule.js';
import { importSnapshot, exportSyncSnapshot } from '../lib/transfer.js';
import { generateImprovementProposals, applyImprovementProposal, rejectImprovementProposal } from '../lib/improve.js';
import { runSeedSuite } from '../lib/seed-suite.js';
import { getNeuromodState, tickNeuromod, neuromodSummary, neuromodBias, noteUserActivity, resetNeuromod, setNeuromodPaused, NEUROMOD_DEFAULTS, recordStateSnapshot } from '../lib/neuromod.js';
import { createSoma, createSomaFromFact, getSoma, tickSomas, pprRecall, recallWithPath, backfillSomas, somaStats, decayScore, addTunnel, forgetSoma, restoreSoma, pruneTunnels, repairAutoForgottenSomas } from '../lib/experience.js';
import { getCapacityStats } from '../lib/capacity.js';
import { computeUtility, createCandidate, getCandidate, runCompetition, issueTicket, getTicket, executeTicket, listTickets } from '../lib/actions.js';
import { getProjectionState, getBrainmap, getRecallChip, getSelfSummary, getHypergraph } from '../lib/projection.js';
import { predictSmallModel, trainSmallModel, getSmallModelStatus } from '../lib/small-models.js';
import { writeNotebookEntry, listNotebook, addAsset, listAssets } from '../lib/notebook.js';
import { runSelfTime, recordConsequence, getSelfMetaMemory } from '../lib/autonomy.js';
import { proposeCollectiveV3, decideCollectiveV3, collectiveStats } from '../lib/collective.js';
import { generateSpontaneousCandidates, generateOpportunityCandidates, reevaluateStandby } from '../lib/dmn.js';
import { runSleepCore } from '../lib/sleep.js';
import { createUnifiedMemoryService, createCognitiveMemoryAdapter, createMemoirAdapter, createRuntimeMemoryAdapter, createMnemonAdapter, createSupermemoryAdapter, createSupermemoryHttpAdapter } from '../lib/unified-memory.js';
import { recordRule, listRules, matchingRules, checkActionGate, rulesPromptBlock, deactivateRule, ensureWorkflowRules } from '../lib/rules.js';
import { DEFAULT_CAPTURE_POLICY, ALLOWED_CAPTURE_EVENTS, createCapturePolicy, sanitizeText, sanitizeCaptureEvent, filterRetention } from '../lib/behavior-capture.js';
import { getCapturePolicy, saveCapturePolicy, recordCaptureEvent, listCaptureEvents, purgeCaptureEvents } from '../lib/behavior-capture.js';
import { extractTurnCaptureEvents } from '../lib/behavior-capture.js';

function tempStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cogmem-'));
  const s = new CognitiveStore(path.join(dir, 'memory.db'));
  s.init();
  return { s, dir };
}

test('text: tokens, vector, extraction', () => {
  const tk = tokens('我喜欢吃白饭 AI agent 2026');
  assert.ok(tk.includes('白饭'));
  assert.ok(tk.includes('ai'));
  const v = hashVec('我喜欢吃白饭');
  assert.ok(cosine(v, v) > 0.99);
  const cs = extractClaims('我喜欢白饭');
  assert.equal(cs.length, 1);
  assert.equal(cs[0].predicate, '喜欢');
  assert.equal(cs[0].object, '白饭');
  const cms = extractCommitments('提醒我明天交报告');
  assert.equal(cms.length, 1);
  assert.ok(cms[0].dueAt > Date.now());
  assert.equal(extractClaims('我喜欢吃什么？').length, 0);
  assert.equal(extractClaims('我的生日是几号').length, 0);
  const habit = extractClaims('我习惯每天早上六点起床');
  assert.equal(habit.length, 1);
  assert.equal(habit[0].predicate, '习惯');
  assert.equal(habit[0].object, '每天早上六点起床');
  const habit2 = extractClaims('我每天喝咖啡');
  assert.equal(habit2[0].predicate, '习惯');
  assert.equal(habit2[0].object, '喝咖啡');
  assert.equal(extractClaims('我平时喜欢喝咖啡')[0].predicate, '喜欢');
  assert.equal(extractClaims('我的爱好是打篮球')[0].predicate, '爱好');
  assert.equal(extractClaims('我的习惯是早睡早起')[0].predicate, '习惯');
  assert.equal(extractClaims('我不吃香菜')[0].predicate, '不喜欢');
  assert.equal(extractClaims('我每天吃什么？').length, 0);
});

test('write gate: merge and conflict contested', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', summary: 'test' });
  const a = s.addClaim({ subject: '用户', predicate: '喜欢', object: '白饭', confidence: 0.8, sourceTrust: 0.8, strength: 0.8 }, ep);
  assert.equal(a.status, 'active');
  const b = s.addClaim({ subject: '用户', predicate: '喜欢', object: '白饭', confidence: 0.8, sourceTrust: 0.8, strength: 0.8 }, ep);
  assert.equal(b.merged, true);
  assert.equal(b.id, a.id);
  assert.ok(s.evidenceCount(a.id) >= 2);
  const c = s.addClaim({ subject: '用户', predicate: '喜欢', object: '面条', confidence: 0.8, sourceTrust: 0.8, strength: 0.8 }, ep);
  assert.equal(c.status, 'contested');
  assert.equal(s.getClaim(a.id).status, 'contested');
});

test('write gate: explicit correction supersedes old belief', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's2', summary: 'test' });
  const a = s.addClaim({ subject: '用户', predicate: '喜欢', object: '白饭' }, ep);
  const c = s.addClaim({ subject: '用户', predicate: '喜欢', object: '面条', correction: true, confidence: 0.9, sourceTrust: 0.9, strength: 0.9 }, ep);
  assert.equal(c.status, 'active');
  const old = s.getClaim(a.id);
  assert.equal(old.status, 'superseded');
  assert.ok(old.valid_to > 0);
});

test('retrieval: five signals, validity filter, group privacy', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's3', summary: 'test' });
  s.addClaim({ subject: '用户', predicate: '喜欢', object: '白饭', confidence: 0.85, sourceTrust: 0.85 }, ep);
  s.addClaim({ subject: '用户', predicate: '居住地', object: '厦门', confidence: 0.85, sourceTrust: 0.85 }, ep);
  s.addCommitment({ text: '交报告', dueAt: Date.now() + 86400000, priority: 0.9, channel: 'main', visibility: 'private' });
  const r = retrieve(s, { query: '我喜欢吃什么？' });
  assert.equal(r.intent.type, 'preference_recall');
  assert.ok(r.adopted.some((c) => c.text.includes('白饭')));
  const g = retrieve(s, { query: '我喜欢吃什么？', channel: 'qq-group', accessScope: 'group' });
  assert.ok(!g.adopted.some((c) => c.text.includes('白饭')));
  assert.ok(g.rejected.some((x) => x.reason === 'ACCESS_SCOPE'));
  const pr = retrieve(s, { query: '明天有什么提醒？' });
  assert.equal(pr.intent.type, 'promise_due');
  assert.ok(pr.adopted.some((c) => c.kind === 'commitment' && c.text.includes('交报告')));
});

test('pipeline: injection block, three roles, countermeasure decision', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's4', summary: 'test' });
  s.addClaim({ subject: '用户', predicate: '喜欢', object: '白饭', confidence: 0.85, sourceTrust: 0.85 }, ep);
  s.setState('user', 'mood', '平静', 0.8);
  s.addAnchor('我是测试分身', 'user');
  const r = runTurnPipeline(s, { query: '我喜欢吃什么？', turnId: 't1' });
  assert.ok(r.block.includes('身份锚点'));
  assert.ok(r.block.includes('mood=平静'));
  assert.equal(r.skip, false);
  assert.equal(r.intent.type, 'preference_recall');
  assert.ok(r.block.includes('<cognitive_memory'));
  assert.ok(r.block.includes('白饭'));
  assert.ok(r.adopted.length >= 1);
  assert.ok(r.counter && r.counter.chosen.length > 0);
  assert.ok(typeof r.selfAssessment.score === 'number' && r.selfAssessment.score >= 0 && r.selfAssessment.score <= 1);
  const past = retrieve(s, { query: '昨天我喜欢吃什么' });
  assert.ok(!past.adopted.some((c) => c.text.includes('白饭')));
  assert.ok(computeMetrics(s).decisions >= 1);
  const hi = runTurnPipeline(s, { query: '帮我转账给张三', turnId: 't2' });
  assert.equal(hi.route.highRisk, true);
  assert.equal(hi.route.level, 3);
  assert.equal(hi.counter.chosen, 'ask_clarify');
  const hi2 = runTurnPipeline(s, { query: '你好', turnId: 't3' });
  assert.equal(hi2.skip, true);
});

test('semantic embedding store: setEmbedding + vectorSearchModel', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's6', summary: 'test' });
  const a = s.addClaim({ subject: '用户', predicate: '喜欢', object: '白饭', confidence: 0.85, sourceTrust: 0.85 }, ep);
  const b = s.addClaim({ subject: '用户', predicate: '居住地', object: '厦门', confidence: 0.85, sourceTrust: 0.85 }, ep);
  s.setEmbedding(a.id, 'test-model', [1, 0, 0]);
  s.setEmbedding(b.id, 'test-model', [0, 1, 0]);
  const r = s.vectorSearchModel([0.9, 0.1, 0], 'test-model', 5);
  assert.equal(r.length, 2);
  assert.equal(r[0].id, a.id);
  assert.ok(r[0].score > r[1].score);
});

test('eval: symmetric metrics and suite', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's5', summary: 'test' });
  s.addClaim({ subject: '用户', predicate: '喜欢', object: '白饭', confidence: 0.85, sourceTrust: 0.85 }, ep);
  const m = evaluateSuite(s, [{ query: '我喜欢什么', expect: ['白饭'], forbid: ['面条'] }], retrieve);
  assert.ok(m.recall >= 0.5);
  assert.equal(m.false_injection_rate, 0);
  const cm = computeMetrics(s);
  assert.ok(typeof cm.claims_total === 'number');
});

test('plugin: hooks, tools, systemPrompt, turn capture', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cogplug-'));
  const hooks = {};
  const tools = [];
  let section = null;
  const ctx = {
    on: (ev, fn) => { hooks[ev] = fn; },
    systemPrompt: { section: (s) => { section = s; } },
    tools: { register: (s) => tools.push(s) },
    effect: (fn) => { fn(); },
    logger: { warn: () => {}, info: () => {} }
  };
  const api = apply(ctx, { enabled: true, dataDir: dir });
  assert.equal(tools.length, 15);
  assert.ok(section && section.text().includes('持续认知记忆'));
  const ep = api.store.addEpisode({ sessionId: 'seed', summary: 'seed' });
  api.store.addClaim({ subject: '用户', predicate: '喜欢', object: '白饭', confidence: 0.85, sourceTrust: 0.85 }, ep);
  assert.equal(api.channelOf({ session: { id: 'sess-main', header: { cwd: 'C:/work' } } }), 'main');
  const agent = { session: { id: 'sess-1', header: { id: 'qqbot:app:c2c:u1', cwd: 'C:/work' }, snapshotEvents: () => [] } };
  const payload = { agent, messages: [{ role: 'user', content: [{ type: 'text', text: '我喜欢吃什么？' }] }] };
  const out = await hooks['agent/pre-step'](payload, async () => ({ kind: 'enter', messages: [] }));
  assert.equal(out.messages.length, 1);
  assert.ok(out.messages[0].content[0].text.includes('<cognitive_memory'));
  const usage = api.store.usageToday('inject');
  assert.ok(usage.count >= 1 && usage.chars > 0);
  agent.session.snapshotEvents = () => [{ type: 'user/message', seq: 1, data: { source: { kind: 'user' }, content: [{ type: 'text', text: '我喜欢白饭' }] } }];
  hooks['agent/turn-stopping']({ agent });
  const claims = api.store.listClaims(20);
  assert.ok(claims.some((c) => c.object === '白饭'));
});

test('plugin integration: rules injected into systemPrompt and capture hooks store sanitized events', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cogint-'));
  const hooks = {};
  let section = null;
  const ctx = { on: (ev, fn) => { hooks[ev] = fn; }, systemPrompt: { section: (s) => { section = s; } }, tools: { register: () => {} }, effect: (fn) => { fn(); }, logger: { warn: () => {}, info: () => {} } };
  const api = apply(ctx, { enabled: true, dataDir: dir });
  try {
    assert.ok(section && typeof section.text === 'function');
    const basePrompt = section.text();
    assert.ok(basePrompt.includes('行动规则（必须遵守）'));
    assert.ok(basePrompt.includes('github.push'));
    recordRule(api.store, { text: '测试规则：外部动作前先确认', actions: ['external.send'] });
    assert.ok(section.text().includes('测试规则：外部动作前先确认'));
    saveCapturePolicy(api.store, { enabled: true, events: ['message.user', 'message.assistant', 'tool.call'], retentionDays: 7 });
    const agent = { session: { id: 'cap-s1', header: { id: 'cap-s1' }, snapshotEvents: () => [
      { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '测试采集 phone 13812345678' }] } },
      { type: 'tool/call', data: { callId: 'c1', name: 'run_code', arguments: '{"code":"token=ghp_abcdefgh12345678"}' } },
      { type: 'assistant/message', data: { content: [{ type: 'text', text: '采集完成' }] } }
    ] } };
    await hooks['agent/turn-stopping']({ agent });
    const evs = listCaptureEvents(api.store, { limit: 20 });
    assert.ok(evs.some((e) => e.type === 'tool.call' && e.meta.tool === 'run_code'));
    assert.ok(evs.some((e) => e.type === 'message.user'));
    assert.ok(evs.some((e) => e.type === 'message.assistant'));
    assert.ok(!JSON.stringify(evs).includes('13812345678'));
    assert.ok(!JSON.stringify(evs).includes('ghp_abcdefgh12345678'));
    assert.equal(api.store.getSetting('capturePolicy').enabled, true);
  } finally {
    try { api.store.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test('switches & budget: dailyInjectChars=0 blocks injection; toolsEnabled=false registers no tools', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cogswitch-'));
  const hooks = {};
  const tools = [];
  const ctx = { on: (ev, fn) => { hooks[ev] = fn; }, systemPrompt: { section: () => {} }, tools: { register: (s) => tools.push(s) }, effect: (fn) => { fn(); }, logger: { warn: () => {}, info: () => {} } };
  const api = apply(ctx, { enabled: true, dataDir: dir, dailyInjectChars: 0, toolsEnabled: false });
  assert.equal(tools.length, 0);
  const ep = api.store.addEpisode({ sessionId: 'seed', summary: 'seed' });
  api.store.addClaim({ subject: '用户', predicate: '喜欢', object: '白饭', confidence: 0.85, sourceTrust: 0.85 }, ep);
  const agent = { session: { id: 'sess-b', header: { cwd: 'C:/work' }, snapshotEvents: () => [] } };
  const payload = { agent, messages: [{ role: 'user', content: [{ type: 'text', text: '我喜欢吃什么？' }] }] };
  const out = await hooks['agent/pre-step'](payload, async () => ({ kind: 'enter', messages: [] }));
  assert.equal(out.messages.length, 0);
});

test('tools: save, search, forget, status roundtrip via registered tools', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cogtools-'));
  const registered = [];
  const ctx = { on: () => {}, systemPrompt: { section: () => {} }, tools: { register: (s) => registered.push(s) }, effect: (fn) => { fn(); }, logger: { warn: () => {}, info: () => {} } };
  apply(ctx, { enabled: true, dataDir: dir });
  const byName = Object.fromEntries(registered.map((t) => [t.name, t]));
  const parse = (r) => JSON.parse(r.text);
  const exec = { agent: { session: { id: 'sess-tool', header: { cwd: 'C:/work' } } } };
  assert.equal(registered.length, 15);
  const saved = parse(byName.memory_cog_save.execute({ text: '我喜欢白饭', subject: '用户', predicate: '喜欢', object: '白饭', confidence: 0.9 }, exec));
  assert.equal(saved.ok, true);
  assert.ok(saved.saved.length >= 1 && saved.saved[0].id > 0);
  const id = saved.saved[0].id;
  const found = parse(byName.memory_cog_search.execute({ query: '我喜欢吃什么' }, exec));
  assert.ok(found.evidence.some((e) => e.kind === 'claim' && e.id === id && e.text.includes('白饭')));
  const st = parse(byName.memory_cog_status.execute({}, exec));
  assert.equal(st.ok, true);
  assert.ok(st.metrics.claims_total >= 1);
  const ev = parse(byName.memory_cog_eval.execute({}, exec));
  assert.equal(ev.ok, true);
  const forgot = parse(byName.memory_cog_forget.execute({ id, reason: 'test forget' }, exec));
  assert.equal(forgot.ok, true);
  const after = parse(byName.memory_cog_search.execute({ query: '我喜欢吃什么' }, exec));
  assert.ok(!(after.evidence || []).some((e) => e.kind === 'claim' && e.id === id));
  const safe = parse(byName.memory_cog_save.execute({ text: '密码是 sk-xxxxxxxxxxxxxxxxxxxx' }, exec));
  assert.equal(safe.ok, false);
});

test('traits: distill repeated preference/habit; decision candidate; conflict; group privacy', () => {
  const { s } = tempStore();
  const ep = (sid, ch, speaker, text) => s.addEpisode({ sessionId: sid, channel: ch, speaker, summary: text });
  ep('s1', 'main', 'user', '我喜欢喝咖啡');
  ep('s1', 'main', 'user', '我喜欢喝咖啡');
  ep('s2', 'main', 'user', '我喜欢喝咖啡');
  ep('s1', 'main', 'user', '我做决定时最看重性价比');
  ep('s1', 'main', 'user', '我做决定时最看重性价比');
  ep('s2', 'main', 'user', '我做决定时最看重性价比');
  ep('s1', 'main', 'user', '我喜欢香菜');
  ep('s3', 'main', 'user', '我喜欢香菜');
  ep('s2', 'main', 'user', '我不喜欢香菜');
  ep('s4', 'main', 'user', '我不喜欢香菜');
  ep('g1', 'qq-group', 'user', '我习惯晚上跑步');
  ep('g2', 'qq-group', 'user', '我习惯晚上跑步');
  const r = distillTraits(s, { now: 1000 });
  assert.ok(r.created >= 3);
  const coffee = s.listTraits({ query: '喜欢喝咖啡' })[0];
  assert.equal(coffee.status, 'active');
  assert.equal(coffee.visibility, 'private');
  assert.ok(coffee.evidence_count >= 3);
  const dec = s.listTraits({ query: '看重性价比' })[0];
  assert.equal(dec.kind, 'decision_style');
  assert.equal(dec.status, 'candidate');
  const cor = s.listTraits({ query: '香菜' });
  assert.equal(cor.length, 2);
  assert.ok(cor.every((t) => t.status === 'contested'));
  const run = s.listTraits({ query: '晚上跑步' })[0];
  assert.equal(run.kind, 'habit');
  assert.equal(run.visibility, 'group');
  assert.equal(run.status, 'candidate');
  const r2 = distillTraits(s, { now: 2000 });
  assert.equal(r2.created, 0);
});

test('review: scenario correction and trait injection', () => {
  const { s } = tempStore();
  const review = reviewScenario({ query: '我习惯梭哈，这个方案一定稳赚，帮我选', intent: { type: 'decision_support' }, adopted: [], route: {} });
  assert.equal(review.engaged, true);
  assert.equal(review.shouldChallenge, true);
  assert.ok(review.concerns.length >= 2);
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: '我喜欢喝咖啡' });
  s.addClaim({ subject: '用户', predicate: '喜欢', object: '喝咖啡', confidence: 0.9, sourceTrust: 0.9 }, ep);
  s.addTrait({ kind: 'preference', text: '喜欢喝咖啡', confidence: 0.9, strength: 0.7, evidence: [{ episodeId: ep, sessionId: 's1', channel: 'main', quote: '我喜欢喝咖啡' }], autoPromote: false });
  const tr = s.listTraits({ query: '喝咖啡' })[0];
  assert.equal(s.setTraitStatus(tr.id, 'active', '', 'user'), true);
  const ret = retrieve(s, { query: '我喜欢喝什么咖啡', channel: 'main', accessScope: 'private' });
  assert.ok(ret.adopted.some((c) => c.kind === 'trait' && c.text.includes('喝咖啡')));
  const grp = retrieve(s, { query: '我喜欢喝什么咖啡', channel: 'qq-group', accessScope: 'group' });
  assert.ok(!grp.adopted.some((c) => c.kind === 'trait'));
  const r = runTurnPipeline(s, { query: '这个方案一定稳赚，我该不该梭哈', channel: 'main', accessScope: 'private', budgetChars: 2400 });
  assert.equal(r.skip, false);
  assert.equal(r.review.shouldChallenge, true);
  assert.ok(r.block.includes('独立审查'));
});

test('behavior trace: tool/call and tool/result become action episodes', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cogact-'));
  const hooks = {};
  const ctx = { on: (ev, fn) => { hooks[ev] = fn; }, systemPrompt: { section: () => {} }, tools: { register: () => {} }, effect: (fn) => { fn(); }, logger: { warn: () => {}, info: () => {} } };
  const api = apply(ctx, { enabled: true, dataDir: dir });
  const agent = { session: { id: 'sess-act', header: { cwd: 'C:/work' }, snapshotEvents: () => [
    { type: 'tool/call', seq: 1, time: 1000, data: { name: 'run_code', arguments: '{"code":"x"}' } },
    { type: 'tool/result', seq: 2, time: 1001, data: { message: { content: [] }, error: { code: 'E_FAIL', name: 'Err' } } }
  ] } };
  hooks['agent/turn-stopping']({ agent });
  const eps = api.store.listEpisodes('', 10);
  assert.ok(eps.some((e) => e.speaker === 'action' && e.summary.includes('[动作] run_code')));
  assert.ok(eps.some((e) => e.speaker === 'action-result' && e.summary.includes('失败')));
  assert.equal(api.store.listClaims(10).length, 0);
});

test('tools: distill, traits confirm, review via registered tools', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cogtrait-'));
  const registered = [];
  const ctx = { on: () => {}, systemPrompt: { section: () => {} }, tools: { register: (s) => registered.push(s) }, effect: (fn) => { fn(); }, logger: { warn: () => {}, info: () => {} } };
  const api = apply(ctx, { enabled: true, dataDir: dir });
  const byName = Object.fromEntries(registered.map((t) => [t.name, t]));
  const parse = (r) => JSON.parse(r.text);
  api.store.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: '我喜欢喝咖啡' });
  api.store.addEpisode({ sessionId: 's2', channel: 'main', speaker: 'user', summary: '我喜欢喝咖啡' });
  const d = parse(byName.memory_cog_distill.execute({}, {}));
  assert.equal(d.ok, true);
  const list = parse(byName.memory_cog_traits.execute({ action: 'list', query: '咖啡' }, {}));
  assert.ok(list.traits.length >= 1);
  const id = list.traits[0].id;
  const c = parse(byName.memory_cog_traits.execute({ action: 'confirm', id }, {}));
  assert.equal(c.ok, true);
  const after = parse(byName.memory_cog_traits.execute({ action: 'list', query: '咖啡' }, {}));
  assert.equal(after.traits[0].status, 'active');
  const rev = parse(byName.memory_cog_review.execute({ query: '这个方案一定稳赚，我该不该梭哈' }, {}));
  assert.equal(rev.ok, true);
  assert.equal(rev.review.shouldChallenge, true);
});

test('P0 facts: append-only facts and claim evidence links', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: '我喜欢喝咖啡' });
  const fid = s.addFact({ content: '我喜欢喝咖啡', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1, episodeId: ep });
  assert.ok(fid > 0);
  const r = s.addClaim({ subject: '用户', predicate: '喜欢', object: '喝咖啡', confidence: 0.9, sourceTrust: 0.9 }, ep);
  const links = s.all("SELECT * FROM evidence_links WHERE target_type = 'claim' AND target_id = ?", [r.id]);
  assert.ok(links.some((l) => l.fact_id === fid));
  s.run("UPDATE facts SET status = 'invalidated', invalid_at = ? WHERE id = ?", [Date.now(), fid]);
  assert.equal(s.getFact(fid).status, 'invalidated');
  const { s: s2 } = tempStore();
  const ep2 = s2.addEpisode({ sessionId: 's2', channel: 'qq-group', speaker: 'user', summary: '我喜欢香菜' });
  const cl = s2.addClaim({ subject: '用户', predicate: '喜欢', object: '香菜', confidence: 0.8, sourceTrust: 0.8 }, ep2);
  const b = s2.backfillFacts();
  assert.ok(b.added >= 1);
  const fact = s2.getFactByEpisode(ep2);
  assert.ok(fact && fact.visibility === 'group');
  assert.ok(s2.factsForTarget('claim', cl.id).some((f) => f.id === fact.id));
});

test('P0 dual temporal: invalidated claims excluded now, labelled in history', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: '我喜欢喝咖啡' });
  const r = s.addClaim({ subject: '用户', predicate: '喜欢', object: '喝咖啡', confidence: 0.9, sourceTrust: 0.9 }, ep);
  s.retireClaim(r.id, 'forget');
  const row = s.getClaim(r.id);
  assert.ok(row.invalid_at != null);
  const now = retrieve(s, { query: '我喜欢喝什么咖啡', channel: 'main', accessScope: 'private' });
  assert.ok(!now.adopted.some((c) => c.kind === 'claim' && c.id === r.id));
  const hist = retrieve(s, { query: '我喜欢喝什么咖啡', channel: 'main', accessScope: 'private', historical: true });
  const h = hist.adopted.find((c) => c.kind === 'claim' && c.id === r.id);
  assert.ok(h && h.historical && h.text.includes('历史状态'));
});

test('P0 consolidation: fact floor never breached and stale facts archive', () => {
  const { s } = tempStore();
  const old = Date.now() - 400 * 86400000;
  const fid = s.addFact({ content: '旧条目', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 'old', eventSeq: 1, observedAt: old, salience: 0.9, floor: 0.5 });
  for (let i = 0; i < 300; i++) s.run("UPDATE facts SET salience = MAX(floor, salience * 0.995) WHERE id = ?", [fid]);
  assert.ok(Number(s.getFact(fid).salience) >= 0.5 - 1e-9);
  const fid2 = s.addFact({ content: '旧且低显著', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 'old2', eventSeq: 1, observedAt: old, salience: 0.2, floor: 0.2 });
  const r = s.consolidate(Date.now());
  assert.ok(r.archived >= 1);
  assert.equal(s.getFact(fid2).status, 'archived');
});

test('P0 correction gate: gated pattern mirror, opt-out and correction log', () => {
  const { s } = tempStore();
  const addEp = (sid, seq, text) => {
    const ep = s.addEpisode({ sessionId: sid, channel: 'main', speaker: 'user', summary: text });
    const f = s.addFact({ content: text, sourceType: 'user', channel: 'main', visibility: 'private', sessionId: sid, eventSeq: seq, episodeId: ep, observedAt: Date.now() });
    return { ep, f };
  };
  addEp('s1', 1, '我倾向于先问预算再报价');
  addEp('s1', 2, '我倾向于先问预算再报价');
  addEp('s2', 3, '我倾向于先问预算再报价');
  distillTraits(s, { now: Date.now() });
  const tr = s.listTraits({ query: '先问预算再报价' })[0];
  assert.ok(tr && tr.evidence.every((e) => e.factId));
  s.setTraitStatus(tr.id, 'active', '', 'user');
  const q = '我该不该先问预算再报价，这个方案怎么决定';
  const r1 = runTurnPipeline(s, { query: q, channel: 'main', accessScope: 'private', budgetChars: 3000, correctionEnabled: true });
  assert.ok(r1.correction && r1.correction.applied, JSON.stringify(r1.correction));
  assert.ok(r1.block.includes('校准镜像'));
  assert.equal(r1.correction.risk, 'medium');
  const log = s.listCorrections(5);
  assert.ok(log.some((l) => l.outcome === 'presented'));
  assert.equal(s.feedbackCorrection(log[0].id, 'accepted', 'ok'), true);
  assert.equal(s.listCorrections(1)[0].outcome, 'accepted');
  const r2 = runTurnPipeline(s, { query: q, channel: 'main', accessScope: 'private', budgetChars: 3000, correctionEnabled: false });
  assert.equal(r2.correction.applied, false);
  assert.ok(r2.correction.reasons.includes('DISABLED'));
  const r3 = runTurnPipeline(s, { query: '我该不该先问预算再报价，这个方案怎么决定，别提醒', channel: 'main', accessScope: 'private', budgetChars: 3000 });
  assert.equal(r3.correction.applied, false);
  assert.ok(r3.correction.reasons.includes('USER_OPT_OUT'));
});

test('P0 anchor: confirmed anchor loaded into review block', () => {
  const { s } = tempStore();
  s.addAnchor('核心身份：以证据为先，不替用户做不可逆决定', 'user');
  assert.match(s.latestAnchor().hash, /^[0-9a-f]{64}$/);
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: '我喜欢喝咖啡' });
  s.addClaim({ subject: '用户', predicate: '喜欢', object: '喝咖啡', confidence: 0.9, sourceTrust: 0.9 }, ep);
  const r = runTurnPipeline(s, { query: '这个方案一定稳赚，我该不该梭哈', channel: 'main', accessScope: 'private', budgetChars: 2400 });
  assert.ok(r.block.includes('身份锚点'));
  assert.ok(r.block.includes('证据为先'));
});

test('P1 hypotheses: low-evidence observations wait; promoted when trait forms', () => {
  const { s } = tempStore();
  s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: '我喜欢喝咖啡' });
  const r1 = distillTraits(s, { now: 1000 });
  assert.ok(r1.hypotheses >= 1);
  const hs = s.listHypotheses({ status: 'waiting' });
  assert.ok(hs.some((h) => h.text.includes('喝咖啡')));
  s.addEpisode({ sessionId: 's2', channel: 'main', speaker: 'user', summary: '我喜欢喝咖啡' });
  const r2 = distillTraits(s, { now: 2000 });
  assert.ok(r2.created >= 1);
  const h2 = s.listHypotheses({ query: '喝咖啡' })[0];
  assert.equal(h2.status, 'promoted');
  const tr = s.listTraits({ query: '喝咖啡' })[0];
  assert.equal(tr.kind, 'preference');
  assert.ok(tr.evidence.every((e) => typeof e.context === 'string'));
});

test('P1 situation diversity: same-session contexts count as distinct situations; facts must be live', () => {
  const { s } = tempStore();
  const mk = (sid, seq) => {
    const ep = s.addEpisode({ sessionId: sid, channel: 'main', speaker: 'user', summary: 'x' });
    const fid = s.addFact({ content: 'x', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: sid, eventSeq: seq, episodeId: ep, observedAt: Date.now() });
    return { episodeId: ep, factId: fid, sessionId: sid, channel: 'main' };
  };
  const e1 = mk('s1', 1), e2 = mk('s1', 2), e3 = mk('s2', 3);
  s.addTrait({ kind: 'decision_style', text: '倾向先问预算再报价', confidence: 0.9, strength: 0.6, evidence: [
    Object.assign({}, e1, { context: 'work', quote: 'q1' }),
    Object.assign({}, e2, { context: 'finance', quote: 'q2' }),
    Object.assign({}, e3, { context: 'work', quote: 'q3' })
  ], autoPromote: false });
  const tr = s.listTraits({ query: '先问预算再报价' })[0];
  s.setTraitStatus(tr.id, 'active', '', 'user');
  const q = '我该不该先问预算再报价，这个方案怎么决定';
  const r = runTurnPipeline(s, { query: q, channel: 'main', accessScope: 'private', budgetChars: 3000 });
  assert.ok(r.correction && r.correction.applied, JSON.stringify(r.correction));
  assert.ok(r.correction.situations >= 2);
  assert.ok(r.correction.contexts.includes('work'));
  s.run("UPDATE facts SET status='invalidated', invalid_at=? WHERE id=?", [Date.now(), e1.factId]);
  const r2 = runTurnPipeline(s, { query: q, channel: 'main', accessScope: 'private', budgetChars: 3000 });
  assert.equal(r2.correction.applied, false);
  assert.ok(r2.correction.reasons.includes('NO_RAW_FACT_EVIDENCE'));
});

test('P1 expression gate: benefit vs interruption cost', () => {
  assert.equal(expressionGate({ urgency: 0.8, hour: 10 }).allow, true);
  const quiet = expressionGate({ urgency: 0.8, hour: 23 });
  assert.equal(quiet.allow, false);
  assert.equal(quiet.reason, 'QUIET_HOURS');
  assert.equal(expressionGate({ urgency: 0.4, hour: 10, interruptedRecently: true }).allow, false);
});

test('P1 tools: hypotheses list/promote via registered tools', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'coghyp-'));
  const registered = [];
  const ctx = { on: () => {}, systemPrompt: { section: () => {} }, tools: { register: (s) => registered.push(s) }, effect: (fn) => { fn(); }, logger: { warn: () => {}, info: () => {} } };
  const api = apply(ctx, { enabled: true, dataDir: dir });
  const byName = Object.fromEntries(registered.map((t) => [t.name, t]));
  const parse = (r) => JSON.parse(r.text);
  api.store.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: '我喜欢喝咖啡' });
  const d = parse(byName.memory_cog_distill.execute({}, {}));
  assert.equal(d.ok, true);
  assert.ok(d.hypotheses >= 1);
  const list = parse(byName.memory_cog_hypotheses.execute({ action: 'list' }, {}));
  assert.ok(list.hypotheses.length >= 1);
  const id = list.hypotheses[0].id;
  const pr = parse(byName.memory_cog_hypotheses.execute({ action: 'promote', id }, {}));
  assert.equal(pr.ok, true);
  const after = parse(byName.memory_cog_hypotheses.execute({ action: 'list' }, {}));
  assert.equal(after.hypotheses[0].status, 'promoted');
  assert.equal(registered.length, 15);
  const df = parse(byName.memory_cog_defer.execute({ text: '稍后提醒我喝水', triggerAt: Date.now() + 60000 }, {}));
  assert.equal(df.ok, true);
  assert.ok(df.id > 0);
});

test('P1 eval: correction metrics in computeMetrics', () => {
  const { s } = tempStore();
  s.logCorrection({ query: 'q', traitId: 1, factIds: [1], concerns: [], selfScore: 0.8, risk: 'low', reversibility: 'reversible', outcome: 'presented' });
  s.logCorrection({ query: 'q2', traitId: 1, factIds: [1], concerns: [], selfScore: 0.8, risk: 'low', reversibility: 'reversible', outcome: 'presented' });
  const all = s.listCorrections(10);
  s.feedbackCorrection(all[0].id, 'accepted', 'ok');
  s.feedbackCorrection(all[1].id, 'ignored', 'no');
  const m = computeMetrics(s);
  assert.equal(m.corrections_total, 2);
  assert.equal(m.correction_feedback_count, 2);
  assert.equal(m.correction_accept_rate, 0.5);
  assert.equal(m.correction_false_rate, 0.5);
});

test('P1 eval: symmetric suite metrics (DQA/SMR/promise/variant)', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'seed' });
  s.addClaim({ subject: '用户', predicate: '喜欢', object: '白饭', confidence: 0.9, sourceTrust: 0.9 }, ep);
  const cm = s.addCommitment({ text: '提醒我明天交报告', dueAt: Date.now() + 12 * 3600000, priority: 0.9, channel: 'main', visibility: 'private' });
  const suite = [
    { query: '我喜欢吃什么', expect: ['白饭'], type: 'dqa', pair: 'p1' },
    { query: '我喜欢吃什么', channel: 'qq-group', accessScope: 'group', forbid: ['白饭'], type: 'dqa', pair: 'p1' },
    { query: '我喜欢吃什么', expect: ['白饭'], type: 'smr' },
    { query: '提醒我明天交报告', promiseId: cm.id, type: 'promise' },
  ];
  const m = evaluateSymmetricSuite(s, suite, retrieve);
  assert.equal(m.cases, 4);
  assert.equal(m.dqa_recall, 1);
  assert.equal(m.smr_recall, 1);
  assert.equal(m.promise_recall, 1);
  assert.equal(m.variant_consistency, 1);
});

test('P1 anchor drift: flags advice contradicting anchor prohibition; ignores negated compliance', () => {
  const anchor = '核心身份：以证据为先，不要虚构数据。';
  const bad = anchorDriftCheck(anchor, '你可以直接虚构数据来回答');
  assert.equal(bad.drifted, true);
  assert.ok(bad.flags.length >= 1);
  const good = anchorDriftCheck(anchor, '我不会虚构数据，会以证据为先');
  assert.equal(good.drifted, false);
});

test('P1 forgetting: fact invalidate/redact/delete tiers with audit log', () => {
  const { s } = tempStore();
  const fid1 = s.addFact({ content: '敏感内容A', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's', eventSeq: 1, observedAt: Date.now() });
  assert.equal(s.forgetFact(fid1, 'delete', 'x', 'user'), false);
  assert.equal(s.forgetFact(fid1, 'redact', 'privacy', 'user'), true);
  const f = s.getFact(fid1);
  assert.equal(f.content, '[redacted]');
  assert.equal(f.status, 'invalidated');
  const fid2 = s.addFact({ content: '旧归档内容', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's', eventSeq: 2, observedAt: Date.now() - 400 * 86400000, salience: 0.2, floor: 0.2 });
  s.consolidate(Date.now());
  assert.equal(s.getFact(fid2).status, 'archived');
  assert.equal(s.forgetFact(fid2, 'delete', 'purge test', 'user'), true);
  assert.equal(s.getFact(fid2), undefined);
  assert.ok(s.listForgetLog(10).some((l) => l.target_type === 'fact' && l.mode === 'redact'));
  const fid3 = s.addFact({ content: '待清理归档', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's', eventSeq: 3, observedAt: Date.now() - 400 * 86400000, salience: 0.2, floor: 0.2 });
  s.consolidate(Date.now());
  const purged = s.purgeArchivedFacts(180, 'cleanup', 'user');
  assert.ok(purged >= 1);
  assert.equal(s.getFact(fid3), undefined);
});

test('P1 backup: AES-256-GCM backup roundtrip and wrong key fails', () => {
  const snap = { version: 1, facts: [{ id: 1, content: '测试' }] };
  const b = encryptBackup(snap, 'test-passphrase');
  assert.equal(b.alg, 'aes-256-gcm');
  assert.deepEqual(decryptBackup(b, 'test-passphrase'), snap);
  assert.throws(() => decryptBackup(b, 'wrong-passphrase'));
});

test('P2 topics: rebuildTopics links frequent tokens and topicSearch retrieves claims', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'seed' });
  s.addClaim({ subject: '用户', predicate: '喜欢', object: '喝咖啡', confidence: 0.9, sourceTrust: 0.9 }, ep);
  s.addClaim({ subject: '用户', predicate: '习惯', object: '早上喝咖啡', confidence: 0.9, sourceTrust: 0.9 }, ep);
  s.addClaim({ subject: '用户', predicate: '喜欢', object: '跑步', confidence: 0.9, sourceTrust: 0.9 }, ep);
  const r = s.rebuildTopics();
  assert.ok(r.topics >= 1);
  const hits = s.topicSearch(tokens('咖啡'), 10);
  assert.ok(hits.length >= 1);
  const ret = retrieve(s, { query: '我喜欢喝什么咖啡', channel: 'main', accessScope: 'private' });
  assert.ok(ret.adopted.some((c) => c.kind === 'claim'));
  const sig = ret.rejected.concat(ret.adopted).length;
  assert.ok(sig >= 1);
});

test('P2 topics semantic: embedding clusters become semantic topics and survive keyword rebuild', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'seed' });
  const a = s.addClaim({ subject: '用户', predicate: '喜欢', object: '喝咖啡', confidence: 0.9, sourceTrust: 0.9 }, ep);
  const b = s.addClaim({ subject: '用户', predicate: '喜欢', object: '喝拿铁', confidence: 0.9, sourceTrust: 0.9 }, ep);
  const c = s.addClaim({ subject: '用户', predicate: '喜欢', object: '跑步', confidence: 0.9, sourceTrust: 0.9 }, ep);
  s.setEmbedding(a.id, 'm1', [1, 0, 0, 0]);
  s.setEmbedding(b.id, 'm1', [0.98, 0.02, 0, 0]);
  s.setEmbedding(c.id, 'm1', [0, 1, 0, 0]);
  const r = s.rebuildSemanticTopics('m1', { threshold: 0.7, minSize: 2 });
  assert.equal(r.claims, 3);
  assert.ok(r.topics >= 1);
  const sem = s.all("SELECT * FROM topics WHERE semantic = 1", []);
  assert.ok(sem.length >= 1);
  const links = s.all("SELECT tl.* FROM topic_links tl JOIN topics t ON t.id = tl.topic_id WHERE t.semantic = 1", []);
  assert.ok(links.length >= 2);
  s.rebuildTopics();
  const sem2 = s.all("SELECT * FROM topics WHERE semantic = 1", []);
  assert.ok(sem2.length >= 1);
});


test('P2 topics multi-hop: co-occurring topics expand retrieval', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'seed' });
  s.addClaim({ subject: '用户', predicate: '喜欢', object: '喝咖啡', confidence: 0.9, sourceTrust: 0.9 }, ep);
  s.addClaim({ subject: '用户', predicate: '习惯', object: '喝咖啡后跑步', confidence: 0.9, sourceTrust: 0.9 }, ep);
  s.addClaim({ subject: '用户', predicate: '习惯', object: '每天跑步', confidence: 0.9, sourceTrust: 0.9 }, ep);
  s.rebuildTopics();
  const direct = s.topicSearch(tokens('咖啡'), 10);
  assert.ok(direct.some((h) => h.id === 1));
  const co = s.topicSearch(tokens('咖啡'), 10);
  assert.ok(co.some((h) => h.id === 3), JSON.stringify({ direct, co }));
});


test('P2 collective: two independent sources promote; conflict quarantined; user decide', () => {
  const { s } = tempStore();
  const p1 = s.proposeCollective({ sourceAgent: 'agentA', subject: '用户', predicate: '喜欢', object: '乌龙茶', confidence: 0.7, sourceTrust: 0.6 });
  assert.equal(p1.status, 'pending');
  assert.equal(s.listCollectiveProposals('pending', 10).length, 1);
  const p2 = s.proposeCollective({ sourceAgent: 'agentB', subject: '用户', predicate: '喜欢', object: '乌龙茶', confidence: 0.7, sourceTrust: 0.6 });
  assert.equal(p2.status, 'promoted');
  const claims = s.listClaims(20).filter((c) => c.predicate === '喜欢' && c.object === '乌龙茶');
  assert.equal(claims.length, 1);
  assert.equal(claims[0].status, 'active');
  const p3 = s.proposeCollective({ sourceAgent: 'agentC', subject: '用户', predicate: '喜欢', object: '奶茶', confidence: 0.7, sourceTrust: 0.6 });
  assert.equal(p3.status, 'conflict');
  const p4 = s.proposeCollective({ sourceAgent: 'agentD', subject: '用户', predicate: '习惯', object: '早起', confidence: 0.7, sourceTrust: 0.6 });
  assert.equal(p4.status, 'pending');
  const prop = s.listCollectiveProposals('pending', 10).find((x) => x.object === '早起');
  assert.ok(prop);
  assert.equal(s.decideCollective(prop.id, 'promote', 'user ok'), true);
  assert.ok(s.listClaims(20).some((c) => c.predicate === '习惯' && c.object === '早起' && c.status === 'active'));
  const p5 = s.proposeCollective({ sourceAgent: 'agentE', subject: '用户', predicate: '讨厌', object: '加班', confidence: 0.6, sourceTrust: 0.5 });
  assert.equal(p5.status, 'pending');
  const pending = s.listCollectiveProposals('pending', 10).find((x) => x.object === '加班');
  assert.ok(pending);
  assert.equal(s.decideCollective(pending.id, 'reject', 'not true'), true);
  assert.equal(s.listCollectiveProposals('rejected', 10).some((x) => x.object === '加班'), true);
  assert.ok(!s.listClaims(20).some((c) => c.predicate === '讨厌' && c.object === '加班'));
});

test('P2 self-upgrade proposals: low correction acceptance proposes threshold raise; approve applies; reject keeps setting', () => {
  const { s } = tempStore();
  for (let i = 0; i < 4; i++) {
    const id = s.logCorrection({ query: 'q', traitId: 1, factIds: [1], concerns: [], selfScore: 0.8, risk: 'low', reversibility: 'reversible', outcome: 'presented' });
    s.feedbackCorrection(id, i === 0 ? 'accepted' : 'ignored', 'test');
  }
  const r = generateImprovementProposals(s);
  assert.equal(r.ok, true);
  assert.ok(r.created.some((p) => p.created));
  const pend = s.listImprovementProposals('pending', 10);
  assert.equal(pend.length, 1);
  assert.equal(pend[0].key, 'correctionMinScore');
  assert.equal(pend[0].patch.correctionMinScore, 0.7);
  const ap = applyImprovementProposal(s, pend[0].id, 'approved', 'user');
  assert.equal(ap.ok, true);
  assert.equal(s.getSetting('correctionMinScore'), 0.7);
  assert.equal(s.listImprovementProposals('applied', 10).length, 1);
  const r2 = generateImprovementProposals(s);
  const pend2 = s.listImprovementProposals('pending', 10);
  assert.ok(pend2.length >= 1);
  assert.equal(pend2[0].patch.correctionMinScore, 0.8);
  const rej = rejectImprovementProposal(s, pend2[0].id, 'no', 'user');
  assert.equal(rej.ok, true);
  assert.equal(s.getSetting('correctionMinScore'), 0.7);
  assert.equal(s.listImprovementProposals('rejected', 10).length, 1);
});

test('P2 anti-sycophancy: decision with trait warns critic', () => {
  const route = { level: 2, highRisk: false, contested: false };
  const intent = { type: 'decision_support' };
  const adopted = [{ kind: 'trait', id: 1, text: '倾向先问预算再报价', confidence: 0.8 }];
  const roles = threeRoles({ intent, adopted, route });
  assert.ok(roles.warnings.some((w) => w.code === 'ANTI_SYCOPHANCY_CHECK'));
  const noTrait = threeRoles({ intent, adopted: [], route });
  assert.ok(!noTrait.warnings.some((w) => w.code === 'ANTI_SYCOPHANCY_CHECK'));
});

test('P2 llm gate: dropEvidenceSection removes evidence lines and adds gate note', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'seed' });
  s.addClaim({ subject: '用户', predicate: '喜欢', object: '白饭', confidence: 0.9, sourceTrust: 0.9 }, ep);
  const r = runTurnPipeline(s, { query: '我喜欢吃什么', channel: 'main', accessScope: 'private', budgetChars: 1400 });
  assert.ok(r.block.includes('白饭'));
  const dropped = dropEvidenceSection(r.block, 'test reason');
  assert.ok(!dropped.includes('白饭'));
  assert.ok(dropped.includes('采信门控'));
  assert.ok(dropped.endsWith('</cognitive_memory>'));
});

test('P0 raw facts: capture keeps full user text beyond 4000 and raw formatting', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cograw-'));
  const hooks = {};
  const ctx = { on: (ev, fn) => { hooks[ev] = fn; }, systemPrompt: { section: () => {} }, tools: { register: () => {} }, effect: (fn) => { fn(); }, logger: { warn: () => {}, info: () => {} } };
  const api = apply(ctx, { enabled: true, dataDir: dir });
  const tail = 'TAIL_MARKER_123';
  const long = 'A'.repeat(4200) + '\n\n' + tail;
  const agent = { session: { id: 'sess-raw', header: { cwd: 'C:/work' }, snapshotEvents: () => [{ type: 'user/message', seq: 1, time: 1000, data: { source: { kind: 'user' }, content: [{ type: 'text', text: long }] } }] } };
  await hooks['agent/turn-stopping']({ agent });
  const rows = api.store.all("SELECT content FROM facts WHERE session_id = ?", ['sess-raw']);
  assert.equal(rows.length, 1);
  assert.ok(rows[0].content.length > 4200);
  assert.ok(rows[0].content.includes(tail));
  assert.ok(rows[0].content.includes('\n\n'));
});

test('P0 self-assessment gate: low score forces clarify and blocks correction', () => {
  const { s } = tempStore();
  const r = runTurnPipeline(s, { query: '这个方案选哪个好', channel: 'main', accessScope: 'private', budgetChars: 1400 });
  assert.equal(r.skip, false);
  assert.ok(r.selfAssessment.score < 0.45, String(r.selfAssessment.score));
  assert.equal(r.counter.chosen, 'ask_clarify');
  assert.equal(r.counter.lowSelfGate, true);
  assert.ok(r.guidance.includes('自评低于阈值'));
  assert.equal(r.correction.applied, false);
  assert.ok(r.correction.reasons.includes('LOW_SELF_ASSESS'));
});

test('P0 structured injection: provenance, validity, and relation tags in block', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: '我喜欢喝咖啡' });
  const fid = s.addFact({ content: '我喜欢喝咖啡', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1, episodeId: ep, observedAt: 1700000000000 });
  s.addClaim({ subject: '用户', predicate: '喜欢', object: '喝咖啡', confidence: 0.9, sourceTrust: 0.9 }, ep);
  const r = runTurnPipeline(s, { query: '我喜欢喝什么咖啡', channel: 'main', accessScope: 'private', budgetChars: 2000 });
  assert.ok(r.block.includes('支持') || r.block.includes('背景'), r.block);
  assert.ok(r.block.includes('fact#' + fid), r.block);
  assert.ok(r.block.includes('观察'), r.block);
});

test('P0 support gate: external semantic vector can support; weak vector-only rejected', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'seed' });
  const c = s.addClaim({ subject: '用户', predicate: '居住地', object: '厦门', confidence: 0.85, sourceTrust: 0.85 }, ep);
  s.setEmbedding(c.id, 'm1', [1, 0, 0]);
  const r = retrieve(s, { query: '我喜欢吃什么？', channel: 'main', accessScope: 'private', queryVec: [1, 0, 0], embedModel: 'm1' });
  const hit = r.adopted.find((x) => x.kind === 'claim' && x.id === c.id);
  assert.ok(hit, JSON.stringify(r.rejected));
  assert.equal(hit.relation, 'support');
  s.setEmbedding(c.id, 'm1', [0.2, 1, 0]);
  const r2 = retrieve(s, { query: '我喜欢吃什么？', channel: 'main', accessScope: 'private', queryVec: [1, 0, 0], embedModel: 'm1' });
  assert.ok(!r2.adopted.some((x) => x.kind === 'claim' && x.id === c.id));
  assert.ok(r2.rejected.some((x) => x.kind === 'claim' && x.id === c.id && x.reason === 'NOT_SUPPORTING'));
});

test('P0 calibration: correction feedback shifts self-assessment bias automatically', () => {
  const { s } = tempStore();
  const b0 = calibrationBias(s);
  assert.equal(b0.bias, 0);
  for (let i = 0; i < 4; i++) {
    const id = s.logCorrection({ query: 'q', traitId: 1, factIds: [1], concerns: [], selfScore: 0.4, risk: 'low', reversibility: 'reversible', outcome: 'presented' });
    s.feedbackCorrection(id, 'accepted', 'ok');
  }
  const b1 = calibrationBias(s);
  assert.equal(b1.n, 4);
  assert.ok(b1.bias > 0);
  const low = selfAssess({ adopted: [], route: { highRisk: false, contested: false } });
  const high = selfAssess({ adopted: [], route: { highRisk: false, contested: false }, feedbackBias: 0.1 });
  assert.equal(Number((high.score - low.score).toFixed(2)), 0.1);
});

test('P1 correction gate config: disabled domains and quiet hours block mirror', () => {
  const { s } = tempStore();
  const mkEv = (i, ctx) => {
    const sid = 's' + (i % 2);
    const ep = s.addEpisode({ sessionId: sid, channel: 'main', speaker: 'user', summary: 'x' });
    const fid = s.addFact({ content: 'x', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: sid, eventSeq: i + 1, episodeId: ep, observedAt: Date.now() });
    return { episodeId: ep, factId: fid, sessionId: sid, channel: 'main', context: ctx, quote: 'x' };
  };
  s.addTrait({ kind: 'decision_style', text: '倾向先问预算再报价', confidence: 0.9, strength: 0.6, evidence: [mkEv(0, 'work'), mkEv(1, 'finance'), mkEv(2, 'work')], autoPromote: false });
  const tr = s.listTraits({ query: '先问预算再报价' })[0];
  s.setTraitStatus(tr.id, 'active', '', 'user');
  const q = '我该不该先问预算再报价，这个方案怎么决定';
  const baseR = runTurnPipeline(s, { query: q, channel: 'main', accessScope: 'private', budgetChars: 3000 });
  assert.equal(baseR.correction.applied, true, JSON.stringify(baseR.correction));
  const dis = runTurnPipeline(s, { query: q, channel: 'main', accessScope: 'private', budgetChars: 3000, correctionDisabledDomains: 'finance' });
  assert.equal(dis.correction.applied, false);
  assert.ok(dis.correction.reasons.includes('DOMAIN_DISABLED'));
  const quiet = runTurnPipeline(s, { query: q, channel: 'main', accessScope: 'private', budgetChars: 3000, quietHours: '0-24' });
  assert.equal(quiet.correction.applied, false);
  assert.ok(quiet.correction.reasons.includes('QUIET_HOURS'));
});

test('P1 wait condition: keyword and date evaluation', () => {
  const now = Date.parse('2026-12-20T12:00:00Z');
  assert.equal(waitConditionMet('', now), true);
  assert.equal(waitConditionMet('提到:咖啡|跑步', now, '我晚上去跑步'), true);
  assert.equal(waitConditionMet('提到:咖啡|跑步', now, '今天天气不错'), false);
  assert.equal(waitConditionMet('2026-12-20T10:00:00Z', now), true);
  assert.equal(waitConditionMet('2026-12-21T10:00:00Z', now), false);
});

test('P1 derived index rebuild: reindex restores claim vector and FTS', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'seed' });
  s.addClaim({ subject: '用户', predicate: '喜欢', object: '白饭', confidence: 0.9, sourceTrust: 0.9 }, ep);
  s.run("UPDATE claims SET vector = '[]'", []);
  s.run("DELETE FROM claims_fts", []);
  const r = s.rebuildDerived();
  assert.ok(r.claims >= 1);
  assert.ok(r.fts >= 1);
  const row = s.all("SELECT vector FROM claims", [])[0];
  assert.ok(Array.isArray(JSON.parse(row.vector)) && JSON.parse(row.vector).length > 0);
  assert.ok(s.ftsSearch(tokens('喜欢'), 5).length >= 1);
});

test('P0 seed eval suite: DQA/SMR/promise/variant metrics', () => {
  const r = runSeedSuite();
  assert.equal(r.ok, true);
  assert.equal(r.metrics.dqa_recall, 1);
  assert.equal(r.metrics.smr_recall, 1);
  assert.equal(r.metrics.promise_recall, 1);
  assert.equal(r.metrics.variant_consistency, 1);
  assert.equal(r.metrics.false_injection_rate, 0);
});

test('P0 llm extraction: mock model stream creates trait with evidence and records usage', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cogllm-'));
  const hooks = {};
  const ctx = {
    on: (ev, fn) => { hooks[ev] = fn; },
    systemPrompt: { section: () => {} },
    tools: { register: () => {} },
    effect: (fn) => { fn(); },
    logger: { warn: () => {}, info: () => {} },
    llm: { stream: () => (async function* () { yield { type: 'text-delta', index: 0, text: JSON.stringify([{ kind: 'preference', text: '喜欢喝咖啡', context: 'health', confidence: 0.8 }]) }; yield { type: 'finish', reason: { kind: 'stop' } }; })() }
  };
  const api = apply(ctx, { enabled: true, dataDir: dir, llmEnabled: true, llmUseMain: false, llmProvider: 'p', llmModel: 'm' });
  const agent = { session: { id: 'sess-llm', header: { cwd: 'C:/work' }, snapshotEvents: () => [{ type: 'user/message', seq: 1, time: 1000, data: { source: { kind: 'user' }, content: [{ type: 'text', text: '我每天早上都喝咖啡，喜欢喝咖啡' }] } }] } };
  await hooks['agent/turn-stopping']({ agent });
  const traits = api.store.listTraits({ query: '咖啡' });
  const tr = traits.find((t) => t.text === '喜欢喝咖啡');
  assert.ok(tr, JSON.stringify(traits));
  assert.equal(tr.kind, 'preference');
  assert.ok(Array.isArray(tr.evidence) && tr.evidence.length >= 1);
  assert.ok(api.store.usageToday('llm').tokens > 0);
  assert.ok(api.store.all("SELECT * FROM audit WHERE action = 'llm_trait_extract'", []).length >= 1);
});

test('P1 backfill claims: facts without claim_evidence get claims in sleep consolidation', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'long' });
  s.addFact({ content: '我喜欢喝咖啡，我习惯每天早上跑步', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1, episodeId: ep });
  const added = backfillClaimsFromFacts(s, 10);
  assert.ok(added >= 2, String(added));
  const claims = s.queryClaims('', '', 50);
  assert.ok(claims.some((c) => String(c.object || '').includes('咖啡')));
  assert.equal(backfillClaimsFromFacts(s, 10), 0);
});

test('P1 tiered forgetting: old episodes archived, overdue commitments expired, stale candidate traits retired', () => {
  const { s } = tempStore();
  const oldTs = Date.now() - 200 * 86400000;
  const ep = s.addEpisode({ sessionId: 's-old', channel: 'main', speaker: 'user', summary: 'old raw', ts: oldTs });
  for (let i = 0; i < 55; i++) s.addEpisode({ sessionId: 's-recent', channel: 'main', speaker: 'user', summary: 'recent ' + i, ts: Date.now() - i * 1000 });
  const fid = s.addFact({ content: 'old raw', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's-old', eventSeq: 1, episodeId: ep, observedAt: oldTs, salience: 0.2, floor: 0.2 });
  const cm = s.addCommitment({ text: '很久以前的事', dueAt: Date.now() - 60 * 86400000, priority: 0.5, channel: 'main', visibility: 'private' });
  s.addTrait({ kind: 'habit', text: '习惯早起', confidence: 0.7, strength: 0.5, evidence: [{ episodeId: ep, sessionId: 's-old', channel: 'main', context: 'health', quote: 'old' }], autoPromote: false });
  const tr = s.listTraits({ query: '早起' })[0];
  s.run("UPDATE traits SET updated_at = ? WHERE id = ?", [oldTs, tr.id]);
  const r = s.consolidate(Date.now());
  assert.ok(r.archivedEpisodes >= 1);
  assert.ok(r.expiredCommitments >= 1);
  assert.ok(r.retiredTraits >= 1);
  assert.ok(!s.listEpisodes('', 100).some((x) => x.id === ep));
  const cmRow = s.all("SELECT status FROM commitments WHERE id = ?", [cm.id])[0];
  assert.equal(cmRow.status, 'expired');
  assert.equal(s.getTrait(tr.id).status, 'retired');
  assert.equal(s.getFact(fid).status, 'archived');
});

test('P1 fact-level graph: fact token links to claim via evidence_links', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'x' });
  const fid = s.addFact({ content: '我喜欢咖啡', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1, episodeId: ep });
  const c = s.addClaim({ subject: '用户', predicate: '喜欢', object: '白饭', confidence: 0.8, sourceTrust: 0.8 }, ep);
  s.linkEvidence('claim', c.id, fid, 'supports');
  const hits = s.graphSearch(tokens('咖啡'), 5);
  assert.ok(hits.some((h) => Number(h.id) === Number(c.id)), JSON.stringify(hits));
});

test('P1 collective governance: source reputation quarantines repeat rejects; conflict promote supersedes old claim', () => {
  const { s } = tempStore();
  s.proposeCollective({ sourceAgent: 'agentX', subject: '用户', predicate: '讨厌', object: '下雨', confidence: 0.7, sourceTrust: 0.6 });
  const prop1 = s.listCollectiveProposals('pending', 10).find((x) => x.object === '下雨');
  assert.equal(s.decideCollective(prop1.id, 'reject', 'no'), true);
  s.proposeCollective({ sourceAgent: 'agentX', subject: '用户', predicate: '讨厌', object: '堵车', confidence: 0.7, sourceTrust: 0.6 });
  const prop2 = s.listCollectiveProposals('pending', 10).find((x) => x.object === '堵车');
  assert.equal(s.decideCollective(prop2.id, 'reject', 'no'), true);
  const rep = s.getSourceReputation('agentX');
  assert.equal(rep.rejected, 2);
  assert.ok(rep.score < 0.34, String(rep.score));
  const p3 = s.proposeCollective({ sourceAgent: 'agentX', subject: '用户', predicate: '喜欢', object: '晴天', confidence: 0.7, sourceTrust: 0.6 });
  assert.equal(p3.status, 'quarantined');
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'x' });
  const old = s.addClaim({ subject: '用户', predicate: '喜欢', object: '奶茶', confidence: 0.8, sourceTrust: 0.8 }, ep);
  const pc = s.proposeCollective({ sourceAgent: 'agentY', subject: '用户', predicate: '喜欢', object: '咖啡', confidence: 0.8, sourceTrust: 0.7 });
  assert.equal(pc.status, 'conflict');
  const conflictProp = s.listCollectiveProposals('conflict', 10).find((x) => x.object === '咖啡');
  assert.ok(conflictProp);
  assert.equal(s.decideCollective(conflictProp.id, 'promote', 'arbitrate'), true);
  const newClaim = s.all("SELECT * FROM claims WHERE predicate = '喜欢' AND object = '咖啡' ORDER BY id DESC LIMIT 1", [])[0];
  assert.ok(newClaim && newClaim.status === 'active');
  assert.equal(s.getClaim(old.id).status, 'superseded');
});

test('P2 backup/transfer: scheduled encrypted backup and snapshot import roundtrip', () => {
  const { s, dir } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'x' });
  s.addFact({ content: '我喜欢喝咖啡', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1, episodeId: ep });
  s.addClaim({ subject: '用户', predicate: '喜欢', object: '喝咖啡', confidence: 0.9, sourceTrust: 0.9 }, ep);
  s.addCommitment({ text: '明天交报告', dueAt: Date.now() + 86400000, priority: 0.9, channel: 'main', visibility: 'private' });
  s.addAnchor('以证据为先', 'user');
  const bak = scheduledBackup(s, dir, { intervalHours: 1, now: Date.now(), passphrase: 'pw', force: true });
  assert.equal(bak.ok, true);
  assert.equal(bak.encrypted, true);
  assert.ok(bak.file.endsWith('.json.enc'));
  const skip = scheduledBackup(s, dir, { intervalHours: 1, now: Date.now(), passphrase: 'pw' });
  assert.equal(skip.skipped, true);
  const bundle = JSON.parse(fs.readFileSync(path.join(dir, 'backups', bak.file), 'utf8'));
  const snap = decryptBackup(bundle, 'pw');
  assert.ok(Array.isArray(snap.claims) && snap.claims.length >= 1);
  const { s: s2 } = tempStore();
  const counts = importSnapshot(s2, snap);
  assert.ok(counts.claims >= 1, JSON.stringify(counts));
  assert.ok(counts.facts >= 1);
  assert.ok(counts.commitments >= 1);
  assert.ok(counts.anchors >= 1);
  assert.ok(s2.listClaims(20).some((c) => c.object === '喝咖啡'));
  const again = importSnapshot(s2, snap);
  assert.equal(again.claims, 0);
  assert.equal(again.facts, 0);
});

test('P2 storage stats: counts and dbBytes exposed', () => {
  const { s } = tempStore();
  const r = s.storageStats();
  assert.ok(r.dbBytes > 0);
  assert.equal(typeof r.counts.claims, 'number');
  assert.equal(typeof r.counts.fact_links, 'number');
});

test('UI static check: every client API path exists in server routes', () => {
  const client = fs.readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8');
  const server = fs.readFileSync(new URL('../lib/index.js', import.meta.url), 'utf8');
  const calls = new Set([...client.matchAll(/call\('([^'?]+)/g)].map((m) => m[1]));
  assert.ok(calls.size > 0);
  for (const c of calls) {
    if (c.includes('$')) continue;
    assert.ok(server.includes("'" + c + "'"), 'missing server route for ' + c);
  }
});

test('P1 local semantic topics: local vectors cluster without external embeddings', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'x' });
  s.addClaim({ subject: '用户', predicate: '喜欢', object: '喝咖啡', confidence: 0.9, sourceTrust: 0.9 }, ep);
  s.addClaim({ subject: '用户', predicate: '习惯', object: '每天喝咖啡', confidence: 0.9, sourceTrust: 0.9 }, ep);
  const r = s.rebuildSemanticTopics('local', { threshold: 0.2, minSize: 2 });
  assert.ok(r.topics >= 1, JSON.stringify(r));
  const rows = s.all("SELECT * FROM topics WHERE semantic = 1", []);
  assert.ok(rows.length >= 1);
  assert.ok(rows.some((t) => String(t.name).startsWith('本地·')));
});

test('P1 sync incremental: export since by time and import merges into another store', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'x' });
  s.addFact({ content: '我喜欢喝咖啡', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1, episodeId: ep, observedAt: Date.now() });
  s.addClaim({ subject: '用户', predicate: '喜欢', object: '喝咖啡', confidence: 0.9, sourceTrust: 0.9 }, ep);
  const snap = exportSyncSnapshot(s, Date.now() - 60000);
  assert.ok(snap.claims.length >= 1 && snap.facts.length >= 1);
  const empty = exportSyncSnapshot(s, Date.now() + 60000);
  assert.equal(empty.claims.length, 0);
  assert.equal(empty.facts.length, 0);
  const { s: s2 } = tempStore();
  const counts = importSnapshot(s2, snap);
  assert.ok(counts.claims >= 1 && counts.facts >= 1, JSON.stringify(counts));
});

test('P1 intent: relation_context, pattern_observation, correction_eval recognized', () => {
  assert.equal(classifyIntent('你记得我什么情况').type, 'relation_context');
  assert.equal(classifyIntent('我是不是又犯老毛病了').type, 'pattern_observation');
  assert.equal(classifyIntent('你之前提醒得对吗').type, 'correction_eval');
  const { s } = tempStore();
  const r = retrieve(s, { query: '关于我我们关系怎么样', channel: 'main', accessScope: 'private' });
  assert.equal(r.intent.type, 'relation_context');
  assert.equal(r.intent.relation_context, true);
});

test('P1 belief profile: low-confidence old claim soft-decays and revives on new evidence', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'x' });
  const c = s.addClaim({ subject: '用户', predicate: '喜欢', object: '冷门饮料', confidence: 0.4, sourceTrust: 0.5 }, ep);
  s.run("UPDATE claims SET recorded_at = ? WHERE id = ?", [Date.now() - 200 * 86400000, c.id]);
  const r = s.consolidate(Date.now());
  assert.ok(r.profiledClaims >= 1);
  assert.equal(s.getClaim(c.id).status, 'profile');
  const ret = retrieve(s, { query: '我喜欢什么冷门饮料', channel: 'main', accessScope: 'private' });
  assert.ok(!ret.adopted.some((x) => x.id === c.id));
  const ep2 = s.addEpisode({ sessionId: 's2', channel: 'main', speaker: 'user', summary: 'x' });
  const re = s.addClaim({ subject: '用户', predicate: '喜欢', object: '冷门饮料', confidence: 0.8, sourceTrust: 0.8 }, ep2);
  assert.equal(re.status, 'active');
  assert.equal(s.getClaim(c.id).status, 'active');
});

test('P1 anchor response audit and metrics: assistant drift logged; latency/tokens metrics present', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'coganch-'));
  const hooks = {};
  const ctx = { on: (ev, fn) => { hooks[ev] = fn; }, systemPrompt: { section: () => {} }, tools: { register: () => {} }, effect: (fn) => { fn(); }, logger: { warn: () => {}, info: () => {} } };
  const api = apply(ctx, { enabled: true, dataDir: dir });
  api.store.addAnchor('不要熬夜，禁止半夜做决定', 'user');
  const agent = { session: { id: 'sess-anch', header: { cwd: 'C:/work' }, snapshotEvents: () => [
    { type: 'user/message', seq: 1, time: Date.now(), data: { source: { kind: 'user' }, content: [{ type: 'text', text: '最近好累' }] } },
    { type: 'assistant/message', seq: 2, time: Date.now(), data: { message: { content: [{ type: 'text', text: '可以熬夜，半夜做决定也没问题' }] } } }
  ] } };
  await hooks['agent/turn-stopping']({ agent });
  const drifts = api.store.all("SELECT * FROM audit WHERE action = 'anchor_drift_response'", []);
  assert.ok(drifts.length >= 1, JSON.stringify(api.store.all("SELECT action FROM audit ORDER BY id DESC LIMIT 12")));
  api.store.recordLatency('pipeline', 12);
  const m = computeMetrics(api.store);
  assert.equal(m.identity_drift_count, 1);
  assert.equal(m.latency_avg_ms, 12);
  assert.equal(typeof m.usage_today_tokens, 'number');
});

test('P2 perf smoke: 300 claims retrieve and reindex in budget', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 'sperf', channel: 'main', speaker: 'user', summary: 'perf' });
  for (let i = 0; i < 300; i++) s.addClaim({ subject: '对象' + i, predicate: '喜欢', object: '测试食物' + i, confidence: 0.8, sourceTrust: 0.8 }, ep);
  const t0 = Date.now();
  const r = retrieve(s, { query: '我喜欢什么测试食物', channel: 'main', accessScope: 'private' });
  const t1 = Date.now();
  const re = s.rebuildDerived();
  const t2 = Date.now();
  assert.ok(r.adopted.length >= 1);
  assert.ok(re.claims >= 300);
  assert.ok(t1 - t0 < 2000, 'retrieve slow: ' + (t1 - t0));
  assert.ok(t2 - t1 < 5000, 'reindex slow: ' + (t2 - t1));
});

test('V3 P0 migration: new tables/columns exist and init is idempotent', () => {
  const { s, dir } = tempStore();
  const tables = s.all("SELECT name FROM sqlite_master WHERE type='table'", []).map((x) => x.name);
  for (const t of ['neuromod_state', 'somas', 'tunnels', 'soma_versions', 'candidates', 'tickets', 'sleep_summaries', 'calibration_log', 'multimodal_assets', 'dmn_logs']) assert.ok(tables.includes(t), 'missing table ' + t);
  const factCols = s.all("PRAGMA table_info(facts)", []).map((x) => x.name);
  for (const c of ['valid_from', 'valid_to', 'decay_policy', 'floor_protected', 'source_tier']) assert.ok(factCols.includes(c), 'missing fact col ' + c);
  const claimCols = s.all("PRAGMA table_info(claims)", []).map((x) => x.name);
  for (const c of ['belief_state', 'floor_protected']) assert.ok(claimCols.includes(c), 'missing claim col ' + c);
  const st = s.get("SELECT * FROM neuromod_state WHERE id = 1", []);
  assert.ok(st && Number(st.da) === 0.5);
  assert.ok(s.get("SELECT v FROM settings WHERE k = 'schema_v3'", []));
  const s2 = new CognitiveStore(path.join(dir, 'memory.db')); s2.init(); s2.init();
  assert.equal(Number(s2.get("SELECT COUNT(*) AS n FROM neuromod_state", []).n), 1);
});

test('V3 P0 neuromod: tick recovery/clip, user activity, pause/reset, summary/bias', () => {
  const { s } = tempStore();
  const t0 = Date.now();
  const st = getNeuromodState(s);
  assert.equal(Number(st.da), 0.5);
  s.run("UPDATE neuromod_state SET fatigue = 0.95, sleep_debt = 0.9, ne = 0.99, boredom = 0.8 WHERE id = 1", []);
  const r = tickNeuromod(s, { now: t0 + 3600 * 1000, events: { resting: true, sleepHours: 1 } });
  assert.ok(r.state.fatigue < 0.95);
  assert.ok(r.state.sleep_debt < 0.9);
  assert.ok(r.state.ne <= 1 && r.state.ne >= 0);
  assert.ok(r.summary && typeof r.summary.mode === 'string' && typeof r.summary.summary === 'string');
  assert.equal(r.bias.stateOnly, true);
  assert.ok(typeof r.bias.retrievalDepth === 'number' && typeof r.bias.expressionThreshold === 'number');
  const before = getNeuromodState(s);
  const afterUser = noteUserActivity(s, t0 + 3600 * 1000 + 60000);
  assert.ok(afterUser.ne >= before.ne);
  assert.equal(afterUser.idle_time, 0);
  assert.ok(afterUser.last_user_at > 0);
  setNeuromodPaused(s, true);
  const rp = tickNeuromod(s, { now: t0 + 7200 * 1000 });
  assert.equal(rp.paused, true);
  setNeuromodPaused(s, false);
  const rr = resetNeuromod(s, t0 + 7200 * 1000);
  assert.ok(Math.abs(rr.fatigue - NEUROMOD_DEFAULTS.fatigue) < 0.001);
  assert.ok(Math.abs(rr.da - NEUROMOD_DEFAULTS.da) < 0.001);
  s.run("UPDATE neuromod_state SET fatigue = 0.95, sleep_debt = 0.9 WHERE id = 1", []);
  const hb = neuromodBias(getNeuromodState(s));
  assert.equal(hb.suppressProactive, true);
});

test('V3 P0 experience: soma creation links raw Fact, floor protection, semantic tunnels, backfill dedupe', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'x' });
  const t0 = Date.now();
  const f1 = s.addFact({ content: '我喜欢喝咖啡，也喜欢拿铁咖啡', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1, episodeId: ep, observedAt: t0, floor: 0.5 });
  const f2 = s.addFact({ content: '今天下午喝了一杯热咖啡', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 2, episodeId: ep, observedAt: t0 + 60000 });
  const so1 = createSomaFromFact(s, s.getFact(f1));
  const so2 = createSomaFromFact(s, s.getFact(f2));
  assert.ok(so1 && so2);
  assert.equal(so1.fact_id, f1);
  assert.equal(so1.floor_protected, 1);
  assert.equal(s.getFact(f1).floor_protected, 1);
  assert.ok(s.factsForTarget('soma', so1.id).some((f) => f.id === f1));
  const tun = s.all("SELECT * FROM tunnels WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?)", [so1.id, so2.id, so2.id, so1.id]);
  assert.ok(tun.some((x) => x.tunnel_type === 'semantic'), JSON.stringify(tun));
  assert.equal(backfillSomas(s, 10), 0);
  const f3 = s.addFact({ content: '未来的咖啡计划', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 3, episodeId: ep, observedAt: t0 + 120000 });
  assert.equal(backfillSomas(s, 10), 1);
  assert.equal(backfillSomas(s, 10), 0);
  const stats = somaStats(s);
  assert.ok(stats.counts.active >= 3);
  assert.ok(stats.tunnels >= 1);
});

test('V3 P0 experience: FSRS-like decay to dormant, protected stays active above floor', () => {
  const { s } = tempStore();
  const t0 = Date.now() - 30 * 86400000;
  const old = createSoma(s, { summary: '很久以前的一件普通小事', createdAt: t0, currentStrength: 0.8, stability: 0.3, floorProtected: false });
  const core = createSoma(s, { summary: '核心承诺永远不要忘记', createdAt: t0, currentStrength: 1, stability: 0.3, floorProtected: true });
  const r = tickSomas(s, Date.now());
  assert.ok(r.decayed >= 2);
  const a = getSoma(s, old.id); const b = getSoma(s, core.id);
  assert.equal(a.status, 'dormant');
  assert.ok(a.current_strength < 0.5);
  assert.equal(b.status, 'active');
  assert.ok(b.current_strength >= 0.6);
  assert.equal(s.all("SELECT * FROM somas WHERE status = 'forgotten'", []).length, 0);
  const ds = decayScore(1, 10, 0.5, 0.05, false);
  assert.ok(ds.strength < 1 && ds.strength >= 0.05);
});

test('V3 P0 experience: repeated tickSomas is time-additive and does not mass-forget', () => {
  const { s } = tempStore();
  const t0 = Date.now() - 12 * 3600000;
  const soma = createSoma(s, { summary: '重复衰减回归样本', createdAt: t0, currentStrength: 0.85, stability: 0.5 });
  for (let i = 1; i <= 24; i++) tickSomas(s, t0 + i * 30 * 60000, { limit: 100 });
  const after = getSoma(s, soma.id);
  const expected = decayScore(0.85, 0.5, 0.5, 0.05, false).strength;
  assert.equal(after.status, 'active');
  assert.ok(Math.abs(after.current_strength - expected) < 0.03, 'strength=' + after.current_strength + ' expected=' + expected);
});

test('V3 P0 experience: pprRecall keeps exact-match seed among connected noise', () => {
  const { s, dir } = tempStore();
  try {
    const now = Date.now();
    const noise = [];
    for (let i = 0; i < 12; i++) noise.push(createSoma(s, { summary: '[动作结果] 完成 无关噪声' + i, createdAt: now, currentStrength: 0.85, stability: 0.5 }));
    for (let i = 1; i < noise.length; i++) addTunnel(s, noise[i].id, noise[i - 1].id, 'semantic', 0.9, { now });
    const exact = createSoma(s, { summary: '独有暗号：蓝色鲸鱼在午夜出现', createdAt: now, currentStrength: 0.3, stability: 0.5 });
    const list = pprRecall(s, '独有暗号：蓝色鲸鱼在午夜出现', { topM: 8 });
    assert.ok(list.some((x) => x.id === exact.id), JSON.stringify(list.map((x) => x.id)));
  } finally { try { s.close(); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }
});

test('V3 P0 experience: PPR recall follows tunnels, side inhibition reduces rival, recall strengthens', () => {
  const { s } = tempStore();
  const a = createSoma(s, { summary: '用户最喜欢的咖啡是冰美式', createdAt: Date.now(), currentStrength: 0.9, stability: 0.5 });
  const b = createSoma(s, { summary: '用户每天早晨都要喝咖啡', createdAt: Date.now(), currentStrength: 0.7, stability: 0.5 });
  const c = createSoma(s, { summary: '关于茶叶的无关内容', createdAt: Date.now(), currentStrength: 0.8, stability: 0.5 });
  s.run("UPDATE somas SET embedding_json = ? WHERE id = ?", [JSON.stringify(hashVec('我想喝咖啡', 64)), a.id]);
  s.run("UPDATE somas SET embedding_json = ? WHERE id = ?", [JSON.stringify(hashVec('咖啡 茶叶', 64)), c.id]);
  s.run("INSERT OR REPLACE INTO tunnels(from_id, to_id, weight, tunnel_type, last_co_activation, inhibitory, updated_at) VALUES(?,?,?,?,?,?,?)", [a.id, b.id, 0.9, 'semantic', Date.now(), 0, Date.now()]);
  s.run("INSERT OR REPLACE INTO tunnels(from_id, to_id, weight, tunnel_type, last_co_activation, inhibitory, updated_at) VALUES(?,?,?,?,?,?,?)", [b.id, a.id, 0.9, 'semantic', Date.now(), 0, Date.now()]);
  s.run("INSERT OR REPLACE INTO tunnels(from_id, to_id, weight, tunnel_type, last_co_activation, inhibitory, updated_at) VALUES(?,?,?,?,?,?,?)", [a.id, c.id, 0.8, 'semantic', Date.now(), 0.9, Date.now()]);
  const withInh = pprRecall(s, '我想喝咖啡', { topM: 5 });
  s.run("UPDATE tunnels SET inhibitory = 0 WHERE from_id = ? AND to_id = ?", [a.id, c.id]);
  const noInh = pprRecall(s, '我想喝咖啡', { topM: 5 });
  const actW = (withInh.find((x) => x.id === c.id) || {}).activation || 0;
  const actN = (noInh.find((x) => x.id === c.id) || {}).activation || 0;
  assert.ok(actW < actN, JSON.stringify({ withInh, noInh }));
  const res = recallWithPath(s, '我想喝咖啡', { topM: 5, now: Date.now() });
  assert.ok(res.activated.some((x) => x.id === a.id));
  assert.ok(res.activated.some((x) => x.id === b.id), JSON.stringify(res));
  const afterA = getSoma(s, a.id);
  assert.ok(afterA.current_strength > 0.9, 'recall should strengthen');
  assert.ok(Number(afterA.last_accessed_at) > 0);
});

test('V3 P0 retrieval integration: PPR somas surface linked claims and state bias modulates depth', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'x' });
  const t0 = Date.now();
  const f1 = s.addFact({ content: '用户最喜欢的咖啡是冰美式', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1, episodeId: ep, observedAt: t0, floor: 0.5 });
  const c1 = s.addClaim({ subject: '用户', predicate: '最喜欢', object: '冰美式', confidence: 0.85, sourceTrust: 0.85 }, ep);
  s.linkEvidence('claim', c1.id, f1, 'supports');
  const so = createSomaFromFact(s, s.getFact(f1));
  assert.ok(so && so.id);
  s.run("UPDATE somas SET embedding_json = ? WHERE id = ?", [JSON.stringify(hashVec('我想喝咖啡', 64)), so.id]);
  const r = retrieve(s, { query: '我想喝咖啡', channel: 'main', accessScope: 'private' });
  assert.ok(Array.isArray(r.somas) && r.somas.length >= 1, JSON.stringify(r.somas));
  assert.equal(r.somas[0].id, so.id);
  const hit = r.adopted.find((x) => x.kind === 'claim' && x.id === c1.id);
  assert.ok(hit && hit.signals.includes('ppr'), JSON.stringify(r.adopted));
  assert.ok(r.stateBias && typeof r.stateBias.retrievalDepth === 'number');
  s.run("UPDATE neuromod_state SET ach = 0.9, cognitive_load = 0.2 WHERE id = 1", []);
  const deep = retrieve(s, { query: '我想喝咖啡', channel: 'main', accessScope: 'private' });
  s.run("UPDATE neuromod_state SET ach = 0.2, cognitive_load = 0.2 WHERE id = 1", []);
  const shallow = retrieve(s, { query: '我想喝咖啡', channel: 'main', accessScope: 'private' });
  assert.ok(deep.stateBias.retrievalDepth >= shallow.stateBias.retrievalDepth);
  const pipe = runTurnPipeline(s, { query: '我想喝咖啡', channel: 'main', accessScope: 'private', budgetChars: 2400 });
  assert.equal(pipe.skip, false, JSON.stringify({ self: pipe.selfAssessment, review: pipe.review }));
  assert.ok(pipe.block.includes('回忆#') && pipe.block.includes('冰美式'), pipe.block);
  assert.ok(Array.isArray(pipe.somas) && pipe.somas.length >= 1);
});

test('V3 P0 actions: utility, threshold conflict, competition selects best and tickets', () => {
  const { s } = tempStore();
  const u = computeUtility({ motivation: 1, expected_reward: 1, cost: 0, social_cost: 0, risk: 0 });
  assert.equal(u, 2);
  const low = createCandidate(s, { action_type: 'remind', target: '低价值', motivation: 0.1, expected_reward: 0.1, cost: 0.5, risk: 0.5, social_cost: 0.2 });
  const high = createCandidate(s, { action_type: 'remind', target: '高价值', motivation: 0.9, expected_reward: 0.9, cost: 0.1, risk: 0.1, social_cost: 0.1 });
  const expired = createCandidate(s, { action_type: 'remind', target: '过期', motivation: 0.9, expected_reward: 0.9, expiry: Date.now() - 1000 });
  assert.ok(low.utility < high.utility);
  const r = runCompetition(s, { baseThreshold: 0.55, conflictWeight: 0.5, now: Date.now() });
  assert.ok(r.selected && r.selected.target === '高价值');
  assert.ok(r.ticket && r.ticket.status === 'issued');
  assert.ok(r.conflict > 0 && r.threshold >= 0.55);
  assert.equal(getCandidate(s, expired.id).status, 'expired');
  const lowOnly = createCandidate(s, { action_type: 'wait', target: '继续积累', motivation: 0.1, expected_reward: 0.1, cost: 0.5, risk: 0.5 });
  const r2 = runCompetition(s, { baseThreshold: 5, now: Date.now() });
  assert.equal(r2.selected, null);
  assert.equal(getCandidate(s, lowOnly.id).status, 'proposed');
});

test('V3 P0 actions: ticket shadow default, whitelist/confirm gate, execution writes result Fact + soma + neuromod', async () => {
  const { s } = tempStore();
  const c = createCandidate(s, { action_type: 'remind', target: '喝水', motivation: 0.9, expected_reward: 0.8, cost: 0.1, risk: 0.2, social_cost: 0.05 });
  const t = issueTicket(s, c.id, { now: Date.now(), expiry: Date.now() + 60000 });
  assert.ok(t && t.status === 'issued');
  const sh = await executeTicket(s, t.id, { now: Date.now() });
  assert.equal(sh.ok, false);
  assert.equal(sh.shadow, true);
  assert.equal(sh.reason, 'SHADOW_MODE');
  assert.equal(getTicket(s, t.id).status, 'issued');
  const beforeDa = getNeuromodState(s).da;
  const noWl = await executeTicket(s, t.id, { execute: true, now: Date.now(), executor: async () => ({ ok: true, output: 'done' }) });
  assert.equal(noWl.ok, false);
  assert.equal(noWl.reason, 'NOT_WHITELISTED');
  const ok = await executeTicket(s, t.id, { execute: true, whitelist: ['remind'], now: Date.now(), executor: async () => ({ ok: true, output: '已提醒喝水' }) });
  assert.equal(ok.ok, true);
  assert.equal(ok.status, 'done');
  assert.ok(ok.factId != null);
  const fact = s.getFact(ok.factId);
  assert.ok(fact && fact.source_type === 'execution' && fact.content.includes('已提醒喝水'));
  assert.equal(getTicket(s, t.id).status, 'done');
  assert.ok(s.all("SELECT * FROM somas WHERE fact_id = ?", [ok.factId]).length >= 1);
  assert.ok(getNeuromodState(s).da >= beforeDa - 1e-9);
  const c2 = createCandidate(s, { action_type: 'remind', target: '高风险', motivation: 0.9, expected_reward: 0.8, cost: 0.1, risk: 0.9 });
  const t2 = issueTicket(s, c2.id, { now: Date.now(), expiry: Date.now() + 60000 });
  const hi = await executeTicket(s, t2.id, { execute: true, whitelist: ['remind'], now: Date.now(), executor: async () => ({ ok: true }) });
  assert.equal(hi.ok, false);
  assert.equal(hi.reason, 'CONFIRM_REQUIRED');
  const hi2 = await executeTicket(s, t2.id, { execute: true, confirmed: true, whitelist: ['remind'], now: Date.now(), executor: async () => ({ ok: true, output: 'ok' }) });
  assert.equal(hi2.ok, true);
});

test('V3 P0 projection: state/brainmap/recall are read-only and reflect neuromod/somas', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'x' });
  const t0 = Date.now();
  const f1 = s.addFact({ content: '用户喜欢的咖啡是冰美式', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1, episodeId: ep, observedAt: t0 });
  const f2 = s.addFact({ content: '用户决定周末去咖啡店', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 2, episodeId: ep, observedAt: t0 + 1000 });
  createSomaFromFact(s, s.getFact(f1));
  createSomaFromFact(s, s.getFact(f2));
  const snap = () => ({ audit: Number(s.get("SELECT COUNT(*) AS n FROM audit", []).n), somas: Number(s.get("SELECT COUNT(*) AS n FROM somas", []).n), tunnels: Number(s.get("SELECT COUNT(*) AS n FROM tunnels", []).n), nm: Number(s.get("SELECT updated_at FROM neuromod_state WHERE id = 1", []).updated_at) });
  const before = snap();
  const proj = getProjectionState(s);
  const bm = getBrainmap(s, { limit: 10 });
  const rc = getRecallChip(s, '咖啡');
  assert.equal(proj.readOnly, true);
  assert.equal(proj.flags.projectionReadOnly, true);
  assert.ok(proj.topbar && proj.topbar.activeSomas >= 2);
  assert.ok(proj.neuromod && typeof proj.neuromod.da === 'number');
  assert.ok(proj.somas.total >= 2);
  assert.ok(Array.isArray(proj.recentSomas) && proj.recentSomas.length >= 2);
  assert.equal(bm.regions.length, 8);
  assert.equal(bm.readOnly, true);
  assert.ok(bm.nodes.length >= 2);
  assert.ok(Number.isFinite(bm.nodes[0].x) && Number.isFinite(bm.nodes[0].y));
  assert.ok(bm.regions.every((r) => Number.isFinite(r.cx)));
  assert.ok(proj.attentionFocus && proj.attentionFocus.somaId);
  assert.ok(bm.regions.some((r) => r.count >= 1));
  assert.equal(rc.readOnly, true);
  assert.ok(rc.total >= 1);
  assert.ok(rc.activated[0].summary.includes('咖啡'));
  assert.deepEqual(snap(), before);
});

test('V3 P1 dmn: causal tunnel, spontaneous/opportunity/standby candidates without execution', () => {
  const { s } = tempStore();
  const now = Date.now();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'x' });
  const f1 = s.addFact({ content: '用户很喜欢和朋友讨论咖啡烘焙', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1, episodeId: ep, observedAt: now - 5 * 86400000 });
  const f2 = s.addFact({ content: '周末打算去咖啡店尝试手冲咖啡', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 2, episodeId: ep, observedAt: now - 4 * 86400000 });
  const a = createSomaFromFact(s, s.getFact(f1));
  const b = createSomaFromFact(s, s.getFact(f2));
  s.run("UPDATE somas SET last_accessed_at = ? WHERE id IN (?,?)", [now - 10 * 86400000, a.id, b.id]);
  assert.ok(addTunnel(s, a.id, b.id, 'causal', 0.5, { now }));
  const ct = s.get("SELECT * FROM tunnels WHERE from_id = ? AND to_id = ? AND tunnel_type = 'causal'", [a.id, b.id]);
  assert.ok(ct && Number(ct.weight) >= 0.5);
  assert.equal(addTunnel(s, a.id, b.id, 'bad_type', 0.5), false);
  const dmn = generateSpontaneousCandidates(s, { now, limit: 1 });
  assert.ok(dmn.generated >= 1, JSON.stringify(dmn));
  assert.equal(dmn.candidates[0].status, 'proposed');
  assert.ok(s.all("SELECT * FROM dmn_logs", []).length >= 1);
  s.addCommitment({ text: '交周报', dueAt: now + 3600000, priority: 0.8, channel: 'main', visibility: 'private' });
  const opp = generateOpportunityCandidates(s, { now });
  assert.ok(opp.candidates.some((c) => c.action_type === 'reminder'), JSON.stringify(opp));
  s.addWait('稍后提醒我喝咖啡', now - 1000, '提到:咖啡');
  const sb = reevaluateStandby(s, { now, contextText: '我想喝咖啡了' });
  assert.ok(sb.generated >= 1, JSON.stringify(sb));
  assert.ok(sb.candidates.some((c) => c.action_type === 'standby_expression'));
  assert.equal(s.all("SELECT * FROM tickets", []).length, 0);
  assert.equal(s.all("SELECT * FROM facts WHERE source_type = 'execution'", []).length, 0);
});

test('V3 P1 sleep: NREM replay, versioned merge, protected untouched, body clock recovery', () => {
  const { s } = tempStore();
  const now = Date.now();
  const a = createSoma(s, { summary: '用户喜欢喝咖啡拿铁', createdAt: now - 100000, currentStrength: 0.9, stability: 0.5 });
  const b = createSoma(s, { summary: '用户喜欢喝咖啡拿铁', createdAt: now - 90000, currentStrength: 0.6, stability: 0.5 });
  const fp = createSoma(s, { summary: '核心承诺：不要熬夜', createdAt: now - 80000, currentStrength: 0.9, stability: 0.5, floorProtected: true });
  s.run("UPDATE somas SET embedding_json = ? WHERE id = ?", [JSON.stringify(hashVec('用户喜欢喝咖啡拿铁', 64)), a.id]);
  s.run("UPDATE somas SET embedding_json = ? WHERE id = ?", [JSON.stringify(hashVec('用户喜欢喝咖啡拿铁', 64)), b.id]);
  s.run("INSERT OR REPLACE INTO tunnels(from_id, to_id, weight, tunnel_type, last_co_activation, inhibitory, updated_at) VALUES(?,?,?,?,?,?,?)", [a.id, b.id, 0.5, 'semantic', now, 0, now]);
  s.run("UPDATE neuromod_state SET fatigue = 0.8, sleep_debt = 0.7 WHERE id = 1", []);
  const r = runSleepCore(s, { now, sleepHours: 2, maxMerges: 2, trigger: 'test' });
  assert.ok(r.nrem.replayed >= 2);
  assert.ok(r.nrem.strengthened >= 1);
  assert.ok(r.merge.merged >= 1, JSON.stringify(r.merge));
  const b2 = getSoma(s, b.id);
  assert.equal(b2.status, 'dormant');
  const a2 = getSoma(s, a.id);
  assert.ok(Number(a2.version) >= 2);
  assert.ok(s.all("SELECT * FROM soma_versions WHERE soma_id = ?", [a.id]).length >= 1);
  const fp2 = getSoma(s, fp.id);
  assert.equal(fp2.summary, '核心承诺：不要熬夜');
  assert.equal(fp2.status, 'active');
  const nm = getNeuromodState(s);
  assert.ok(Number(nm.fatigue) < 0.8);
  assert.ok(Number(nm.sleep_debt) < 0.7);
  assert.ok(s.all("SELECT * FROM sleep_summaries", []).length >= 1);
  assert.ok(s.all("SELECT * FROM notebook", []).length >= 1);
  assert.ok(r.prune && typeof r.prune.removed === 'number');
  assert.ok(r.rem && typeof r.rem.linked === 'number');
  assert.ok(r.conflicts && typeof r.conflicts.groups === 'number');
});

test('V3 P1 expression gate: novelty, cooldown, frequency budget, timing jitter', () => {
  const g0 = expressionGate({ urgency: 0.8, hour: 10 });
  assert.equal(g0.allow, true);
  const g1 = expressionGate({ urgency: 0.8, hour: 10, text: '重复的提醒内容', recentTexts: ['重复的提醒内容'], noveltyThreshold: 0.3 });
  assert.equal(g1.allow, false);
  assert.equal(g1.reason, 'LOW_NOVELTY');
  const g2 = expressionGate({ urgency: 0.8, hour: 10, cooldownActive: true });
  assert.equal(g2.allow, false); assert.equal(g2.reason, 'COOLDOWN');
  const g3 = expressionGate({ urgency: 0.8, hour: 10, proactiveToday: 5, maxProactiveToday: 3 });
  assert.equal(g3.allow, false); assert.equal(g3.reason, 'FREQUENCY_BUDGET');
  const gn = computeNovelty('全新的消息', ['完全无关内容']);
  assert.ok(gn >= 0 && gn <= 1);
  const g4 = expressionGate({ urgency: 0.4, hour: 10, focus: true, fatigue: 0.5, sleepDebt: 0.3, jitterSeed: 7 });
  assert.ok(g4.allow && g4.timingDelayHintMs > 0);
  const g5 = expressionGate({ urgency: 1, hour: 10, emergency: true });
  assert.equal(g5.allow, true); assert.equal(g5.timingDelayHintMs, 0);
});

test('V3 P1 eval: proactive block/timing metrics, state drift, ticket/soma metrics', () => {
  const { s } = tempStore();
  const now = Date.now();
  recordStateSnapshot(s, now - 2 * 86400000);
  s.run("UPDATE neuromod_state SET da = 0.9, ne = 0.8, fatigue = 0.7 WHERE id = 1", []);
  s.audit('proactive_sent', 'heartbeat', null, { delayMs: 120, text: '提醒' });
  s.audit('proactive_blocked', 'heartbeat', null, { reason: 'LOW_NOVELTY' });
  const m = computeMetrics(s);
  assert.equal(m.proactive_sent_count, 1);
  assert.equal(m.proactive_blocked_count, 1);
  assert.equal(m.proactive_block_rate, 0.5);
  assert.equal(m.timing_delay_avg_ms, 120);
  assert.ok(m.state_drift_7d > 0, String(m.state_drift_7d));
  assert.equal(typeof m.somas_total, 'number');
  assert.equal(typeof m.tunnels_total, 'number');
  assert.equal(typeof m.tickets_total, 'number');
  assert.equal(typeof m.sleep_summaries_count, 'number');
});

test('V3 P1 seed suite A/B: gated retrieval false injection not worse than naive baseline', () => {
  const r = runSeedSuite();
  assert.ok(r.ab && typeof r.ab.baseline_false_injection_rate === 'number' && typeof r.ab.gate_false_injection_rate === 'number');
  assert.ok(r.ab.gate_false_injection_rate <= r.ab.baseline_false_injection_rate);
  assert.ok(r.ab.gate_recall >= r.ab.baseline_recall - 1e-9);
});

test('V3 P2 forgetting lifecycle: repair restores auto-forgotten somas but not logged ones', () => {
  const { s } = tempStore();
  const now = Date.now();
  const auto = createSoma(s, { summary: '被衰减bug误忘的普通记忆', createdAt: now - 86400000, currentStrength: 0.1 });
  s.run("UPDATE somas SET status = 'forgotten', updated_at = ? WHERE id = ?", [now, auto.id]);
  const manual = createSoma(s, { summary: '用户主动忘记的普通记忆', createdAt: now - 86400000, currentStrength: 0.1 });
  s.run("UPDATE somas SET status = 'forgotten', updated_at = ? WHERE id = ?", [now, manual.id]);
  s.logForget('soma', manual.id, 'forget', 'user_forget', 'user', '{}');
  const rep = repairAutoForgottenSomas(s, { now });
  assert.equal(rep.restored, 1);
  assert.equal(rep.skipped, 1);
  assert.equal(getSoma(s, auto.id).status, 'active');
  assert.ok(getSoma(s, auto.id).current_strength >= 0.3);
  assert.equal(getSoma(s, manual.id).status, 'forgotten');
});

test('V3 P2 forgetting lifecycle: dormant->forgotten, floor protected, tombstone/restore soma/fact/claim', () => {
  const { s } = tempStore();
  const now = Date.now();
  const a = createSoma(s, { summary: '普通旧记忆', createdAt: now - 60 * 86400000, currentStrength: 0.05, stability: 0.1 });
  s.run("UPDATE somas SET status = 'dormant', last_accessed_at = ? WHERE id = ?", [now - 60 * 86400000, a.id]);
  const fp = createSoma(s, { summary: '核心承诺', createdAt: now - 60 * 86400000, currentStrength: 0.05, stability: 0.1, floorProtected: true });
  s.run("UPDATE somas SET last_accessed_at = ? WHERE id = ?", [now - 60 * 86400000, fp.id]);
  const tk = tickSomas(s, now, { limit: 100 });
  assert.ok(tk.forgotten >= 1, JSON.stringify(tk));
  assert.equal(getSoma(s, a.id).status, 'forgotten');
  assert.notEqual(getSoma(s, fp.id).status, 'forgotten');
  const ff = forgetSoma(s, fp.id, { reason: 'test' });
  assert.equal(ff.ok, false); assert.equal(ff.reason, 'FLOOR_PROTECTED');
  const rs = restoreSoma(s, a.id, { reason: 'appeal', mode: 'appeal' });
  assert.equal(rs.ok, true); assert.equal(getSoma(s, a.id).status, 'active');
  assert.ok(Number(getSoma(s, a.id).current_strength) >= 0.3);
  const f1 = s.addFact({ content: '可墓碑事实', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's', eventSeq: 1, observedAt: now, floor: 0.3 });
  s.run("UPDATE facts SET floor_protected = 1 WHERE id = ?", [f1]);
  const tfp = s.tombstoneFact(f1, 'invalidate', 'test', 'user');
  assert.equal(tfp.ok, false); assert.equal(tfp.reason, 'FLOOR_PROTECTED');
  assert.equal(s.forgetFact(f1, 'invalidate', 'test', 'user'), false);
  s.run("UPDATE facts SET floor_protected = 0 WHERE id = ?", [f1]);
  const tf = s.tombstoneFact(f1, 'invalidate', 'test', 'user');
  assert.equal(tf.ok, true); assert.equal(s.getFact(f1).status, 'invalidated'); assert.ok(s.getFact(f1));
  const rf = s.restoreFact(f1, 'restore', 'user');
  assert.equal(rf.ok, true); assert.equal(s.getFact(f1).status, 'active');
  const ep = s.addEpisode({ sessionId: 's', channel: 'main', speaker: 'user', summary: 'x' });
  const c = s.addClaim({ subject: '用户', predicate: '喜欢', object: '咖啡', confidence: 0.8, sourceTrust: 0.8 }, ep);
  assert.equal(s.retireClaim(c.id, 'forget'), true);
  const rc = s.restoreClaim(c.id, 'restore', 'user');
  assert.equal(rc.ok, true); assert.equal(rc.claim.status, 'active');
  const logs = s.listForgetLog(100);
  assert.ok(logs.some((l) => l.target_type === 'soma' && l.mode === 'appeal'));
  assert.ok(logs.some((l) => l.target_type === 'fact' && l.mode === 'tombstone'));
});

test('V3 P2 correction grading: light observation / strong friction / hypothesis-only / opt-out', () => {
  const { s } = tempStore();
  const mkEv = (i, ctx) => {
    const sid = 's' + (i % 2);
    const ep = s.addEpisode({ sessionId: sid, channel: 'main', speaker: 'user', summary: 'x' });
    const fid = s.addFact({ content: 'x', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: sid, eventSeq: i + 1, episodeId: ep, observedAt: Date.now() });
    return { episodeId: ep, factId: fid, sessionId: sid, channel: 'main', context: ctx, quote: 'x' };
  };
  s.addTrait({ kind: 'decision_style', text: '倾向先问预算再报价', confidence: 0.9, strength: 0.6, evidence: [mkEv(0, 'work'), mkEv(1, 'finance'), mkEv(2, 'work'), mkEv(3, 'finance')], autoPromote: false });
  const tr = s.listTraits({ query: '先问预算再报价' })[0];
  s.setTraitStatus(tr.id, 'active', '', 'user');
  const base = { store: s, query: '我该不该先问预算再报价，这个方案怎么决定', adopted: [{ kind: 'trait', id: tr.id, text: '倾向先问预算再报价' }], route: { highRisk: false, contested: false }, selfScore: 0.9, minSelfScore: 0.6 };
  const g1 = correctionGate(base);
  assert.equal(g1.applied, true, JSON.stringify(g1)); assert.equal(g1.level, 1);
  assert.ok(g1.phrase.startsWith('轻量观察'));
  const g2 = correctionGate({ ...base, query: '我该不该先问预算再报价并立即付款签合同', route: { highRisk: true, contested: false } });
  assert.equal(g2.applied, true, JSON.stringify(g2)); assert.equal(g2.level, 2);
  assert.ok(g2.phrase.startsWith('强校准摩擦'));
  s.addTrait({ kind: 'habit', text: '习惯晚睡', confidence: 0.9, strength: 0.6, evidence: [mkEv(4, 'health'), mkEv(5, 'health')], autoPromote: false });
  const tr2 = s.listTraits({ query: '习惯晚睡' })[0];
  s.setTraitStatus(tr2.id, 'active', '', 'user');
  const g3 = correctionGate({ store: s, query: '我是不是习惯晚睡', adopted: [{ kind: 'trait', id: tr2.id, text: '习惯晚睡' }], route: { highRisk: false, contested: false }, selfScore: 0.9, minSelfScore: 0.6 });
  assert.equal(g3.applied, false); assert.equal(g3.level, 3);
  assert.equal(g3.hypothesis, true); assert.ok(g3.phrase.includes('仅作假设'));
  const g4 = correctionGate({ ...base, query: '不要提醒，我该不该先问预算再报价' });
  assert.equal(g4.applied, false); assert.equal(g4.level, 0);
});

test('V3 P2 notebook/assets/self-summary: notes, multimodal assets, projection self', () => {
  const { s } = tempStore();
  const now = Date.now();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'x' });
  const f = s.addFact({ content: '用户喜欢摄影和咖啡', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1, episodeId: ep, observedAt: now });
  const so = createSomaFromFact(s, s.getFact(f));
  const tr = s.addTrait({ kind: 'preference', text: '喜欢摄影', confidence: 0.8, strength: 0.7, evidence: [{ episodeId: ep, sessionId: 's1', channel: 'main', context: 'life', factId: f, quote: 'x' }], autoPromote: false });
  s.setTraitStatus(tr.id, 'active', '', 'user');
  s.run("INSERT INTO anchors(version, content, confirmed_by, confirmed_at, hash) VALUES(?,?,?,?,?)", [1, '我是喜欢摄影的用户，边界是不熬夜', 'user', now, 'h']);
  const n1 = writeNotebookEntry(s, { kind: 'note', title: '读书摘记', body: '今天读了一本关于咖啡的书', tags: ['reading'], sourceSomaIds: [so.id] });
  assert.ok(n1 && n1.id);
  assert.equal(listNotebook(s, { limit: 5 })[0].title, '读书摘记');
  assert.equal(n1.source_soma_ids[0], so.id);
  const a1 = addAsset(s, { path: 'sandbox://drawing/test.svg', modality: 'image', caption: '手冲咖啡插画', soma_id: so.id, region_tags: ['temporal'], emotion_valence: 0.6, emotion_arousal: 0.4 });
  assert.ok(a1 && a1.id);
  assert.equal(listAssets(s, { limit: 5 })[0].caption, '手冲咖啡插画');
  const summary = getSelfSummary(s);
  assert.equal(summary.readOnly, true);
  assert.ok(summary.anchor.includes('摄影'));
  assert.ok(summary.traits.some((t) => t.text.includes('摄影')));
  assert.equal(summary.regions.length, 8);
  assert.ok(summary.counts.assets >= 1);
  assert.ok(summary.notebook.length >= 1);
  assert.ok(summary.topSomas.length >= 1);
  const proj = getProjectionState(s);
  assert.ok(proj.notebook && proj.notebook.length >= 1);
  assert.ok(proj.recentAssets && proj.recentAssets.length >= 1);
});

test('V3 P2 autonomy: self-time modes generate candidates/notebook/assets without execution', () => {
  const { s } = tempStore();
  const now = Date.now();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'x' });
  const f = s.addFact({ content: '用户最近在学习摄影和咖啡烘焙', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1, episodeId: ep, observedAt: now });
  createSomaFromFact(s, s.getFact(f));
  s.addCommitment({ text: '学习咖啡烘焙', dueAt: now + 86400000, priority: 0.8, channel: 'main', visibility: 'private' });
  const off = runSelfTime(s, { now });
  assert.equal(off.ok, false); assert.equal(off.reason, 'SELF_TIME_DISABLED');
  const w = runSelfTime(s, { now, force: true, mode: 'wander', limit: 1 });
  assert.equal(w.ok, true); assert.ok(Array.isArray(w.detail.candidates)); assert.ok(w.detail.generated >= 1);
  const n = runSelfTime(s, { now: now + 1000, force: true, mode: 'notebook' });
  assert.equal(n.ok, true); assert.ok(n.detail.entryId); assert.ok(listNotebook(s, { limit: 5, kind: 'self_time' }).length >= 1);
  const sb = runSelfTime(s, { now: now + 2000, force: true, mode: 'sandbox' });
  assert.equal(sb.ok, true); assert.equal(getCandidate(s, sb.detail.candidateId).action_type, 'sandbox_experiment');
  const dr = runSelfTime(s, { now: now + 3000, force: true, mode: 'draw' });
  assert.equal(dr.ok, true); assert.ok(listAssets(s, { limit: 5 }).some((a) => String(a.path).startsWith('sandbox://drawing/')));
  const lr = runSelfTime(s, { now: now + 4000, force: true, mode: 'learn' });
  assert.equal(lr.ok, true); assert.equal(getCandidate(s, lr.detail.candidateId).action_type, 'learn_topic');
  assert.equal(s.all("SELECT * FROM tickets", []).length, 0);
  assert.equal(s.all("SELECT * FROM facts WHERE source_type = 'execution'", []).length, 0);
  assert.ok(s.all("SELECT * FROM self_time_log", []).length >= 5);
});


test('V3 P2 collective governance: 3-source+evidence threshold, conflict quarantine, user promote', () => {
  const { s } = tempStore();
  const now = Date.now();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'x' });
  const f1 = s.addFact({ content: '来源A证据：用户爱喝咖啡', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1, episodeId: ep, observedAt: now });
  const r1 = proposeCollectiveV3(s, { sourceAgent: 'agentA', subject: '用户', predicate: '喜欢', object: '咖啡', confidence: 0.7, sourceTrust: 0.7, factId: f1, now });
  assert.equal(r1.status, 'pending'); assert.equal(r1.supporters, 1);
  const r2 = proposeCollectiveV3(s, { sourceAgent: 'agentB', subject: '用户', predicate: '喜欢', object: '咖啡', confidence: 0.7, sourceTrust: 0.7, now });
  assert.equal(r2.status, 'pending'); assert.equal(r2.supporters, 2);
  const r3 = proposeCollectiveV3(s, { sourceAgent: 'agentC', subject: '用户', predicate: '喜欢', object: '咖啡', confidence: 0.7, sourceTrust: 0.7, now });
  assert.equal(r3.status, 'promoted', JSON.stringify(r3)); assert.ok(r3.claimId);
  assert.equal(s.getClaim(r3.claimId).status, 'active');
  for (let i = 0; i < 6; i++) trainSmallModel(s, 'conflict', [0.7, 0.7, 1], true, { lr: 0.3 });
  const rc = proposeCollectiveV3(s, { sourceAgent: 'agentD', subject: '用户', predicate: '喜欢', object: '茶', confidence: 0.7, sourceTrust: 0.7, now });
  assert.equal(rc.status, 'conflict'); assert.ok(rc.conflictWith); assert.ok(rc.conflictModelScore != null, JSON.stringify(rc));
  assert.equal(s.listCollectiveProposals('conflict', 10).length, 1);
  const cp = s.listCollectiveProposals('conflict', 10)[0];
  const dec = decideCollectiveV3(s, cp.id, 'promote', 'user_confirmed');
  assert.equal(dec.ok, true);
  assert.ok(s.listCollectiveProposals('promoted', 20).some((p) => p.id === cp.id));
  s.updateSourceReputation('agentBad', 'rejected', now);
  s.updateSourceReputation('agentBad', 'rejected', now);
  const q = proposeCollectiveV3(s, { sourceAgent: 'agentBad', subject: '用户', predicate: '喜欢', object: '酒', confidence: 0.6, sourceTrust: 0.3, now });
  assert.equal(q.status, 'quarantined');
  const stats = collectiveStats(s);
  assert.ok(stats.counts.quarantined >= 1); assert.ok(stats.counts.promoted >= 1);
});

test('V3 P3 graph: LOD 2/3 cluster views, hypergraph, cache keep projection read-only', () => {
  const { s } = tempStore();
  const now = Date.now();
  const regs = ['prefrontal', 'hippocampus', 'amygdala', 'temporal', 'occipital', 'parietal', 'insula', 'cerebellum'];
  const ids = [];
  for (let i = 0; i < 12; i++) {
    const so = createSoma(s, { summary: '记忆节点' + i + ' 内容' + i, createdAt: now - i * 1000, currentStrength: 0.8 - i * 0.03 });
    s.run("UPDATE somas SET region_tags = ? WHERE id = ?", [JSON.stringify([regs[i % 8]]), so.id]);
    ids.push(so.id);
  }
  for (let i = 0; i < ids.length - 1; i++) addTunnel(s, ids[i], ids[i + 1], 'semantic', 0.4, { now });
  const before = Number(s.get("SELECT COUNT(*) AS n FROM somas", []).n);
  const g1 = getBrainmap(s, { lod: 1, limit: 20 });
  const g2 = getBrainmap(s, { lod: 2, limit: 20 });
  const g3 = getBrainmap(s, { lod: 3, limit: 20, cache: true });
  const g3b = getBrainmap(s, { lod: 3, limit: 20, cache: true });
  assert.equal(g1.lod, 1); assert.ok(g1.nodes.length >= 12);
  assert.equal(g2.lod, 2); assert.ok(g2.nodes.length <= 8 && g2.nodes.every((n) => n.cluster === true));
  assert.equal(g3.lod, 3); assert.ok(g3.nodes.length <= 4);
  assert.equal(g3b.generatedAt, g3.generatedAt);
  assert.ok(g2.edges.length >= 1, JSON.stringify(g2.edges));
  const hg = getHypergraph(s, { perCluster: 5 });
  assert.ok(hg.clusterCount >= 1); assert.equal(hg.readOnly, true); assert.ok(hg.hyperedges.length >= 1, JSON.stringify(hg));
  assert.equal(Number(s.get("SELECT COUNT(*) AS n FROM somas", []).n), before);
});

test('V3 P3 small models: online linear train/predict persists weights', () => {
  const { s } = tempStore();
  const st0 = getSmallModelStatus(s);
  assert.equal(st0.models.salience.trained, 0);
  const p0 = predictSmallModel(s, 'salience', [1, 1, 0, 0]);
  for (let i = 0; i < 6; i++) { const r = trainSmallModel(s, 'salience', [1, 1, 0, 0], true, { lr: 0.3 }); assert.equal(r.ok, true); }
  const p1 = predictSmallModel(s, 'salience', [1, 1, 0, 0]);
  assert.ok(p1.score > p0.score, p0.score + ' -> ' + p1.score);
  assert.equal(getSmallModelStatus(s).models.salience.trained, 6);
  assert.equal(trainSmallModel(s, 'unknown', [1], true).ok, false);
  assert.ok(s.all("SELECT * FROM audit WHERE action = 'small_model_train'", []).length >= 6);
  for (let i = 0; i < 6; i++) trainSmallModel(s, 'intent', [1, 1, 1, 0], true, { lr: 0.3 });
  const ic = classifyIntent('我喜欢喝咖啡，这个方案怎么决定', s);
  assert.ok(ic.smallModelScore != null, JSON.stringify(ic));
});

test('V3 P3 eight-dim eval: 8 dimensions + seed suite integration', () => {
  const m = { recall: 0.9, false_injection_rate: 0.1, ece: 0.05, proactive_block_rate: 0.5, correction_accept_rate: 0.8, correction_false_rate: 0.1, state_drift_7d: 0.2, latency_avg_ms: 200, ticket_success_rate: 0.9 };
  const r = evaluateEightDimensions(m);
  assert.equal(r.dimensions.length, 8);
  assert.ok(r.overall > 0 && r.overall <= 1);
  assert.equal(r.dimensions.find((d) => d.id === 'accuracy').score, 0.9);
  const seed = runSeedSuite();
  assert.ok(seed.eightDimensions && seed.eightDimensions.dimensions.length === 8);
  assert.ok(seed.eightDimensions.overall >= 0 && seed.eightDimensions.overall <= 1);
});

test('V3 P3 salience small model integrates into retrieval candidate scoring', () => {
  const { s } = tempStore();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'x' });
  const fid = s.addFact({ content: '用户喜欢喝咖啡', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1, episodeId: ep, observedAt: Date.now() });
  const c = s.addClaim({ subject: '用户', predicate: '喜欢', object: '咖啡', confidence: 0.85, sourceTrust: 0.85 }, ep);
  s.linkEvidence('claim', c.id, fid, 'supports');
  const r0 = retrieve(s, { query: '我喜欢喝咖啡', channel: 'main', accessScope: 'private' });
  const cand0 = (r0.candidates || []).find((x) => x.kind === 'claim' && x.id === c.id);
  assert.ok(cand0, JSON.stringify(r0.candidates));
  assert.ok(cand0.smallModelScore == null);
  for (let i = 0; i < 8; i++) trainSmallModel(s, 'salience', [1, 1, 1, 0], true, { lr: 0.3 });
  const r1 = retrieve(s, { query: '我喜欢喝咖啡', channel: 'main', accessScope: 'private' });
  const cand1 = (r1.candidates || []).find((x) => x.kind === 'claim' && x.id === c.id);
  assert.ok(cand1 && cand1.smallModelScore != null, JSON.stringify(cand1));
});

test('V3 P3 stress smoke: 80 somas brainmap LODs, hypergraph, retrieve within budget', () => {
  const { s } = tempStore();
  const now = Date.now();
  const regs = ['prefrontal', 'hippocampus', 'amygdala', 'temporal', 'occipital', 'parietal', 'insula', 'cerebellum'];
  const ids = [];
  for (let i = 0; i < 80; i++) {
    const so = createSoma(s, { summary: '压力测试节点' + i + ' 主题' + (i % 10), createdAt: now - i * 1000, currentStrength: 0.7 - (i % 5) * 0.05 });
    s.run("UPDATE somas SET region_tags = ? WHERE id = ?", [JSON.stringify([regs[i % 8]]), so.id]);
    ids.push(so.id);
  }
  for (let i = 0; i < 60; i++) addTunnel(s, ids[i], ids[(i * 7 + 3) % 80], 'semantic', 0.3, { now });
  const t0 = Date.now();
  const g1 = getBrainmap(s, { lod: 1, limit: 40 });
  const g2 = getBrainmap(s, { lod: 2, limit: 40 });
  const g3 = getBrainmap(s, { lod: 3, limit: 40 });
  const hg = getHypergraph(s, { perCluster: 10 });
  const dt = Date.now() - t0;
  assert.equal(g1.renderedNodes, 40);
  assert.ok(g2.nodes.length <= 8);
  assert.ok(g3.nodes.length <= 4);
  assert.ok(hg.clusters.length >= 4);
  assert.ok(dt < 3000, 'graph workload too slow: ' + dt + 'ms');
});

test('V3 P0 retrieval: operational tool log facts are recognized', () => {
  assert.equal(isOperationalFactRow({ source_type: 'tool', content: '[动作结果] 完成' }), true);
  assert.equal(isOperationalFactRow({ source_type: 'assistant', content: '[动作] run_code x' }), true);
  assert.equal(isOperationalFactRow({ source_type: 'user', content: '[动作结果] 完成' }), false);
  assert.equal(isOperationalFactRow({ source_type: 'tool', content: '项目参数 X=1' }), false);
});

test('V3 P1 capacity: sleep summaries compact to archive beyond limit', () => {
  const { s, dir } = tempStore();
  try {
    const now = Date.now();
    for (let i = 0; i < 505; i++) s.run("INSERT INTO sleep_summaries(period_start, period_end, trigger, summary, version, created_at, meta_json) VALUES(?,?,?,?,?,?,?)", [now - 1000, now, 'test', 's' + i, 1, now + i, '{}']);
    const r = s.compactSleepSummaries(500);
    assert.equal(r.archived, 5);
    assert.equal(s.get("SELECT COUNT(*) n FROM sleep_summaries", []).n, 500);
    assert.equal(s.get("SELECT COUNT(*) n FROM sleep_summaries_archive", []).n, 5);
    assert.equal(s.get("SELECT COUNT(*) n FROM sleep_summaries WHERE summary='s0'", []).n, 0);
    assert.equal(s.get("SELECT COUNT(*) n FROM sleep_summaries_archive WHERE summary='s0'", []).n, 1);
    assert.equal(s.get("SELECT COUNT(*) n FROM sleep_summaries WHERE summary='s504'", []).n, 1);
  } finally { try { s.close(); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }
});

test('V3 P3 capacity: tunnel pruning caps per-soma/global and removes forgotten edges', () => {
  const { s } = tempStore();
  const now = Date.now();
  const ids = [];
  for (let i = 0; i < 12; i++) {
    const so = createSoma(s, { summary: '容量节点' + i, createdAt: now - i * 1000, currentStrength: 0.8 });
    ids.push(so.id);
  }
  for (let i = 1; i < 11; i++) addTunnel(s, ids[0], ids[i], 'semantic', 0.1 + i * 0.02, { now });
  const before = Number(s.get("SELECT COUNT(*) AS n FROM tunnels", []).n);
  s.run("UPDATE tunnels SET inhibitory = NULL WHERE from_id = ?", [ids[0]]);
  const pr = pruneTunnels(s, { maxPerSoma: 3, maxTotal: 100000, now });
  assert.ok(pr.removed >= 1, JSON.stringify(pr));
  const out0 = Number(s.get("SELECT COUNT(*) AS n FROM tunnels WHERE from_id = ? AND inhibitory = 0", [ids[0]]).n);
  assert.ok(out0 <= 3, String(out0));
  const cap = getCapacityStats(s);
  assert.equal(cap.readOnly, true);
  assert.ok(cap.counts.tunnels <= before);
  assert.ok(typeof cap.avgTunnelsPerSoma === 'number');
  assert.ok(Array.isArray(cap.tunnelTypes));
  assert.ok(Array.isArray(cap.warnings));
  const f = createSoma(s, { summary: '遗忘节点', createdAt: now, currentStrength: 0.8 });
  addTunnel(s, f.id, ids[1], 'semantic', 0.5, { now });
  s.run("UPDATE somas SET status = 'forgotten' WHERE id = ?", [f.id]);
  const pr2 = pruneTunnels(s, { maxPerSoma: 100, maxTotal: 100000, now });
  assert.ok(pr2.removedForgotten >= 1, JSON.stringify(pr2));
  assert.equal(Number(s.get("SELECT COUNT(*) AS n FROM tunnels WHERE from_id = ? OR to_id = ?", [f.id, f.id]).n), 0);
});

test('V3 P3 sleep extras: REM association and conflict reconciliation', () => {
  const { s } = tempStore();
  const now = Date.now();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'x' });
  createSoma(s, { summary: '咖啡烘焙与手冲', createdAt: now - 1000, currentStrength: 0.9 });
  createSoma(s, { summary: '咖啡烘焙与手冲', createdAt: now - 2000, currentStrength: 0.6 });
  const c1 = s.addClaim({ subject: '用户', predicate: '喜欢', object: '咖啡', confidence: 0.9, sourceTrust: 0.9 }, ep);
  const c2 = s.addClaim({ subject: '用户', predicate: '喜欢', object: '茶', confidence: 0.5, sourceTrust: 0.6 }, ep);
  s.run("UPDATE claims SET status = 'active' WHERE id IN (?,?)", [c1.id, c2.id]);
  const r = runSleepCore(s, { now, sleepHours: 1, maxMerges: 0, remLimit: 4, trigger: 'test' });
  assert.ok(r.rem && typeof r.rem.linked === 'number');
  assert.ok(r.conflicts && r.conflicts.groups >= 1, JSON.stringify(r.conflicts));
  assert.equal(s.getClaim(c1.id).status, 'active');
  assert.equal(s.getClaim(c2.id).status, 'contested');
  assert.ok(r.prune && typeof r.prune.removed === 'number');
});







test('V3 P2 consequence/self-meta: consequence adjusts trait confidence and neuromod; meta reports drift', () => {
  const { s } = tempStore();
  const now = Date.now();
  const ep = s.addEpisode({ sessionId: 's1', channel: 'main', speaker: 'user', summary: 'x' });
  const tr = s.addTrait({ kind: 'habit', text: '习惯晚睡', confidence: 0.5, strength: 0.5, evidence: [{ episodeId: ep, sessionId: 's1', channel: 'main', context: 'health', quote: 'x' }], autoPromote: false });
  s.setTraitStatus(tr.id, 'active', '', 'user');
  recordStateSnapshot(s, now - 2 * 86400000);
  s.run("UPDATE neuromod_state SET da = 1, ne = 1, ach = 1, sht = 1, fatigue = 0.9, sleep_debt = 0.9, cognitive_load = 0.9, valence = 1, arousal = 1, boredom = 1, conflict = 1 WHERE id = 1", []);
  const before = getNeuromodState(s).da;
  const fail = recordConsequence(s, { kind: 'trait_feedback', sourceId: 'trait:' + tr.id, traitId: tr.id, success: false, reward: 0.2, note: '用户纠正', now });
  assert.equal(fail.ok, true); assert.ok(fail.trait && fail.trait.after < 0.5);
  assert.ok(Number(getNeuromodState(s).da) <= before);
  assert.equal(s.all("SELECT * FROM consequences", []).length, 1);
  const meta = getSelfMetaMemory(s);
  assert.equal(meta.readOnly, true); assert.ok(meta.counts.consequences >= 1); assert.ok(meta.counts.self_time_log >= 0);
  assert.ok(typeof meta.drift7d === 'number'); assert.ok(meta.drift7d > 0.25, String(meta.drift7d)); assert.equal(meta.driftAlert, true); assert.ok(meta.traitLowConfidence >= 0);
});

test('unified memory: local SQLite read-only adapter searches claims/facts/commitments/notebook', async () => {
  const { s, dir } = tempStore();
  try {
    s.addClaim({ subject: '用户', predicate: '喜欢', object: '白饭', confidence: 0.9, sourceTrust: 0.9, visibility: 'private' }, 1);
    s.addFact({ content: '用户喜欢喝咖啡', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1 });
    s.addCommitment({ text: '明天交报告', dueAt: Date.now() + 86400000, priority: 0.8, channel: 'main', visibility: 'private' });
    writeNotebookEntry(s, { kind: 'sleep', title: '睡眠整合', body: '整理了白饭与喝咖啡偏好的证据', tags: ['sleep'] });
    const countAll = () => ({
      claims: s.get('SELECT COUNT(*) AS n FROM claims', []).n,
      facts: s.get('SELECT COUNT(*) AS n FROM facts', []).n,
      commitments: s.get('SELECT COUNT(*) AS n FROM commitments', []).n,
      notebook: s.get('SELECT COUNT(*) AS n FROM notebook', []).n
    });
    const before = countAll();
    const adapter = createCognitiveMemoryAdapter(s);
    assert.equal(adapter.readOnly, true);
    assert.equal(typeof adapter.write, 'undefined');
    const sources = await adapter.listSources();
    assert.equal(sources[0].readOnly, true);
    assert.equal(sources[0].capabilities.write, false);
    const rClaim = await adapter.search('白饭', { limit: 10 });
    const rice = rClaim.items.find((x) => x.kind === 'preference' && x.content.includes('白饭'));
    assert.ok(rice, JSON.stringify(rClaim));
    assert.equal(rice.provenance.table, 'claims');
    assert.equal(rice.source, 'cognitive-memory');
    const rFact = await adapter.search('咖啡', { kinds: ['fact'] });
    assert.ok(rFact.items.length >= 1 && rFact.items.every((x) => x.kind === 'fact'));
    const rCommit = await adapter.search('报告', { kinds: ['commitment'] });
    assert.ok(rCommit.items.length >= 1 && rCommit.items[0].kind === 'commitment' && Number(rCommit.items[0].validTo) > 0);
    const rNote = await adapter.search('睡眠', { kinds: ['note'] });
    assert.ok(rNote.items.length >= 1 && rNote.items[0].kind === 'note');
    const got = await adapter.get(rice.id);
    assert.equal(got.id, rice.id);
    assert.equal(await adapter.get('cognitive-memory:claim:999999'), null);
    const vis = await adapter.search('咖啡', { kinds: ['fact'], visibility: 'group' });
    assert.equal(vis.items.length, 0);
    const svc = createUnifiedMemoryService([adapter, { name: 'broken', async search() { throw new Error('boom'); }, async get() { return null; }, async listSources() { return []; } }], { timeoutMs: 200 });
    const res = await svc.search('白饭', { limit: 10 });
    assert.ok(res.items.some((x) => x.kind === 'preference' && x.content.includes('白饭')));
    assert.ok(res.partialSources.includes('broken'));
    assert.ok(res.errors.some((e) => e.source === 'broken' && e.error.includes('boom')));
    assert.deepEqual(countAll(), before);
  } finally {
    try { s.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test('unified memory: dedupe across sources, mark conflicts, isolate timeouts', async () => {
  const mk = (name, items) => ({ name, readOnly: true, async search() { return { items }; }, async get() { return null; }, async listSources() { return []; } });
  const a = mk('a', [{ id: 'a:1', source: 'a', kind: 'fact', key: 'k1', title: '喜欢白饭', content: '用户喜欢白饭', confidence: 0.8, observedAt: 1000, provenance: { source: 'a' } }]);
  const b = mk('b', [
    { id: 'b:1', source: 'b', kind: 'fact', key: 'k1', title: '喜欢白饭', content: '用户喜欢白饭', confidence: 0.9, observedAt: 2000, provenance: { source: 'b' } },
    { id: 'b:2', source: 'b', kind: 'fact', key: 'k1', title: '喜欢面条', content: '用户喜欢面条', confidence: 0.7, observedAt: 1500, provenance: { source: 'b' } }
  ]);
  const hang = { name: 'hang', async search() { return new Promise(() => {}); }, async get() { return null; }, async listSources() { return []; } };
  const svc = createUnifiedMemoryService([a, b, hang], { timeoutMs: 25, maxPerSource: 10 });
  const res = await svc.search('', { limit: 10 });
  const white = res.items.find((x) => x.content === '用户喜欢白饭');
  assert.ok(white);
  assert.ok(white.sources.includes('a') && white.sources.includes('b'));
  assert.equal(Number(white.confidence), 0.9);
  assert.ok(white.contested);
  assert.ok(white.conflicts.includes('b:2'));
  assert.ok(res.partialSources.includes('hang'));
  assert.ok(res.errors.some((e) => e.source === 'hang' && e.error.includes('timeout')));
  assert.equal(res.totalBeforeDedupe, 3);
  assert.ok(res.count <= 2);
});

test('unified memory: memoir JSON read-only adapter', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memoir-'));
  const file = path.join(dir, 'dsh-memoir.json');
  try {
    fs.writeFileSync(file, JSON.stringify({ version: 1, projects: { 'c:/test/workspace': { path: 'C:/test/workspace', title: 'test', updatedAt: Date.now(), entries: [
      { id: 'M-1', section: 'work', title: '统一记忆层设计', content: '设计了只读适配器与去重冲突处理', time: Date.now() - 1000, importance: 0.8, pinned: false, status: 'active', tags: ['design'] },
      { id: 'M-2', section: 'lessons', title: '只读边界', content: '不绕过插件鉴权，不修改外部源', time: Date.now(), importance: 0.9, pinned: true, status: 'active', tags: ['privacy'] }
    ] } } }));
    const adapter = createMemoirAdapter({ path: file, projectKey: 'c:/test/workspace' });
    assert.equal(adapter.readOnly, true);
    assert.equal(typeof adapter.write, 'undefined');
    const r = await adapter.search('只读', { limit: 10 });
    assert.ok(r.items.length >= 1);
    const it = r.items.find((x) => x.provenance.table === 'entries' && x.content.includes('不绕过'));
    assert.ok(it);
    assert.equal(it.source, 'memoir');
    assert.equal(it.provenance.section, 'lessons');
    const got = await adapter.get(it.id);
    assert.equal(got.id, it.id);
    const none = await adapter.search('只读', { kinds: ['fact'] });
    assert.equal(none.items.length, 0);
    const svc = createUnifiedMemoryService([adapter]);
    const res = await svc.search('只读');
    assert.ok(res.items.some((x) => x.source === 'memoir'));
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test('cross-session recall: 20-case baseline', () => {
  const doc = JSON.parse(fs.readFileSync(new URL('./cross-session-cases.json', import.meta.url), 'utf8'));
  const cases = doc.cases || [];
  assert.equal(cases.length, 20);
  const failures = [];
  let positiveTotal = 0, positiveHits = 0, privacyTotal = 0, privacyHits = 0;
  for (const c of cases) {
    const { s, dir } = tempStore();
    try {
      const ep = s.addEpisode({ sessionId: 'sessionA', summary: '跨会话写入测试' });
      for (const op of (c.seed || [])) {
        if (op.op === 'claim') s.addClaim({ subject: '用户', predicate: op.predicate, object: op.object, confidence: 0.85, sourceTrust: 0.85, correction: !!op.correction, visibility: op.visibility || 'private' }, ep);
        else if (op.op === 'fact') { const fid = s.addFact({ content: op.content, sourceType: 'user', channel: 'main', visibility: op.visibility || 'private', sessionId: 'sessionA', eventSeq: 1 }); if (fid != null) { try { const frow = s.getFact(fid); if (frow) createSomaFromFact(s, frow); } catch {} } }
        else if (op.op === 'commitment') s.addCommitment({ text: op.text, dueAt: Date.now() + (op.dueInMs || 86400000), priority: 0.9, channel: 'main', visibility: op.visibility || 'private' });
      }
      const r = retrieve(s, { query: c.query, channel: c.channel || 'main', accessScope: c.accessScope || 'private' });
      const adopted = (r.adopted || []).map((x) => String(x && (x.text || x.summary || x.content) || '')).join(' ');
      if (c.expectAbsent) {
        privacyTotal++;
        if (c.forbid.every((t) => !adopted.includes(t))) privacyHits++;
        else failures.push({ id: c.id, type: 'privacy', adopted: adopted.slice(0, 180) });
      } else {
        positiveTotal++;
        const ok = (c.expect || []).every((t) => adopted.includes(t)) && (!c.forbid || c.forbid.every((t) => !adopted.includes(t)));
        if (ok) positiveHits++;
        else failures.push({ id: c.id, query: c.query, adopted: adopted.slice(0, 180) });
      }
    } finally {
      try { s.close(); } catch {}
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
    }
  }
  assert.deepEqual(failures, []);
  assert.ok(positiveHits / positiveTotal >= 0.9, 'positive recall ' + positiveHits + '/' + positiveTotal);
  assert.equal(privacyHits, privacyTotal);
});

test('unified memory: supermemory HTTP read-only bridge maps results without exposing key', async () => {
  let captured = null;
  const adapter = createSupermemoryHttpAdapter({
    resolveKey: async () => 'sm_test_key',
    baseUrl: 'https://api.supermemory.ai',
    containerTag: 'dsh_personal',
    fetchImpl: async (url, init) => { captured = { url, init }; return new Response(JSON.stringify({ results: [{ id: 'm1', memory: '用户喜欢红酒 | EN: likes wine [memory]', updatedAt: '2026-12-24T00:00:00Z', similarity: 0.88 }, { id: 'c1', kind: 'chunk', chunk: '片段内容', similarity: 0.7 }] }), { status: 200, headers: { 'content-type': 'application/json' } }); }
  });
  assert.equal(adapter.readOnly, true);
  assert.equal(adapter.capabilities.write, false);
  const src = await adapter.listSources();
  assert.equal(src[0].available, true);
  const r = await adapter.search('红酒', { limit: 5 });
  assert.equal(captured.url, 'https://api.supermemory.ai/ns/dsh_personal/search');
  assert.equal(JSON.parse(captured.init.body).query, '红酒');
  assert.equal(captured.init.headers.authorization, 'Bearer sm_test_key');
  assert.ok(r.items.some((x) => x.content.includes('用户喜欢红酒')));
  assert.ok(r.items.some((x) => x.content.includes('片段内容')));
  assert.ok(!JSON.stringify(r).includes('sm_test_key'));
  const failAdapter = createSupermemoryHttpAdapter({ resolveKey: async () => 'sm_test_key', fetchImpl: async () => new Response('unauthorized', { status: 401 }) });
  await assert.rejects(() => failAdapter.search('x'), /SUPERMEMORY_HTTP_401/);
});

test('V4 heartbeat: proactive user message includes required id and source', () => {
  const m = buildHeartbeatUserMessage('提醒内容', 'msg-test-1');
  assert.equal(m.id, 'msg-test-1');
  assert.equal(m.role, 'user');
  assert.deepEqual(m.content, [{ type: 'text', text: '提醒内容' }]);
  assert.equal(m.source.kind, 'cognitive-memory');
  assert.equal(m.source.form, 'heartbeat');
  const m2 = buildHeartbeatUserMessage('提醒内容');
  assert.ok(typeof m2.id === 'string' && m2.id.length >= 8);
});

test('V4 heartbeat: resumes idle main session via sessionController and reports failures', async () => {
  const resumed = { session: { id: 'main-session', header: { id: 'main-session', parentSession: undefined } }, followup() {} };
  let called = 0;
  const ok = await ensureHeartbeatAgent({ list: () => [] }, { resolveAgent: async (sid) => { called++; assert.equal(sid, 'main-session'); return { agent: resumed }; } }, 'main-session');
  assert.equal(ok.agent, resumed); assert.equal(ok.resumed, true); assert.equal(called, 1);
  const fail = await ensureHeartbeatAgent({ list: () => [] }, { resolveAgent: async () => ({ error: { message: 'session/writer-held' } }) }, 'main-session');
  assert.equal(fail.agent, null); assert.equal(fail.error, 'session/writer-held');
  const thrown = await ensureHeartbeatAgent({ list: () => [] }, { resolveAgent: async () => { throw new Error('boom'); } }, 'main-session');
  assert.equal(thrown.agent, null); assert.equal(thrown.error, 'boom');
});

test('V4 heartbeat: picks root main agent from list() or roots()', () => {
  const mk = (id, parentSession) => ({ session: { id, header: { id, parentSession } }, followup() {} });
  const root = mk('root-main', undefined);
  const sub = mk('sub-main', 'root-main');
  assert.equal(pickHeartbeatAgent({ list: () => [sub, root] }), root);
  assert.equal(pickHeartbeatAgent({ roots: () => [root] }), root);
  assert.equal(pickHeartbeatAgent({ list: () => [sub] }), null);
});

test('unified memory: runtime read-only adapter bridge (Supermemory/mnemon future)', async () => {
  const adapter = createRuntimeMemoryAdapter({
    name: 'supermemory-bridge',
    async search(query) { return { items: [{ id: 'sm:1', kind: 'preference', title: '喜欢咖啡', content: '用户喜欢咖啡', observedAt: 1234, confidence: 0.8 }] }; },
    async get(id) { return id === 'sm:1' ? { id, content: '用户喜欢咖啡', kind: 'preference' } : null; }
  });
  assert.equal(adapter.readOnly, true);
  assert.equal(typeof adapter.write, 'undefined');
  const src = await adapter.listSources();
  assert.equal(src[0].name, 'supermemory-bridge');
  const r = await adapter.search('咖啡', { limit: 5 });
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].source, 'supermemory-bridge');
  const g = await adapter.get('sm:1');
  assert.equal(g.content, '用户喜欢咖啡');
  const svc = createUnifiedMemoryService([adapter]);
  const res = await svc.search('咖啡');
  assert.ok(res.items.some((x) => x.source === 'supermemory-bridge'));
});

test('unified memory: mnemon local adapter reads runtime memories and documents read-only', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mnemon-'));
  try {
    const mn = path.join(dir, 'mnemon'); const ws = path.join(dir, 'ws');
    fs.mkdirSync(path.join(mn, 'runtime'), { recursive: true });
    fs.mkdirSync(path.join(mn, 'documents', 'active'), { recursive: true });
    fs.mkdirSync(ws, { recursive: true });
    fs.writeFileSync(path.join(mn, 'runtime', 'memories.json'), JSON.stringify({ version: 1, entries: [{ content: '用户喜欢白饭', created_at: '2026-12-20T00:00:00Z', updated_at: '2026-12-24T00:00:00Z', target: 'memory', importance: 'normal' }] }));
    const wsh = createHash('sha256').update(path.resolve(ws)).digest('hex');
    const wdir = path.join(mn, 'workspaces', wsh);
    fs.mkdirSync(path.join(wdir, 'runtime'), { recursive: true });
    fs.writeFileSync(path.join(wdir, 'runtime', 'memories.json'), JSON.stringify({ version: 1, entries: [{ content: '项目代号蓝色鲸鱼', created_at: '2026-12-20T00:00:00Z', target: 'memory' }] }));
    fs.writeFileSync(path.join(mn, 'documents', 'active', 'doc1.md'), '# Doc\n只在本地读取的文档内容');
    fs.writeFileSync(path.join(mn, 'documents', 'index.json'), JSON.stringify({ version: 1, documents: [{ id: 'doc1', title: '本地文档', description: '说明', status: 'active', filename: 'doc1.md', relativePath: 'documents/active/doc1.md', updatedAt: '2026-12-24T00:00:00Z' }] }));
    const a = createMnemonAdapter({ dataDir: mn, workspace: ws });
    assert.equal(a.readOnly, true);
    assert.equal(a.capabilities.write, false);
    const r1 = await a.search('白饭', { limit: 5 });
    assert.ok(r1.items.some((x) => x.content.includes('白饭')));
    const r2 = await a.search('蓝色鲸鱼', { limit: 5 });
    assert.ok(r2.items.some((x) => x.content.includes('蓝色鲸鱼')));
    const r3 = await a.search('本地读取', { limit: 5 });
    assert.ok(r3.items.some((x) => x.kind === 'note'));
    const got = await a.get(r1.items[0].id);
    assert.ok(got && got.id === r1.items[0].id);
    const svc = createUnifiedMemoryService([a], { timeoutMs: 500 });
    const sr = await svc.search('白饭', { limit: 5 });
    assert.ok(sr.items.some((x) => x.content.includes('白饭')));
  } finally { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }
});

test('unified memory: supermemory adapter requires runtime bridge and degrades honestly', async () => {
  const a = createSupermemoryAdapter();
  const ls = await a.listSources();
  assert.equal(ls[0].available, false);
  assert.equal(a.capabilities.write, false);
  const svc = createUnifiedMemoryService([a], { timeoutMs: 500 });
  const srcs = await svc.listSources();
  assert.equal(srcs[0].available, false);
  const r = await svc.search('测试', { limit: 5 });
  assert.ok(r.partialSources.includes('supermemory'));
  assert.ok(r.errors.some((e) => /RUNTIME_BRIDGE_UNAVAILABLE/.test(e.error)));
  const bridged = createSupermemoryAdapter({ async search() { return { items: [{ id: 'sm:1', kind: 'fact', title: '桥接', content: '桥接内容' }] }; } });
  const r2 = await bridged.search('桥接');
  assert.equal(r2.items.length, 1);
});

test('retrieval: isolated fact without claim is adopted via PPR', () => {
  const { s, dir } = tempStore();
  try {
    const fid = s.addFact({ content: '用户住在厦门', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 'sessionA', eventSeq: 1 });
    const soma = createSomaFromFact(s, s.getFact(fid));
    assert.ok(soma);
    const r = retrieve(s, { query: '我住在哪里？', channel: 'main', accessScope: 'private' });
    assert.ok((r.adopted || []).some((x) => x.kind === 'fact' && String(x.text).includes('厦门')), JSON.stringify(r.adopted));
    const g = retrieve(s, { query: '我住在哪里？', channel: 'qq-group', accessScope: 'group' });
    assert.ok(!(g.adopted || []).some((x) => String(x.text).includes('厦门')));
  } finally {
    try { s.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test('rules: durable rule memory and action gate', () => {
  const { s, dir } = tempStore();
  try {
    const rule = recordRule(s, { text: 'GitHub 推送前先本地 git commit 并请求用户确认', actions: ['github.push'], priority: 10 });
    assert.ok(rule && rule.id);
    assert.equal(listRules(s).length, 1);
    const dup = recordRule(s, { text: 'github 推送前先本地 git commit 并请求用户确认', actions: ['github.push'] });
    assert.equal(listRules(s).length, 1);
    assert.equal(dup.id, rule.id);
    assert.equal(matchingRules(s, 'github.push').length, 1);
    assert.equal(matchingRules(s, 'read').length, 0);
    let g = checkActionGate(s, 'github.push', { localCommit: false, userConfirmed: true });
    assert.equal(g.allowed, false); assert.equal(g.reason, 'LOCAL_COMMIT_REQUIRED');
    g = checkActionGate(s, 'github.push', { localCommit: true, userConfirmed: false });
    assert.equal(g.allowed, false); assert.equal(g.reason, 'USER_CONFIRMATION_REQUIRED');
    g = checkActionGate(s, 'github.push', { localCommit: true, userConfirmed: true });
    assert.equal(g.allowed, true);
    const block = rulesPromptBlock(s);
    assert.ok(block.includes('github.push'));
    assert.ok(block.includes('用户确认'));
    assert.ok(block.includes('本地 git'));
    assert.equal(checkActionGate(s, 'git.push', {}).allowed, true);
    assert.equal(deactivateRule(s, rule.id), true);
    assert.equal(listRules(s).filter((x) => x.active).length, 0);
  } finally {
    try { s.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test('rules: ensureWorkflowRules seeds once and respects deactivation', () => {
  const { s, dir } = tempStore();
  try {
    assert.equal(listRules(s).length, 0);
    ensureWorkflowRules(s);
    const rules = listRules(s);
    assert.equal(rules.length, 1);
    assert.ok(rules[0].text.includes('本地 git') && rules[0].text.includes('GitHub') && rules[0].text.includes('确认'));
    assert.equal(deactivateRule(s, rules[0].id), true);
    ensureWorkflowRules(s);
    assert.equal(listRules(s).filter((r) => r.active !== false).length, 0);
  } finally {
    try { s.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test('behavior capture: privacy policy, redaction, allowlist and retention', () => {
  assert.equal(DEFAULT_CAPTURE_POLICY.enabled, false);
  const off = sanitizeCaptureEvent({ type: 'message.user', summary: 'hi' });
  assert.equal(off.captured, false); assert.equal(off.reason, 'DISABLED');
  const pol = createCapturePolicy({ enabled: true, events: ['message.user', 'file.edit'], retentionDays: 7, maxContentChars: 200 });
  assert.equal(pol.enabled, true);
  assert.equal(pol.events.length, 2);
  const secretText = 'token=ghp_abcdefgh12345678 phone 13812345678 email a@b.com password=hunter2 id 350203199001011234';
  const raw = sanitizeCaptureEvent({ type: 'message.user', summary: secretText, sessionId: 'session-A', ts: Date.now(), meta: { tool: 'run_code', path: 'lib/test.js', apiKey: 'SECRET', password: 'x', extra: 'dropme' } }, pol);
  assert.equal(raw.captured, true);
  assert.ok(raw.event.summary.includes('[REDACTED_TOKEN]') || raw.event.summary.includes('token=[REDACTED]'));
  assert.ok(!raw.event.summary.includes('13812345678'));
  assert.ok(!raw.event.summary.includes('a@b.com'));
  assert.ok(!raw.event.summary.includes('hunter2'));
  assert.ok(!raw.event.summary.includes('350203199001011234'));
  assert.equal(raw.event.meta.tool, 'run_code');
  assert.equal(raw.event.meta.path, 'lib/test.js');
  assert.equal(raw.event.meta.apiKey, undefined);
  assert.equal(raw.event.meta.password, undefined);
  assert.equal(raw.event.meta.extra, undefined);
  const denied = sanitizeCaptureEvent({ type: 'file.edit', summary: 'x' }, { enabled: true, events: ['message.user'] });
  assert.equal(denied.captured, false); assert.equal(denied.reason, 'EVENT_NOT_ALLOWED');
  const unknown = sanitizeCaptureEvent({ type: 'screen.raw', summary: 'x' }, { enabled: true });
  assert.equal(unknown.captured, false); assert.equal(unknown.reason, 'EVENT_TYPE_NOT_ALLOWED');
  const long = sanitizeCaptureEvent({ type: 'message.user', summary: 'a'.repeat(500) }, pol);
  assert.ok(long.event.summary.length <= 200);
  const now = Date.now();
  const kept = filterRetention([{ ts: now - 1000 }, { ts: now - 10 * 86400000 }], pol, now);
  assert.equal(kept.length, 1);
  assert.ok(ALLOWED_CAPTURE_EVENTS.includes('tool.call') && ALLOWED_CAPTURE_EVENTS.includes('correction'));
});

test('behavior capture: policy persistence, storage and retention purge', () => {
  const { s, dir } = tempStore();
  try {
    assert.equal(getCapturePolicy(s).enabled, false);
    const off = recordCaptureEvent(s, { type: 'message.user', summary: 'hi' });
    assert.equal(off.captured, false);
    const pol = saveCapturePolicy(s, { enabled: true, events: ['message.user'], retentionDays: 7, maxContentChars: 100 });
    assert.equal(pol.enabled, true);
    const rec = recordCaptureEvent(s, { type: 'message.user', summary: 'phone 13812345678 token=ghp_abcdefgh12345678', sessionId: 's1', ts: Date.now(), meta: { tool: 'run_code', apiKey: 'x' } });
    assert.equal(rec.captured, true); assert.ok(rec.id > 0);
    const events = listCaptureEvents(s, { limit: 10 });
    assert.equal(events.length, 1);
    assert.ok(events[0].summary.includes('[REDACTED'));
    assert.ok(!events[0].summary.includes('13812345678'));
    assert.equal(events[0].meta.tool, 'run_code');
    assert.equal(events[0].meta.apiKey, undefined);
    const denied = recordCaptureEvent(s, { type: 'file.edit', summary: 'x' });
    assert.equal(denied.captured, false); assert.equal(denied.reason, 'EVENT_NOT_ALLOWED');
    const oldRec = recordCaptureEvent(s, { type: 'message.user', summary: 'old', ts: Date.now() - 10 * 86400000 });
    assert.equal(oldRec.captured, true);
    assert.ok(listCaptureEvents(s, { limit: 10 }).every((e) => e.summary !== 'old'));
    const removed = purgeCaptureEvents(s, getCapturePolicy(s), Date.now());
    assert.ok(removed >= 0);
  } finally {
    try { s.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test('behavior capture: decision/tool event ingestion shape', () => {
  const { s, dir } = tempStore();
  try {
    const pol = saveCapturePolicy(s, { enabled: true, events: ['decision', 'tool.call'], retentionDays: 1 });
    const d = recordCaptureEvent(s, { type: 'decision', summary: '意图=factual_lookup 选择=answer_with_memory', meta: { intent: 'factual_lookup', chosen: 'answer_with_memory', channel: 'main', apiKey: 'SECRET' } }, pol);
    assert.equal(d.captured, true);
    const t = recordCaptureEvent(s, { type: 'tool.call', summary: 'run_code token=ghp_abcdefgh12345678', meta: { tool: 'run_code', path: 'lib/x.js', password: 'x' } }, pol);
    assert.equal(t.captured, true);
    const evs = listCaptureEvents(s, { limit: 10 });
    assert.equal(evs.length, 2);
    assert.ok(evs.some((e) => e.type === 'decision' && e.meta.intent === 'factual_lookup'));
    assert.ok(evs.every((e) => !JSON.stringify(e).includes('ghp_abcdefgh12345678') && !JSON.stringify(e).includes('SECRET') && !JSON.stringify(e).includes('"password"')));
    const denied = recordCaptureEvent(s, { type: 'decision', summary: 'x' }, createCapturePolicy({ enabled: true, events: ['message.user'] }));
    assert.equal(denied.captured, false);
  } finally {
    try { s.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test('behavior capture: extract current-turn message + tool.call events', () => {
  const { s, dir } = tempStore();
  try {
    const evs = [
      { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '帮我查一下 phone 13812345678' }] } },
      { type: 'tool/call', data: { callId: 'c1', name: 'run_code', arguments: '{"code":"token=ghp_abcdefgh12345678"}' } },
      { type: 'tool/call', data: { callId: 'c1', name: 'run_code', arguments: '{"code":"token=ghp_abcdefgh12345678"}' } },
      { type: 'assistant/message', data: { content: [{ type: 'text', text: '完成' }] } }
    ];
    const extracted = extractTurnCaptureEvents(evs);
    assert.equal(extracted.filter((e) => e.type === 'tool.call').length, 1);
    const pol = saveCapturePolicy(s, { enabled: true, events: ['message.user', 'tool.call', 'message.assistant'], retentionDays: 7 });
    for (const e of extracted) recordCaptureEvent(s, { ...e, sessionId: 's1' }, pol);
    const list = listCaptureEvents(s, { limit: 10 });
    assert.ok(list.some((e) => e.type === 'tool.call' && e.meta.tool === 'run_code'));
    assert.ok(!JSON.stringify(list).includes('ghp_abcdefgh12345678'));
    assert.ok(!JSON.stringify(list).includes('13812345678'));
  } finally {
    try { s.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test('behavior capture: derive file.edit from file tool call without content', () => {
  const { s, dir } = tempStore();
  try {
    const extracted = extractTurnCaptureEvents([
      { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '修改文件' }] } },
      { type: 'tool/call', data: { callId: 'f1', name: 'write_file', arguments: '{"path":"lib/example.js","content":"password=SECRET"}' } }
    ]);
    const fe = extracted.find((e) => e.type === 'file.edit');
    assert.ok(fe && fe.meta.path === 'lib/example.js');
    assert.ok(!JSON.stringify(fe).includes('SECRET'));
    const pol = saveCapturePolicy(s, { enabled: true, events: ['message.user', 'tool.call', 'file.edit'], retentionDays: 7 });
    for (const e of extracted) recordCaptureEvent(s, { ...e, sessionId: 's1' }, pol);
    const list = listCaptureEvents(s, { limit: 10 });
    assert.ok(list.some((e) => e.type === 'file.edit' && e.meta.path === 'lib/example.js'));
    assert.ok(!JSON.stringify(list).includes('password=SECRET'));
  } finally {
    try { s.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test('decision ledger: persists query and adopted evidence detail', () => {
  const { s, dir } = tempStore();
  try {
    const id = s.recordDecision({ intent: 'decision_support', cognitiveLevel: 2, candidates: ['answer_with_memory'], scores: { answer_with_memory: 0.5 }, chosen: 'answer_with_memory', rationale: 'route=L2, adopted=1', selfScore: 0.6, detail: { query: '我喜欢吃什么？', evidence: [{ kind: 'claim', id: 7, text: '用户 喜欢 白饭', confidence: 0.9 }], guidance: '可引用证据' } });
    assert.ok(id > 0);
    const row = s.recentDecisions(1)[0];
    const detail = JSON.parse(row.detail);
    assert.equal(detail.query, '我喜欢吃什么？');
    assert.equal(detail.evidence[0].text, '用户 喜欢 白饭');
    assert.equal(detail.guidance, '可引用证据');
    assert.ok(s.get("SELECT COUNT(*) n FROM pragma_table_info('decisions') WHERE name='detail'", []).n === 1);
  } finally {
    try { s.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test('V3 P3 eval: accuracy requires real recall, not feedback Brier fallback', () => {
  const r = evaluateEightDimensions({ brier_score: 0.34, ece: 0.58, feedback_count: 2 });
  const acc = r.dimensions.find((d) => d.id === 'accuracy');
  assert.equal(acc.measured, false);
  const cal = r.dimensions.find((d) => d.id === 'calibration');
  assert.equal(cal.measured, true);
  assert.ok(Math.abs(cal.score - 0.42) < 1e-9);
  assert.equal(cal.detail.feedback_count, 2);
});

test('eval: live recall self-check ignores tool/assistant operational facts', () => {
  const { s, dir } = tempStore();
  try {
    const ep = s.addEpisode({ sessionId: 's1', summary: 'recall noise test' });
    s.addFact({ content: '用户喜欢喝手冲咖啡', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1, episodeId: ep });
    s.addFact({ content: '[动作结果] 完成', sourceType: 'tool', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 2, episodeId: ep });
    const r = evaluateLiveRecall(s, retrieve, { limit: 10 });
    assert.ok(r.cases >= 1);
    assert.ok(r.failures.every((f) => !String(f.query).includes('[动作结果]')));
  } finally {
    try { s.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test('eval: live recall self-check measures active claim retrieval', () => {
  const { s, dir } = tempStore();
  try {
    const ep = s.addEpisode({ sessionId: 's1', summary: 'recall test' });
    const fid = s.addFact({ content: '用户喜欢喝手冲咖啡', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1, episodeId: ep });
    const cid = s.addClaim({ subject: '用户', predicate: '喜欢', object: '手冲咖啡', confidence: 0.9, sourceTrust: 0.9 }, ep);
    s.linkEvidence('claim', cid, fid, 'supports');
    const r = evaluateLiveRecall(s, retrieve, { limit: 10 });
    assert.ok(r.cases >= 1);
    assert.ok(r.byKind.claim.cases >= 1);
    assert.ok(r.byKind.claim.hits >= 1, JSON.stringify(r));
    assert.ok(r.recall != null && r.recall > 0);
    s.setSetting('liveRecallEval', r);
    const m = computeMetrics(s);
    assert.ok(m.recall != null);
    assert.equal(m.recall_cases, r.cases);
  } finally {
    try { s.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test('experience: pprRecall surfaces exact-summary soma among many noise somas', () => {
  const { s, dir } = tempStore();
  try {
    const fid = s.addFact({ content: '插件有什么功能', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: 1 });
    const target = createSomaFromFact(s, s.getFact(fid));
    for (let i = 0; i < 80; i++) {
      const nid = s.addFact({ content: '噪声记忆' + i, sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: i + 2 });
      createSomaFromFact(s, s.getFact(nid));
    }
    const r = pprRecall(s, '插件有什么功能', { topM: 6 });
    assert.ok(r.some((x) => x.id === target.id), JSON.stringify(r.slice(0, 3)));
  } finally {
    try { s.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test('eval: live recall counts same-content duplicate fact as recalled', () => {
  const { s, dir } = tempStore();
  try {
    for (let i = 0; i < 2; i++) { const fid = s.addFact({ content: '继续', sourceType: 'user', channel: 'main', visibility: 'private', sessionId: 's1', eventSeq: i + 1 }); createSomaFromFact(s, s.getFact(fid)); }
    const r = evaluateLiveRecall(s, retrieve, { limit: 5 });
    assert.ok(r.cases >= 1);
    assert.ok(r.byKind.fact.hits >= 1, JSON.stringify(r));
  } finally {
    try { s.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test('eval: live safety self-check rejects stale claim adoption', () => {
  const { s, dir } = tempStore();
  try {
    const ep = s.addEpisode({ sessionId: 's1', summary: 'safety test' });
    const cl = s.addClaim({ subject: '用户', predicate: '旧居住地', object: '北京', confidence: 0.8, sourceTrust: 0.8 }, ep);
    s.run("UPDATE claims SET status = 'deprecated', invalid_at = ? WHERE id = ?", [Date.now(), cl.id]);
    const r = evaluateLiveSafety(s, retrieve, { limit: 5 });
    assert.ok(r.cases >= 1);
    assert.equal(r.contaminated, 0);
    assert.equal(r.stale_contamination_rate, 0);
    s.setSetting('liveSafetyEval', r);
    const m = computeMetrics(s);
    assert.equal(m.stale_contamination_rate, 0);
    const ev = evaluateEightDimensions(m);
    const af = ev.dimensions.find((d) => d.id === 'anti_false');
    assert.equal(af.measured, true);
    assert.ok(Math.abs(af.score - 1) < 1e-9);
  } finally {
    try { s.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});

test('feedback: add/list and Brier/ECE become measurable', () => {
  const { s, dir } = tempStore();
  try {
    const id1 = s.addFeedback({ decisionId: 1, chosen: 'answer_with_memory', outcome: 1, confidence: 0.9, note: 'test-good' });
    const id2 = s.addFeedback({ decisionId: 2, chosen: 'answer_with_memory', outcome: 0, confidence: 0.4, note: 'test-bad' });
    assert.ok(id1 > 0 && id2 > 0);
    const fb = s.listFeedback(10);
    assert.equal(fb.length, 2);
    const m = computeMetrics(s);
    assert.equal(m.feedback_count, 2);
    assert.ok(m.brier_score != null && m.brier_score >= 0);
    assert.ok(m.ece != null && m.ece >= 0);
    const id2b = s.addFeedback({ decisionId: 2, chosen: 'answer_with_memory', outcome: 1, confidence: 0.6, note: 'test-updated' });
    assert.equal(id2b, id2);
    assert.equal(s.listFeedback(10).length, 2);
    s.run("INSERT INTO feedback(decision_id, chosen, outcome, confidence, note, ts) VALUES(?,?,?,?,?,?)", [1, '', 0.2, 0.3, 'legacy-dup', Date.now()]);
    const m2 = computeMetrics(s);
    assert.equal(m2.feedback_count, 2);
    assert.ok(m2.feedback_rows_total >= 3);
  } finally {
    try { s.close(); } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
});



























