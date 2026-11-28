import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const files = []; const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.jsonl')) files.push(p); } };
walk('%USERPROFILE%/Documents/dsh-qqbot');
const hits = [];
for (const f of files) for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue; let r; try { r = JSON.parse(line); } catch { continue; }
  if (r.s !== 'self' || typeof r.x !== 'string') continue;
  for (const ch of r.x) { const c = ch.codePointAt(0); if (c >= 0x00b7 && c <= 0x30fb && (ch === '·' || ch === '•' || ch === '・' || ch === '‧')) { hits.push(ch + ' U+' + c.toString(16) + ' in ' + r.x.slice(0, 40)); } }
}
console.log('命中 ' + hits.length);
console.log(hits.slice(0, 6).join('\n'));