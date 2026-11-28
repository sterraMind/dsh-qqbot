// clean.mjs — 出站清洗：只改排版，不改意思。纯函数，便于单测与先算效果。

const BOLD = /\*\*([^*\n]{1,40})\*\*/g;
const BULLET = /^[ \t]*(?:[·•]|[-*](?=\s))\s*/;
const QUOTE_WRAP = /[「『“"]([^「」『』“”"，。！？、；：\s]{1,12})[」』”"]/g;
const FENCE = /```[\s\S]*?```/g;
// 引述原话（带语气词结尾）保留引号，只去掉强调式的引号
const SPEECH_TAIL = /[吧了吗呢啊呀哦嘛哈喔哟]$/;

export function cleanText(input) {
  let t = String(input ?? '');
  t = t.replace(FENCE, (m) => m);            // 代码块原样保留
  t = t.replace(BOLD, '$1');                  // **加粗** → 加粗
  const lines = t.split(/\r?\n/);
  const kept = [];
  for (const ln of lines) {
    const s = ln.replace(BULLET, '').trim();
    if (s === '') continue;
    kept.push(s);
  }
  t = kept.join('\n');
  t = t.replace(QUOTE_WRAP, (m, inner) => (SPEECH_TAIL.test(inner) ? m : inner)); // 「开源干货」→ 开源干货，引述原话保留引号
  t = t.replace(/[ \t]*[·•][ \t]*/g, '，');   // 行内分点符号改成逗号
  t = t.replace(/[，,]{2,}/g, '，').replace(/^[，,]/, '');
  t = t.replace(/[ \t]{2,}/g, ' ');
  return t.trim();
}

export function splitOutbound(text, max = 120) {
  const t = String(text ?? '').trim();
  if (t.length <= max) return [t];
  const parts = [];
  let rest = t;
  while (rest.length > max) {
    const window = rest.slice(0, max);
    const at = Math.max(window.lastIndexOf('\n'), window.lastIndexOf('。'), window.lastIndexOf('！'), window.lastIndexOf('？'));
    const cut = at > max * 0.4 ? at + 1 : max;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}
