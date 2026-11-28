import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanText } from './clean.mjs';
const files = [];
const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.jsonl')) files.push(p); } };
walk('%USERPROFILE%/Documents/dsh-qqbot');
const msgs = [];
for (const f of files) for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue; let r; try { r = JSON.parse(line); } catch { continue; }
  if (r.s === 'self' && typeof r.x === 'string' && r.x.trim()) msgs.push(r.x);
}
const uniq = [...new Set(msgs)];
const count = (arr, re) => arr.reduce((a, t) => a + (t.match(re) || []).length, 0);
const bold = /\*\*[^*\n]{1,40}\*\*/g;
const quote = /[「『“"][^「」『』“”"，。！？、；：\s]{1,12}[」』”"]/g;
const bullet = /[·•]/g;
const cleaned = uniq.map(cleanText);
console.log('消息数: ' + uniq.length);
const row = (n, re) => console.log(n + ': ' + count(uniq, re) + ' 处 → ' + count(cleaned, re) + ' 处');
row('加粗', bold);
row('引号包词', quote);
row('分点符号', bullet);
console.log('被改动的消息: ' + uniq.filter((t, i) => cleaned[i] !== t).length + ' 条');
console.log('仍有分点残留的样例: ' + JSON.stringify(cleaned.filter(t => bullet.test(t)).slice(0, 2)));
bullet.lastIndex = 0;