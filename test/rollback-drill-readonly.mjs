import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const srcPath = process.argv[2] || process.env.COGMEM_DB || path.join(os.homedir(), '.dsh', 'storages', 'cognitive-memory', 'memory.db');
const result = { ok: false, srcPath };
let tmpDir = null;
try {
  if (!fs.existsSync(srcPath)) throw new Error('source_db_not_found');
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cogmem-rollback-'));
  const snapshotPath = path.join(tmpDir, 'snapshot.db');
  const workPath = path.join(tmpDir, 'work.db');
  const restoredPath = path.join(tmpDir, 'restored.db');
  const sqlPath = (p) => p.replace(/'/g, "''");
  const listTables = (db) => db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((r) => r.name);
  const tableCounts = (db) => Object.fromEntries(listTables(db).map((t) => [t, Number(db.prepare('SELECT COUNT(*) n FROM "' + t.replace(/"/g, '""') + '"').get().n)]));
  const integrity = (db) => db.prepare('PRAGMA integrity_check').all().map((r) => String(Object.values(r)[0]));
  // 1) read-only snapshot from live DB into isolated temp copy
  const src = new DatabaseSync(srcPath, { readOnly: true });
  const srcIntegrity = integrity(src);
  src.exec("VACUUM INTO '" + sqlPath(snapshotPath) + "'");
  src.close();
  const snap = new DatabaseSync(snapshotPath, { readOnly: true });
  const snapIntegrity = integrity(snap);
  const snapCounts = tableCounts(snap);
  snap.close();
  // 2) make a working copy and simulate data loss
  fs.copyFileSync(snapshotPath, workPath);
  const work = new DatabaseSync(workPath);
  const victim = work.prepare('SELECT id FROM decisions ORDER BY id DESC LIMIT 5').all().map((x) => x.id);
  work.exec('DELETE FROM decisions WHERE id IN (SELECT id FROM decisions ORDER BY id DESC LIMIT 5)');
  const afterLoss = Number(work.prepare('SELECT COUNT(*) n FROM decisions').get().n);
  work.close();
  // 3) restore from the isolated snapshot into a fresh DB and verify full table counts + integrity
  const snap2 = new DatabaseSync(snapshotPath, { readOnly: true });
  snap2.exec("VACUUM INTO '" + sqlPath(restoredPath) + "'");
  snap2.close();
  const restored = new DatabaseSync(restoredPath, { readOnly: true });
  const restoredIntegrity = integrity(restored);
  const restoredCounts = tableCounts(restored);
  const restoredDecisions = Number(restored.prepare('SELECT COUNT(*) n FROM decisions').get().n);
  restored.close();
  const diffTables = Object.keys(snapCounts).filter((t) => snapCounts[t] !== restoredCounts[t]);
  result.sourceIntegrity = srcIntegrity;
  result.snapshotIntegrity = snapIntegrity;
  result.restoredIntegrity = restoredIntegrity;
  result.tables = Object.keys(snapCounts).length;
  result.decisions = { snapshot: snapCounts.decisions, afterSimulatedLoss: afterLoss, restored: restoredDecisions, lossIds: victim };
  result.diffTables = diffTables;
  result.ok = srcIntegrity.includes('ok') && snapIntegrity.includes('ok') && restoredIntegrity.includes('ok') && diffTables.length === 0 && restoredDecisions === snapCounts.decisions;
} catch (e) {
  result.error = String(e && e.stack || e).slice(0, 400);
} finally {
  try { if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
}
console.log(JSON.stringify(result));
process.exitCode = result.ok ? 0 : 1;
