import { cleanText, splitOutbound } from './clean.mjs';
const cases = [
  ['**国内**：中巴航天员', '国内：中巴航天员'],
  ['· 空括号几乎每句都挂\n· （笑）懒人笑号', '空括号几乎每句都挂\n（笑）懒人笑号'],
  ['文件名叫「开源干货」其实是手册', '文件名叫开源干货其实是手册'],
  ['他说“就这样吧”然后走了', '他说“就这样吧”然后走了'],
  ['  多   空格  ', '多 空格'],
];
let bad = 0;
for (const [input, want] of cases) {
  const got = cleanText(input);
  const ok = got === want;
  if (!ok) bad++;
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + JSON.stringify(input) + ' -> ' + JSON.stringify(got));
}
const long = '第一句话讲一件事。'.repeat(30);
const parts = splitOutbound(long, 120);
console.log('长文本 ' + long.length + ' 字切成 ' + parts.length + ' 条，最长 ' + Math.max(...parts.map(p => p.length)) + ' 字');
console.log(bad ? '结果: ' + bad + ' 条不符合预期' : '结果: 全部通过');