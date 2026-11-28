// lint-persona.mjs — 落地前自检：只查围栏里的正文
import { readFileSync } from 'node:fs';
const D = '%USERPROFILE%/Documents/deepseek-harness/default-workspace/research/qqbot-ai-tone/persona';
const COMMON = ['闹麻了','你无敌了','我超','感觉不如','神了','中肯','绷不住了','破绷了','彳亍','你牛大了','有感觉吗','草'];
const CASES = [
  { file:'gpt-prefix.draft.md',   phrases:['难绷', ...COMMON] },
  { file:'whale-prefix.draft.md', phrases:['麻了', ...COMMON] },
];
const BANNED = ['绕弯子','发射','配方','天花板','阶梯','还狠','更绝的是','这波','纯纯','名场面','问就是','属于是','搭子','闭环','颗粒度','对账','台账','口径','管线','基线','冒烟','探针','跳变','钉死','工件','注册表','赋能','抓手','锚点'];
const body = (f) => { const t = readFileSync(D + '/' + f, 'utf8').replace(/\r/g,''); const m = t.match(/```text\n([\s\S]*?)\n```/); if (!m) throw new Error(f + ' 找不到 ```text 围栏'); return m[1]; };
let bad = 0;
for (const c of CASES) {
  const t = body(c.file);
  const miss = c.phrases.filter(p => !t.includes(p));
  const hit = BANNED.filter(b => t.includes(b));
  const hasEnum = /禁词(表|清单)?[:：]/.test(t);
  const capOk = /最多\s*2\s*句/.test(t) && /25\s*个汉字/.test(t);
  const noMd = t.includes('markdown');
  console.log('=== ' + c.file + '  正文 ' + t.length + ' 字符 / ' + t.split('\n').length + ' 行');
  console.log('  原有短语缺: ' + (miss.length ? miss.join(' ') : '无'));
  console.log('  禁词命中: ' + (hit.length ? hit.join(' ') : '无'));
  console.log('  禁词表写进人格: ' + (hasEnum ? '是' : '否'));
  console.log('  短句约束: ' + (capOk ? '在' : '缺') + '　禁 markdown: ' + (noMd ? '在' : '缺'));
  if (miss.length || hit.length || hasEnum || !capOk || !noMd) bad++;
}
console.log(bad ? '结果: ' + bad + ' 份需要复核' : '结果: 两份都通过');