import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CognitiveStore } from '../lib/store.js';
import { retrieve } from '../lib/core.js';
import { createSomaFromFact } from '../lib/experience.js';

const cases = JSON.parse(fs.readFileSync(new URL('./cross-session-cases.json', import.meta.url), 'utf8')).cases || [];
const groups = {};
let positiveTotal = 0, positiveHits = 0, privacyTotal = 0, privacyHits = 0;
const failures = [];
for (const c of cases) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'accept-'));
  const s = new CognitiveStore(path.join(dir, 'memory.db'));
  s.init();
  try {
    const ep = s.addEpisode({ sessionId: 'sessionA', summary: '跨会话写入测试' });
    for (const op of (c.seed || [])) {
      if (op.op === 'claim') s.addClaim({ subject: '用户', predicate: op.predicate, object: op.object, confidence: 0.85, sourceTrust: 0.85, correction: !!op.correction, visibility: op.visibility || 'private' }, ep);
      else if (op.op === 'fact') { const fid = s.addFact({ content: op.content, sourceType: 'user', channel: 'main', visibility: op.visibility || 'private', sessionId: 'sessionA', eventSeq: 1 }); if (fid != null) { const frow = s.getFact(fid); if (frow) createSomaFromFact(s, frow); } }
      else if (op.op === 'commitment') s.addCommitment({ text: op.text, dueAt: Date.now() + (op.dueInMs || 86400000), priority: 0.9, channel: 'main', visibility: op.visibility || 'private' });
    }
    const r = retrieve(s, { query: c.query, channel: c.channel || 'main', accessScope: c.accessScope || 'private' });
    const adopted = (r.adopted || []).map((x) => String(x && (x.text || x.summary || x.content) || '')).join(' ');
    const group = String(c.id).split('-')[0];
    groups[group] = groups[group] || { total: 0, pass: 0 };
    groups[group].total++;
    let ok;
    if (c.expectAbsent) { privacyTotal++; ok = c.forbid.every((t) => !adopted.includes(t)); if (ok) privacyHits++; }
    else { positiveTotal++; ok = (c.expect || []).every((t) => adopted.includes(t)) && (!c.forbid || c.forbid.every((t) => !adopted.includes(t))); if (ok) positiveHits++; }
    if (ok) groups[group].pass++; else failures.push({ id: c.id, query: c.query, adopted: adopted.slice(0, 160) });
  } finally { try { s.close(); } catch {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }
}
const out = { cases: cases.length, positive: { hits: positiveHits, total: positiveTotal, rate: Number((positiveHits / positiveTotal).toFixed(3)) }, privacy: { hits: privacyHits, total: privacyTotal, rate: Number((privacyHits / privacyTotal).toFixed(3)) }, groups, failures };
console.log(JSON.stringify(out, null, 2));
if (failures.length) process.exitCode = 1;
