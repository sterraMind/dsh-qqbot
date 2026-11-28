// apply-persona.mjs — 把 persona 草稿写进 cordis.patch.yml（默认 dry-run，--write 才落盘）
// 用法: node apply-persona.mjs [--write]
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
const CFG = process.env.CFG || '%USERPROFILE%/AppData/Local/scoop/persist/deepsek-harness-pre/profiles/desktop/cordis.patch.yml';
const DRAFT_DIR = '%USERPROFILE%/Documents/deepseek-harness/default-workspace/research/qqbot-ai-tone/persona';
const write = process.argv.includes('--write');
const raw = readFileSync(CFG, 'utf8');
const lines = raw.split(/\r?\n/);
const indentOf = (s) => s.match(/^ */)[0].length;
// 草稿里正文包在 ```text 围栏里，只取围栏内的部分
export function draftBody(file) {
  const t = readFileSync(DRAFT_DIR + '/' + file, 'utf8').replace(/\r/g, '');
  const m = t.match(/```text\n([\s\S]*?)\n```/);
  if (!m) throw new Error(file + ' 里找不到 ```text 围栏');
  return m[1].replace(/\n+$/, '');
}
function locate(presetId) {
  const start = lines.findIndex(l => l.includes('- id: ' + presetId));
  if (start < 0) throw new Error('找不到 preset 块: ' + presetId);
  const startIndent = indentOf(lines[start]);
  let prefixAt = -1;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^\s*prefix:\s*\|/.test(lines[i])) { prefixAt = i; break; }
    if (/^\s*- id: /.test(lines[i]) && indentOf(lines[i]) <= startIndent) break;
  }
  if (prefixAt < 0) throw new Error(presetId + ' 里找不到 prefix: |-');
  const pi = indentOf(lines[prefixAt]);
  let end = prefixAt + 1;
  while (end < lines.length) {
    const l = lines[end];
    if (l.trim() === '') { end++; continue; }
    if (indentOf(l) <= pi) break;
    end++;
  }
  while (end > prefixAt + 1 && lines[end - 1].trim() === '') end--;
  return { prefixAt, end, pi };
}
for (const [presetId, file] of [['preset-gpt','gpt-prefix.draft.md'],['preset-whale','whale-prefix.draft.md']]) {
  const loc = locate(presetId);
  const body = draftBody(file);
  const bodyIndent = ' '.repeat(loc.pi + 2);
  const newBody = body.split('\n').map(l => (l.trim() === '' ? '' : bodyIndent + l));
  console.log(presetId + ': prefix 块 ' + (loc.prefixAt + 1) + '-' + loc.end + ' 行，旧 ' + (loc.end - loc.prefixAt - 1) + ' 行 → 新 ' + newBody.length + ' 行');
  if (write) {
    const before = lines.slice(0, loc.prefixAt + 1);
    const after = lines.slice(loc.end);
    lines.length = 0; lines.push(...before, ...newBody, ...after);
  }
}
if (write) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '').slice(0, 15);
  copyFileSync(CFG, CFG + '.bak-persona-' + stamp);
  writeFileSync(CFG, lines.join('\n'), 'utf8');
  console.log('已写入，备份: ' + CFG + '.bak-persona-' + stamp);
} else {
  console.log('dry-run: 未改动任何文件。加 --write 才落盘。');
}