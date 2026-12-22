const DEFAULTS = {
  salience: { weights: [0.5, 0.3, 0.2, 0.1], bias: 0, trained: 0 },
  intent: { weights: [0.4, 0.3, 0.3], bias: 0, trained: 0 },
  conflict: { weights: [0.4, 0.4, 0.2], bias: 0, trained: 0 }
};
const sigmoid = (z) => 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, z))));
function cloneDefaults() { return JSON.parse(JSON.stringify(DEFAULTS)); }
function readModels(store) {
  try { const raw = store.getSetting ? store.getSetting('v3SmallModels') : null; if (raw && typeof raw === 'object') { const base = cloneDefaults(); for (const k of Object.keys(DEFAULTS)) if (raw[k] && Array.isArray(raw[k].weights)) base[k] = { weights: raw[k].weights.map(Number), bias: Number(raw[k].bias || 0), trained: Number(raw[k].trained || 0) }; return base; } } catch {}
  return cloneDefaults();
}
function writeModels(store, models) { try { if (store.setSetting) store.setSetting('v3SmallModels', models); } catch {} }
export function predictSmallModel(store, task, features) {
  const models = readModels(store); const t = String(task || 'salience'); const model = models[t] || models.salience;
  const x = Array.isArray(features) ? features.map((v) => Number(v) || 0) : [];
  let z = Number(model.bias || 0); for (let i = 0; i < model.weights.length; i++) z += Number(model.weights[i] || 0) * (Number(x[i]) || 0);
  return { task: t, score: Number(sigmoid(z).toFixed(4)), z: Number(z.toFixed(4)), weights: model.weights.slice(), bias: model.bias, trained: Number(model.trained || 0) };
}
export function trainSmallModel(store, task, features, label, opts) {
  const t = String(task || ''); if (!DEFAULTS[t]) return { ok: false, error: 'unknown_task', task: t };
  const o = opts || {}; const models = readModels(store); const model = models[t];
  const x = Array.isArray(features) ? features.map((v) => Number(v) || 0) : [];
  const y = label ? 1 : 0; const lr = Number(o.lr == null ? 0.1 : o.lr);
  let z = Number(model.bias || 0); for (let i = 0; i < model.weights.length; i++) z += Number(model.weights[i] || 0) * (Number(x[i]) || 0);
  const p = sigmoid(z); const err = y - p;
  for (let i = 0; i < model.weights.length; i++) model.weights[i] = Number((Number(model.weights[i] || 0) + lr * err * (Number(x[i]) || 0)).toFixed(4));
  model.bias = Number((Number(model.bias || 0) + lr * err).toFixed(4));
  model.trained = Number(model.trained || 0) + 1;
  models[t] = model; writeModels(store, models);
  try { store.audit('small_model_train', t, null, { label: !!label, trained: model.trained }); } catch {}
  return { ok: true, ...predictSmallModel(store, t, features), label: !!label };
}
export function getSmallModelStatus(store) {
  const models = readModels(store); const out = {};
  for (const k of Object.keys(DEFAULTS)) out[k] = { weights: models[k].weights.slice(), bias: models[k].bias, trained: Number(models[k].trained || 0) };
  return { ok: true, readOnly: true, models: out };
}
