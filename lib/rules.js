export const RULE_SETTING_KEY = 'rules_v1';

const HIGH_RISK = ['github.push', 'external.send', 'delete', 'transfer', 'publish'];

function normText(s) { return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim(); }
function isHighRisk(action) { const a = String(action || ''); return HIGH_RISK.some((x) => a === x || a.startsWith(x + '.') || a.startsWith(x + ':')); }

export function listRules(store) {
  const v = store && typeof store.getSetting === 'function' ? store.getSetting(RULE_SETTING_KEY) : null;
  if (Array.isArray(v)) return v;
  if (v && Array.isArray(v.rules)) return v.rules;
  return [];
}

export function recordRule(store, input = {}) {
  const text = String(input.text == null ? '' : input.text).trim();
  if (!text) throw new Error('rule text required');
  if (!store || typeof store.setSetting !== 'function') throw new Error('rule store required');
  const actions = Array.isArray(input.actions) ? input.actions.map(String) : (input.actions ? [String(input.actions)] : ['*']);
  const now = Number(input.now) || Date.now();
  const rules = listRules(store).slice();
  const existing = rules.find((r) => normText(r.text) === normText(text));
  if (existing) {
    existing.actions = Array.from(new Set([...(existing.actions || []), ...actions]));
    existing.priority = Math.max(Number(existing.priority || 0), Number(input.priority || 0));
    existing.requireConfirm = input.requireConfirm === false ? !!existing.requireConfirm : true;
    existing.active = input.active !== false;
    existing.updatedAt = now;
    store.setSetting(RULE_SETTING_KEY, rules);
    return existing;
  }
  const rule = { id: 'rule-' + (rules.length + 1) + '-' + now.toString(36), text, actions: Array.from(new Set(actions)), scope: String(input.scope || 'global'), priority: Number(input.priority || 0), requireConfirm: input.requireConfirm !== false, source: String(input.source || 'user'), active: input.active !== false, createdAt: now, updatedAt: now };
  rules.push(rule);
  store.setSetting(RULE_SETTING_KEY, rules);
  return rule;
}

export function ensureWorkflowRules(store) {
  if (!store || typeof store.getSetting !== 'function') return null;
  if (store.getSetting(RULE_SETTING_KEY) != null) return null;
  return recordRule(store, { text: '项目形成完整版本时主动提交并推送本地 git；到达对外发布里程碑时先停下向用户确认，未得到确认前绝不推送 GitHub。', actions: ['git.commit', 'git.push', 'github.push'], priority: 10, source: 'system-default', requireConfirm: true });
}

export function deactivateRule(store, id) {
  const rules = listRules(store);
  const r = rules.find((x) => String(x.id) === String(id));
  if (!r) return false;
  r.active = false; r.updatedAt = Date.now();
  store.setSetting(RULE_SETTING_KEY, rules);
  return true;
}

export function matchingRules(store, action) {
  const a = String(action || '');
  return listRules(store).filter((r) => r && r.active !== false && ((Array.isArray(r.actions) && (r.actions.includes('*') || r.actions.includes(a))) || r.actions === '*' || r.actions === a));
}

export function checkActionGate(store, action, context = {}) {
  const a = String(action || '');
  const rules = matchingRules(store, a);
  const ctx = context || {};
  if (a === 'github.push') {
    if (ctx.localCommit !== true) return { action: a, allowed: false, requiresConfirmation: true, rules, reason: 'LOCAL_COMMIT_REQUIRED' };
    if (ctx.userConfirmed !== true) return { action: a, allowed: false, requiresConfirmation: true, rules, reason: 'USER_CONFIRMATION_REQUIRED' };
    return { action: a, allowed: true, requiresConfirmation: false, rules, reason: 'OK' };
  }
  const ruleRequires = rules.some((r) => r.requireConfirm !== false);
  const high = isHighRisk(a);
  if (high && ctx.userConfirmed !== true) return { action: a, allowed: false, requiresConfirmation: true, rules, reason: 'USER_CONFIRMATION_REQUIRED' };
  if (ruleRequires && ctx.userConfirmed !== true) return { action: a, allowed: false, requiresConfirmation: true, rules, reason: 'RULE_REQUIRES_CONFIRMATION' };
  return { action: a, allowed: true, requiresConfirmation: false, rules, reason: 'OK' };
}

export function rulesPromptBlock(store) {
  const rules = listRules(store).filter((r) => r && r.active !== false);
  const lines = [
    '## 行动规则（必须遵守）',
    '- 项目达到一定程度、形成完整版本时：主动提交并推送本地 git 分支（git.commit / git.push），无需等待用户提醒。',
    '- github.push（推送到 GitHub）：仅在达到对外发布里程碑、先停下来向用户确认并得到明确确认后执行；未得到用户确认前绝不推送 GitHub。',
    '- 外部动作（发送/删除/转账/发布）：必须先请求用户确认。'
  ];
  for (const r of rules) lines.push('- ' + r.text + (Array.isArray(r.actions) && r.actions.length ? '（动作：' + r.actions.join(', ') + '）' : ''));
  return lines.join('\n');
}
