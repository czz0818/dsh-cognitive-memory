import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const dbPath = process.argv[2] || process.env.COGMEM_DB || path.join(os.homedir(), '.dsh', 'storages', 'cognitive-memory', 'memory.db');
if (!fs.existsSync(dbPath)) { console.error(JSON.stringify({ ok: false, error: 'db_not_found', dbPath })); process.exit(1); }
const db = new DatabaseSync(dbPath, { readOnly: true });
const tableNames = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((x) => x.name));
const has = (t) => tableNames.has(t);
const one = (sql, params = []) => { try { return db.prepare(sql).get(...params); } catch { return null; } };
const all = (sql, params = []) => { try { return db.prepare(sql).all(...params); } catch { return []; } };
const rulesSetting = one("SELECT v FROM settings WHERE k = 'rules_v1'");
let rulesActive = 0;
try { const arr = rulesSetting ? JSON.parse(rulesSetting.v) : []; rulesActive = Array.isArray(arr) ? arr.filter((r) => r.active !== false).length : 0; } catch {}
const detailCol = all("SELECT name FROM pragma_table_info('decisions')").some((x) => x.name === 'detail');
const totalDecisions = Number((one('SELECT COUNT(*) n FROM decisions') || {}).n || 0);
const withDetail = detailCol ? Number((one("SELECT COUNT(*) n FROM decisions WHERE detail IS NOT NULL AND detail <> ''") || {}).n || 0) : 0;
const feedbackRaw = has('feedback') ? all('SELECT * FROM feedback ORDER BY id DESC') : [];
const byDecision = new Map();
for (const f of feedbackRaw) { if (f.decision_id == null) continue; if (!byDecision.has(f.decision_id)) byDecision.set(f.decision_id, f); }
const uniqueFeedback = feedbackRaw.filter((f) => f.decision_id == null) .concat(Array.from(byDecision.values()));
let brier = null, ece = null;
if (uniqueFeedback.length) {
  let b = 0; for (const f of uniqueFeedback) { const c = Number(f.confidence) - Number(f.outcome); b += c * c; }
  brier = Number((b / uniqueFeedback.length).toFixed(4));
  const bins = Array.from({ length: 5 }, () => ({ n: 0, sumC: 0, sumO: 0 }));
  for (const f of uniqueFeedback) { const c = Math.max(0, Math.min(1, Number(f.confidence))); const idx = Math.min(4, Math.floor(c * 5)); bins[idx].n++; bins[idx].sumC += c; bins[idx].sumO += Number(f.outcome); }
  ece = Number(bins.reduce((acc, x) => x.n ? acc + (x.n / uniqueFeedback.length) * Math.abs(x.sumC / x.n - x.sumO / x.n) : acc, 0).toFixed(4));
}
const policyRow = one("SELECT v FROM settings WHERE k = 'capturePolicy'");
let captureEnabled = false, captureEventsAllowed = 0;
try { const p = policyRow ? JSON.parse(policyRow.v) : null; captureEnabled = !!(p && p.enabled); captureEventsAllowed = p && Array.isArray(p.events) ? p.events.length : 0; } catch {}
const captureCounts = has('capture_events') ? all('SELECT type, COUNT(*) n FROM capture_events GROUP BY type ORDER BY n DESC') : [];
const lastEval = has('eval_runs') ? one('SELECT id, ts, metrics FROM eval_runs ORDER BY id DESC LIMIT 1') : null;
let lastEvalMetrics = null; try { lastEvalMetrics = lastEval && lastEval.metrics ? JSON.parse(lastEval.metrics) : null; } catch {}
const checks = {
  rules_active: rulesActive > 0,
  decision_detail_column: detailCol,
  decision_with_detail: withDetail > 0,
  feedback_present: feedbackRaw.length > 0,
  feedback_effective_present: uniqueFeedback.length > 0,
  capture_policy_parsed: !!policyRow,
  capture_events_has_decision: captureCounts.some((x) => x.type === 'decision' && Number(x.n) > 0)
};
const out = { ok: Object.values(checks).every(Boolean), dbPath, checks, warnings: feedbackRaw.length === uniqueFeedback.length ? [] : ['legacy_duplicate_feedback_rows'], rulesActive, decisionDetail: { column: detailCol, total: totalDecisions, withDetail }, feedback: { rawRows: feedbackRaw.length, uniqueDecisions: uniqueFeedback.length, duplicateRows: feedbackRaw.length - uniqueFeedback.length, brier, ece }, capture: { enabled: captureEnabled, allowedEvents: captureEventsAllowed, counts: captureCounts }, lastEval: lastEval ? { id: lastEval.id, ts: lastEval.ts, feedback_count: lastEvalMetrics && lastEvalMetrics.feedback_count, brier_score: lastEvalMetrics && lastEvalMetrics.brier_score, ece: lastEvalMetrics && lastEvalMetrics.ece } : null };
console.log(JSON.stringify(out, null, 2));
process.exitCode = out.ok ? 0 : 1;
