import fs from 'node:fs';
import path from 'node:path';
import { encryptBackup } from './backup.js';

export function makeBackupSnapshot(store) {
  const claims = store.all("SELECT * FROM claims ORDER BY id", []).map((c) => { const x = Object.assign({}, c); delete x.vector; return x; });
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    claims,
    evidence: store.all("SELECT * FROM claim_evidence ORDER BY id", []),
    traits: store.listTraits({ limit: 1000 }),
    facts: store.all("SELECT * FROM facts ORDER BY id", []),
    evidence_links: store.all("SELECT * FROM evidence_links ORDER BY id", []),
    corrections: store.listCorrections(500),
    hypotheses: store.listHypotheses({ limit: 1000 }),
    forget_log: store.listForgetLog(1000),
    collective: store.listCollectiveProposals('', 1000),
    improvements: store.listImprovementProposals('', 1000),
    commitments: store.listCommitments(1000),
    states: store.listStates(),
    anchors: store.listAnchors(100),
    settings: store.allSettings()
  };
}

export function scheduledBackup(store, dataDir, opts) {
  const o = opts || {};
  const intervalHours = Number(o.intervalHours == null ? 0 : o.intervalHours);
  const now = Number(o.now || Date.now());
  if (!(intervalHours > 0)) return { ok: true, skipped: true, reason: 'disabled' };
  try {
    const last = Number((store.getSetting && store.getSetting('lastBackupAt')) || 0);
    if (!o.force && now - last < intervalHours * 3600000) return { ok: true, skipped: true, reason: 'not_due' };
    const dir = path.join(dataDir, 'backups');
    fs.mkdirSync(dir, { recursive: true });
    const baseName = 'memory-backup-' + new Date(now).toISOString().replace(/[:.]/g, '-');
    const snapshot = makeBackupSnapshot(store);
    const pass = String(o.passphrase != null ? o.passphrase : (process.env.DSH_COGMEM_BACKUP_KEY || ''));
    let file; let encrypted = false;
    if (pass) { file = baseName + '.json.enc'; fs.writeFileSync(path.join(dir, file), JSON.stringify(encryptBackup(snapshot, pass), null, 2), 'utf8'); encrypted = true; }
    else { file = baseName + '.json'; fs.writeFileSync(path.join(dir, file), JSON.stringify(snapshot, null, 2), 'utf8'); }
    try { store.setSetting('lastBackupAt', now); } catch {}
    return { ok: true, file, dir, encrypted };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}
