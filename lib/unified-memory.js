import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import { tokens } from './text.js';

export const UNIFIED_SOURCE_NAME = 'cognitive-memory';

const TABLE_ALIASES = { claim: 'claims', fact: 'facts', commitment: 'commitments', note: 'notebook' };
const TABLE_KIND = { claims: 'claim', facts: 'fact', commitments: 'commitment', notebook: 'note' };

function num(v) { const n = Number(v); return Number.isFinite(n) ? n : null; }
function ts(v) { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; }
function clip(s, n) { const x = String(s == null ? '' : s).trim(); return x.length > n ? x.slice(0, n) + '…' : x; }
function parseJsonArray(s) { try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } }
function normalizeContent(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
function queryTokens(q) {
  const raw = String(q == null ? '' : q).trim();
  if (!raw) return [];
  let tk = [];
  try { tk = tokens(raw).map((x) => String(x).toLowerCase().replace(/[%_]/g, '').trim()).filter(Boolean); } catch {}
  for (const part of raw.toLowerCase().split(/[\s,，。；;、/]+/)) { const x = part.replace(/[%_]/g, '').trim(); if (x) tk.push(x); }
  return Array.from(new Set(tk)).slice(0, 8);
}

function claimKind(row) {
  const p = String(row.predicate || '');
  return /喜欢|偏好|爱|讨厌|习惯|倾向|prefer|like|dislike/i.test(p) ? 'preference' : 'fact';
}

export function normalizeCognitiveRow(table, row, source) {
  const src = source || UNIFIED_SOURCE_NAME;
  const id = row && row.id != null ? Number(row.id) : null;
  const provenance = { source: src, table, id, key: null };
  if (table === 'claims') {
    const content = [row.subject, row.predicate, row.object].filter((x) => x != null && String(x).trim()).join(' ').trim();
    provenance.key = row.claim_key || null;
    return { id: src + ':claim:' + id, source: src, sourceId: 'claim:' + id, kind: claimKind(row), key: row.claim_key || null, title: clip(content || row.claim_key || 'claim #' + id, 80), content, observedAt: ts(row.observed_at) ?? ts(row.recorded_at), validFrom: ts(row.valid_from), validTo: ts(row.valid_to), confidence: num(row.confidence), status: row.invalid_at ? 'superseded' : (row.status || 'active'), visibility: row.visibility || 'private', tags: row.predicate ? [String(row.predicate)] : [], provenance };
  }
  if (table === 'facts') {
    const content = String(row.content || ''); provenance.key = row.fact_key || null;
    return { id: src + ':fact:' + id, source: src, sourceId: 'fact:' + id, kind: 'fact', key: row.fact_key || null, title: clip(content, 80), content, observedAt: ts(row.observed_at), validFrom: ts(row.valid_from), validTo: ts(row.valid_to), confidence: num(row.source_trust), status: row.invalid_at ? 'invalid' : (row.status || 'active'), visibility: row.visibility || 'private', tags: row.source_type ? [String(row.source_type)] : [], provenance };
  }
  if (table === 'commitments') {
    const content = String(row.text || '');
    return { id: src + ':commitment:' + id, source: src, sourceId: 'commitment:' + id, kind: 'commitment', key: null, title: clip(content, 80), content, observedAt: ts(row.created_at), validFrom: ts(row.created_at), validTo: ts(row.due_at), confidence: num(row.priority), status: row.status || 'open', visibility: row.visibility || 'private', tags: ['commitment'], provenance };
  }
  if (table === 'notebook') {
    const content = String(row.body || '');
    return { id: src + ':note:' + id, source: src, sourceId: 'note:' + id, kind: 'note', key: null, title: clip(row.title || 'notebook #' + id, 80), content, observedAt: ts(row.ts) ?? ts(row.created_at), validFrom: null, validTo: null, confidence: null, status: 'active', visibility: 'private', tags: parseJsonArray(row.tags_json), provenance };
  }
  return null;
}

function rowTextExpr(table) {
  if (table === 'claims') return "lower(coalesce(subject,'') || ' ' || coalesce(predicate,'') || ' ' || coalesce(object,''))";
  if (table === 'facts') return "lower(coalesce(content,''))";
  if (table === 'commitments') return "lower(coalesce(text,''))";
  if (table === 'notebook') return "lower(coalesce(title,'') || ' ' || coalesce(body,''))";
  return "lower(coalesce(content,''))";
}

function orderExpr(table) {
  if (table === 'claims') return 'coalesce(observed_at, recorded_at, 0)';
  if (table === 'facts') return 'coalesce(observed_at, 0)';
  if (table === 'commitments') return 'coalesce(created_at, 0)';
  if (table === 'notebook') return 'coalesce(ts, created_at, 0)';
  return 'id';
}

export function createCognitiveMemoryAdapter(store, options = {}) {
  if (!store || typeof store.all !== 'function' || typeof store.get !== 'function') throw new Error('read-only store with all()/get() required');
  const source = options.source || UNIFIED_SOURCE_NAME;
  const tables = ['claims', 'facts', 'commitments', 'notebook'];
  async function listSources() {
    return [{ name: source, type: 'sqlite', readOnly: true, capabilities: { search: true, get: true, write: false }, tables }];
  }
  async function search(query = '', opts = {}) {
    const toks = queryTokens(query);
    const limit = Math.max(1, Math.min(200, Number(opts.limit) || 20));
    const perTable = Math.max(20, Math.min(400, limit * 8));
    const kinds = opts.kinds ? (Array.isArray(opts.kinds) ? opts.kinds : [opts.kinds]) : null;
    const allowedVis = opts.visibility ? (Array.isArray(opts.visibility) ? opts.visibility : [opts.visibility]) : null;
    const now = Date.now(); const cutoff = opts.maxAgeDays != null ? now - Number(opts.maxAgeDays) * 86400000 : null;
    const items = [];
    for (const table of tables) {
      if (table === 'commitments' && kinds && !kinds.includes('commitment')) continue;
      if (table === 'notebook' && kinds && !kinds.includes('note')) continue;
      if (table === 'claims' && kinds && !kinds.includes('preference') && !kinds.includes('fact')) continue;
      if (table === 'facts' && kinds && !kinds.includes('fact')) continue;
      const where = []; const params = [];
      if (table === 'claims') where.push("coalesce(status,'') != 'archived'");
      for (const tok of toks) { where.push(rowTextExpr(table) + ' LIKE ?'); params.push('%' + tok + '%'); }
      const sql = 'SELECT * FROM ' + table + (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY ' + orderExpr(table) + ' DESC LIMIT ?';
      params.push(perTable);
      let rows = [];
      try { rows = store.all(sql, params) || []; } catch { rows = []; }
      for (const row of rows) {
        const it = normalizeCognitiveRow(table, row, source); if (!it) continue;
        if (kinds && !kinds.includes(it.kind)) continue;
        if (allowedVis && !allowedVis.includes(it.visibility)) continue;
        if (cutoff != null && it.observedAt != null && it.observedAt < cutoff) continue;
        items.push(it);
      }
    }
    const scoreOf = (it) => { if (!toks.length) return 0; const hay = normalizeContent((it.title || '') + ' ' + (it.content || '')); let sc = 0; for (const t of toks) if (hay.includes(t)) sc += 1; return sc; };
    items.sort((a, b) => (scoreOf(b) - scoreOf(a)) || ((b.observedAt || 0) - (a.observedAt || 0)));
    return { source, items: items.slice(0, limit), count: Math.min(items.length, limit), total: items.length, partial: false, errors: [] };
  }
  async function get(id) {
    const raw = String(id == null ? '' : id);
    const prefix = source + ':'; if (!raw.startsWith(prefix)) return null;
    const parts = raw.slice(prefix.length).split(':'); if (parts.length !== 2) return null;
    const table = TABLE_ALIASES[parts[0]]; const rid = Number(parts[1]); if (!table || !Number.isFinite(rid)) return null;
    let row = null; try { row = store.get('SELECT * FROM ' + table + ' WHERE id = ? LIMIT 1', [rid]); } catch { row = null; }
    return row ? normalizeCognitiveRow(table, row, source) : null;
  }
  return { name: source, type: 'sqlite', readOnly: true, capabilities: { search: true, get: true, write: false }, listSources, search, get };
}

export function createMemoirAdapter(options = {}) {
  const filePath = options.path || options.filePath;
  if (!filePath) throw new Error('memoir path required');
  const source = options.source || 'memoir';
  const projectFilter = options.projectKey ? String(options.projectKey).toLowerCase() : null;
  async function load() {
    const raw = await readFile(filePath, 'utf8');
    const doc = JSON.parse(raw);
    const projects = doc && doc.projects && typeof doc.projects === 'object' ? doc.projects : {};
    const out = [];
    for (const pk of Object.keys(projects)) {
      const pr = projects[pk] || {};
      if (projectFilter && String(pk).toLowerCase() !== projectFilter && String(pr.path || '').toLowerCase() !== projectFilter) continue;
      const entries = Array.isArray(pr.entries) ? pr.entries : [];
      for (const e of entries) {
        if (!e) continue;
        const eid = String(e.id == null ? '' : e.id);
        out.push({ id: source + ':' + encodeURIComponent(pk) + ':' + encodeURIComponent(eid), source, sourceId: eid, kind: 'note', key: null, title: clip(e.title || '', 100), content: String(e.content || ''), observedAt: Number.isFinite(Number(e.time)) ? Number(e.time) : null, validFrom: null, validTo: null, confidence: Number.isFinite(Number(e.importance)) ? Number(e.importance) : null, status: e.status || 'active', visibility: 'private', tags: Array.isArray(e.tags) ? e.tags.map(String) : [], provenance: { source, project: pk, table: 'entries', id: eid, section: e.section || null } });
      }
    }
    return out;
  }
  async function listSources() { return [{ name: source, type: 'json', readOnly: true, capabilities: { search: true, get: true, write: false }, path: filePath }]; }
  async function search(query = '', opts = {}) {
    const all = await load();
    const toks = queryTokens(query);
    const kinds = opts.kinds ? (Array.isArray(opts.kinds) ? opts.kinds : [opts.kinds]) : null;
    const allowedVis = opts.visibility ? (Array.isArray(opts.visibility) ? opts.visibility : [opts.visibility]) : null;
    const cutoff = opts.maxAgeDays != null ? Date.now() - Number(opts.maxAgeDays) * 86400000 : null;
    const limit = Math.max(1, Math.min(200, Number(opts.limit) || 20));
    const scored = all.filter((it) => {
      if (kinds && !kinds.includes(it.kind)) return false;
      if (allowedVis && !allowedVis.includes(it.visibility)) return false;
      if (cutoff != null && it.observedAt != null && it.observedAt < cutoff) return false;
      if (!toks.length) return true;
      const hay = normalizeContent((it.title || '') + ' ' + (it.content || ''));
      return toks.every((t) => hay.includes(t));
    }).map((it) => { const hay = normalizeContent((it.title || '') + ' ' + (it.content || '')); let sc = 0; for (const t of toks) if (hay.includes(t)) sc++; return { it, sc }; });
    scored.sort((a, b) => (b.sc - a.sc) || ((b.it.observedAt || 0) - (a.it.observedAt || 0)));
    return { source, items: scored.slice(0, limit).map((x) => x.it), count: Math.min(scored.length, limit), total: scored.length, partial: false, errors: [] };
  }
  async function get(id) {
    const raw = String(id == null ? '' : id);
    const prefix = source + ':'; if (!raw.startsWith(prefix)) return null;
    const parts = raw.slice(prefix.length).split(':'); if (parts.length !== 2) return null;
    const pk = decodeURIComponent(parts[0]); const eid = decodeURIComponent(parts[1]);
    const all = await load();
    return all.find((it) => it.provenance && it.provenance.project === pk && String(it.sourceId) === eid) || null;
  }
  return { name: source, type: 'json', readOnly: true, capabilities: { search: true, get: true, write: false }, listSources, search, get };
}

export function createRuntimeMemoryAdapter(options = {}) {
  const name = String(options.name || 'runtime');
  if (typeof options.search !== 'function') throw new Error('runtime adapter search function required');
  const searchFn = options.search;
  const getFn = typeof options.get === 'function' ? options.get : null;
  async function listSources() {
    if (Array.isArray(options.sources) && options.sources.length) return options.sources.map((s) => ({ ...s, name: s && s.name || name, readOnly: true }));
    return [{ name, type: 'runtime', readOnly: true, capabilities: { search: true, get: !!getFn, write: false } }];
  }
  async function search(query = '', opts = {}) {
    const r = await searchFn(query, opts);
    const raw = Array.isArray(r) ? r : (r && Array.isArray(r.items) ? r.items : []);
    const items = raw.filter((x) => x && typeof x === 'object').map((x) => ({ ...x, source: x.source || name, kind: x.kind || 'note', title: x.title || String(x.content || '').slice(0, 80), content: x.content || x.text || '', observedAt: x.observedAt || x.time || null, visibility: x.visibility || 'private', provenance: x.provenance || { source: x.source || name } }));
    return { source: name, items, count: items.length, total: items.length, partial: false, errors: [] };
  }
  async function get(id) {
    if (!getFn) return null;
    const r = await getFn(id);
    if (!r || typeof r !== 'object') return null;
    return { ...r, source: r.source || name, kind: r.kind || 'note', title: r.title || String(r.content || '').slice(0, 80), content: r.content || r.text || '', provenance: r.provenance || { source: r.source || name } };
  }
  return { name, type: 'runtime', readOnly: true, capabilities: { search: true, get: !!getFn, write: false }, listSources, search, get };
}

export function createMnemonAdapter(options = {}) {
  const source = options.source || 'mnemon';
  const dataDir = path.resolve(String(options.dataDir || process.env.MNEMON_DATA_DIR || path.join(os.homedir(), '.mnemon')));
  const workspaceRaw = options.workspace ? path.resolve(String(options.workspace)) : null;
  const workspaceHash = workspaceRaw ? createHash('sha256').update(workspaceRaw).digest('hex') : null;
  async function loadJson(file) { try { return JSON.parse(await readFile(file, 'utf8')); } catch { return null; } }
  function memoryItems(doc, scope) {
    const entries = doc && Array.isArray(doc.entries) ? doc.entries : [];
    const out = [];
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i]; if (!e || typeof e.content !== 'string' || !e.content.trim()) continue;
      const content = e.content.trim();
      const hash = createHash('sha256').update(scope + '\n' + content).digest('hex').slice(0, 16);
      const obs = Date.parse(e.updated_at || e.created_at || '') || null;
      out.push({ id: source + ':runtime:' + scope + ':' + hash, source, sourceId: 'runtime:' + scope + ':' + hash, kind: 'fact', key: null, title: clip(content, 80), content, observedAt: obs, validFrom: null, validTo: null, confidence: scope === 'global' ? 0.85 : 0.75, status: 'active', visibility: 'private', tags: ['mnemon', 'runtime', scope, String(e.target || 'memory'), String(e.importance || 'normal')], provenance: { source, table: 'runtime', scope, index: i } });
    }
    return out;
  }
  async function documentItems(scope, indexFile, baseDir) {
    const idx = await loadJson(indexFile); const docs = idx && Array.isArray(idx.documents) ? idx.documents : [];
    const out = [];
    for (const d of docs) {
      if (!d || !d.filename || (d.status && d.status !== 'active')) continue;
      const rel = String(d.relativePath || ('documents/active/' + d.filename)).replace(/\\/g, '/');
      let content = null;
      for (const base of [path.resolve(baseDir), path.resolve(baseDir, '..')]) {
        const file = path.resolve(base, rel);
        if (file !== base && !file.startsWith(base + path.sep)) continue;
        try { content = await readFile(file, 'utf8'); break; } catch {}
      }
      if (content == null) continue;
      const text = clip(String(d.description || '').trim() + '\n\n' + content, 6000);
      out.push({ id: source + ':doc:' + scope + ':' + (d.id || d.filename), source, sourceId: 'doc:' + scope + ':' + (d.id || d.filename), kind: 'note', key: null, title: clip(d.title || d.filename, 100), content: text, observedAt: Date.parse(d.updatedAt || d.createdAt || '') || null, validFrom: null, validTo: null, confidence: null, status: 'active', visibility: 'private', tags: ['mnemon', 'document', scope, String(d.status || 'active')], provenance: { source, table: 'documents', scope, filename: d.filename } });
    }
    return out;
  }
  async function loadAll() {
    const items = []; const errors = [];
    try { items.push(...memoryItems(await loadJson(path.join(dataDir, 'runtime', 'memories.json')), 'global')); } catch (e) { errors.push(String(e.message || e)); }
    try { items.push(...await documentItems('global', path.join(dataDir, 'documents', 'index.json'), dataDir)); } catch (e) { errors.push(String(e.message || e)); }
    if (workspaceHash) {
      const wdir = path.join(dataDir, 'workspaces', workspaceHash);
      try { items.push(...memoryItems(await loadJson(path.join(wdir, 'runtime', 'memories.json')), 'workspace')); } catch (e) { errors.push(String(e.message || e)); }
      try { items.push(...await documentItems('workspace', path.join(wdir, 'documents', 'index.json'), wdir)); } catch (e) { errors.push(String(e.message || e)); }
    }
    return { items, errors };
  }
  async function listSources() { return [{ name: source, type: 'files', readOnly: true, capabilities: { search: true, get: true, write: false }, scope: workspaceHash ? 'global+workspace' : 'global', notes: 'mnemon local files: runtime memories + active documents' }]; }
  async function search(query = '', opts = {}) {
    const { items: all, errors } = await loadAll();
    const toks = queryTokens(query);
    const kinds = opts.kinds ? (Array.isArray(opts.kinds) ? opts.kinds : [opts.kinds]) : null;
    const allowedVis = opts.visibility ? (Array.isArray(opts.visibility) ? opts.visibility : [opts.visibility]) : null;
    const limit = Math.max(1, Math.min(200, Number(opts.limit) || 20));
    const cutoff = opts.maxAgeDays != null ? Date.now() - Number(opts.maxAgeDays) * 86400000 : null;
    const scored = all.filter((it) => {
      if (kinds && !kinds.includes(it.kind)) return false;
      if (allowedVis && !allowedVis.includes(it.visibility)) return false;
      if (cutoff != null && it.observedAt != null && it.observedAt < cutoff) return false;
      if (!toks.length) return true;
      const hay = normalizeContent((it.title || '') + ' ' + (it.content || ''));
      return toks.every((t) => hay.includes(t));
    }).map((it) => { const hay = normalizeContent((it.title || '') + ' ' + (it.content || '')); let sc = 0; for (const t of toks) if (hay.includes(t)) sc++; return { it, sc }; });
    scored.sort((a, b) => (b.sc - a.sc) || ((b.it.observedAt || 0) - (a.it.observedAt || 0)));
    return { source, items: scored.slice(0, limit).map((x) => x.it), count: Math.min(scored.length, limit), total: scored.length, partial: errors.length > 0, errors };
  }
  async function get(id) {
    const raw = String(id == null ? '' : id);
    if (!raw.startsWith(source + ':')) return null;
    const { items } = await loadAll();
    return items.find((it) => it.id === raw) || null;
  }
  return { name: source, type: 'files', readOnly: true, capabilities: { search: true, get: true, write: false }, listSources, search, get };
}

export function createSupermemoryHttpAdapter(options = {}) {
  const name = options.name || 'supermemory';
  const baseUrl = String(options.baseUrl || 'https://api.supermemory.ai').replace(/\/+$/, '');
  const containerTag = String(options.containerTag || 'dsh_personal');
  const resolveKey = typeof options.resolveKey === 'function' ? options.resolveKey : null;
  const fetchImpl = typeof options.fetchImpl === 'function' ? options.fetchImpl : (...a) => fetch(...a);
  const timeoutMs = Math.max(1000, Math.min(15000, Number(options.timeoutMs) || 6000));
  const decodeMemory = (v) => { const t = String(v == null ? '' : v).replace(/\s*\[memory\]\s*$/i, ''); const i = t.indexOf(' | EN: '); return (i >= 0 ? t.slice(0, i) : t).trim(); };
  async function hasKey() { if (!resolveKey) return false; try { const k = await resolveKey(); return !!(k && String(k).trim()); } catch { return false; } }
  async function listSources() {
    const available = await hasKey();
    return [{ name, type: 'runtime', readOnly: true, available, capabilities: { search: true, get: false, write: false }, note: available ? 'server-side read-only Supermemory search (key via DSH credentials, never exposed)' : 'SUPERMEMORY_API_KEY not configured in DSH credentials' }];
  }
  async function search(query = '', opts = {}) {
    const q = String(query == null ? '' : query).trim();
    const limit = Math.max(1, Math.min(20, Number(opts.limit) || 8));
    if (!q) return { source: name, items: [], count: 0, total: 0, partial: false, errors: [] };
    if (!resolveKey) throw new Error('SUPERMEMORY_KEY_UNAVAILABLE');
    let key = null;
    try { key = await resolveKey(); } catch { throw new Error('SUPERMEMORY_CREDENTIALS_UNAVAILABLE'); }
    if (!key || !String(key).trim()) throw new Error('SUPERMEMORY_KEY_UNAVAILABLE');
    const url = baseUrl + '/ns/' + encodeURIComponent(containerTag) + '/search';
    let res;
    try {
      res = await fetchImpl(url, { method: 'POST', signal: AbortSignal.timeout(timeoutMs), headers: { authorization: 'Bearer ' + String(key).trim(), 'content-type': 'application/json', accept: 'application/json', 'user-agent': 'dsh-cognitive-memory-unified/1.0' }, body: JSON.stringify({ query: q, limit, threshold: opts.threshold == null ? 0.4 : Number(opts.threshold), searchMode: opts.chunks ? 'hybrid' : 'memories' }) });
    } catch (e) { throw new Error('SUPERMEMORY_NETWORK_ERROR'); }
    if (!res || !res.ok) throw new Error('SUPERMEMORY_HTTP_' + (res ? res.status : 'ERROR'));
    let data = null; try { data = await res.json(); } catch { data = null; }
    const rows = Array.isArray(data && data.results) ? data.results : [];
    const items = rows.slice(0, limit).map((r, i) => {
      const id = String((r && (r.id || r.memoryId)) || ('r' + i));
      const raw = r && r.kind === 'chunk' ? (r.chunk || '') : (r && (r.memory || r.chunk || r.content || r.text) || '');
      const content = decodeMemory(raw);
      if (!content) return null;
      const similarity = r && Number.isFinite(Number(r.similarity)) ? Number(r.similarity) : 0.75;
      const at = r && (Date.parse(r.updatedAt || r.createdAt || '') || null);
      return { id: name + ':' + id, source: name, sourceId: id, kind: 'fact', key: null, title: clip(content, 80), content, observedAt: at || null, validFrom: null, validTo: null, confidence: similarity, status: 'active', visibility: 'private', tags: ['supermemory'], provenance: { source: name, id, backend: baseUrl, containerTag } };
    }).filter(Boolean);
    return { source: name, items, count: items.length, total: rows.length, partial: false, errors: [] };
  }
  async function get() { return null; }
  return { name, type: 'runtime', readOnly: true, capabilities: { search: true, get: false, write: false }, listSources, search, get };
}

export function createSupermemoryAdapter(options = {}) {
  const name = options.name || 'supermemory';
  if (typeof options.search === 'function') return createRuntimeMemoryAdapter({ ...options, name });
  const note = options.note || 'Supermemory runtime bridge unavailable: no read-only search function provided; ~/.dsh/dsh-supermemory/state.json holds session metadata only and the local plugin route requires owner authentication';
  return {
    name, type: 'runtime', readOnly: true, available: false, capabilities: { search: false, get: false, write: false },
    async listSources() { return [{ name, type: 'runtime', readOnly: true, available: false, capabilities: { search: false, get: false, write: false }, note }]; },
    async search() { throw new Error('RUNTIME_BRIDGE_UNAVAILABLE: ' + note); },
    async get() { return null; }
  };
}

function withTimeout(promise, ms) {
  let timer = null;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('source timeout')), ms); });
  return Promise.race([Promise.resolve(promise), timeout]).finally(() => { if (timer) clearTimeout(timer); });
}

export function createUnifiedMemoryService(adapters, options = {}) {
  const list = (Array.isArray(adapters) ? adapters : [adapters]).filter(Boolean);
  const timeoutMs = Math.max(1, Number(options.timeoutMs) || 800);
  const maxPerSource = Math.max(1, Number(options.maxPerSource) || 20);
  async function listSources() {
    const out = [];
    for (const a of list) {
      try {
        const ss = typeof a.listSources === 'function' ? await a.listSources() : [];
        for (const s of (Array.isArray(ss) ? ss : [ss])) if (s) out.push({ ...s, available: s.available !== false });
      } catch (e) { out.push({ name: a.name || a.source || 'adapter', available: false, error: String(e.message || e) }); }
    }
    return out;
  }
  async function search(query = '', opts = {}) {
    const limit = Math.max(1, Math.min(200, Number(opts.limit) || 20));
    const perLimit = Math.max(1, Number(opts.perSourceLimit) || maxPerSource);
    const errors = [];
    const raw = await Promise.all(list.map(async (a) => {
      const name = a.name || a.source || 'adapter';
      try {
        const r = await withTimeout(typeof a.search === 'function' ? a.search(query, { ...opts, limit: perLimit }) : Promise.resolve({ items: [] }), timeoutMs);
        const arr = Array.isArray(r) ? r : (r && Array.isArray(r.items) ? r.items : []);
        return { name, items: arr, error: null };
      } catch (e) { const msg = String(e.message || e); errors.push({ source: name, error: msg }); return { name, items: [], error: msg }; }
    }));
    const seen = new Map(); const merged = [];
    for (const src of raw) for (const rawItem of src.items) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const it = { ...rawItem };
      if (!it.source) it.source = src.name;
      if (!Array.isArray(it.sources)) it.sources = [it.source];
      if (!Array.isArray(it.provenanceList)) it.provenanceList = it.provenance ? [it.provenance] : [];
      const dk = String(it.kind || '') + '|' + normalizeContent(it.content || it.title);
      const prev = seen.get(dk);
      if (prev) {
        if (!prev.sources.includes(it.source)) prev.sources.push(it.source);
        for (const p of (it.provenanceList || [])) { if (!prev.provenanceList.some((x) => JSON.stringify(x) === JSON.stringify(p))) prev.provenanceList.push(p); }
        if (num(it.confidence) != null && (num(prev.confidence) == null || num(it.confidence) > num(prev.confidence))) { prev.confidence = it.confidence; prev.provenance = it.provenance || prev.provenance; }
        if (it.contested) prev.contested = true;
        continue;
      }
      seen.set(dk, it); merged.push(it);
    }
    const byKey = new Map();
    for (const it of merged) { if (!it.key) continue; const kk = String(it.kind || '') + '|' + String(it.key); const arr = byKey.get(kk) || []; arr.push(it); byKey.set(kk, arr); }
    for (const arr of byKey.values()) { const distinct = new Set(arr.map((x) => normalizeContent(x.content || x.title))); if (distinct.size > 1) for (const it of arr) { it.contested = true; it.conflicts = arr.filter((x) => x.id !== it.id).map((x) => x.id); } }
    const toks = queryTokens(query);
    for (const it of merged) { const hay = normalizeContent((it.title || '') + ' ' + (it.content || '')); let sc = 0; for (const t of toks) if (hay.includes(t)) sc += 1; it.relevance = toks.length ? sc / toks.length : null; }
    merged.sort((a, b) => { const ar = a.relevance == null ? 0 : a.relevance; const br = b.relevance == null ? 0 : b.relevance; return (br - ar) || ((b.observedAt || 0) - (a.observedAt || 0)); });
    const partialSources = errors.map((e) => e.source);
    return { ok: true, query: String(query == null ? '' : query), items: merged.slice(0, limit), count: Math.min(merged.length, limit), totalBeforeDedupe: raw.reduce((n, r) => n + r.items.length, 0), sources: raw.map((r) => r.name), partialSources, errors };
  }
  async function get(id) {
    for (const a of list) { if (typeof a.get !== 'function') continue; try { const r = await withTimeout(a.get(id), timeoutMs); if (r) return r; } catch {} }
    return null;
  }
  return { listSources, search, get, timeoutMs, maxPerSource };
}
