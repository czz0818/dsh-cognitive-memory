import { getNeuromodState, neuromodSummary, neuromodBias } from './neuromod.js';
import { listSomas, somaStats, pprRecall } from './experience.js';
import { clip } from './text.js';
import { listNotebook, listAssets } from './notebook.js';

const BM_CACHE = new WeakMap();

export const BRAIN_REGIONS = [
  { id: 'prefrontal', name: '前额叶', hint: '计划/决策/目标' },
  { id: 'hippocampus', name: '海马', hint: '记忆/时间/场景' },
  { id: 'amygdala', name: '杏仁核', hint: '情绪/显著性' },
  { id: 'temporal', name: '颞叶', hint: '语言/社交/关系' },
  { id: 'occipital', name: '枕叶', hint: '视觉/图片' },
  { id: 'parietal', name: '顶叶', hint: '空间/处境' },
  { id: 'insula', name: '岛叶', hint: '身体/内感受/自我' },
  { id: 'cerebellum', name: '小脑', hint: '习惯/动作/程序' }
];
const REGION_IDS = new Set(BRAIN_REGIONS.map((r) => r.id));
function parseTags(s) { try { const v = JSON.parse(s == null ? '' : s); return Array.isArray(v) ? v : []; } catch { return []; } }
export function regionForSoma(row) {
  const tags = parseTags(row && row.region_tags);
  for (const t of tags) if (REGION_IDS.has(String(t))) return String(t);
  const text = String((row && row.summary) || '');
  if (/(计划|决定|决策|目标|预算|方案|策略|推理|思考)/.test(text)) return 'prefrontal';
  if (/(记得|回忆|事情|上次|昨天|以前|时间|经过)/.test(text)) return 'hippocampus';
  if (Number((row && row.emotion_arousal) || 0) >= 0.4 || /(开心|难过|焦虑|生气|情绪|感受|崩溃|压力)/.test(text)) return 'amygdala';
  if (/(说|聊|语言|名字|朋友|同事|家人|关系|合作)/.test(text)) return 'temporal';
  if ((row && row.modality === 'image') || /(图片|照片|看见|颜色|画面)/.test(text)) return 'occipital';
  if (/(空间|位置|地点|路线|哪里|场景)/.test(text)) return 'parietal';
  if (/(身体|累|饿|疲惫|内感受|自己|我)/.test(text)) return 'insula';
  return 'cerebellum';
}

export function getProjectionState(store) {
  const stt = getNeuromodState(store);
  const sm = neuromodSummary(stt);
  const bias = neuromodBias(stt);
  const counts = somaStats(store);
  const recent = listSomas(store, { limit: 5 });
  const notebook = listNotebook(store, { limit: 3 });
  const recentAssets = listAssets(store, { limit: 5 });
  let attentionFocus = null;
  try { const row = store.get("SELECT id, summary, current_strength FROM somas WHERE status = 'active' ORDER BY current_strength DESC, last_accessed_at DESC LIMIT 1", []); if (row) attentionFocus = { somaId: row.id, summary: clip(row.summary || '', 80), strength: Number(row.current_strength || 0) }; } catch {}
  const paused = (() => { try { return store.getSetting && store.getSetting('v3Paused') === true; } catch { return false; } })();
  const execEnabled = (() => { try { return store.getSetting && store.getSetting('v3TicketsExecute') === true; } catch { return false; } })();
  return {
    generatedAt: Date.now(),
    readOnly: true,
    topbar: {
      mode: sm.mode, label: sm.label,
      activeSomas: Number((counts.counts && counts.counts.active) || 0),
      dormantSomas: Number((counts.counts && counts.counts.dormant) || 0),
      forgottenSomas: Number((counts.counts && counts.counts.forgotten) || 0),
      effectiveTunnels: Number(counts.tunnels || 0),
      fatigue: Number(stt.fatigue || 0), sleep_debt: Number(stt.sleep_debt || 0), cognitive_load: Number(stt.cognitive_load || 0),
      focused: !!sm.focused, high_sleep_pressure: !!sm.high_sleep_pressure
    },
    neuromod: { da: stt.da, ne: stt.ne, ach: stt.ach, sht: stt.sht, valence: stt.valence, arousal: stt.arousal, boredom: stt.boredom, desire: stt.desire, conflict: stt.conflict, idle_time: stt.idle_time, self_confidence: stt.self_confidence, mode: sm.mode, label: sm.label, summary: sm.summary, focused: sm.focused, high_sleep_pressure: sm.high_sleep_pressure, quiet_window: sm.quiet_window, unanswered_backoff: sm.unanswered_backoff },
    bias,
    somas: { active: counts.counts.active || 0, dormant: counts.counts.dormant || 0, forgotten: counts.counts.forgotten || 0, total: counts.total, tunnels: counts.tunnels || 0 },
    recentSomas: recent.map((x) => ({ id: x.id, summary: clip(x.summary || '', 100), status: x.status, current_strength: x.current_strength, floor_protected: x.floor_protected, region: regionForSoma({ summary: x.summary, region_tags: JSON.stringify(x.region_tags || []), modality: x.modality }), created_at: x.created_at })),
    attentionFocus,
    notebook,
    recentAssets,
    flags: { paused, ticketsExecuteEnabled: execEnabled, projectionReadOnly: true }
  };
}

export function getBrainmap(store, opts) {
  const o = opts || {};
  const lod = Math.max(1, Math.min(3, Number(o.lod) || 1));
  const limit = Math.max(1, Math.min(200, Number(o.limit) || 40));
  if (o.cache) { const cached = BM_CACHE.get(store); if (cached && cached.key === lod + ':' + limit && Date.now() - cached.t < 1500) return cached.value; }
  const rows = store.all("SELECT id, summary, current_strength, status, region_tags, modality, emotion_valence, emotion_arousal, floor_protected, created_at FROM somas WHERE status IN ('active','dormant') ORDER BY current_strength DESC, id DESC LIMIT 500", []);
  const regionBuckets = new Map(BRAIN_REGIONS.map((r) => [r.id, { ...r, count: 0, active: 0, sum: 0 }]));
  const enriched = [];
  for (const r of rows) {
    const region = regionForSoma(r);
    const b = regionBuckets.get(region);
    if (b) { b.count++; if (r.status === 'active') b.active++; b.sum += Number(r.current_strength || 0); }
    enriched.push({ r, region });
  }
  const nodes = enriched.slice(0, limit).map(({ r, region }) => ({
    somaId: r.id, id: r.id, label: clip(r.summary || '', 60), summary: clip(r.summary || '', 240), region, modality: r.modality || '', created_at: r.created_at || null,
    size: Number(r.current_strength || 0), opacity: r.status === 'active' ? 1 : 0.4,
    color: region, status: r.status, strength: Number(r.current_strength || 0),
    emotion_valence: r.emotion_valence, emotion_arousal: r.emotion_arousal, floor_protected: r.floor_protected
  }));
  const idSet = new Set(nodes.map((n) => n.somaId));
  let edges = [];
  try {
    const raw = store.all("SELECT from_id, to_id, weight, tunnel_type, inhibitory FROM tunnels ORDER BY weight DESC LIMIT 400", []);
    edges = raw.filter((e) => idSet.has(e.from_id) && idSet.has(e.to_id)).slice(0, 240).map((e) => ({ from: e.from_id, to: e.to_id, weight: e.weight, type: e.tunnel_type, inhibitory: e.inhibitory }));
  } catch {}
  const layout = { prefrontal: [160, 36], hippocampus: [76, 66], amygdala: [42, 112], temporal: [78, 160], occipital: [160, 190], parietal: [242, 160], insula: [278, 112], cerebellum: [244, 66] };
  const perRegion = new Map();
  for (const n of nodes) {
    const c = layout[n.region] || [160, 110];
    const arr = perRegion.get(n.region) || []; const idx = arr.length; arr.push(n); perRegion.set(n.region, arr);
    const angle = (idx / Math.max(1, 6)) * Math.PI * 2 + (String(n.region).length * 0.13);
    const radius = 7 + (idx % 3) * 3;
    n.x = Math.round(c[0] + Math.cos(angle) * radius);
    n.y = Math.round(c[1] + Math.sin(angle) * radius);
  }
  const regions = BRAIN_REGIONS.map((r) => { const b = regionBuckets.get(r.id); const c = layout[r.id] || [160, 110]; return { id: r.id, name: r.name, hint: r.hint, cx: c[0], cy: c[1], count: b.count, active: b.active, avgStrength: b.count ? Number((b.sum / b.count).toFixed(3)) : 0, development: b.count ? Number(Math.min(1, (b.active + 0.3 * (b.count - b.active)) / 10 + (b.sum / b.count) * 0.3).toFixed(3)) : 0 }; });
  if (lod >= 2) {
    const MAC = { front: { name: '前额/颞叶', cx: 110, cy: 50 }, memory: { name: '海马/杏仁核', cx: 70, cy: 140 }, sensory: { name: '枕/顶/岛叶', cx: 230, cy: 140 }, motor: { name: '小脑/程序', cx: 250, cy: 50 } };
    const macroOf = (reg) => (reg === 'prefrontal' || reg === 'temporal') ? 'front' : (reg === 'hippocampus' || reg === 'amygdala') ? 'memory' : (reg === 'cerebellum' ? 'motor' : 'sensory');
    const gMap = new Map();
    for (const e of enriched) {
      const gid = lod === 2 ? e.region : macroOf(e.region);
      const base = lod === 2 ? (layout[e.region] || [160, 110]) : [MAC[gid].cx, MAC[gid].cy];
      const name = lod === 2 ? ((BRAIN_REGIONS.find((x) => x.id === gid) || {}).name || gid) : MAC[gid].name;
      const g = gMap.get(gid) || { somaId: gid, id: gid, label: name, region: gid, kind: lod === 2 ? 'region_cluster' : 'macro_cluster', count: 0, active: 0, sum: 0, x: base[0], y: base[1], cx: base[0], cy: base[1] };
      g.count++; if (e.r.status === 'active') g.active++; g.sum += Number(e.r.current_strength || 0);
      gMap.set(gid, g);
    }
    const clusterNodes = Array.from(gMap.values()).map((g) => ({ ...g, strength: Number((g.sum / Math.max(1, g.count)).toFixed(3)), size: Number((g.sum / Math.max(1, g.count)).toFixed(3)), opacity: 1, status: 'active', cluster: true }));
    const somaToGroup = new Map(enriched.map((e) => [Number(e.r.id), lod === 2 ? e.region : macroOf(e.region)]));
    const agg = new Map();
    try {
      const raw = store.all("SELECT from_id, to_id, weight, inhibitory FROM tunnels WHERE inhibitory = 0 ORDER BY weight DESC LIMIT 600", []);
      for (const t of raw) {
        const a = somaToGroup.get(Number(t.from_id)); const b = somaToGroup.get(Number(t.to_id));
        if (!a || !b || a === b) continue;
        const key = a < b ? a + '|' + b : b + '|' + a;
        const cur = agg.get(key) || { from: a < b ? a : b, to: a < b ? b : a, weight: 0, count: 0, type: 'cluster' };
        cur.weight = Number((cur.weight + Number(t.weight || 0)).toFixed(3)); cur.count++;
        agg.set(key, cur);
      }
    } catch {}
    const clusterEdges = Array.from(agg.values()).sort((x, y) => y.weight - x.weight).slice(0, 120).map((e) => ({ ...e, weight: Number((e.weight / Math.max(1, e.count)).toFixed(3)) }));
    const out2 = { generatedAt: Date.now(), readOnly: true, lod, limit, regions, nodes: clusterNodes, edges: clusterEdges, totalSomas: rows.length, renderedNodes: clusterNodes.length, renderedEdges: clusterEdges.length, clustered: true };
    if (o.cache) { try { BM_CACHE.set(store, { key: lod + ':' + limit, t: Date.now(), value: out2 }); } catch {} }
    return out2;
  }
  const out1 = { generatedAt: Date.now(), readOnly: true, lod, limit, regions, nodes, edges, totalSomas: rows.length, renderedNodes: nodes.length, renderedEdges: edges.length };
  if (o.cache) { try { BM_CACHE.set(store, { key: lod + ':' + limit, t: Date.now(), value: out1 }); } catch {} }
  return out1;
}

export function getHypergraph(store, opts) {
  const o = opts || {};
  const perCluster = Math.max(1, Math.min(200, Number(o.perCluster) || 20));
  const rows = store.all("SELECT id, summary, current_strength, status, region_tags, modality, emotion_valence, emotion_arousal FROM somas WHERE status IN ('active','dormant') ORDER BY current_strength DESC, id DESC LIMIT 500", []);
  const map = new Map();
  for (const r of rows) {
    const reg = regionForSoma(r);
    const name = (BRAIN_REGIONS.find((x) => x.id === reg) || {}).name || reg;
    const g = map.get(reg) || { id: reg, label: name, region: reg, somaIds: [], size: 0, avgStrength: 0, sum: 0 };
    if (g.somaIds.length < perCluster) { g.somaIds.push(Number(r.id)); g.sum += Number(r.current_strength || 0); g.size = g.somaIds.length; g.avgStrength = Number((g.sum / g.size).toFixed(3)); }
    map.set(reg, g);
  }
  let tunnels = []; try { tunnels = store.all("SELECT from_id, to_id, weight, tunnel_type FROM tunnels WHERE inhibitory = 0 ORDER BY weight DESC LIMIT 600", []); } catch {}
  const hyperedges = [];
  for (const g of map.values()) {
    const ids = new Set(g.somaIds);
    const links = tunnels.filter((t) => ids.has(Number(t.from_id)) || ids.has(Number(t.to_id)));
    if (!links.length) continue;
    const avgW = links.reduce((a, t) => a + Number(t.weight || 0), 0) / links.length;
    hyperedges.push({ id: 'hyper:' + g.id, label: g.label + '功能簇', region: g.region, somaIds: g.somaIds.slice(0, 30), weight: Number(avgW.toFixed(3)), tunnelCount: links.length, type: 'functional_cluster' });
  }
  return { generatedAt: Date.now(), readOnly: true, clusters: Array.from(map.values()).map((g) => ({ ...g, size: g.somaIds.length })), hyperedges, totalSomas: rows.length, clusterCount: map.size, hyperedgeCount: hyperedges.length };
}

export function getRecallChip(store, query, opts) {
  const o = opts || {};
  const q = String(query || '').trim();
  if (!q) return { generatedAt: Date.now(), query: '', activated: [], total: 0, readOnly: true };
  const topM = Math.min(20, Math.max(1, Number(o.topM) || 8));
  let ppr = [];
  try { ppr = pprRecall(store, q, { topM, now: Number(o.now) || Date.now() }); } catch { ppr = []; }
  const activated = ppr.map((x) => ({ somaId: x.somaId, id: x.id, summary: x.summary, activation: x.activation, status: x.status, current_strength: x.current_strength, floor_protected: x.floor_protected, path: x.path || [], pathSummaries: (x.path || []).map((id) => { try { const r = store.get("SELECT summary FROM somas WHERE id = ?", [id]); return r ? clip(r.summary, 80) : ''; } catch { return ''; } }) }));
  return { generatedAt: Date.now(), query: q, activated, total: activated.length, readOnly: true };
}

export function getSelfSummary(store) {
  const bm = getBrainmap(store, { limit: 1 });
  const stt = getNeuromodState(store);
  const sm = neuromodSummary(stt);
  let anchorRow = null; try { anchorRow = store.latestAnchor ? store.latestAnchor() : null; } catch {}
  let traits = [];
  try { const rows = store.listTraits ? store.listTraits({}) : []; traits = rows.filter((t) => t.status === 'active').slice(0, 12).map((t) => ({ id: t.id, kind: t.kind, text: clip(t.text || '', 100), confidence: Number(t.confidence || 0), strength: Number(t.strength || 0), evidence_count: Number(t.evidence_count || 0), context: t.context || '' })); } catch {}
  let sleep = [];
  try { sleep = store.all("SELECT id, period_end, trigger, summary, version FROM sleep_summaries ORDER BY id DESC LIMIT 3", []).map((s) => ({ id: s.id, ts: s.period_end, trigger: s.trigger, summary: clip(s.summary || '', 120), version: s.version })); } catch {}
  let commitments = []; try { commitments = store.all("SELECT id, text, due_at FROM commitments WHERE status = 'open' ORDER BY due_at IS NULL, due_at ASC LIMIT 5", []); } catch {}
  let decisions = []; try { decisions = store.recentDecisions ? store.recentDecisions(5).map((d) => ({ id: d.id, ts: d.ts, intent: d.intent, chosen: d.chosen })) : []; } catch {}
  const counts = somaStats(store);
  const regions = bm.regions.map((r) => ({ id: r.id, name: r.name, count: r.count, active: r.active, avgStrength: r.avgStrength, development: r.development }));
  const avgDev = regions.reduce((a, r) => a + Number(r.development || 0), 0) / 8;
  const topSomas = listSomas(store, { limit: 5 }).map((s) => ({ id: s.id, summary: clip(s.summary || '', 90), status: s.status, strength: Number(s.current_strength || 0), floor_protected: s.floor_protected }));
  const notebook = listNotebook(store, { limit: 3 });
  const recentAssets = listAssets(store, { limit: 5 });
  let openCommitments = commitments;
  let activeClaims = 0; try { activeClaims = Number(store.get("SELECT COUNT(*) AS n FROM claims WHERE status = 'active'", []).n || 0); } catch {}
  return {
    generatedAt: Date.now(), readOnly: true,
    anchor: anchorRow ? clip(anchorRow.content, 600) : '',
    anchorVersion: anchorRow ? anchorRow.version : null,
    identityStatement: anchorRow ? clip(anchorRow.content, 160) : '（尚未设置身份锚点）',
    neuromod: { mode: sm.mode, label: sm.label, summary: sm.summary, da: stt.da, ne: stt.ne, ach: stt.ach, sht: stt.sht, fatigue: stt.fatigue, sleep_debt: stt.sleep_debt },
    traits, regions, averageRegionDevelopment: Number(avgDev.toFixed(3)),
    topSomas, sleepSummaries: sleep, notebook, recentAssets, openCommitments, recentDecisions: decisions, activeClaims,
    counts: { activeSomas: Number((counts.counts || {}).active || 0), dormantSomas: Number((counts.counts || {}).dormant || 0), forgottenSomas: Number((counts.counts || {}).forgotten || 0), tunnels: Number(counts.tunnels || 0), notebook: notebook.length, assets: recentAssets.length }
  };
}

