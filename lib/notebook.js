import { clip } from './text.js';

const parseJson = (s, d) => { try { const v = JSON.parse(s == null ? '' : s); return v == null ? d : v; } catch { return d; } };

export function getNotebookEntry(store, id) {
  const r = store.get("SELECT * FROM notebook WHERE id = ?", [Number(id)]);
  if (!r) return null;
  return { ...r, source_soma_ids: parseJson(r.source_soma_ids_json, []), tags: parseJson(r.tags_json, []), pinned: Number(r.pinned || 0) === 1 };
}

export function listNotebook(store, opts) {
  const o = opts || {};
  const lim = Math.min(200, Math.max(1, Number(o.limit) || 20));
  const rows = o.kind ? store.all("SELECT * FROM notebook WHERE kind = ? ORDER BY pinned DESC, id DESC LIMIT ?", [String(o.kind), lim]) : store.all("SELECT * FROM notebook ORDER BY pinned DESC, id DESC LIMIT ?", [lim]);
  return rows.map((r) => ({ ...r, source_soma_ids: parseJson(r.source_soma_ids_json, []), tags: parseJson(r.tags_json, []), pinned: Number(r.pinned || 0) === 1 }));
}

export function writeNotebookEntry(store, entry) {
  const e = entry || {};
  const body = String(e.body != null ? e.body : (e.summary || '')).trim();
  if (!body) return null;
  const now = Number(e.ts) || Date.now();
  const kind = String(e.kind || 'note').slice(0, 40);
  const title = String(e.title || clip(body, 40)).slice(0, 120);
  const src = Array.isArray(e.sourceSomaIds) ? e.sourceSomaIds.map(Number).filter((x) => Number.isFinite(x) && x > 0) : (Array.isArray(e.source_soma_ids) ? e.source_soma_ids.map(Number).filter((x) => Number.isFinite(x) && x > 0) : []);
  const tags = Array.isArray(e.tags) ? e.tags.map((x) => String(x).slice(0, 40)) : [];
  const info = store.run("INSERT INTO notebook(ts, kind, title, body, source_soma_ids_json, tags_json, pinned, created_at) VALUES(?,?,?,?,?,?,?,?)", [now, kind, title, clip(body, 4000), JSON.stringify(src), JSON.stringify(tags), e.pinned ? 1 : 0, now]);
  try { store.audit('notebook_write', 'notebook:' + Number(info.lastInsertRowid), null, { kind, title: clip(title, 60) }); } catch {}
  return getNotebookEntry(store, Number(info.lastInsertRowid));
}

export function addAsset(store, asset) {
  const a = asset || {};
  const path = String(a.path || '').trim();
  const caption = clip(String(a.caption || ''), 300);
  if (!path && !caption) return null;
  const now = Number(a.ts) || Date.now();
  const modality = String(a.modality || a.kind || 'image').slice(0, 40);
  const somaId = a.somaId != null ? Number(a.somaId) : (a.soma_id != null ? Number(a.soma_id) : null);
  const regionTags = Array.isArray(a.regionTags) ? a.regionTags : (Array.isArray(a.region_tags) ? a.region_tags : []);
  const meta = a.meta && typeof a.meta === 'object' ? a.meta : {};
  const info = store.run("INSERT INTO multimodal_assets(soma_id, path, modality, caption, emotion_valence, emotion_arousal, region_tags, created_at, meta_json) VALUES(?,?,?,?,?,?,?,?,?)", [somaId, path, modality, caption, Number(a.emotion_valence != null ? a.emotion_valence : a.emotionValence) || 0, Number(a.emotion_arousal != null ? a.emotion_arousal : a.emotionArousal) || 0, JSON.stringify(regionTags), now, JSON.stringify(meta)]);
  try { store.audit('asset_add', 'asset:' + Number(info.lastInsertRowid), null, { modality, somaId, path: clip(path, 120) }); } catch {}
  const r = store.get("SELECT * FROM multimodal_assets WHERE id = ?", [Number(info.lastInsertRowid)]);
  return r ? { ...r, region_tags: parseJson(r.region_tags, []), meta: parseJson(r.meta_json, {}) } : null;
}

export function listAssets(store, opts) {
  const o = opts || {};
  const lim = Math.min(200, Math.max(1, Number(o.limit) || 20));
  const rows = o.modality ? store.all("SELECT * FROM multimodal_assets WHERE modality = ? ORDER BY id DESC LIMIT ?", [String(o.modality), lim]) : store.all("SELECT * FROM multimodal_assets ORDER BY id DESC LIMIT ?", [lim]);
  return rows.map((r) => ({ ...r, region_tags: parseJson(r.region_tags, []), meta: parseJson(r.meta_json, {}) }));
}
