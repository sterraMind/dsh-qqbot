// compare.mjs — 对比两份 metrics.json 的六项指标（改前 / 改后）
// 用法: node compare.mjs <before.json> <after.json>
import { readFileSync } from 'node:fs';
const pick = (p) => {
  const m = JSON.parse(readFileSync(p, 'utf8'));
  const b = m.buckets.overall.bot;
  const pat = (n) => (b.patterns[n] ? b.patterns[n].count : 0);
  const f = (n) => (b.forbidden[n] ? b.forbidden[n].count : 0);
  return {
    msgs: b.msgs,
    avg: b.avgMsgChars,
    short: 100 * b.extra.short10 / b.msgs,
    quote: pat('引号包词「」/“”'),
    bold: pat('加粗**…**'),
    repeat: m.ngram.bot.anyRepeatedPct,
    banned: f('我认') + f('实锤') + f('收口'),
  };
};
const a = pick(process.argv[2]), b = pick(process.argv[3]);
const rows = [
  ['平均每条汉字', a.avg, b.avg, '≤15', (v) => v <= 15, true],
  ['≤10 汉字占比', a.short, b.short, '≥55%', (v) => v >= 55, false],
  ['引号包词次数', a.quote, b.quote, '0', (v) => v === 0, true],
  ['markdown 加粗次数', a.bold, b.bold, '0', (v) => v === 0, true],
  ['含重复片段占比', a.repeat, b.repeat, '≤50%', (v) => v <= 50, false],
  ['我认/实锤/收口', a.banned, b.banned, '≤2', (v) => v <= 2, true],
];
const fmt = (v, isInt) => (isInt ? String(v) : v.toFixed(1));
let pass = 0;
console.log('指标 | 改前 | 改后 | 目标 | 判定');
for (const [name, av, bv, target, ok, isInt] of rows) {
  const good = ok(bv); if (good) pass++;
  console.log(name + ' | ' + fmt(av, isInt) + ' | ' + fmt(bv, isInt) + ' | ' + target + ' | ' + (good ? '达标' : '未达标'));
}
console.log('样本: 改前 ' + a.msgs + ' 条 / 改后 ' + b.msgs + ' 条');
console.log('六项达标 ' + pass + '/6，判定: ' + (pass >= 4 ? '可用' : '不可用'));