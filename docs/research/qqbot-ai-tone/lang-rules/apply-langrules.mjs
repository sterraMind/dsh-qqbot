#!/usr/bin/env node
// 向 preset-gpt 与 preset-whale 的 persona prefix 末尾追加语言纪律块。
// 用法：node apply-langrules.mjs            （干跑，只打印位置与预览）
//       node apply-langrules.mjs --write    （写入，自动备份）
// 环境变量 CFG 可指定配置文件路径。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const here = path.dirname(fileURLToPath(import.meta.url));
const CFG = process.env.CFG || path.join(process.env.DSH_HOME || path.join(os.homedir(), 'AppData', 'Local', 'scoop', 'persist', 'deepsek-harness-pre'), 'profiles', 'desktop', 'cordis.patch.yml');
const WRITE = process.argv.includes('--write');
const addGpt = fs.readFileSync(path.join(here, 'persona-add-gpt.txt'), 'utf8');
const addWhale = fs.readFileSync(path.join(here, 'persona-add-whale.txt'), 'utf8');

const src = fs.readFileSync(CFG, 'utf8');
const lines = src.split(/\r?\n/);

function findPreset(id) {
  const re = new RegExp('^\\s*- id: ' + id + '$');
  const at = lines.findIndex(l => re.test(l));
  if (at < 0) throw new Error('找不到预设块 ' + id);
  const indent = lines[at].match(/^\s*/)[0].length;
  let end = lines.length;
  for (let i = at + 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() && (line.length - line.trimStart().length) <= indent && /^\s*- id: /.test(line)) { end = i; break; }
  }
  return { at, end };
}

function prefixRange({ at, end }) {
  const pi = lines.findIndex((l, i) => i > at && i < end && /^\s*prefix: \|/.test(l));
  if (pi < 0) {
    // 宿主把配置重新序列化后，块标量会变成双引号标量（prefix: "…"），这种形态没法用行插入追加，
    // 只能手工往引号里补内容。先把实际情况报出来，不要直接抛错。
    const quoted = lines.findIndex((l, i) => i > at && i < end && /^\s*prefix: "/.test(l));
    if (quoted >= 0) throw new Error('块内 prefix 是双引号标量（宿主重写过配置），需要手工追加，见 sync-plan.md');
    throw new Error('块内没有 prefix 块');
  }
  // 正文缩进取 prefix 内最后一个非空行的缩进，与现有内容对齐
  let last = pi;
  let bodyIndent = lines[pi].match(/^\s*/)[0].length + 2;
  for (let i = pi + 1; i < end; i++) {
    const line = lines[i];
    if (line.trim() === '') continue;
    const ind = line.length - line.trimStart().length;
    if (ind < bodyIndent) break;
    last = i;
    bodyIndent = ind;
  }
  return { pi, last, base: bodyIndent };
}

const targets = [
  { id: 'preset-gpt', add: addGpt },
  { id: 'preset-whale', add: addWhale },
];

let out = lines;
let offset = 0;
const report = [];
for (const t of targets) {
  const blk = findPreset(t.id);
  const pr = prefixRange(blk);
  const addLines = ['', ...t.add.split('\n').map(s => ' '.repeat(pr.base) + s)];
  const insertAt = pr.last + 1 + offset;
  report.push(`${t.id}: prefix 正文最后一行 = 第 ${pr.last + 1 + offset} 行（缩进 ${pr.base} 空格），其后插入 ${addLines.length} 行`);
  console.log(`--- ${t.id} 插入点前一行 ---`);
  console.log(out[insertAt - 1].trim() || '(空行)');
  console.log(`--- ${t.id} 插入点后一行 ---`);
  console.log(out[insertAt].trim() || '(空行)');
  out = [...out.slice(0, insertAt), ...addLines, ...out.slice(insertAt)];
  offset += addLines.length;
}

console.log(WRITE ? '写入模式' : '干跑模式');
console.log(report.join('\n'));

if (WRITE) {
  const backup = CFG + '.bak-langrules-' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  fs.copyFileSync(CFG, backup);
  console.log('备份: ' + backup);
  fs.writeFileSync(CFG, out.join('\n'), 'utf8');
  console.log('已写入: ' + CFG);
}
