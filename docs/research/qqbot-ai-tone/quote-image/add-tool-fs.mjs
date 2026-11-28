// add-tool-fs.mjs — 给 preset-whale 的 plugins 列表尾部追加 @deepseek-ai/dsh-tool-fs（默认 dry-run，--write 才落盘）
// 用法: node add-tool-fs.mjs [--write]   环境变量 CFG 可指向副本
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
const CFG = process.env.CFG || '%USERPROFILE%/AppData/Local/scoop/persist/deepsek-harness-pre/profiles/desktop/cordis.patch.yml';
const write = process.argv.includes('--write');
const lines = readFileSync(CFG, 'utf8').split(/\r?\n/);
const indentOf = (s) => s.match(/^ */)[0].length;
const start = lines.findIndex(l => /- id: preset-whale\s*$/.test(l));
if (start < 0) throw new Error('找不到 preset-whale');
const startIndent = indentOf(lines[start]);
let end = start + 1;
while (end < lines.length && (lines[end].trim() === '' || indentOf(lines[end]) > startIndent)) end++;
const pluginsAt = lines.findIndex((l, i) => i > start && i < end && /^\s*plugins:\s*$/.test(l));
if (pluginsAt < 0) throw new Error('preset-whale 里找不到 plugins:');
const pIndent = indentOf(lines[pluginsAt]);
let last = pluginsAt;
for (let i = pluginsAt + 1; i < end; i++) { if (lines[i].trim() === '') continue; if (indentOf(lines[i]) <= pIndent) break; last = i; }
const itemIndent = ' '.repeat(pIndent + 2);
const subIndent = ' '.repeat(pIndent + 4);
const already = lines.slice(pluginsAt, end).some(l => /- id: tool-fs\b/.test(l));
const block = [itemIndent + '- id: tool-fs', subIndent + "name: '@deepseek-ai/dsh-tool-fs'"];
console.log('preset-whale 块 ' + (start + 1) + '-' + end + ' 行，plugins 在 ' + (pluginsAt + 1) + ' 行，列表末尾 ' + (last + 1) + ' 行');
console.log('即将插入(第 ' + (last + 2) + ' 行前):');
for (const b of block) console.log('  ' + JSON.stringify(b));
if (already) { console.log('该块里已经有 tool-fs，跳过'); process.exit(0); }
if (write) {
  copyFileSync(CFG, CFG + '.bak-toolfs-' + Date.now());
  lines.splice(last + 1, 0, ...block);
  writeFileSync(CFG, lines.join('\n'), 'utf8');
  console.log('已写入');
} else console.log('dry-run: 未改动。加 --write 落盘。');