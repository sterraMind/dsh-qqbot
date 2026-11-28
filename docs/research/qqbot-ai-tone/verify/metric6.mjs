// metric6.mjs — 从 msg-history 直接算两项补充指标：≤10 汉字占比、含重复片段消息占比
// 用法: node metric6.mjs <roots 逗号分隔> [--since YYYY-MM-DD] [--until YYYY-MM-DD]
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const args = process.argv.slice(2);
const roots = (args[0] || '').split(',').filter(Boolean);
const opt = (n) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : null; };
const since = opt('since'), until = opt('until');
const files = [];
const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.jsonl')) files.push(p); } };
for (const r of roots) { try { walk(r); } catch { } }
const hanzi = (s) => (s.match(/[\u4e00-\u9fff]/g) || []).length;
const day = (t) => new Date(t).toISOString().slice(0, 10);
let bot = [];
for (const f of files) {
  for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue;
    let r; try { r = JSON.parse(line); } catch { continue; }
    if (r.s !== 'self' || typeof r.x !== 'string') continue;
    const d = day(r.t); if (since && d < since) continue; if (until && d > until) continue;
    bot.push({ d, x: r.x });
  }
}
const uniq = [...new Map(bot.map(b => [b.x + b.d, b])).values()];
const rep = (t) => {
  const cs = [...t.replace(/[\s\p{P}]/gu, '')];
  const seen = new Map();
  for (let i = 0; i + 3 <= cs.length; i++) { const g = cs.slice(i, i + 3).join(''); seen.set(g, (seen.get(g) || 0) + 1); }
  for (const v of seen.values()) if (v >= 3) return true;
  return false;
};
const shortN = uniq.filter(b => hanzi(b.x) <= 10).length;
const repN = uniq.filter(b => rep(b.x)).length;
console.log('机器人消息数: ' + uniq.length);
console.log('≤10 汉字占比: ' + (100 * shortN / uniq.length).toFixed(1) + '%  (' + shortN + ')');
console.log('含重复片段占比: ' + (100 * repN / uniq.length).toFixed(1) + '%  (' + repN + ')');
console.log('平均汉字: ' + (uniq.reduce((a, b) => a + hanzi(b.x), 0) / uniq.length).toFixed(1));