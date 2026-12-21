import { getSoma, tickSomas } from './experience.js';
import { tickNeuromod, neuromodSummary } from './neuromod.js';
import { clip, hashVec, cosine, tokens } from './text.js';
import { writeNotebookEntry } from './notebook.js';

const parseVec = (s) => { try { const v = JSON.parse(s || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };

export function nremReplay(store, opts) {
  const o = opts || {}; const now = Number(o.now) || Date.now();
  const rows = store.all("SELECT id, current_strength, emotion_arousal, stability FROM somas WHERE status = 'active' ORDER BY (current_strength * 0.7 + emotion_arousal * 0.3) DESC LIMIT 20", []);
  let strengthened = 0;
  const top = rows.slice(0, 6);
  for (let i = 0; i < top.length; i++) {
    for (let j = i + 1; j < top.length; j++) {
      const r = store.run("UPDATE tunnels SET weight = MIN(1.0, weight + 0.05), last_co_activation = ?, updated_at = ? WHERE ((from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?)) AND inhibitory = 0", [now, now, top[i].id, top[j].id, top[j].id, top[i].id]);
      if (r.changes) strengthened += Number(r.changes);
    }
    try { store.run("UPDATE somas SET stability = MIN(1.0, stability + 0.02), updated_at = ? WHERE id = ?", [now, top[i].id]); } catch {}
  }
  return { replayed: top.length, strengthened };
}

export function summarizeAndMerge(store, opts) {
  const o = opts || {}; const now = Number(o.now) || Date.now();
  const maxMerges = Math.min(5, Math.max(0, Number(o.maxMerges == null ? 3 : o.maxMerges)));
  const rows = store.all("SELECT * FROM somas WHERE status = 'active' ORDER BY current_strength DESC, id DESC LIMIT 120", []);
  const used = new Set(); let merged = 0;
  for (let i = 0; i < rows.length && merged < maxMerges; i++) {
    const a = rows[i];
    if (Number(a.floor_protected || 0) === 1 || used.has(a.id)) continue;
    for (let j = i + 1; j < rows.length && merged < maxMerges; j++) {
      const b = rows[j];
      if (Number(b.floor_protected || 0) === 1 || used.has(b.id)) continue;
      const va = parseVec(a.embedding_json), vb = parseVec(b.embedding_json);
      let sim = (va.length && va.length === vb.length) ? Math.max(0, cosine(va, vb)) : 0;
      if (sim < 0.55) {
        const ta = new Set(tokens(a.summary)), tb = tokens(b.summary);
        let inter = 0; for (const t of tb) if (ta.has(t)) inter++;
        sim = Math.max(sim, inter / Math.max(1, Math.min(ta.size, tb.length)));
      }
      if (sim < 0.55) continue;
      // merge b into a (non-protected only): version a summary first
      const oldA = getSoma(store, a.id);
      if (!oldA) continue;
      try { store.run("INSERT INTO soma_versions(soma_id, version, summary, created_at, cause) VALUES(?,?,?,?,?)", [a.id, Number(oldA.version || 1), oldA.summary, now, 'sleep_merge']); } catch {}
      const newVersion = Number(oldA.version || 1) + 1;
      const mergedSummary = clip(String(oldA.summary || '') + '；' + String(b.summary || ''), 500);
      store.run("UPDATE somas SET summary = ?, version = ?, updated_at = ?, stability = MIN(1.0, stability + 0.05) WHERE id = ?", [mergedSummary, newVersion, now, a.id]);
      store.run("UPDATE somas SET status = 'dormant', updated_at = ? WHERE id = ?", [now, b.id]);
      try { store.run("INSERT INTO sleep_summaries(period_start, period_end, trigger, summary, version, created_at, meta_json) VALUES(?,?,?,?,?,?,?)", [now - 8 * 3600000, now, o.trigger || 'sleep', mergedSummary, newVersion, now, JSON.stringify({ primary: a.id, mergedSoma: b.id, similarity: Number(sim.toFixed(3)) })]); } catch {}
      used.add(a.id); used.add(b.id); merged++;
      break;
    }
  }
  return { merged, versions: merged };
}

export function runSleepCore(store, opts) {
  const o = opts || {}; const now = Number(o.now) || Date.now();
  const nrem = nremReplay(store, { now });
  const merge = summarizeAndMerge(store, { now, maxMerges: o.maxMerges, trigger: o.trigger || 'sleep' });
  const decay = tickSomas(store, now, { limit: o.limit });
  let bodyClock = null;
  try { bodyClock = tickNeuromod(store, { now, events: { resting: true, sleepHours: o.sleepHours == null ? 1 : Number(o.sleepHours) } }); } catch {}
  // general consolidation summary row (version 1)
  let summaryText = '';
  try {
    const top = store.all("SELECT summary FROM somas WHERE status = 'active' ORDER BY current_strength DESC LIMIT 5", []);
    summaryText = '睡眠整合：NREM 重放 ' + nrem.replayed + ' 胞体，合并 ' + merge.merged + '，衰减 ' + decay.decayed + '，休眠新增 ' + decay.dormant + '。要点：' + top.map((x) => clip(x.summary, 60)).join(' | ');
    store.run("INSERT INTO sleep_summaries(period_start, period_end, trigger, summary, version, created_at, meta_json) VALUES(?,?,?,?,?,?,?)", [now - 8 * 3600000, now, o.trigger || 'sleep', clip(summaryText, 1200), 1, now, JSON.stringify({ nrem, merge, decay, sleepHours: o.sleepHours == null ? 1 : Number(o.sleepHours) })]);
    try { writeNotebookEntry(store, { ts: now, kind: 'sleep', title: '睡眠整合 ' + new Date(now).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }), body: clip(summaryText, 1200), tags: ['sleep', o.trigger || 'sleep'] }); } catch {}
  } catch {}
  return { at: now, trigger: o.trigger || 'sleep', nrem, merge, decay, bodyClock: bodyClock ? { summary: neuromodSummary(bodyClock.state), state: bodyClock.state } : null, summaryText };
}
