import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { norm, clip, tokens, hashVec, cosine } from "./text.js";

const DAY = 86400000;

const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS episodes(id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT, turn_id TEXT, ts INTEGER, channel TEXT, speaker TEXT, summary TEXT, raw_ref TEXT)",
  "CREATE TABLE IF NOT EXISTS claims(id INTEGER PRIMARY KEY AUTOINCREMENT, claim_key TEXT UNIQUE, subject TEXT, predicate TEXT, object TEXT, status TEXT DEFAULT \"active\", confidence REAL DEFAULT 0.5, valid_from INTEGER, valid_to INTEGER, recorded_at INTEGER, source_trust REAL DEFAULT 0.5, salience REAL DEFAULT 0.5, floor REAL DEFAULT 0.2, created_by TEXT, origin_channel TEXT DEFAULT \"main\", visibility TEXT DEFAULT \"private\", superseded_by INTEGER, vector TEXT)",
  "CREATE TABLE IF NOT EXISTS claim_evidence(id INTEGER PRIMARY KEY AUTOINCREMENT, claim_id INTEGER, episode_id INTEGER, quote TEXT, strength REAL)",
  "CREATE TABLE IF NOT EXISTS entity_links(entity TEXT, claim_id INTEGER, weight REAL DEFAULT 1, PRIMARY KEY(entity, claim_id))",
  "CREATE TABLE IF NOT EXISTS hyperedges(id INTEGER PRIMARY KEY AUTOINCREMENT, episode_id INTEGER, participants TEXT, relation TEXT, weight REAL, ts INTEGER)",
  "CREATE TABLE IF NOT EXISTS states(kind TEXT, key TEXT, value TEXT, confidence REAL, updated_at INTEGER, ttl INTEGER, PRIMARY KEY(kind, key))",
  "CREATE TABLE IF NOT EXISTS anchors(id INTEGER PRIMARY KEY AUTOINCREMENT, version INTEGER, content TEXT, confirmed_by TEXT, confirmed_at INTEGER, hash TEXT)",
  "CREATE TABLE IF NOT EXISTS commitments(id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT, due_at INTEGER, status TEXT DEFAULT \"open\", source_claim INTEGER, reminded_at INTEGER, priority REAL DEFAULT 0.7, channel TEXT DEFAULT \"main\", visibility TEXT DEFAULT \"private\", created_at INTEGER)",
  "CREATE TABLE IF NOT EXISTS decisions(id INTEGER PRIMARY KEY AUTOINCREMENT, turn_id TEXT, ts INTEGER, intent TEXT, cognitive_level INTEGER, candidates TEXT, scores TEXT, chosen TEXT, rationale TEXT, outcome TEXT, detail TEXT)",
  "CREATE TABLE IF NOT EXISTS eval_runs(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, metrics TEXT)",
  "CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, actor TEXT, action TEXT, target TEXT, before TEXT, after TEXT)",
  "CREATE TABLE IF NOT EXISTS session_cursors(session_id TEXT PRIMARY KEY, last_seq INTEGER, updated_at INTEGER)"
].join(";");

export class CognitiveStore {
  constructor(dbPath) {
    this.dbPath = dbPath;
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;");
  }

  init() {
    this.db.exec(SCHEMA);
    try {
      this.db.exec("CREATE TABLE IF NOT EXISTS tensions(id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT, status TEXT DEFAULT 'open', source TEXT, created_at INTEGER, updated_at INTEGER); CREATE TABLE IF NOT EXISTS wait_queue(id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT, trigger_at INTEGER, trigger_condition TEXT, status TEXT DEFAULT 'waiting', created_at INTEGER); CREATE TABLE IF NOT EXISTS feedback(id INTEGER PRIMARY KEY AUTOINCREMENT, decision_id INTEGER, chosen TEXT, outcome REAL, confidence REAL, note TEXT, ts INTEGER)");
    } catch {}
    try {
      this.db.exec("CREATE VIRTUAL TABLE IF NOT EXISTS claims_fts USING fts5(claim_key, tokens, tokenize='unicode61')");
      this.ftsEnabled = true;
    } catch {
      this.ftsEnabled = false;
    }
    try {
      this.db.exec("CREATE TABLE IF NOT EXISTS usage(id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT, kind TEXT, chars INTEGER, tokens INTEGER, ts INTEGER)");
      this.db.exec("CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT)");
      this.db.exec("CREATE TABLE IF NOT EXISTS embeddings(claim_id INTEGER, model TEXT, vec TEXT, updated_at INTEGER, PRIMARY KEY(claim_id, model))");
      try { this.db.exec("ALTER TABLE decisions ADD COLUMN self_score REAL"); } catch {}
      try { this.db.exec("ALTER TABLE decisions ADD COLUMN detail TEXT"); } catch {}
      this.db.exec("CREATE INDEX IF NOT EXISTS idx_claims_sp ON claims(subject, predicate, status)");
      this.db.exec("CREATE INDEX IF NOT EXISTS idx_evidence_claim ON claim_evidence(claim_id)");
      this.db.exec("CREATE TABLE IF NOT EXISTS traits(id INTEGER PRIMARY KEY AUTOINCREMENT, trait_key TEXT UNIQUE, kind TEXT, text TEXT, context TEXT DEFAULT '', strength REAL DEFAULT 0.7, confidence REAL DEFAULT 0.6, status TEXT DEFAULT 'candidate', visibility TEXT DEFAULT 'private', channel TEXT DEFAULT 'main', evidence_count INTEGER DEFAULT 0, evidence_json TEXT DEFAULT '[]', counter_count INTEGER DEFAULT 0, counter_json TEXT DEFAULT '[]', reason TEXT DEFAULT '', created_at INTEGER, updated_at INTEGER, last_seen_at INTEGER, confirmed_at INTEGER, confirmed_by TEXT)");
      this.db.exec("CREATE INDEX IF NOT EXISTS idx_traits_status ON traits(status)");
      this.db.exec("CREATE TABLE IF NOT EXISTS facts(id INTEGER PRIMARY KEY AUTOINCREMENT, fact_key TEXT UNIQUE, content TEXT, observed_at INTEGER, source_type TEXT DEFAULT 'user', source_trust REAL DEFAULT 0.7, channel TEXT DEFAULT 'main', visibility TEXT DEFAULT 'private', session_id TEXT, event_seq INTEGER, episode_id INTEGER, raw_ref TEXT, invalid_at INTEGER, salience REAL DEFAULT 0.5, floor REAL DEFAULT 0.2, status TEXT DEFAULT 'active', meta TEXT)");
      this.db.exec("CREATE INDEX IF NOT EXISTS idx_facts_episode ON facts(episode_id)");
      this.db.exec("CREATE INDEX IF NOT EXISTS idx_facts_session ON facts(session_id, event_seq)");
      this.db.exec("CREATE TABLE IF NOT EXISTS evidence_links(id INTEGER PRIMARY KEY AUTOINCREMENT, target_type TEXT, target_id INTEGER, fact_id INTEGER, relation TEXT DEFAULT 'supports', weight REAL DEFAULT 1, created_at INTEGER, UNIQUE(target_type, target_id, fact_id))");
      this.db.exec("CREATE TABLE IF NOT EXISTS correction_log(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, query TEXT, trait_id INTEGER, fact_ids TEXT, concerns TEXT, self_score REAL, risk TEXT, reversibility TEXT, outcome TEXT DEFAULT 'presented', reason TEXT, note TEXT)");
      this.db.exec("CREATE TABLE IF NOT EXISTS hypotheses(id INTEGER PRIMARY KEY AUTOINCREMENT, hypothesis_key TEXT UNIQUE, kind TEXT, text TEXT, context TEXT DEFAULT '', confidence REAL DEFAULT 0.5, evidence_count INTEGER DEFAULT 0, evidence_json TEXT DEFAULT '[]', status TEXT DEFAULT 'waiting', reason TEXT DEFAULT '', created_at INTEGER, updated_at INTEGER)");
      this.db.exec("CREATE TABLE IF NOT EXISTS forget_log(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, target_type TEXT, target_id INTEGER, mode TEXT, reason TEXT, actor TEXT, detail TEXT)");
      this.db.exec("CREATE TABLE IF NOT EXISTS topics(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, weight REAL DEFAULT 0, updated_at INTEGER)");
      this.db.exec("CREATE TABLE IF NOT EXISTS topic_links(topic_id INTEGER, target_type TEXT, target_id INTEGER, weight REAL DEFAULT 1, UNIQUE(topic_id, target_type, target_id))");
      try { this.db.exec("ALTER TABLE topics ADD COLUMN semantic INTEGER DEFAULT 0"); } catch {}
      try { this.db.exec("ALTER TABLE episodes ADD COLUMN archived INTEGER DEFAULT 0"); } catch {}
      this.db.exec("CREATE TABLE IF NOT EXISTS fact_links(entity TEXT, fact_id INTEGER, weight REAL DEFAULT 1, PRIMARY KEY(entity, fact_id))");
      this.db.exec("CREATE TABLE IF NOT EXISTS source_reputation(source_agent TEXT PRIMARY KEY, accepted INTEGER DEFAULT 0, rejected INTEGER DEFAULT 0, score REAL DEFAULT 0.5, updated_at INTEGER)");
      this.db.exec("CREATE TABLE IF NOT EXISTS latency_log(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, ms REAL, ts INTEGER)");
      this.db.exec("CREATE TABLE IF NOT EXISTS improvement_proposals(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, area TEXT, key TEXT, title TEXT, rationale TEXT, evidence_json TEXT, patch_json TEXT, status TEXT DEFAULT 'pending', created_by TEXT, decided_by TEXT, decided_at INTEGER, applied_at INTEGER, reason TEXT, result_json TEXT)");
      this.db.exec("CREATE TABLE IF NOT EXISTS collective_proposals(id INTEGER PRIMARY KEY AUTOINCREMENT, source_agent TEXT, subject TEXT, predicate TEXT, object TEXT, confidence REAL, source_trust REAL, fact_id INTEGER, evidence TEXT, status TEXT DEFAULT 'pending', reason TEXT, created_at INTEGER, updated_at INTEGER, UNIQUE(source_agent, subject, predicate, object))");
      try { this.db.exec("ALTER TABLE claims ADD COLUMN observed_at INTEGER"); } catch {}
      try { this.db.exec("ALTER TABLE claims ADD COLUMN invalid_at INTEGER"); } catch {}
      this.db.exec("UPDATE claims SET observed_at = recorded_at WHERE observed_at IS NULL");
      try { this.backfillFacts(); } catch {}
      try { if (Number(this.get("SELECT COUNT(*) AS n FROM fact_links", []).n) === 0) this.rebuildFactLinks(); } catch {}
    } catch {}
    try { this.migrateV3(); } catch {}
    return this;
  }

  migrateV3() {
    const tables = [
      "CREATE TABLE IF NOT EXISTS neuromod_state(id INTEGER PRIMARY KEY CHECK(id=1), da REAL DEFAULT 0.5, ne REAL DEFAULT 0.45, ach REAL DEFAULT 0.5, sht REAL DEFAULT 0.55, fatigue REAL DEFAULT 0.2, sleep_debt REAL DEFAULT 0.15, cognitive_load REAL DEFAULT 0.25, valence REAL DEFAULT 0.1, arousal REAL DEFAULT 0.3, boredom REAL DEFAULT 0.25, desire REAL DEFAULT 0.35, conflict REAL DEFAULT 0.1, idle_time REAL DEFAULT 0, self_confidence REAL DEFAULT 0.5, proactive_unanswered INTEGER DEFAULT 0, last_tick_at INTEGER, last_user_at INTEGER, last_proactive_at INTEGER, last_proactive_response_at INTEGER, updated_at INTEGER)",
      "CREATE TABLE IF NOT EXISTS somas(id INTEGER PRIMARY KEY AUTOINCREMENT, fact_id INTEGER, summary TEXT, embedding_json TEXT DEFAULT '[]', modality TEXT DEFAULT 'text', created_at INTEGER, last_accessed_at INTEGER, current_strength REAL DEFAULT 1, stability REAL DEFAULT 0.5, difficulty REAL DEFAULT 0.3, emotion_valence REAL DEFAULT 0, emotion_arousal REAL DEFAULT 0.2, confidence REAL DEFAULT 0.7, status TEXT DEFAULT 'active', region_tags TEXT DEFAULT '[]', source_event_seq INTEGER, floor_protected INTEGER DEFAULT 0, version INTEGER DEFAULT 1, updated_at INTEGER)",
      "CREATE TABLE IF NOT EXISTS tunnels(id INTEGER PRIMARY KEY AUTOINCREMENT, from_id INTEGER, to_id INTEGER, weight REAL DEFAULT 0.5, tunnel_type TEXT DEFAULT 'semantic', last_co_activation INTEGER, inhibitory REAL DEFAULT 0, updated_at INTEGER, UNIQUE(from_id, to_id, tunnel_type))",
      "CREATE TABLE IF NOT EXISTS soma_versions(id INTEGER PRIMARY KEY AUTOINCREMENT, soma_id INTEGER, version INTEGER, summary TEXT, created_at INTEGER, cause TEXT)",
      "CREATE TABLE IF NOT EXISTS candidates(id TEXT PRIMARY KEY, action_type TEXT, target TEXT, params_json TEXT, motivation REAL, expected_reward REAL, cost REAL, risk REAL, social_cost REAL, urgency REAL, expiry INTEGER, source_memory_json TEXT, utility REAL, conflict REAL, threshold REAL, status TEXT DEFAULT 'proposed', created_at INTEGER, decided_at INTEGER, reason TEXT)",
      "CREATE TABLE IF NOT EXISTS tickets(id TEXT PRIMARY KEY, candidate_id TEXT, action_type TEXT, target TEXT, params_json TEXT, issued_by TEXT, expected_cost REAL, expiry INTEGER, status TEXT DEFAULT 'issued', created_at INTEGER, executed_at INTEGER, fact_id INTEGER, result_json TEXT)",
      "CREATE TABLE IF NOT EXISTS sleep_summaries(id INTEGER PRIMARY KEY AUTOINCREMENT, period_start INTEGER, period_end INTEGER, trigger TEXT, summary TEXT, version INTEGER DEFAULT 1, created_at INTEGER, meta_json TEXT)",
      "CREATE TABLE IF NOT EXISTS sleep_summaries_archive(id INTEGER PRIMARY KEY, period_start INTEGER, period_end INTEGER, trigger TEXT, summary TEXT, version INTEGER DEFAULT 1, created_at INTEGER, meta_json TEXT, archived_at INTEGER)",
      "CREATE TABLE IF NOT EXISTS calibration_log(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, kind TEXT, self_score REAL, outcome REAL, bias REAL, meta_json TEXT)",
      "CREATE TABLE IF NOT EXISTS multimodal_assets(id INTEGER PRIMARY KEY AUTOINCREMENT, soma_id INTEGER, path TEXT, modality TEXT, caption TEXT, emotion_valence REAL, emotion_arousal REAL, region_tags TEXT, created_at INTEGER, meta_json TEXT)",
      "CREATE TABLE IF NOT EXISTS notebook(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, kind TEXT, title TEXT, body TEXT, source_soma_ids_json TEXT, tags_json TEXT, pinned INTEGER DEFAULT 0, created_at INTEGER)",
      "CREATE TABLE IF NOT EXISTS self_time_log(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, mode TEXT, summary TEXT, detail_json TEXT)",
      "CREATE TABLE IF NOT EXISTS consequences(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, kind TEXT, source_id TEXT, success INTEGER, reward REAL, note TEXT, created_at INTEGER)",
      "CREATE TABLE IF NOT EXISTS dmn_logs(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, trigger TEXT, seed_soma INTEGER, association_path_json TEXT, outcome TEXT, created_at INTEGER)",
      "CREATE TABLE IF NOT EXISTS state_snapshots(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, da REAL, ne REAL, ach REAL, sht REAL, fatigue REAL, sleep_debt REAL, cognitive_load REAL, valence REAL, arousal REAL, boredom REAL, conflict REAL)"
    ];
    for (const sql of tables) { try { this.db.exec(sql); } catch {} }
    const alters = [
      "ALTER TABLE facts ADD COLUMN valid_from INTEGER",
      "ALTER TABLE facts ADD COLUMN valid_to INTEGER",
      "ALTER TABLE facts ADD COLUMN decay_policy TEXT DEFAULT 'floor_decay'",
      "ALTER TABLE facts ADD COLUMN floor_protected INTEGER DEFAULT 0",
      "ALTER TABLE facts ADD COLUMN source_tier TEXT DEFAULT 'user'",
      "ALTER TABLE claims ADD COLUMN belief_state TEXT DEFAULT 'MAINTAIN'",
      "ALTER TABLE claims ADD COLUMN floor_protected INTEGER DEFAULT 0"
    ];
    try { this.db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_somas_fact ON somas(fact_id) WHERE fact_id IS NOT NULL"); } catch {}
    try { this.db.exec("CREATE INDEX IF NOT EXISTS idx_tunnels_from ON tunnels(from_id)"); } catch {}
    try { this.db.exec("CREATE INDEX IF NOT EXISTS idx_tunnels_to ON tunnels(to_id)"); } catch {}
    try { this.db.exec("CREATE INDEX IF NOT EXISTS idx_tunnels_weight ON tunnels(weight DESC)"); } catch {}
    try { this.db.exec("CREATE INDEX IF NOT EXISTS idx_tunnels_inhib_weight ON tunnels(inhibitory, weight DESC)"); } catch {}
    try { this.db.exec("CREATE INDEX IF NOT EXISTS idx_somas_status_strength ON somas(status, current_strength DESC)"); } catch {}
    try { this.db.exec("CREATE INDEX IF NOT EXISTS idx_sleep_period_end ON sleep_summaries(period_end DESC)"); } catch {}
    try { this.db.exec("CREATE INDEX IF NOT EXISTS idx_audit_action_ts ON audit(action, ts)"); } catch {}
    for (const sql of alters) { try { this.db.exec(sql); } catch {} }
    try { this.run("INSERT OR IGNORE INTO neuromod_state(id) VALUES(1)", []); } catch {}
    try { this.run("INSERT INTO settings(k, v) VALUES('schema_v3', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", [JSON.stringify({ migratedAt: Date.now() })]); } catch {}
    return true;
  }

  all(sql, params) { return this.db.prepare(sql).all(...(params || [])); }
  get(sql, params) { return this.db.prepare(sql).get(...(params || [])); }
  run(sql, params) { return this.db.prepare(sql).run(...(params || [])); }

  audit(action, target, before, after, actor) {
    try {
      this.run("INSERT INTO audit(ts, actor, action, target, before, after) VALUES(?,?,?,?,?,?)",
        [Date.now(), actor || "system", action, String(target || ""), before == null ? null : JSON.stringify(before), after == null ? null : JSON.stringify(after)]);
    } catch {}
  }

  addEpisode(ep) {
    const info = this.run("INSERT INTO episodes(session_id, turn_id, ts, channel, speaker, summary, raw_ref) VALUES(?,?,?,?,?,?,?)",
      [ep.sessionId || "", ep.turnId || "", ep.ts || Date.now(), ep.channel || "main", ep.speaker || "user", clip(ep.summary || "", 1000), ep.rawRef || ""]);
    return Number(info.lastInsertRowid);
  }

  ftsUpsert(id, key, text) {
    try {
      if (!this.ftsEnabled) return;
      this.run("DELETE FROM claims_fts WHERE rowid = ?", [id]);
      this.run("INSERT INTO claims_fts(rowid, claim_key, tokens) VALUES(?,?,?)", [id, key, tokens(text).join(" ")]);
    } catch {}
  }

  addClaim(c, episodeId) {
    const now = c.now || Date.now();
    const subject = norm(c.subject || "用户");
    const predicate = norm(c.predicate);
    const object = norm(c.object);
    if (!predicate || !object) return null;
    const key = subject + "|" + predicate + "|" + object;
    const trust = Number(c.sourceTrust == null ? 0.7 : c.sourceTrust);
    const strength = Number(c.strength == null ? 0.7 : c.strength);
    const existing = this.get("SELECT * FROM claims WHERE claim_key = ?", [key]);
    if (existing) {
      if (episodeId != null) {
        this.run("INSERT INTO claim_evidence(claim_id, episode_id, quote, strength) VALUES(?,?,?,?)", [existing.id, episodeId, clip(c.object, 300), strength]);
      }
      const conf = Math.min(1, Number(existing.confidence) + (1 - Number(existing.confidence)) * 0.3 * strength);
      const nextStatus = existing.status === 'profile' ? 'active' : existing.status;
      this.run("UPDATE claims SET confidence = ?, source_trust = ?, salience = MIN(1.0, salience + 0.05), status = ? WHERE id = ?", [conf, Math.max(Number(existing.source_trust || 0), trust), nextStatus, existing.id]);
      this.audit("write_gate", "claim:" + existing.id, existing.status !== nextStatus ? { status: existing.status } : null, { merged: true, status: nextStatus, statusBefore: existing.status });
      try { const f = episodeId != null ? this.getFactByEpisode(episodeId) : null; if (f) this.linkEvidence('claim', existing.id, f.id, 'supports'); } catch {}
      return { id: existing.id, status: nextStatus, merged: true, superseded: [] };
    }
    const conflicts = this.all("SELECT * FROM claims WHERE subject = ? AND predicate = ? AND status IN ('active','contested')", [subject, predicate]);
    let status = "active";
    const superseded = [];
    if (conflicts.length) {
      if (c.correction && trust >= 0.8 && strength >= 0.7) {
        for (const old of conflicts) {
          this.run("UPDATE claims SET status = 'superseded', valid_to = ? WHERE id = ?", [now, old.id]);
          superseded.push(old.id);
          this.audit("supersede", "claim:" + old.id, { status: old.status }, { by: key, status: "superseded" });
        }
      } else {
        status = "contested";
        for (const old of conflicts) {
          this.run("UPDATE claims SET status = 'contested' WHERE id = ?", [old.id]);
          this.audit("conflict", "claim:" + old.id, { status: old.status }, { with: key, status: "contested" });
        }
      }
    }
    const floor = /^(姓名|我的|工作|居住地|生日|记住)$/.test(predicate) ? 0.5 : 0.2;
    const salience = Number(c.salience == null ? 0.6 : c.salience);
    const text = subject + " " + predicate + " " + object;
    const info = this.run("INSERT INTO claims(claim_key, subject, predicate, object, status, confidence, valid_from, valid_to, recorded_at, source_trust, salience, floor, created_by, origin_channel, visibility, vector) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      [key, subject, predicate, object, status, Number(c.confidence == null ? 0.75 : c.confidence), now, null, now, trust, salience, floor, c.channel || "main", c.channel || "main", c.visibility || "private", JSON.stringify(hashVec(text))]);
    const id = Number(info.lastInsertRowid);
    if (episodeId != null) {
      this.run("INSERT INTO claim_evidence(claim_id, episode_id, quote, strength) VALUES(?,?,?,?)", [id, episodeId, clip(object, 300), strength]);
    }
    const toks = tokens(text).slice(0, 60);
    for (const tk of toks) this.run("INSERT OR IGNORE INTO entity_links(entity, claim_id, weight) VALUES(?,?,?)", [tk, id, 1]);
    if (episodeId != null) {
      this.run("INSERT INTO hyperedges(episode_id, participants, relation, weight, ts) VALUES(?,?,?,?,?)", [episodeId, JSON.stringify(toks.slice(0, 16)), "mentions", 1, now]);
    }
    this.ftsUpsert(id, key, text);
    try { const f = episodeId != null ? this.getFactByEpisode(episodeId) : null; if (f) this.linkEvidence('claim', id, f.id, 'supports'); } catch {}
    this.audit("write_gate", "claim:" + id, null, { status, key });
    return { id, status, merged: false, superseded };
  }

  getClaim(id) { return this.get("SELECT * FROM claims WHERE id = ?", [id]); }
  evidenceCount(claimId) { const r = this.get("SELECT COUNT(*) AS n FROM claim_evidence WHERE claim_id = ?", [claimId]); return Number(r ? r.n : 0); }
  evidenceFor(claimId) { return this.all("SELECT * FROM claim_evidence WHERE claim_id = ? ORDER BY id DESC LIMIT 5", [claimId]); }

  ftsSearch(qTokens, limit) {
    const lim = limit || 12;
    if (!qTokens || !qTokens.length) return [];
    if (this.ftsEnabled) {
      const q = qTokens.slice(0, 12).map((t) => '"' + t.replace(/"/g, '""') + '"').join(" OR ");
      try {
        const rows = this.all("SELECT c.id AS id, bm25(claims_fts) AS rank FROM claims_fts JOIN claims c ON c.id = claims_fts.rowid WHERE claims_fts MATCH ? ORDER BY rank LIMIT ?", [q, lim]);
        return rows.map((r) => ({ id: r.id, score: 1 - Number(r.rank || 0) }));
      } catch {}
    }
    const likes = qTokens.slice(0, 6).map(() => "text LIKE ?").join(" OR ");
    try {
      const rows = this.all("SELECT id FROM (SELECT id, subject || ' ' || predicate || ' ' || object AS text FROM claims WHERE status IN ('active','contested')) WHERE " + likes + " LIMIT ?", [...qTokens.slice(0, 6).map((t) => "%" + t + "%"), lim]);
      return rows.map((r, i) => ({ id: r.id, score: 1 / (i + 2) }));
    } catch { return []; }
  }

  vectorSearch(qvec, limit) {
    const lim = limit || 12;
    const rows = this.all("SELECT id, vector, status FROM claims WHERE status IN ('active','contested')", []);
    const out = [];
    for (const row of rows) {
      try {
        const v = JSON.parse(row.vector || "[]");
        const s = cosine(qvec, v);
        if (s > 0.01) out.push({ id: row.id, score: s });
      } catch {}
    }
    out.sort((a, b) => b.score - a.score);
    return out.slice(0, lim);
  }

  graphSearch(qTokens, limit) {
    const lim = limit || 12;
    const qs = (qTokens || []).slice(0, 12);
    if (!qs.length) return [];
    const map = new Map();
    const ph = qs.map(() => "?").join(",");
    const hop1 = this.all("SELECT claim_id AS id, SUM(weight) AS s FROM entity_links WHERE entity IN (" + ph + ") GROUP BY claim_id ORDER BY s DESC LIMIT ?", [...qs, lim]);
    for (const r of hop1) map.set(r.id, Number(r.s));
    try {
      const fl = this.all("SELECT DISTINCT fact_id FROM fact_links WHERE entity IN (" + ph + ") LIMIT 40", qs);
      const fids = fl.map((r) => r.fact_id);
      if (fids.length) {
        const phf = fids.map(() => "?").join(",");
        const fr = this.all("SELECT DISTINCT target_id AS id FROM evidence_links WHERE target_type = 'claim' AND fact_id IN (" + phf + ") LIMIT ?", [...fids, lim]);
        for (const r of fr) if (!map.has(r.id)) map.set(r.id, 0.3);
        const co = this.all("SELECT DISTINCT fl2.fact_id FROM fact_links fl2 JOIN fact_links fl1 ON fl1.entity = fl2.entity WHERE fl1.fact_id IN (" + phf + ") LIMIT 40", fids);
        const f2 = co.map((r) => r.fact_id).filter((id) => !fids.includes(id)).slice(0, 24);
        if (f2.length) {
          const phf2 = f2.map(() => "?").join(",");
          const fr2 = this.all("SELECT DISTINCT target_id AS id FROM evidence_links WHERE target_type = 'claim' AND fact_id IN (" + phf2 + ") LIMIT ?", [...f2, lim]);
          for (const r of fr2) if (!map.has(r.id)) map.set(r.id, 0.18);
        }
      }
    } catch {}
    if (hop1.length) {
      const ids = hop1.map((r) => r.id);
      const ph2 = ids.map(() => "?").join(",");
      const ents = this.all("SELECT DISTINCT entity FROM entity_links WHERE claim_id IN (" + ph2 + ") LIMIT 80", ids).map((r) => r.entity).filter((e) => !qs.includes(e)).slice(0, 24);
      if (ents.length) {
        const ph3 = ents.map(() => "?").join(",");
        const hop2 = this.all("SELECT claim_id AS id, SUM(weight) AS s FROM entity_links WHERE entity IN (" + ph3 + ") GROUP BY claim_id ORDER BY s DESC LIMIT ?", [...ents, lim]);
        for (const r of hop2) if (!map.has(r.id)) map.set(r.id, 0.45 * Number(r.s));
      }
    }
    try {
      const hy = this.all("SELECT episode_id, participants FROM hyperedges ORDER BY id DESC LIMIT 300", []);
      for (const h of hy) {
        let parts = [];
        try { parts = JSON.parse(h.participants || "[]"); } catch {}
        if (!Array.isArray(parts) || !parts.some((p) => qs.includes(p))) continue;
        const rows = this.all("SELECT DISTINCT claim_id AS id FROM claim_evidence WHERE episode_id = ? LIMIT 8", [h.episode_id]);
        for (const r of rows) if (!map.has(r.id)) map.set(r.id, 0.35);
      }
    } catch {}
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, lim).map(([id, score]) => ({ id, score }));
  }

  statePushes(now, channel, accessScope) {
    const t = now || Date.now();
    let rows;
    try {
      if (accessScope === "group") {
        rows = this.all("SELECT * FROM commitments WHERE status = 'open' AND visibility != 'private' AND channel = ? AND due_at IS NOT NULL AND due_at <= ? ORDER BY due_at LIMIT 8", [channel || "qq-group", t + 7 * DAY]);
      } else {
        rows = this.all("SELECT * FROM commitments WHERE status = 'open' AND due_at IS NOT NULL AND due_at <= ? ORDER BY due_at LIMIT 8", [t + 7 * DAY]);
      }
    } catch { rows = []; }
    return rows.map((r) => ({ kind: "commitment", id: r.id, score: 1, row: r }));
  }

  disconfirmingSearch(qTokens, limit) {
    const lim = limit || 6;
    const fts = this.ftsSearch(qTokens, 40);
    const found = new Map();
    for (const r of fts) {
      const c = this.getClaim(r.id);
      if (!c) continue;
      if (["contested", "superseded", "deprecated"].includes(c.status)) found.set(c.id, { id: c.id, score: 1 - 0.05 * found.size });
    }
    try {
      const contested = this.all("SELECT id, subject, predicate, object FROM claims WHERE status = 'contested' LIMIT 80", []);
      for (const c of contested) {
        const ts = tokens(c.subject + " " + c.predicate + " " + c.object);
        if (!ts.some((t) => qTokens.includes(t))) continue;
        if (!found.has(c.id)) found.set(c.id, { id: c.id, score: 0.9 });
        const peers = this.all("SELECT id FROM claims WHERE subject = ? AND predicate = ? AND id != ? AND status IN ('active','contested') LIMIT 4", [c.subject, c.predicate, c.id]);
        for (const p of peers) if (!found.has(p.id)) found.set(p.id, { id: p.id, score: 0.85 });
      }
    } catch {}
    return [...found.values()].slice(0, lim);
  }

  addCommitment(cm) {
    const text = clip(cm.text || "", 300);
    if (!text) return null;
    try {
      const existing = this.get("SELECT * FROM commitments WHERE text = ? AND channel = ? AND status = 'open' LIMIT 1", [text, cm.channel || "main"]);
      if (existing) return { id: existing.id, merged: true };
      const info = this.run("INSERT INTO commitments(text, due_at, status, source_claim, reminded_at, priority, channel, visibility, created_at) VALUES(?,?,?,?,?,?,?,?,?)",
        [text, cm.dueAt == null ? null : cm.dueAt, "open", cm.sourceClaim == null ? null : cm.sourceClaim, null, Number(cm.priority == null ? 0.7 : cm.priority), cm.channel || "main", cm.visibility || "private", Date.now()]);
      return { id: Number(info.lastInsertRowid), merged: false };
    } catch { return null; }
  }
  getCommitment(id) { return this.get("SELECT * FROM commitments WHERE id = ?", [id]); }
  dueCommitments(now, limit) {
    const t = now || Date.now();
    return this.all("SELECT * FROM commitments WHERE status = 'open' AND due_at IS NOT NULL AND due_at <= ? ORDER BY due_at LIMIT ?", [t + 3 * DAY, limit || 20]);
  }
  markCommitmentReminded(id) { this.run("UPDATE commitments SET reminded_at = ? WHERE id = ?", [Date.now(), Number(id)]); return true; }

  retireClaim(id, reason) {
    const c = this.getClaim(id);
    if (!c) return false;
    const now = Date.now();
    this.run("UPDATE claims SET status = 'deprecated', valid_to = ?, invalid_at = ? WHERE id = ?", [now, now, id]);
    this.audit("retire", "claim:" + id, { status: c.status }, { status: "deprecated", reason: reason || "" });
    this.logForget('claim', id, 'invalidate', reason, 'user', null);
    return true;
  }

  recordDecision(d) {
    const info = this.run("INSERT INTO decisions(turn_id, ts, intent, cognitive_level, candidates, scores, chosen, rationale, self_score, detail) VALUES(?,?,?,?,?,?,?,?,?,?)",
      [d.turnId || "", Date.now(), d.intent || "", d.cognitiveLevel || 0, JSON.stringify(d.candidates || []), JSON.stringify(d.scores || {}), d.chosen || "", d.rationale || "", d.selfScore == null ? null : Number(d.selfScore), d.detail == null ? null : JSON.stringify(d.detail)]);
    return Number(info.lastInsertRowid);
  }

  recordEval(metrics) {
    const info = this.run("INSERT INTO eval_runs(ts, metrics) VALUES(?,?)", [Date.now(), JSON.stringify(metrics)]);
    return Number(info.lastInsertRowid);
  }

  metrics() {
    const out = { claims: {}, claims_total: 0, commitments_open: 0, decisions: 0, audits: 0, evals: 0 };
    try {
      for (const r of this.all("SELECT status, COUNT(*) AS n FROM claims GROUP BY status", [])) out.claims[r.status] = Number(r.n);
      out.claims_total = Object.values(out.claims).reduce((a, b) => a + b, 0);
      out.commitments_open = Number(this.get("SELECT COUNT(*) AS n FROM commitments WHERE status = 'open'", []).n);
      out.decisions = Number(this.get("SELECT COUNT(*) AS n FROM decisions", []).n);
      out.audits = Number(this.get("SELECT COUNT(*) AS n FROM audit", []).n);
      out.evals = Number(this.get("SELECT COUNT(*) AS n FROM eval_runs", []).n);
      out.episodes = Number(this.get("SELECT COUNT(*) AS n FROM episodes", []).n);
      out.traits = {};
      for (const tr of this.all("SELECT status, COUNT(*) AS n FROM traits GROUP BY status", [])) out.traits[tr.status] = Number(tr.n);
      out.traits_total = Object.values(out.traits).reduce((a, b) => a + b, 0);
      out.facts = Number(this.get("SELECT COUNT(*) AS n FROM facts", []).n);
      out.corrections = Number(this.get("SELECT COUNT(*) AS n FROM correction_log", []).n);
      out.hypotheses = Number(this.get("SELECT COUNT(*) AS n FROM hypotheses", []).n);
      out.forget_log = Number(this.get("SELECT COUNT(*) AS n FROM forget_log", []).n);
      out.collective = Number(this.get("SELECT COUNT(*) AS n FROM collective_proposals", []).n);
      out.improvements = Number(this.get("SELECT COUNT(*) AS n FROM improvement_proposals", []).n);
    } catch {}
    return out;
  }

  listClaims(limit) { return this.all("SELECT * FROM claims ORDER BY id DESC LIMIT ?", [limit || 50]); }
  rebuildFactLinks() {
    let links = 0;
    try { this.run("DELETE FROM fact_links", []); } catch {}
    const rows = this.all("SELECT id, content FROM facts WHERE status = 'active' LIMIT 3000", []);
    for (const r of rows) {
      const toks = tokens(String(r.content || '')).slice(0, 80);
      for (const e of toks) {
        try { this.run("INSERT OR IGNORE INTO fact_links(entity, fact_id, weight) VALUES(?,?,1)", [e, r.id]); links++; } catch {}
      }
    }
    try { this.audit('rebuild_fact_links', 'facts', null, { facts: rows.length, links }); } catch {}
    return { facts: rows.length, links };
  }

  listEpisodes(query, limit) {
    const lim = Math.min(500, Number(limit) || 100);
    let rows = this.all("SELECT id, session_id, turn_id, ts, channel, speaker, substr(summary,1,800) AS summary FROM episodes WHERE COALESCE(archived, 0) = 0 ORDER BY id DESC LIMIT 500", []);
    const q = String(query || '').trim().toLowerCase();
    if (q) rows = rows.filter((e) => String(e.summary || '').toLowerCase().includes(q));
    return rows.slice(0, lim);
  }

  traitCore(text) {
    return norm(text).replace(/^(不喜欢|喜欢|讨厌|忌口|习惯|爱好|兴趣|口味|倾向|看重|从不)/, '').trim();
  }

  listTraits(opts) {
    const o = opts || {};
    let rows = this.all("SELECT * FROM traits ORDER BY updated_at DESC, id DESC LIMIT 500", []);
    const lim = Math.min(500, Number(o.limit) || 200);
    const status = String(o.status || "").trim();
    const kind = String(o.kind || "").trim();
    const q = String(o.query || "").trim().toLowerCase();
    if (status) rows = rows.filter((r) => r.status === status);
    if (kind) rows = rows.filter((r) => r.kind === kind);
    if (q) rows = rows.filter((r) => (String(r.text || "") + " " + String(r.context || "")).toLowerCase().includes(q));
    return rows.slice(0, lim).map((r) => this.getTrait(r.id));
  }

  getTrait(id) {
    const r = this.get("SELECT * FROM traits WHERE id = ?", [Number(id)]);
    if (!r) return null;
    let evidence = []; let counter = [];
    try { evidence = JSON.parse(r.evidence_json || "[]"); } catch {}
    try { counter = JSON.parse(r.counter_json || "[]"); } catch {}
    return Object.assign({}, r, { evidence, counter });
  }

  addTrait(t) {
    const now = t.now || Date.now();
    const kind = String(t.kind || "preference");
    const text = norm(t.text || "");
    if (!text) return null;
    const key = t.key || (kind + "|" + text);
    const incoming = Array.isArray(t.evidence) ? t.evidence : [];
    const existing = this.get("SELECT * FROM traits WHERE trait_key = ?", [key]);
    let evidence = [];
    if (existing) { try { evidence = JSON.parse(existing.evidence_json || "[]"); } catch { evidence = []; } }
    const have = new Set(evidence.map((e) => String(e.episodeId)));
    let added = 0;
    for (const e of incoming) {
      const id = String(e.episodeId);
      if (have.has(id)) continue;
      have.add(id);
      evidence.push({ episodeId: e.episodeId, sessionId: e.sessionId || "", channel: e.channel || "main", context: e.context || "", quote: e.quote || "", ts: e.ts || now, factId: e.factId == null ? null : Number(e.factId) });
      added++;
    }
    if (existing && added === 0) return { id: existing.id, status: existing.status, created: false, updated: false, promoted: false, contested: existing.status === "contested" };
    const channels = evidence.map((e) => e.channel || "main");
    const allGroup = channels.length > 0 && channels.every((c) => c === "qq-group" || c === "qq-unknown");
    const visibility = allGroup ? "group" : "private";
    const sessions = new Set(evidence.map((e) => e.sessionId).filter(Boolean)).size;
    const evCount = evidence.length;
    const conf = Math.min(0.95, Number(t.confidence == null ? 0.6 : t.confidence) + (added > 1 ? 0.02 * (added - 1) : 0));
    const canAuto = !!t.autoPromote && kind !== "decision_style" && kind !== "workflow" && evCount >= 3 && sessions >= 2 && conf >= 0.8;
    let conflictId = null;
    if ((kind === "preference" || kind === "taboo") && (!existing || existing.status === "candidate" || existing.status === "active")) {
      const opp = kind === "preference" ? "taboo" : "preference";
      const core = this.traitCore(text);
      const others = this.all("SELECT * FROM traits WHERE kind = ? AND status IN ('candidate','active') AND id != ?", [opp, existing ? existing.id : -1]);
      for (const o of others) {
        if (this.traitCore(o.text) === core) { conflictId = o.id; break; }
      }
    }
    let status = existing ? existing.status : "candidate";
    let promoted = false;
    if (status === "candidate" && canAuto && !conflictId) { status = "active"; promoted = true; }
    if (conflictId) {
      status = "contested";
      if (existing) this.run("UPDATE traits SET status = 'contested', updated_at = ? WHERE id = ?", [now, existing.id]);
      this.run("UPDATE traits SET status = 'contested', updated_at = ? WHERE id = ?", [now, conflictId]);
      this.run("UPDATE traits SET counter_json = ? WHERE id = ?", [JSON.stringify([{ traitId: existing ? existing.id : null, text, reason: "opposite preference" }]), conflictId]);
      if (existing) this.run("UPDATE traits SET counter_json = ? WHERE id = ?", [JSON.stringify([{ traitId: conflictId, reason: "opposite preference" }]), existing.id]);
      this.audit("trait_conflict", "trait:" + conflictId, null, { with: existing ? existing.id : null, key });
    }
    if (existing) {
      this.run("UPDATE traits SET text = ?, context = ?, strength = ?, confidence = ?, status = ?, visibility = ?, channel = ?, evidence_count = ?, evidence_json = ?, updated_at = ?, last_seen_at = ?, confirmed_at = CASE WHEN ? THEN ? ELSE confirmed_at END, confirmed_by = CASE WHEN ? THEN 'auto' ELSE confirmed_by END WHERE id = ?",
        [text, t.context == null ? (existing.context || "") : t.context, Number(t.strength == null ? existing.strength : t.strength), Math.max(Number(existing.confidence || 0), conf), status, visibility, channels[channels.length - 1] || existing.channel || "main", evCount, JSON.stringify(evidence), now, now, promoted ? 1 : 0, now, promoted ? 1 : 0, existing.id]);
      this.audit("trait_update", "trait:" + existing.id, { evidence: existing.evidence_count, status: existing.status }, { evidence: evCount, status });
      try { for (const ev of evidence) if (ev.factId) this.linkEvidence("trait", existing.id, ev.factId, "supports"); } catch {}
      return { id: existing.id, status, created: false, updated: true, promoted, contested: status === "contested" };
    }
    const info = this.run("INSERT INTO traits(trait_key, kind, text, context, strength, confidence, status, visibility, channel, evidence_count, evidence_json, counter_count, counter_json, reason, created_at, updated_at, last_seen_at, confirmed_at, confirmed_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      [key, kind, text, t.context || "", Number(t.strength == null ? 0.7 : t.strength), conf, status, visibility, channels[channels.length - 1] || "main", evCount, JSON.stringify(evidence), 0, "[]", "", now, now, now, promoted ? now : null, promoted ? "auto" : ""]);
    const id = Number(info.lastInsertRowid);
    this.audit("trait_create", "trait:" + id, null, { kind, text, status, visibility, evidence: evCount });
    try { for (const ev of evidence) if (ev.factId) this.linkEvidence("trait", id, ev.factId, "supports"); } catch {}
    return { id, status, created: true, updated: false, promoted, contested: status === "contested" };
  }

  setTraitStatus(id, status, reason, actor) {
    const r = this.get("SELECT * FROM traits WHERE id = ?", [Number(id)]);
    if (!r) return false;
    const now = Date.now();
    this.run("UPDATE traits SET status = ?, reason = ?, updated_at = ? WHERE id = ?", [status, String(reason || ""), now, Number(id)]);
    if (status === "active" || status === "rejected") this.run("UPDATE traits SET confirmed_at = ?, confirmed_by = ? WHERE id = ?", [now, actor || "user", Number(id)]);
    this.audit("trait_status", "trait:" + id, { status: r.status }, { status, reason: reason || "", actor: actor || "user" });
    if (status === 'retired' || status === 'rejected') this.logForget('trait', id, status, reason, actor || 'user', null);
    return true;
  }

  editTrait(id, patch) {
    const r = this.get("SELECT * FROM traits WHERE id = ?", [Number(id)]);
    if (!r) return false;
    const p = patch || {};
    const now = Date.now();
    const text = p.text != null ? norm(p.text) : r.text;
    const context = p.context != null ? String(p.context).slice(0, 300) : r.context;
    const strength = p.strength != null && Number.isFinite(Number(p.strength)) ? Number(p.strength) : r.strength;
    const confidence = p.confidence != null && Number.isFinite(Number(p.confidence)) ? Number(p.confidence) : r.confidence;
    this.run("UPDATE traits SET text = ?, context = ?, strength = ?, confidence = ?, updated_at = ? WHERE id = ?", [text, context, strength, confidence, now, Number(id)]);
    this.audit("trait_edit", "trait:" + id, { text: r.text, context: r.context }, { text, context, strength, confidence });
    return true;
  }

  logForget(targetType, targetId, mode, reason, actor, detail) {
    const info = this.run("INSERT INTO forget_log(ts, target_type, target_id, mode, reason, actor, detail) VALUES(?,?,?,?,?,?,?)",
      [Date.now(), String(targetType || ""), Number(targetId), String(mode || ""), String(reason || ""), String(actor || "system"), detail == null ? "" : String(detail)]);
    this.audit("forget_" + String(mode || "log"), String(targetType || "") + ":" + String(targetId), null, { reason: reason || "", actor: actor || "system", detail: detail || "" });
    return Number(info.lastInsertRowid);
  }
  listForgetLog(limit) { return this.all("SELECT * FROM forget_log ORDER BY id DESC LIMIT ?", [limit || 100]); }
  forgetFact(id, mode, reason, actor) {
    const f = this.getFact(id);
    if (!f) return false;
    if (Number(f.floor_protected || 0) === 1) return false;
    const m = String(mode || "invalidate");
    const now = Date.now();
    if (m === "redact") {
      this.run("UPDATE facts SET content = '[redacted]', status = 'invalidated', invalid_at = ? WHERE id = ?", [now, Number(id)]);
    } else if (m === "delete") {
      if (f.status !== "archived" && f.status !== "invalidated") return false;
      this.run("DELETE FROM evidence_links WHERE fact_id = ?", [Number(id)]);
      this.run("DELETE FROM facts WHERE id = ?", [Number(id)]);
    } else {
      this.run("UPDATE facts SET status = 'invalidated', invalid_at = ? WHERE id = ?", [now, Number(id)]);
    }
    this.logForget("fact", id, m, reason, actor, JSON.stringify({ previousStatus: f.status }));
    return true;
  }
  tombstoneFact(id, mode, reason, actor) {
    const f = this.getFact(id);
    if (!f) return { ok: false, reason: 'NOT_FOUND' };
    if (Number(f.floor_protected || 0) === 1) return { ok: false, reason: 'FLOOR_PROTECTED' };
    const now = Date.now(); const redact = String(mode || 'invalidate') === 'redact';
    if (redact) this.run("UPDATE facts SET content = '[redacted]', status = 'invalidated', invalid_at = ?, valid_to = COALESCE(valid_to, ?) WHERE id = ?", [now, now, Number(id)]);
    else this.run("UPDATE facts SET status = 'invalidated', invalid_at = ?, valid_to = COALESCE(valid_to, ?) WHERE id = ?", [now, now, Number(id)]);
    this.logForget('fact', id, redact ? 'redact' : 'tombstone', reason || 'v3_forget', actor || 'user', JSON.stringify({ previousStatus: f.status, physicalDelete: false }));
    return { ok: true, id: Number(id), mode: redact ? 'redact' : 'tombstone', fact: this.getFact(id) };
  }
  restoreFact(id, reason, actor) {
    const f = this.getFact(id);
    if (!f) return { ok: false, reason: 'NOT_FOUND' };
    if (f.status === 'active' && f.invalid_at == null) return { ok: true, alreadyActive: true, fact: f };
    if (String(f.content || '') === '[redacted]') return { ok: false, reason: 'REDACTED_NOT_RESTORABLE' };
    this.run("UPDATE facts SET status = 'active', invalid_at = NULL, valid_to = NULL WHERE id = ?", [Number(id)]);
    this.logForget('fact', id, 'restore', reason || 'user_restore', actor || 'user', JSON.stringify({ previousStatus: f.status }));
    return { ok: true, id: Number(id), fact: this.getFact(id) };
  }
  restoreClaim(id, reason, actor) {
    const c = this.getClaim(id);
    if (!c) return { ok: false, reason: 'NOT_FOUND' };
    if (c.status === 'active' && c.invalid_at == null) return { ok: true, alreadyActive: true, claim: c };
    try {
      const conflict = this.get("SELECT id FROM claims WHERE lower(subject) = lower(?) AND lower(predicate) = lower(?) AND status = 'active' AND id != ? LIMIT 1", [c.subject || '', c.predicate || '', Number(id)]);
      if (conflict) return { ok: false, reason: 'ACTIVE_CONFLICT', conflictId: Number(conflict.id) };
    } catch {}
    this.run("UPDATE claims SET status = 'active', invalid_at = NULL, valid_to = NULL WHERE id = ?", [Number(id)]);
    this.logForget('claim', id, 'restore', reason || 'user_restore', actor || 'user', JSON.stringify({ previousStatus: c.status }));
    return { ok: true, id: Number(id), claim: this.getClaim(id) };
  }
  purgeArchivedFacts(olderThanDays, reason, actor) {
    const days = Number(olderThanDays == null ? 180 : olderThanDays);
    const cutoff = Date.now() - days * 86400000;
    const rows = this.all("SELECT id FROM facts WHERE status = 'archived' AND observed_at IS NOT NULL AND observed_at < ?", [cutoff]);
    let n = 0;
    for (const r of rows) {
      this.run("DELETE FROM evidence_links WHERE fact_id = ?", [r.id]);
      const info = this.run("DELETE FROM facts WHERE id = ? AND status = 'archived'", [r.id]);
      if (Number(info.changes || 0) > 0) { n++; this.logForget("fact", r.id, "purge", reason || "purge_archived", actor || "user", JSON.stringify({ olderThanDays: days })); }
    }
    return n;
  }

  rebuildTopics() {
    const stop = new Set(['用户', '喜欢', '不喜欢', '习惯', '倾向', '我的', '我们', '可以', '这个', '那个', '什么', '没有', '一个', '不是', '就是', '自己', '还是', '已经', '因为', '所以', '但是', '然后', '如果', '动作', '完成', '结果', '作结']);
    const docs = [];
    for (const c of this.all("SELECT id, subject, predicate, object FROM claims WHERE status IN ('active','contested') LIMIT 1000", [])) docs.push({ type: 'claim', id: Number(c.id), text: (c.subject || '') + ' ' + (c.predicate || '') + ' ' + (c.object || '') });
    for (const f of this.all("SELECT id, content FROM facts WHERE status = 'active' AND source_type != 'tool' LIMIT 1000", [])) docs.push({ type: 'fact', id: Number(f.id), text: String(f.content || '') });
    const df = new Map();
    const docToks = [];
    for (const d of docs) {
      const toks = [...new Set(tokens(d.text))].filter((t) => t.length >= 2 && !stop.has(t));
      docToks.push({ d, toks });
      for (const t of toks) df.set(t, (df.get(t) || 0) + 1);
    }
    const picked = [...df.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 60);
    const now = Date.now();
    this.run("DELETE FROM topic_links WHERE topic_id IN (SELECT id FROM topics WHERE COALESCE(semantic,0)=0)", []);
    this.run("DELETE FROM topics WHERE COALESCE(semantic,0)=0", []);
    let n = 0;
    for (const [name, weight] of picked) {
      const info = this.run("INSERT INTO topics(name, weight, updated_at, semantic) VALUES(?,?,?,0)", [name, Number(weight), now]);
      const tid = Number(info.lastInsertRowid);
      for (const { d, toks } of docToks) if (toks.includes(name)) this.run("INSERT OR IGNORE INTO topic_links(topic_id, target_type, target_id, weight) VALUES(?,?,?,?)", [tid, d.type, d.id, 1]);
      n++;
    }
    this.audit('topic_rebuild', 'topics', null, { topics: n });
    return { topics: n };
  }

  rebuildSemanticTopics(model, opts) {
    const m = String(model || "").trim();
    if (!m) return { topics: 0, claims: 0, note: "model required" };
    const o = opts || {};
    const threshold = Number(o.threshold == null ? (m === 'local' ? 0.55 : 0.72) : o.threshold);
    const minSize = Math.max(1, Number(o.minSize == null ? 2 : o.minSize));
    let rows = [];
    if (m === 'local') {
      try { rows = this.all("SELECT c.id, c.subject, c.predicate, c.object, c.vector AS vec FROM claims c WHERE c.status IN ('active','contested') ORDER BY c.id", []); } catch { rows = []; }
    } else {
      try { rows = this.all("SELECT c.id, c.subject, c.predicate, c.object, e.vec FROM embeddings e JOIN claims c ON c.id = e.claim_id WHERE e.model = ? AND c.status IN ('active','contested') ORDER BY c.id", [m]); } catch { rows = []; }
    }
    const docs = [];
    for (const r of rows) {
      let v = null;
      try { v = JSON.parse(r.vec || "null"); } catch { v = null; }
      if (!Array.isArray(v) || !v.length) continue;
      const vec = v.map(Number);
      if (vec.some((x) => !Number.isFinite(x))) continue;
      docs.push({ id: Number(r.id), vec, text: [r.subject, r.predicate, r.object].filter(Boolean).join(" ") });
    }
    const now = Date.now();
    try {
      this.run("DELETE FROM topic_links WHERE topic_id IN (SELECT id FROM topics WHERE COALESCE(semantic,0)=1)", []);
      this.run("DELETE FROM topics WHERE COALESCE(semantic,0)=1", []);
    } catch {}
    if (!docs.length) return { topics: 0, claims: 0, note: "no_embeddings" };
    const mean = (vs) => { const dim = vs[0].length; const out = new Array(dim).fill(0); for (const v of vs) for (let i = 0; i < dim; i++) out[i] += Number(v[i] || 0); for (let i = 0; i < dim; i++) out[i] /= vs.length; return out; };
    const clusters = [];
    for (const d of docs) {
      let best = -1; let bestSim = -1;
      for (let i = 0; i < clusters.length; i++) {
        const sim = cosine(d.vec, clusters[i].centroid);
        if (sim > bestSim) { bestSim = sim; best = i; }
      }
      if (best >= 0 && bestSim >= threshold) {
        clusters[best].members.push(d);
        clusters[best].centroid = mean(clusters[best].members.map((x) => x.vec));
      } else clusters.push({ members: [d], centroid: d.vec.slice() });
    }
    const stop = new Set(['用户', '喜欢', '不喜欢', '习惯', '倾向', '我的', '我们', '可以', '这个', '那个', '什么', '没有', '一个', '不是', '就是', '自己', '还是', '已经', '因为', '所以', '但是', '然后', '如果']);
    const prefix = m === 'local' ? '本地·' : '语义·';
    let created = 0; let idx = 0;
    for (const cl of clusters) {
      if (cl.members.length < minSize) continue;
      idx++;
      const tf = new Map();
      for (const mbr of cl.members) for (const tk of new Set(tokens(mbr.text))) if (tk.length >= 2 && !stop.has(tk)) tf.set(tk, (tf.get(tk) || 0) + 1);
      const top = [...tf.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map((x) => x[0]);
      let name = top.length ? prefix + top.join('·') : ('语义主题' + idx);
      if (this.get("SELECT id FROM topics WHERE name = ?", [name])) name = name + '#' + idx;
      const info = this.run("INSERT INTO topics(name, weight, updated_at, semantic) VALUES(?,?,?,1)", [name, cl.members.length, now]);
      const tid = Number(info.lastInsertRowid);
      for (const mbr of cl.members) this.run("INSERT OR IGNORE INTO topic_links(topic_id, target_type, target_id, weight) VALUES(?,?,?,?)", [tid, 'claim', mbr.id, 1]);
      created++;
    }
    this.audit('semantic_topic_rebuild', 'topics', null, { topics: created, claims: docs.length, threshold });
    return { topics: created, claims: docs.length };
  }

  topicSearch(qTokens, limit) {
    const lim = limit || 10;
    const qs = (qTokens || []).slice(0, 20);
    if (!qs.length) return [];
    try {
      const ph = qs.map(() => "?").join(",");
      const rows = this.all("SELECT tl.target_id, SUM(t.weight) AS s FROM topics t JOIN topic_links tl ON tl.topic_id = t.id WHERE t.name IN (" + ph + ") AND tl.target_type = 'claim' GROUP BY tl.target_id ORDER BY s DESC LIMIT ?", [...qs, lim]);
      const map = new Map();
      for (const r of rows) map.set(Number(r.target_id), Number(r.s));
      const tps = this.all("SELECT id FROM topics WHERE name IN (" + ph + ")", qs).map((r) => Number(r.id));
      if (tps.length) {
        const pht = tps.map(() => "?").join(",");
        const coTopics = this.all("SELECT DISTINCT tl2.topic_id AS id FROM topic_links tl1 JOIN topic_links tl2 ON tl2.target_type = tl1.target_type AND tl2.target_id = tl1.target_id AND tl2.topic_id != tl1.topic_id WHERE tl1.topic_id IN (" + pht + ") LIMIT 60", [...tps]).map((r) => Number(r.id));
        if (coTopics.length) {
          const phc = coTopics.map(() => "?").join(",");
          const co = this.all("SELECT tl3.target_id, SUM(t3.weight) AS s FROM topic_links tl3 JOIN topics t3 ON t3.id = tl3.topic_id WHERE tl3.topic_id IN (" + phc + ") AND tl3.target_type = 'claim' GROUP BY tl3.target_id ORDER BY s DESC LIMIT ?", [...coTopics, lim]);
          for (const r of co) {
            const id = Number(r.target_id);
            if (!map.has(id)) map.set(id, 0.35 * Number(r.s));
          }
        }
      }
      const out = [];
      for (const [id, score] of [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, lim)) {
        const cl = this.getClaim(id);
        if (!cl || !['active', 'contested'].includes(cl.status)) continue;
        out.push({ id, score: Number(Number(score).toFixed(4)) });
      }
      return out;
    } catch { return []; }
  }

  listCollectiveProposals(status, limit) {
    let rows = this.all("SELECT * FROM collective_proposals ORDER BY id DESC LIMIT 500", []);
    const st = String(status || "").trim();
    if (st) rows = rows.filter((r) => r.status === st);
    return rows.slice(0, Math.min(500, Number(limit) || 200));
  }

  getSourceReputation(source) {
    const s = String(source || "unknown");
    const r = this.get("SELECT * FROM source_reputation WHERE source_agent = ?", [s]);
    return r ? { source_agent: r.source_agent, accepted: Number(r.accepted || 0), rejected: Number(r.rejected || 0), score: Number(r.score == null ? 0.5 : r.score) } : { source_agent: s, accepted: 0, rejected: 0, score: 0.5 };
  }
  updateSourceReputation(source, delta, now) {
    const s = String(source || "unknown");
    const cur = this.getSourceReputation(s);
    let accepted = cur.accepted, rejected = cur.rejected;
    if (String(delta) === 'accepted') accepted++; else if (String(delta) === 'rejected') rejected++;
    const score = Number(((accepted + 1) / (accepted + rejected + 2)).toFixed(3));
    this.run("INSERT INTO source_reputation(source_agent, accepted, rejected, score, updated_at) VALUES(?,?,?,?,?) ON CONFLICT(source_agent) DO UPDATE SET accepted = excluded.accepted, rejected = excluded.rejected, score = excluded.score, updated_at = excluded.updated_at", [s, accepted, rejected, score, now || Date.now()]);
    return { source_agent: s, accepted, rejected, score };
  }

  proposeCollective(p) {
    const now = Date.now();
    const source = String((p && p.sourceAgent) || "unknown").slice(0, 80);
    const subject = norm((p && p.subject) || "用户");
    const predicate = norm((p && p.predicate) || "");
    const object = norm((p && p.object) || "");
    if (!predicate || !object) return { ok: false, error: "predicate/object required" };
    const rep = this.getSourceReputation(source);
    if (rep.rejected >= 2 && rep.score < 0.34) {
      this.run("INSERT INTO collective_proposals(source_agent, subject, predicate, object, confidence, source_trust, fact_id, evidence, status, reason, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(source_agent, subject, predicate, object) DO UPDATE SET status = 'quarantined', reason = 'low_source_reputation', updated_at = excluded.updated_at",
        [source, subject, predicate, object, Number((p && p.confidence) == null ? 0.6 : p.confidence), Number((p && p.sourceTrust) == null ? 0.5 : p.sourceTrust), (p && p.factId) == null ? null : Number(p.factId), String((p && p.evidence) || ''), 'quarantined', 'low_source_reputation', now, now]);
      this.audit('collective_quarantine', 'source:' + source, null, { rejected: rep.rejected, score: rep.score });
      return { ok: true, status: 'quarantined', reason: 'low_source_reputation', score: rep.score };
    }
    const same = this.all("SELECT * FROM claims WHERE subject = ? AND predicate = ? AND status IN ('active','contested')", [subject, predicate]);
    const sameObj = same.find((c) => c.object === object);
    if (sameObj && sameObj.status === 'active') {
      this.run("INSERT INTO collective_proposals(source_agent, subject, predicate, object, confidence, source_trust, fact_id, evidence, status, reason, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(source_agent, subject, predicate, object) DO UPDATE SET status = 'promoted', reason = 'already_active', updated_at = excluded.updated_at",
        [source, subject, predicate, object, Number((p && p.confidence) == null ? 0.6 : p.confidence), Number((p && p.sourceTrust) == null ? 0.5 : p.sourceTrust), (p && p.factId) == null ? null : Number(p.factId), String((p && p.evidence) || ''), 'promoted', 'already_active', now, now]);
      if (p && p.factId != null) this.linkEvidence('claim', sameObj.id, p.factId, 'supports');
      return { ok: true, status: 'promoted', claimId: sameObj.id, supporters: 1 };
    }
    if (same.length) {
      this.run("INSERT INTO collective_proposals(source_agent, subject, predicate, object, confidence, source_trust, fact_id, evidence, status, reason, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(source_agent, subject, predicate, object) DO UPDATE SET status = 'conflict', reason = 'conflicts_active_claim', updated_at = excluded.updated_at",
        [source, subject, predicate, object, Number((p && p.confidence) == null ? 0.6 : p.confidence), Number((p && p.sourceTrust) == null ? 0.5 : p.sourceTrust), (p && p.factId) == null ? null : Number(p.factId), String((p && p.evidence) || ''), 'conflict', 'conflicts_active_claim', now, now]);
      this.audit('collective_conflict', 'claim:' + same[0].id, null, { source, subject, predicate, object });
      return { ok: true, status: 'conflict', conflictWith: same[0].id };
    }
    const conf = Number((p && p.confidence) == null ? 0.5 : p.confidence);
    const trust = Number((p && p.sourceTrust) == null ? 0.5 : p.sourceTrust);
    this.run("INSERT INTO collective_proposals(source_agent, subject, predicate, object, confidence, source_trust, fact_id, evidence, status, reason, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(source_agent, subject, predicate, object) DO UPDATE SET confidence = excluded.confidence, source_trust = excluded.source_trust, fact_id = COALESCE(excluded.fact_id, collective_proposals.fact_id), evidence = excluded.evidence, status = CASE WHEN collective_proposals.status = 'rejected' THEN 'rejected' ELSE 'pending' END, updated_at = excluded.updated_at",
      [source, subject, predicate, object, conf, trust, (p && p.factId) == null ? null : Number(p.factId), String((p && p.evidence) || ''), 'pending', '', now, now]);
    const supporters = this.all("SELECT DISTINCT source_agent FROM collective_proposals WHERE subject = ? AND predicate = ? AND object = ? AND status IN ('pending','promoted')", [subject, predicate, object]);
    if (supporters.length >= 2) {
      const add = this.addClaim({ subject, predicate, object, confidence: Math.min(0.9, Math.max(0.5, conf)), sourceTrust: Math.min(0.9, Math.max(0.4, trust)), channel: 'collective', visibility: 'private', explicit: false, strength: 0.6 }, null);
      const cid = add ? add.id : null;
      this.run("UPDATE collective_proposals SET status = 'promoted', reason = 'two_independent_sources', updated_at = ? WHERE subject = ? AND predicate = ? AND object = ? AND status = 'pending'", [now, subject, predicate, object]);
      if (cid) for (const r of this.all("SELECT * FROM collective_proposals WHERE subject = ? AND predicate = ? AND object = ? AND fact_id IS NOT NULL", [subject, predicate, object])) this.linkEvidence('claim', cid, r.fact_id, 'supports');
      this.audit('collective_promote', 'claim:' + cid, null, { subject, predicate, object, supporters: supporters.map((x) => x.source_agent) });
      return { ok: true, status: 'promoted', claimId: cid, supporters: supporters.length };
    }
    this.audit('collective_pending', source, null, { subject, predicate, object, supporters: supporters.length });
    return { ok: true, status: 'pending', supporters: supporters.length };
  }

  decideCollective(id, action, reason) {
    const r = this.get("SELECT * FROM collective_proposals WHERE id = ?", [Number(id)]);
    if (!r) return false;
    const now = Date.now();
    if (String(action) === 'reject') {
      this.run("UPDATE collective_proposals SET status = 'rejected', reason = ?, updated_at = ? WHERE id = ?", [String(reason || ''), now, r.id]);
      try { this.updateSourceReputation(r.source_agent, 'rejected', now); } catch {}
      this.audit('collective_reject', 'collective:' + r.id, null, { reason: reason || '' });
      return true;
    }
    if (String(action) === 'promote') {
      const isConflict = r.status === 'conflict';
      const add = this.addClaim({ subject: r.subject, predicate: r.predicate, object: r.object, confidence: Math.max(Number(r.confidence || 0.5), 0.7), sourceTrust: isConflict ? 0.9 : Math.max(Number(r.source_trust || 0.5), 0.6), channel: 'collective', visibility: 'private', explicit: true, strength: isConflict ? 0.85 : 0.8, correction: isConflict }, null);
      const cid = add ? add.id : null;
      this.run("UPDATE collective_proposals SET status = 'promoted', reason = ?, updated_at = ? WHERE id = ?", [String(reason || 'user_promote'), now, r.id]);
      if (cid && r.fact_id != null) this.linkEvidence('claim', cid, r.fact_id, 'supports');
      try { this.updateSourceReputation(r.source_agent, 'accepted', now); } catch {}
      this.audit('collective_user_promote', 'claim:' + cid, null, { proposal: r.id });
      return true;
    }
    return false;
  }

  addImprovementProposal(p) {
    const now = Date.now();
    const area = String((p && p.area) || "general");
    const key = String((p && p.key) || "");
    const existing = this.get("SELECT id, status FROM improvement_proposals WHERE area = ? AND key = ? AND status = 'pending' LIMIT 1", [area, key]);
    if (existing) return { id: Number(existing.id), status: existing.status, created: false };
    const info = this.run("INSERT INTO improvement_proposals(ts, area, key, title, rationale, evidence_json, patch_json, status, created_by) VALUES(?,?,?,?,?,?,?,?,?)",
      [now, area, key, String((p && p.title) || ""), String((p && p.rationale) || ""), JSON.stringify((p && p.evidence) || {}), JSON.stringify((p && p.patch) || {}), "pending", String((p && p.createdBy) || "system")]);
    const id = Number(info.lastInsertRowid);
    this.audit("improvement_propose", "proposal:" + id, null, { area, key, patch: (p && p.patch) || {} });
    return { id, status: "pending", created: true };
  }
  getImprovementProposal(id) {
    const r = this.get("SELECT * FROM improvement_proposals WHERE id = ?", [Number(id)]);
    if (!r) return null;
    let evidence = {}; let patch = {};
    try { evidence = JSON.parse(r.evidence_json || "{}"); } catch {}
    try { patch = JSON.parse(r.patch_json || "{}"); } catch {}
    return Object.assign({}, r, { evidence, patch });
  }
  listImprovementProposals(status, limit) {
    let rows = this.all("SELECT * FROM improvement_proposals ORDER BY id DESC LIMIT 500", []);
    const st = String(status || "").trim();
    if (st) rows = rows.filter((r) => r.status === st);
    return rows.slice(0, Math.min(500, Number(limit) || 100)).map((r) => this.getImprovementProposal(r.id));
  }
  updateImprovementProposal(id, patch) {
    const r = this.get("SELECT * FROM improvement_proposals WHERE id = ?", [Number(id)]);
    if (!r) return false;
    const allowed = ["status", "decided_by", "decided_at", "applied_at", "reason", "result_json"];
    const sets = []; const vals = [];
    for (const k of allowed) if (patch && patch[k] !== undefined) { sets.push(k + " = ?"); vals.push(patch[k]); }
    if (!sets.length) return false;
    vals.push(Number(id));
    this.run("UPDATE improvement_proposals SET " + sets.join(", ") + " WHERE id = ?", vals);
    return true;
  }

  addFact(f) {
    const now = Date.now();
    const contentRaw = String(f.content || "");
    const content = contentRaw.length <= 50000 ? contentRaw : contentRaw.slice(0, 49999) + "…";
    if (!content.trim()) return null;
    const sessionId = String(f.sessionId || f.session_id || "");
    const eventSeq = f.eventSeq == null ? null : Number(f.eventSeq);
    const key = f.key || (sessionId && eventSeq != null ? "sf:" + sessionId + ":" + eventSeq : "f:" + now + ":" + Math.random().toString(36).slice(2, 10));
    const existing = this.get("SELECT * FROM facts WHERE fact_key = ?", [key]);
    if (existing) return Number(existing.id);
    const ch = String(f.channel || "main");
    const visibility = f.visibility || ((ch === "qq-group" || ch === "qq-unknown") ? "group" : "private");
    const info = this.run("INSERT INTO facts(fact_key, content, observed_at, source_type, source_trust, channel, visibility, session_id, event_seq, episode_id, raw_ref, invalid_at, salience, floor, status, meta) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      [key, content, Number(f.observedAt == null ? now : f.observedAt), String(f.sourceType || "user"), Number(f.sourceTrust == null ? 0.7 : f.sourceTrust), ch, visibility, sessionId, eventSeq, f.episodeId == null ? null : Number(f.episodeId), String(f.rawRef || ""), null, Number(f.salience == null ? 0.5 : f.salience), Number(f.floor == null ? 0.2 : f.floor), "active", f.meta == null ? "" : String(f.meta)]);
    const id = Number(info.lastInsertRowid);
    this.audit("fact_add", "fact:" + id, null, { sourceType: f.sourceType || "user", episodeId: f.episodeId == null ? null : Number(f.episodeId) });
    try { for (const tk of tokens(content).slice(0, 80)) this.run("INSERT OR IGNORE INTO fact_links(entity, fact_id, weight) VALUES(?,?,1)", [tk, id]); } catch {}
    if (Number(f.floor == null ? 0.2 : f.floor) >= 0.5) { try { const cur = Number(this.getSetting("sleepDirtyHigh") || 0); this.run("INSERT INTO settings(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", ["sleepDirtyHigh", JSON.stringify(cur + 1)]); } catch {} }
    return id;
  }

  getFact(id) { return this.get("SELECT * FROM facts WHERE id = ?", [Number(id)]); }
  getFactByEpisode(episodeId) { return this.get("SELECT * FROM facts WHERE episode_id = ? ORDER BY id LIMIT 1", [Number(episodeId)]); }
  factsForTarget(targetType, targetId) {
    return this.all("SELECT f.* FROM evidence_links l JOIN facts f ON f.id = l.fact_id WHERE l.target_type = ? AND l.target_id = ? ORDER BY f.id", [String(targetType), Number(targetId)]);
  }
  linkEvidence(targetType, targetId, factId, relation, weight) {
    if (factId == null) return false;
    this.run("INSERT OR IGNORE INTO evidence_links(target_type, target_id, fact_id, relation, weight, created_at) VALUES(?,?,?,?,?,?)",
      [String(targetType), Number(targetId), Number(factId), String(relation || "supports"), Number(weight == null ? 1 : weight), Date.now()]);
    return true;
  }

  backfillFacts() {
    let added = 0;
    try {
      const eps = this.all("SELECT e.* FROM episodes e LEFT JOIN facts f ON f.episode_id = e.id WHERE f.id IS NULL ORDER BY e.id", []);
      for (const ep of eps) {
        const seqMatch = String(ep.raw_ref || "").match(/:(\d+)$/);
        const sp = String(ep.speaker || "user");
        const ch = String(ep.channel || "main");
        const isGroup = ch === "qq-group" || ch === "qq-unknown";
        const highSal = /(答应|承诺|约好|决定|关系|生日|名字|我叫|记住|永远|重要)/.test(String(ep.summary || ""));
        const id = this.addFact({ content: ep.summary, observedAt: Number(ep.ts) || Date.now(), sourceType: sp === "user" ? "user" : sp === "assistant" ? "assistant" : (sp === "action" || sp === "action-result") ? "tool" : "imported", sourceTrust: sp === "user" ? 0.8 : 0.5, channel: ch, visibility: isGroup ? "group" : "private", sessionId: ep.session_id || "", eventSeq: seqMatch ? Number(seqMatch[1]) : null, episodeId: ep.id, rawRef: ep.raw_ref || "", salience: highSal ? 0.7 : 0.5, floor: highSal ? 0.5 : 0.2 });
        if (id) added++;
      }
    } catch {}
    try {
      const evs = this.all("SELECT ce.claim_id, f.id AS fact_id FROM claim_evidence ce JOIN facts f ON f.episode_id = ce.episode_id", []);
      for (const e of evs) this.linkEvidence("claim", e.claim_id, e.fact_id, "supports");
    } catch {}
    try {
      const trs = this.all("SELECT id, evidence_json FROM traits", []);
      for (const tr of trs) {
        let ev = [];
        try { ev = JSON.parse(tr.evidence_json || "[]"); } catch { ev = []; }
        let changed = false;
        for (const e of ev) {
          if (e.factId) { this.linkEvidence("trait", tr.id, e.factId, "supports"); continue; }
          const f = e.episodeId != null ? this.getFactByEpisode(e.episodeId) : null;
          if (f) { e.factId = Number(f.id); changed = true; this.linkEvidence("trait", tr.id, f.id, "supports"); }
        }
        if (changed) this.run("UPDATE traits SET evidence_json = ? WHERE id = ?", [JSON.stringify(ev), tr.id]);
      }
    } catch {}
    return { added };
  }

  addHypothesis(h) {
    const now = h.now || Date.now();
    const kind = String(h.kind || "hypothesis");
    const text = norm(h.text || "");
    if (!text) return null;
    const key = h.key || (kind + "|" + text);
    const incoming = Array.isArray(h.evidence) ? h.evidence : [];
    const existing = this.get("SELECT * FROM hypotheses WHERE hypothesis_key = ?", [key]);
    let ev = [];
    if (existing) { try { ev = JSON.parse(existing.evidence_json || "[]"); } catch { ev = []; } }
    const have = new Set(ev.map((e) => String(e.episodeId)));
    let added = 0;
    for (const e of incoming) {
      const id = String(e.episodeId);
      if (have.has(id)) continue;
      have.add(id);
      ev.push({ episodeId: e.episodeId, sessionId: e.sessionId || "", channel: e.channel || "main", context: e.context || "", quote: e.quote || "", ts: e.ts || now, factId: e.factId == null ? null : Number(e.factId) });
      added++;
    }
    if (existing && added === 0) return { id: existing.id, status: existing.status, created: false };
    if (existing) {
      const conf = Math.min(0.95, Math.max(Number(existing.confidence || 0.5), Number(h.confidence == null ? 0.5 : h.confidence)));
      this.run("UPDATE hypotheses SET confidence = ?, evidence_count = ?, evidence_json = ?, updated_at = ? WHERE id = ?", [conf, ev.length, JSON.stringify(ev), now, existing.id]);
      this.audit("hypothesis_update", "hypothesis:" + existing.id, null, { evidence: ev.length });
      return { id: existing.id, status: existing.status, created: false };
    }
    const info = this.run("INSERT INTO hypotheses(hypothesis_key, kind, text, context, confidence, evidence_count, evidence_json, status, reason, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
      [key, kind, text, String(h.context || ""), Number(h.confidence == null ? 0.5 : h.confidence), ev.length, JSON.stringify(ev), "waiting", "", now, now]);
    const id = Number(info.lastInsertRowid);
    this.audit("hypothesis_create", "hypothesis:" + id, null, { kind, text, evidence: ev.length });
    return { id, status: "waiting", created: true };
  }
  getHypothesis(id) {
    const r = this.get("SELECT * FROM hypotheses WHERE id = ?", [Number(id)]);
    if (!r) return null;
    let evidence = [];
    try { evidence = JSON.parse(r.evidence_json || "[]"); } catch {}
    return Object.assign({}, r, { evidence });
  }
  listHypotheses(opts) {
    const o = opts || {};
    let rows = this.all("SELECT * FROM hypotheses ORDER BY updated_at DESC, id DESC LIMIT 500", []);
    const status = String(o.status || "").trim();
    const q = String(o.query || "").trim().toLowerCase();
    if (status) rows = rows.filter((r) => r.status === status);
    if (q) rows = rows.filter((r) => (String(r.text || "") + " " + String(r.context || "")).toLowerCase().includes(q));
    return rows.slice(0, Math.min(500, Number(o.limit) || 200)).map((r) => this.getHypothesis(r.id));
  }
  resolveHypothesis(id, status, reason) {
    const r = this.get("SELECT * FROM hypotheses WHERE id = ?", [Number(id)]);
    if (!r) return false;
    this.run("UPDATE hypotheses SET status = ?, reason = ?, updated_at = ? WHERE id = ?", [String(status || "rejected"), String(reason || ""), Date.now(), Number(id)]);
    this.audit("hypothesis_status", "hypothesis:" + id, { status: r.status }, { status: status || "rejected", reason: reason || "" });
    return true;
  }
  promoteHypothesis(key) {
    try { this.run("UPDATE hypotheses SET status = 'promoted', updated_at = ? WHERE hypothesis_key = ? AND status = 'waiting'", [Date.now(), String(key)]); } catch {}
    return true;
  }

  rebuildDerived() {
    let claims = 0, fts = 0;
    const rows = this.all("SELECT id, claim_key, subject, predicate, object FROM claims", []);
    for (const r of rows) {
      const text = r.subject + " " + r.predicate + " " + r.object;
      try { this.run("UPDATE claims SET vector = ? WHERE id = ?", [JSON.stringify(hashVec(text)), r.id]); } catch {}
      try { this.ftsUpsert(r.id, r.claim_key, text); fts++; } catch {}
      claims++;
    }
    let factLinks = null;
    try { factLinks = this.rebuildFactLinks(); } catch {}
    this.audit('reindex_derived', 'claims', null, { claims, fts, factLinks: factLinks && factLinks.links });
    return { claims, fts, factLinks };
  }

  logCorrection(c) {
    const info = this.run("INSERT INTO correction_log(ts, query, trait_id, fact_ids, concerns, self_score, risk, reversibility, outcome, reason, note) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
      [Date.now(), clip(c.query || "", 500), c.traitId == null ? null : Number(c.traitId), JSON.stringify(c.factIds || []), JSON.stringify(c.concerns || []), c.selfScore == null ? null : Number(c.selfScore), String(c.risk || "low"), String(c.reversibility || "reversible"), String(c.outcome || "presented"), String(c.reason || ""), String(c.note || "")]);
    return Number(info.lastInsertRowid);
  }
  listCorrections(limit) { return this.all("SELECT * FROM correction_log ORDER BY id DESC LIMIT ?", [limit || 50]); }
  feedbackCorrection(id, outcome, note) {
    const r = this.get("SELECT * FROM correction_log WHERE id = ?", [Number(id)]);
    if (!r) return false;
    this.run("UPDATE correction_log SET outcome = ?, note = ? WHERE id = ?", [String(outcome || "ignored"), String(note || ""), Number(id)]);
    this.audit("correction_feedback", "correction:" + id, { outcome: r.outcome }, { outcome: outcome || "ignored", note: note || "" });
    return true;
  }

  consolidate(now) {
    const t = now || Date.now();
    let decayed = 0, statesExpired = 0, archived = 0, archivedEpisodes = 0, expiredCommitments = 0, retiredTraits = 0, profiledClaims = 0;
    try { const r = this.run("UPDATE claims SET salience = MAX(floor, salience * 0.995) WHERE status = 'active'", []); decayed = Number(r.changes || 0); } catch {}
    try { this.run("UPDATE facts SET salience = MAX(floor, salience * 0.995) WHERE status = 'active'", []); } catch {}
    try { const r = this.run("UPDATE facts SET status = 'archived' WHERE status = 'active' AND observed_at IS NOT NULL AND observed_at < ? AND salience <= floor + 0.001", [t - 180 * 86400000]); archived = Number(r.changes || 0); if (archived) this.audit('archive', 'facts', null, { count: archived }); } catch {}
    try { const r = this.run("UPDATE episodes SET archived = 1 WHERE COALESCE(archived, 0) = 0 AND ts < ? AND id NOT IN (SELECT id FROM episodes ORDER BY id DESC LIMIT 50)", [t - 180 * 86400000]); archivedEpisodes = Number(r.changes || 0); if (archivedEpisodes) this.audit('archive', 'episodes', null, { count: archivedEpisodes }); } catch {}
    try { const r = this.run("UPDATE commitments SET status = 'expired' WHERE status = 'open' AND due_at IS NOT NULL AND due_at < ?", [t - 30 * 86400000]); expiredCommitments = Number(r.changes || 0); if (expiredCommitments) this.audit('expire', 'commitments', null, { count: expiredCommitments }); } catch {}
    try { const r = this.run("UPDATE traits SET status = 'retired' WHERE status = 'candidate' AND updated_at < ?", [t - 180 * 86400000]); retiredTraits = Number(r.changes || 0); if (retiredTraits) this.audit('retire', 'traits', null, { count: retiredTraits }); } catch {}
    try { const r = this.run("UPDATE claims SET status = 'profile' WHERE status = 'active' AND confidence < 0.6 AND recorded_at < ?", [t - 180 * 86400000]); profiledClaims = Number(r.changes || 0); if (profiledClaims) this.audit('profile', 'claims', null, { count: profiledClaims }); } catch {}
    try { const r = this.run("DELETE FROM states WHERE ttl IS NOT NULL AND updated_at + ttl < ?", [t]); statesExpired = Number(r.changes || 0); } catch {}
    try { this.run("UPDATE wait_queue SET status = 'done' WHERE status = 'waiting' AND trigger_at IS NOT NULL AND trigger_at < ?", [t - 7 * 86400000]); } catch {}
    return { at: t, ok: true, decayed, statesExpired, archived, archivedEpisodes, expiredCommitments, retiredTraits, profiledClaims };
  }

  storageStats() {
    let dbBytes = 0;
    try { const pc = this.db.prepare("PRAGMA page_count").get(); const ps = this.db.prepare("PRAGMA page_size").get(); dbBytes = Number(pc && pc.page_count || 0) * Number(ps && ps.page_size || 0); } catch {}
    const counts = {};
    for (const t of ['episodes','facts','claims','traits','hypotheses','topics','topic_links','embeddings','correction_log','forget_log','collective_proposals','improvement_proposals','source_reputation','fact_links']) { try { counts[t] = Number(this.get("SELECT COUNT(*) AS n FROM " + t, []).n); } catch { counts[t] = null; } }
    return { dbBytes, counts };
  }

  recordLatency(kind, ms) { try { this.run("INSERT INTO latency_log(kind, ms, ts) VALUES(?,?,?)", [String(kind || 'pipeline'), Number(ms || 0), Date.now()]); } catch {} }
  avgLatency(kind, limit) { try { const rows = this.all("SELECT ms FROM latency_log WHERE kind = ? ORDER BY id DESC LIMIT ?", [String(kind || 'pipeline'), Math.min(500, Number(limit) || 100)]); if (rows.length) return Number((rows.reduce((s, r) => s + Number(r.ms || 0), 0) / rows.length).toFixed(1)); } catch {} return null; }

  getCursor(sessionId) { const r = this.get("SELECT last_seq FROM session_cursors WHERE session_id = ?", [sessionId]); return r ? Number(r.last_seq) : -1; }
  setCursor(sessionId, seq) { this.run("INSERT INTO session_cursors(session_id, last_seq, updated_at) VALUES(?,?,?) ON CONFLICT(session_id) DO UPDATE SET last_seq = excluded.last_seq, updated_at = excluded.updated_at", [sessionId, seq, Date.now()]); }


  setState(kind, key, value, confidence, ttl) {
    const now = Date.now();
    this.run("INSERT INTO states(kind, key, value, confidence, updated_at, ttl) VALUES(?,?,?,?,?,?) ON CONFLICT(kind, key) DO UPDATE SET value = excluded.value, confidence = excluded.confidence, updated_at = excluded.updated_at, ttl = excluded.ttl", [kind, key, typeof value === 'string' ? value : JSON.stringify(value), Number(confidence == null ? 0.8 : confidence), now, ttl == null ? null : Number(ttl)]);
    this.audit('state_set', kind + ':' + key, null, { value, confidence });
    return true;
  }
  getState(kind, key) { return this.get("SELECT * FROM states WHERE kind = ? AND key = ?", [kind, key]); }
  listStates(kind) { return kind ? this.all("SELECT * FROM states WHERE kind = ? ORDER BY updated_at DESC", [kind]) : this.all("SELECT * FROM states ORDER BY updated_at DESC LIMIT 50", []); }

  addAnchor(content, confirmedBy) {
    const c = clip(content || '', 2000);
    if (!c) return null;
    const row = this.get("SELECT COALESCE(MAX(version), 0) AS v FROM anchors", []);
    const version = Number(row ? row.v : 0) + 1;
    const info = this.run("INSERT INTO anchors(version, content, confirmed_by, confirmed_at, hash) VALUES(?,?,?,?,?)", [version, c, confirmedBy || 'user', Date.now(), createHash('sha256').update(c).digest('hex')]);
    this.audit('anchor_update', 'anchor:' + version, null, { confirmedBy: confirmedBy || 'user' });
    return { id: Number(info.lastInsertRowid), version };
  }
  latestAnchor() { return this.get("SELECT * FROM anchors ORDER BY version DESC LIMIT 1", []); }
  listAnchors(limit) { return this.all("SELECT * FROM anchors ORDER BY version DESC LIMIT ?", [limit || 10]); }

  addTension(text, source) {
    const t = clip(text || '', 400);
    if (!t) return null;
    try {
      const existing = this.get("SELECT * FROM tensions WHERE text = ? AND status = 'open' LIMIT 1", [t]);
      if (existing) return { id: existing.id, merged: true };
      const now = Date.now();
      const info = this.run("INSERT INTO tensions(text, status, source, created_at, updated_at) VALUES(?,?,?,?,?)", [t, 'open', source || 'user', now, now]);
      return { id: Number(info.lastInsertRowid), merged: false };
    } catch { return null; }
  }
  listTensions(status, limit) { return this.all("SELECT * FROM tensions WHERE status = ? ORDER BY updated_at DESC LIMIT ?", [status || 'open', limit || 20]); }
  closeTension(id) { this.run("UPDATE tensions SET status = 'closed', updated_at = ? WHERE id = ?", [Date.now(), Number(id)]); return true; }

  addWait(text, triggerAt, triggerCondition) {
    const t = clip(text || '', 400);
    if (!t) return null;
    const info = this.run("INSERT INTO wait_queue(text, trigger_at, trigger_condition, status, created_at) VALUES(?,?,?,?,?)", [t, triggerAt == null ? null : Number(triggerAt), triggerCondition || '', 'waiting', Date.now()]);
    return { id: Number(info.lastInsertRowid) };
  }
  listWaits(limit) { return this.all("SELECT * FROM wait_queue WHERE status = 'waiting' ORDER BY COALESCE(trigger_at, created_at) LIMIT ?", [limit || 20]); }
  markWaitDone(id) { this.run("UPDATE wait_queue SET status = 'done' WHERE id = ?", [Number(id)]); return true; }

  addFeedback(f) {
    if (f.decisionId != null) {
      const did = Number(f.decisionId);
      const existing = this.get('SELECT id FROM feedback WHERE decision_id = ? ORDER BY id DESC LIMIT 1', [did]);
      if (existing) {
        this.run('UPDATE feedback SET chosen = ?, outcome = ?, confidence = ?, note = ?, ts = ? WHERE id = ?', [f.chosen || '', Number(f.outcome == null ? 0.5 : f.outcome), Number(f.confidence == null ? 0.5 : f.confidence), f.note || '', Date.now(), existing.id]);
        return Number(existing.id);
      }
    }
    const info = this.run("INSERT INTO feedback(decision_id, chosen, outcome, confidence, note, ts) VALUES(?,?,?,?,?,?)", [f.decisionId == null ? null : Number(f.decisionId), f.chosen || '', Number(f.outcome == null ? 0.5 : f.outcome), Number(f.confidence == null ? 0.5 : f.confidence), f.note || '', Date.now()]);
    return Number(info.lastInsertRowid);
  }
  listFeedback(limit) { return this.all("SELECT * FROM feedback ORDER BY id DESC LIMIT ?", [limit || 200]); }
  recentDecisions(limit) { return this.all("SELECT * FROM decisions ORDER BY id DESC LIMIT ?", [limit || 20]); }

  todayKey(t) { const d = new Date((t || Date.now()) + 8 * 3600000); return d.toISOString().slice(0, 10); }
  recordUsage(kind, chars, tokens) {
    const day = this.todayKey();
    this.run("INSERT INTO usage(day, kind, chars, tokens, ts) VALUES(?,?,?,?,?)", [day, kind || 'inject', Number(chars || 0), Number(tokens || 0), Date.now()]);
    return day;
  }
  usageToday(kind, t) {
    const day = this.todayKey(t);
    try {
      const sql = "SELECT COUNT(*) AS n, COALESCE(SUM(chars), 0) AS chars, COALESCE(SUM(tokens), 0) AS tokens FROM usage WHERE day = ?" + (kind ? " AND kind = ?" : "");
      const row = this.get(sql, kind ? [day, kind] : [day]);
      return { day, count: Number(row.n || 0), chars: Number(row.chars || 0), tokens: Number(row.tokens || 0) };
    } catch { return { day, count: 0, chars: 0, tokens: 0 }; }
  }

  getSetting(k) { const r = this.get("SELECT v FROM settings WHERE k = ?", [k]); if (!r) return undefined; try { return JSON.parse(r.v); } catch { return undefined; } }
  setSetting(k, v) { this.run("INSERT INTO settings(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", [k, JSON.stringify(v)]); this.audit('setting', String(k), null, v); return true; }
  deleteSetting(k) { this.run("DELETE FROM settings WHERE k = ?", [k]); return true; }
  allSettings() { const out = {}; for (const r of this.all("SELECT k, v FROM settings", [])) { try { out[r.k] = JSON.parse(r.v); } catch {} } return out; }
  queryClaims(query, status, limit) {
    const lim = limit || 100;
    let rows = this.all("SELECT * FROM claims ORDER BY id DESC LIMIT 500", []);
    const q = String(query || "").trim().toLowerCase();
    if (q) rows = rows.filter((c) => (c.subject + " " + c.predicate + " " + c.object).toLowerCase().includes(q));
    if (status) rows = rows.filter((c) => c.status === status);
    return rows.slice(0, lim);
  }
  listCommitments(limit) { return this.all("SELECT * FROM commitments ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END, COALESCE(due_at, created_at) DESC LIMIT ?", [limit || 50]); }

  setEmbedding(claimId, model, vec) { this.run("INSERT INTO embeddings(claim_id, model, vec, updated_at) VALUES(?,?,?,?) ON CONFLICT(claim_id, model) DO UPDATE SET vec = excluded.vec, updated_at = excluded.updated_at", [Number(claimId), String(model), JSON.stringify(vec || []), Date.now()]); return true; }
  getUnembedded(model, limit) { return this.all("SELECT c.id, c.subject, c.predicate, c.object FROM claims c LEFT JOIN embeddings e ON e.claim_id = c.id AND e.model = ? WHERE e.claim_id IS NULL AND c.status IN ('active','contested') LIMIT ?", [String(model), limit || 30]); }
  vectorSearchModel(qvec, model, limit) {
    const lim = limit || 12;
    const rows = this.all("SELECT c.id AS id, e.vec AS vec FROM embeddings e JOIN claims c ON c.id = e.claim_id WHERE e.model = ? AND c.status IN ('active','contested')", [String(model)]);
    const out = [];
    for (const row of rows) { try { const s = cosine(qvec, JSON.parse(row.vec || '[]')); if (s > 0.01) out.push({ id: row.id, score: s }); } catch {} }
    out.sort((a, b) => b.score - a.score);
    return out.slice(0, lim);
  }

  compactSleepSummaries(keep = 500) {
    const lim = Math.max(1, Number(keep) || 500);
    const total = Number((this.get("SELECT COUNT(*) AS n FROM sleep_summaries", []) || {}).n || 0);
    if (total <= lim) return { archived: 0, total, remaining: total, keep: lim };
    const now = Date.now();
    const extraWhere = "id NOT IN (SELECT id FROM sleep_summaries ORDER BY id DESC LIMIT ?)";
    const rows = this.all("SELECT id, period_start, period_end, trigger, summary, version, created_at, meta_json FROM sleep_summaries WHERE " + extraWhere + " ORDER BY id ASC", [lim]);
    let archived = 0;
    for (const r of rows) {
      this.run("INSERT OR REPLACE INTO sleep_summaries_archive(id, period_start, period_end, trigger, summary, version, created_at, meta_json, archived_at) VALUES(?,?,?,?,?,?,?,?,?)", [r.id, r.period_start, r.period_end, r.trigger, r.summary, r.version == null ? 1 : r.version, r.created_at, r.meta_json, now]);
      archived++;
    }
    if (archived) this.run("DELETE FROM sleep_summaries WHERE " + extraWhere, [lim]);
    const remaining = Number((this.get("SELECT COUNT(*) AS n FROM sleep_summaries", []) || {}).n || 0);
    return { archived, total, remaining, keep: lim };
  }

  close() { try { this.db.close(); } catch {} }
}
