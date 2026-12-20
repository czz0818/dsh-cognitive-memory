export function norm(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }
export function clip(s, max) {
  const t = norm(s);
  const n = max || 400;
  return t.length <= n ? t : t.slice(0, n - 1) + "…";
}
export function tokens(text) {
  const s = String(text == null ? "" : text).toLowerCase();
  const out = new Set();
  for (const m of s.matchAll(/[a-z0-9_]{2,}/g)) out.add(m[0]);
  const runs = s.match(/[\u4e00-\u9fff]+/g) || [];
  for (const run of runs) {
    if (run.length === 1) { out.add(run); continue; }
    for (let i = 0; i < run.length - 1; i++) out.add(run.slice(i, i + 2));
  }
  return [...out].slice(0, 400);
}
export function hashVec(text, dims) {
  const d = dims || 64;
  const v = new Array(d).fill(0);
  for (const t of tokens(text)) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    const idx = h % d;
    const sign = (h >>> 8) & 1 ? 1 : -1;
    v[idx] += sign;
  }
  let n = 0; for (const x of v) n += x * x;
  n = Math.sqrt(n) || 1;
  return v.map((x) => Number((x / n).toFixed(6)));
}
export function cosine(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return 0;
  let d = 0; for (let i = 0; i < a.length; i++) d += a[i] * b[i];
  return d;
}
export function isSecret(text) {
  return /sk-[A-Za-z0-9_-]{16,}|api[_-]?key\s*[:=]|password\s*[:=]|Bearer\s+[A-Za-z0-9._-]{10,}/i.test(String(text == null ? "" : text));
}
export function redact(text) {
  return String(text == null ? "" : text)
    .replace(/sk-[A-Za-z0-9_-]{16,}/g, "[REDACTED]")
    .replace(/(api[_-]?key|password|token|secret|密码|密钥|令牌)\s*[:=：]?\s*\S+/gi, "$1=[REDACTED]");
}
export function parseDue(text, now) {
  const s = String(text || "");
  const t0 = now || Date.now();
  const day = 86400000;
  const d = new Date(t0); d.setHours(23, 59, 0, 0);
  if (/后天/.test(s)) return d.getTime() + 2 * day;
  if (/明天|明日/.test(s)) return d.getTime() + day;
  if (/今晚/.test(s)) { const t = new Date(t0); t.setHours(20, 0, 0, 0); return t.getTime(); }
  if (/今天|今日|马上|尽快/.test(s)) return d.getTime();
  let m = s.match(/(\d+)\s*天后/); if (m) return t0 + Number(m[1]) * day;
  m = s.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]/);
  if (m) {
    const y = new Date(t0).getFullYear();
    let t = new Date(y, Number(m[1]) - 1, Number(m[2]), 23, 59).getTime();
    if (t < t0 - 30 * day) t = new Date(y + 1, Number(m[1]) - 1, Number(m[2]), 23, 59).getTime();
    return t;
  }
  const wd = { "日": 0, "天": 0, "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6 };
  m = s.match(/(下)?周([一二三四五六日天])/);
  if (m) { const target = wd[m[2]]; const cur = new Date(t0).getDay(); let delta = (target - cur + 7) % 7 || 7; if (m[1]) delta += 7; return d.getTime() + delta * day; }
  if (/下周/.test(s)) return d.getTime() + 7 * day;
  if (/本周|这周/.test(s)) return d.getTime() + 3 * day;
  return null;
}
export function extractCommitments(text, now) {
  const t = norm(text);
  const out = [];
  const patterns = [/提醒我[：:，,\s]*(.+)/, /(?:请)?记得提醒我(.+)/, /(?:我)?(?:答应|承诺|约好|决定|计划|准备)(.+)/];
  for (const re of patterns) {
    const m = t.match(re);
    if (m && m[1] && m[1].trim().length >= 2 && m[1].length <= 240 && !/[?？]\s*$/.test(m[1])) {
      const body = m[1].trim();
      out.push({ text: clip(body, 200), dueAt: parseDue(t, now), priority: /重要|必须|一定/.test(t) ? 0.9 : 0.7 });
      break;
    }
  }
  return out;
}
export function extractClaims(text, opts) {
  const t = norm(text);
  if (!t) return [];
  if (/[?？]|什么|哪|谁|怎么|多少|几号|是不是|为什么|如何|吗|呢/.test(t)) return [];
  const out = [];
  const correction = /(?:不是|改成|现在|已经|不再|换成|改为)/.test(t);
  function found(predicate, object, confidence, sourceTrust, explicit) {
    let o = norm(object).replace(/^[：:，,\s]+/, "").replace(/[。.!！?？]+$/, "");
    if (o.length < 1 || o.length > 200) return;
    out.push({ subject: "用户", predicate, object: o, confidence: confidence || 0.8, sourceTrust: sourceTrust || 0.8, explicit: !!explicit, strength: explicit ? 0.9 : 0.75, correction });
  }
  let m;
  if ((m = t.match(/(?:请)?记住[：:，,\s]*(.+)/))) found("记住", m[1], 0.9, 0.9, true);
  if ((m = t.match(/(?:我|本人)(?:不喜欢|讨厌|不爱)(.+)/))) found("不喜欢", m[1], 0.82, 0.82);
  if ((m = t.match(/(?:我|本人)(?:喜欢|偏爱|最爱|爱吃)(.+)/))) found("喜欢", m[1], 0.82, 0.82);
  if ((m = t.match(/(?:我叫|我的名字是|叫我)([A-Za-z0-9_\u4e00-\u9fff·]{1,16})/))) found("姓名", m[1], 0.92, 0.9, true);
  if ((m = t.match(/我的([\u4e00-\u9fffA-Za-z0-9_]{1,10})(?:是|叫|为)(.+)/)) && !/^(习惯|爱好|兴趣|口味)$/.test(m[1])) found("我的" + m[1], m[2], 0.8, 0.8);
  if ((m = t.match(/(?:我|本人)在(.{2,30}?)(?:工作|上班|任职)/))) found("工作", m[1], 0.82, 0.82);
  if ((m = t.match(/(?:我|本人)住(?:在|于)(.{2,40})/))) found("居住地", m[1], 0.82, 0.82);
  if ((m = t.match(/我(?:的)?生日(?:是)?(.+)/))) found("生日", m[1], 0.85, 0.85);
  if ((m = t.match(/(?:我|本人)(?:平时|通常|一般|向来|很|特别|比较|最|挺)(?:喜欢|偏爱|最爱|爱吃|爱喝|爱看|爱玩)(.+)/))) found("喜欢", m[1], 0.8, 0.8);
  if ((m = t.match(/(?:我|本人)(?:平时|通常|一般|向来|很|特别|比较|最|挺)(?:不喜欢|讨厌|不爱|不吃|不喝|忌口)(.+)/))) found("不喜欢", m[1], 0.8, 0.8);
  if ((m = t.match(/(?:我|本人)(?:爱喝|爱看|爱玩|热爱)(.+)/))) found("喜欢", m[1], 0.82, 0.82);
  if ((m = t.match(/(?:我|本人)(?:不吃|不喝|忌口)(.+)/))) found("不喜欢", m[1], 0.82, 0.82);
  if ((m = t.match(/(?:我|本人)(?:的)?(爱好|兴趣|口味)(?:是|为|[：:])?(.+)/))) found(m[1], m[2], 0.8, 0.8);
  if ((m = t.match(/(?:我|本人)(?:的)?习惯(?:是|为|了|[：:])?(.+)/))) found("习惯", m[1], 0.8, 0.8);
  if ((m = t.match(/(?:我|本人)(?:每天|每晚|每早|每周|每月|经常|总是|老是|常常)(.+)/))) found("习惯", m[1], 0.78, 0.78);
  if ((m = t.match(/(?:我|本人)(?:平时|通常|一般|向来)(?:都|都会|会|总是|经常|习惯)(.+)/))) found("习惯", m[1], 0.78, 0.78);
  const seen = new Set();
  return out.filter((c) => { const k = c.predicate + "|" + c.object; if (seen.has(k)) return false; seen.add(k); return true; });
}
