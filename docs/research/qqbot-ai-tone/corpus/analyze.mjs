#!/usr/bin/env node
// analyze.mjs — QQ 机器人语料「AI 味」量化统计
// 依赖：无（只用 Node 内置模块，Node 18+ 可运行）
//
// 用法：
//   node analyze.mjs [--root DIR] [--agents-md FILE] [--out DIR]
//                   [--since YYYY-MM-DD] [--until ISO] [--freeze FILE]
//                   [--sample-bot N] [--sample-human N] [--seed N] [--otherbot-nick REGEX]
//
// 输出：<out>/metrics.json（原始统计）、<out>/samples.md（抽样原文）、<out>/freeze.json（行数快照）
// 说明：report.md 由分析员撰写，脚本只产出数字与抽样，便于换参数重跑后直接比对。
//
// 口径：
//   - 实例 = 含 .qqbot 目录的部署实例（OLD / gpt / whale）
//   - 机器人消息 = me === true 或 s === "self"
//   - 千字 = 汉字数（与 skills/lieflat-less-ai-tone/scripts/detect.py 一致）
//   - 禁词表从 AGENTS.md 的「## 禁词列表」小节原样抽取，含 xx / ... 占位符的条目编译成正则
//   - 禁词计数采用「字符占位」方式：同一个字位只被一个词条认领，避免 台账/xx账 之类重复计数

import fs from "node:fs";
import path from "node:path";

const argv = process.argv.slice(2);
function arg(name, dflt) {
  const i = argv.indexOf("--" + name);
  if (i >= 0 && argv[i + 1] !== undefined && argv[i + 1].indexOf("--") !== 0) return argv[i + 1];
  return dflt;
}

const ROOT = path.resolve(arg("root", "%USERPROFILE%/Documents/dsh-qqbot"));
const AGENTS_MD = arg("agents-md", "%USERPROFILE%/AppData/Local/scoop/persist/deepsek-harness-pre/AGENTS.md");
const OUTDIR = path.resolve(arg("out", "."));
const SINCE = arg("since", "2026-11-20");
const SAMPLE_BOT = parseInt(arg("sample-bot", "60"), 10);
const SAMPLE_HUMAN = parseInt(arg("sample-human", "20"), 10);
const OTHERBOT_RE = new RegExp(arg("otherbot-nick", "部署|机器人|bot"), "i");
const SEED = parseInt(arg("seed", "20261128"), 10);

const INST_LABEL = {
  OLD: "旧实例（根目录 dshqqbot）",
  gpt: "gpt 实例",
  whale: "whale 实例"
};

const HANZI = /[\u4e00-\u9fff]/g;
const SENT_SPLIT = /[。！？!?；;\n]+/;

function hanzi(s) {
  const m = s.match(HANZI);
  return m ? m.length : 0;
}
function sum(a) {
  let t = 0;
  for (const v of a) t += v;
  return t;
}
function mean(a) {
  return a.length ? sum(a) / a.length : 0;
}
function median(a) {
  if (!a.length) return 0;
  const b = a.slice().sort(function (x, y) { return x - y; });
  const m = Math.floor(b.length / 2);
  return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
}
function stdev(a) {
  if (a.length < 2) return 0;
  const mu = mean(a);
  return Math.sqrt(sum(a.map(function (v) { return (v - mu) * (v - mu); })) / (a.length - 1));
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function round(n, d) {
  const p = Math.pow(10, d === undefined ? 3 : d);
  return Math.round(n * p) / p;
}

// ---------------------------------------------------------------- 读取语料

function walk(dir, out) {
  out = out || [];
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    return out;
  }
  for (const e of entries) {
    if (e.name === "node_modules" || e.name === ".git") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const MENTION = /<@[^>]{0,80}>|<qqbot-at-user[^>]{0,160}\/>|<img[^>]{0,160}\/>|<\/?[a-zA-Z][^>]{0,60}>/g;
function clean(x) {
  return (x || "").replace(MENTION, " ").replace(/[ \t]+/g, " ").trim();
}

function instKeyOf(file) {
  const rel = path.relative(ROOT, file).split(path.sep);
  const i = rel.indexOf("dshqqbot");
  if (i <= 0) return "OLD";
  return rel[0];
}

const allFiles = walk(ROOT, []);
const histFiles = allFiles.filter(function (f) {
  return f.indexOf("msg-history") >= 0 && f.endsWith(".jsonl");
}).sort();

// 语料文件是实时追加的（机器人一直在群里跑），只按时间上界冻结不够稳：
// 上界之前的消息仍可能因为写入延迟在几分钟后才落盘，导致两次重跑数字不一致。
// 因此第一次运行时把每个文件的「有效行数」记为快照（默认 <out>/freeze.json），
// 之后重跑只读快照里那几个行，数字就不再漂移。要换时点，删掉 freeze.json 重跑即可。
const FREEZE_PATH = path.resolve(arg("freeze", path.join(OUTDIR, "freeze.json")));
let freezeMap = null;
if (fs.existsSync(FREEZE_PATH)) {
  try {
    freezeMap = JSON.parse(fs.readFileSync(FREEZE_PATH, "utf8"));
  } catch (e) {
    freezeMap = null;
  }
}
const freezeOut = {};

const records = [];
const fileMeta = [];

for (const f of histFiles) {
  const rel = path.relative(ROOT, f);
  const parts = rel.split(path.sep);
  const chat = parts[parts.length - 2];
  const date = path.basename(f, ".jsonl");
  const inst = instKeyOf(f);
  const raw = fs.readFileSync(f, "utf8");
  let lines = raw.split(/\r?\n/).filter(function (l) { return l.trim().length; });
  const frozen = freezeMap && freezeMap.files ? freezeMap.files[rel] : undefined;
  if (typeof frozen === "number" && frozen >= 0) lines = lines.slice(0, frozen);
  let bad = 0;
  let firstT = null;
  let lastT = null;
  for (const ln of lines) {
    let o;
    try {
      o = JSON.parse(ln);
    } catch (e) {
      bad++;
      continue;
    }
    if (firstT === null || o.t < firstT) firstT = o.t;
    if (lastT === null || o.t > lastT) lastT = o.t;
    records.push({
      inst: inst,
      chat: chat,
      chatType: chat.indexOf("group_") === 0 ? "群聊" : "私聊",
      date: date,
      id: o.id,
      s: o.s,
      n: o.n || "",
      t: o.t,
      k: o.k,
      x: o.x || "",
      me: o.me === true,
      // 三类发送者：本机机器人（me/self）、同群的另一个机器人实例（昵称含部署/机器人/bot）、真人。
      // 之前把另两个机器人实例的 238 条当成「人类」侧，会稀释机器人与人的差距，这里拆开。
      cls: (o.me === true || o.s === "self") ? "bot"
        : (OTHERBOT_RE.test(o.n || "") ? "otherbot" : "human"),
      bot: (o.me === true || o.s === "self"),
      system: (o.me === true && /^⚠/.test(o.x || "")),
      text: clean(o.x)
    });
  }
  freezeOut[rel] = lines.length;
  fileMeta.push({
    path: rel, inst: inst, chat: chat, date: date,
    lines: lines.length, badLines: bad, bytes: Buffer.byteLength(raw),
    firstT: firstT, lastT: lastT
  });
}

if (!freezeMap) {
  fs.writeFileSync(FREEZE_PATH, JSON.stringify({
    note: "首次运行时的行数快照；重跑只读这些行，保证数字稳定。删除本文件即可按新数据重算。",
    createdAt: new Date().toISOString(),
    until: arg("until", "2026-11-28T15:00:00Z"),
    files: freezeOut
  }, null, 2));
}

// 语料是实时写入的（机器人还在群里跑），所以默认冻结一个时间上界，保证每次重跑数字一致。
// 传 --until 2026-11-28T15:00:00Z 之类的时刻即可复算到任意时点。
const UNTIL_RAW = arg("until", "2026-11-28T15:00:00Z");
const UNTIL_TS = Date.parse(UNTIL_RAW);
const kept = records.filter(function (r) {
  if (r.date < SINCE) return false;
  if (!isNaN(UNTIL_TS) && r.t > UNTIL_TS) return false;
  return true;
});
const droppedAfterUntil = records.filter(function (r) { return !isNaN(UNTIL_TS) && r.t > UNTIL_TS; }).length;

// ---------------------------------------------------------------- 禁词表

function extractForbidden(mdPath) {
  const md = fs.readFileSync(mdPath, "utf8");
  const s = md.indexOf("## 禁词列表");
  const e = md.indexOf("## Memory", s);
  const block = md.slice(s, e > s ? e : md.length);
  const items = [];
  let group = "";
  for (const rawLine of block.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line || line.indexOf("\`\`\`") === 0) continue;
    if (line.indexOf("###") === 0) {
      group = line.replace(/^###\s*/, "");
      continue;
    }
    if (line.indexOf("- ") === 0) line = line.slice(2);
    // 分组前缀只认「第一个 / 之前」的冒号（如 "GLM系：发射/点火"）。
    // 「### 通用」这类行里的冒号属于词条本身（"一句话总结："），不能当成分组前缀。
    const ci = line.indexOf("：");
    const si = line.indexOf("/");
    if (ci >= 0 && (si < 0 || ci < si)) line = line.slice(ci + 1);
    for (const pieceRaw of line.split("/")) {
      let piece = pieceRaw.trim();
      if (!piece) continue;
      const notes = [];
      piece = piece.replace(/（([^）]*)）/g, function (_, g) { notes.push(g); return ""; }).trim();
      if (!piece) continue;
      items.push({ group: group, token: piece, note: notes.join("；") });
    }
  }
  return items;
}

function escapeRe(s) {
  return s.replace(/[.*+?^$()|[\]{}\/]/g, "\\$&");
}

function compileTemplate(token) {
  const norm = token.replace(/\.{3,}/g, "xxx");
  const parts = norm.split(/(x+)/);
  let re = "";
  for (const p of parts) {
    if (!p) continue;
    if (/^x+$/.test(p)) {
      if (p.length >= 3) re += "[^，。！？\\n]{1,15}";
      else if (p.length === 2) re += "[\\u4e00-\\u9fff]{1,4}";
      else re += "[\\u4e00-\\u9fff]{1,3}";
    } else {
      re += escapeRe(p);
    }
  }
  return re;
}

function buildForbidden(items) {
  const seen = new Map();
  for (const it of items) {
    if (seen.has(it.token)) {
      if (it.note) seen.get(it.token).notes.push(it.group + "：" + it.note);
      continue;
    }
    const isTemplate = /x/.test(it.token);
    let re;
    try {
      re = new RegExp(isTemplate ? compileTemplate(it.token) : escapeRe(it.token), "g");
    } catch (err) {
      continue;
    }
    seen.set(it.token, {
      token: it.token, group: it.group, notes: it.note ? [it.group + "：" + it.note] : [],
      re: re, len: it.token.length, template: isTemplate
    });
  }
  const arr = Array.from(seen.values());
  const rank = function (x) {
    if (!x.template && x.len >= 2) return 0;
    if (x.template) return 1;
    return 2;
  };
  arr.sort(function (a, b) {
    const d = rank(a) - rank(b);
    return d !== 0 ? d : b.len - a.len;
  });
  return arr;
}

const forbiddenItems = extractForbidden(AGENTS_MD);
const FORB = buildForbidden(forbiddenItems);

// ---------------------------------------------------------------- 分析腔句式

const TONE = [
  { name: "不是…而是…", re: /不是[^，。！？\n]{1,20}[，]?(?:而是|而在于)/ },
  { name: "并非…而是…", re: /并非[^，。！？\n]{1,20}而是/ },
  { name: "与其说…不如说", re: /与其说[^，。！？\n]{1,20}不如说/ },
  { name: "看似…实则/其实", re: /(?:看似|表面|看起来)[^，。！？\n]{1,20}(?:实则|其实|实际上)/ },
  { name: "这意味着/这表明/这说明", re: /这意味着|这表明|这说明/ },
  { name: "说白了/说穿了/说到底", re: /说白了|说穿了|说到底/ },
  { name: "先说结论", re: /先说结论/ },
  { name: "总的来说/总而言之/总之", re: /总的来说|总而言之|总之/ },
  { name: "首先/其次/最后/其一其二", re: /首先|其次|最后|其一|其二|其三/ },
  { name: "值得注意", re: /值得注意/ },
  { name: "本质上/本质是", re: /本质上|本质是|本质来讲/ },
  { name: "其实", re: /其实/ },
  { name: "某种程度上", re: /某种程度上/ },
  { name: "我认", re: /我认/ },
  { name: "收下", re: /收下/ },
  { name: "这波", re: /这波/ },
  { name: "最X的是", re: /最[\u4e00-\u9fff]{1,4}的是/ },
  { name: "X那套", re: /[\u4e00-\u9fff]{1,4}那套/ },
  { name: "X串", re: /[\u4e00-\u9fff]{1,4}串/ },
  { name: "站得住", re: /站得住/ },
  { name: "落在", re: /落在/ },
  { name: "可落地", re: /可落地/ }
];

const SKILL = [
  { name: "提示语冒号", re: /(?:一句话(?:总结|说|概括)|简单说|说白了|总结|小结|结论|核心(?:是|在于|观点)?|关键(?:是|在于)?|重点(?:是)?|原因(?:如下|有|在于)?|问题(?:是|在于)?|答案(?:是)?|本质(?:是|上)?|具体(?:来说|如下|包括)?|举例(?:来说)?|换句话说|也就是说|我的(?:观点|判断|结论)|建议(?:是)?)[：:]/ },
  { name: "起手式（说白了/先说结论）", re: /(?:说白了|说穿了|先说结论)[，,]/ },
  { name: "当…时从句", re: /当[^，。\n]{2,20}(?<!的时候)时，/ },
  { name: "前置话题壳", re: /(?:对于[^，。\n]{2,15}来说|对[^，。\n]{2,15}而言|就[^，。\n]{2,15}而言|在[^，。\n]{2,12}方面)/ },
  { name: "句首连接词", re: /(?:^|\n)\s{0,3}(?:然而|因此|此外|与此同时|换言之|总而言之)[，、]/ },
  { name: "顿号并列≥3", re: /[^，。！？；：、\n]{1,14}、[^，。！？；：、\n]{1,14}、[^，。！？；：、\n]{1,14}/ },
  { name: "过长前置定语", re: /(?:一个|一种|一套|这种|这个)[^，。、；：！？\n]{15,}的[\u4e00-\u9fff]{2,5}/ },
  { name: "拟人化喻体", re: /(?:像|如同|好比|犹如|相当于)[^，。！？\n]{0,6}一[位名个][^，。！？\n]{0,14}(?:导师|秘书|助手|顾问|管家|审查员|实习生|军师|教练|伙伴|专家|舵手|灯塔)/ }
];

// 不依赖 AGENTS.md 占位符的自定句式：写法固定、可人工复核。
const PATTERNS = [
  { name: "不是X而是Y", re: /不是[^，。！？\n]{1,18}[，]?(?:而是|才是)/ },
  { name: "先X再Y的排比", re: /(?:先|再)[^，。！？\n]{1,10}[，、][^，。！？\n]{0,6}(?:再|然后)[^，。！？\n]{1,10}/ },
  { name: "分点符号·/•", re: /[·•]\s/ },
  { name: "行首短横线列表", re: /(?:^|\n)\s*-\s+\S/ },
  { name: "数字列表1.2.", re: /(?:^|\n)\s{0,3}\d{1,2}[.、)]\s/ },
  { name: "加粗**…**", re: /\*\*[^*\n]{1,30}\*\*/ },
  { name: "双破折号插入语", re: /——[^——\n]{1,25}——/ },
  { name: "引号包词「」/“”", re: /「[^」\n]{1,20}」|“[^”\n]{1,20}”/ },
  { name: "总结词（总之/一句话/结论）", re: /总之|总的来说|综上|一句话[：:，,]?|结论[是：:]/ },
  { name: "自我指认（我是XX生成器/机器）", re: /我是(?:行走的|一个|个)?[^，。！？\n]{0,12}(?:生成器|复读机|打字机)/ },
  { name: "承诺交付（稍等/明早+给/交）", re: /(?:我(?:现在|这就|马上)|稍等|明早|今晚)[^。！？\n]{0,10}(?:给你|给你个|交|发你|补上|跑完)/ },
  { name: "三段式（先说/再说/最后）", re: /(?:先说|首先)[\s\S]{0,120}(?:再说|其次|然后)[\s\S]{0,120}(?:最后|总之|综上|结论)/ },
  { name: "限定条件（在X方面/对于X来说）", re: /(?:在[^，。\n]{2,12}方面|对于[^，。\n]{2,15}来说|对[^，。\n]{2,15}而言)/ }
];

// ---------------------------------------------------------------- 匹配

function matchExclusive(text, pats) {
  // 字符占位：同一段文字只被第一个命中的词条认领
  const claimed = new Array(text.length).fill(false);
  const counts = new Array(pats.length).fill(0);
  const samples = pats.map(function () { return []; });
  for (let pi = 0; pi < pats.length; pi++) {
    const p = pats[pi];
    const re = new RegExp(p.re.source, p.re.flags.indexOf("g") >= 0 ? p.re.flags : p.re.flags + "g");
    let m;
    while ((m = re.exec(text)) !== null) {
      if (m[0].length === 0) { re.lastIndex++; continue; }
      const st = m.index;
      const en = st + m[0].length;
      let overlap = false;
      for (let i = st; i < en; i++) if (claimed[i]) { overlap = true; break; }
      if (overlap) continue;
      for (let i = st; i < en; i++) claimed[i] = true;
      counts[pi]++;
      if (samples[pi].length < 3) samples[pi].push(m[0]);
    }
  }
  return { counts: counts, samples: samples };
}

function countLoose(text, pats) {
  const counts = new Array(pats.length).fill(0);
  const samples = pats.map(function () { return []; });
  for (let pi = 0; pi < pats.length; pi++) {
    const p = pats[pi];
    const re = new RegExp(p.re.source, p.re.flags.indexOf("g") >= 0 ? p.re.flags : p.re.flags + "g");
    let m;
    while ((m = re.exec(text)) !== null) {
      if (m[0].length === 0) { re.lastIndex++; continue; }
      counts[pi]++;
      if (samples[pi].length < 3) samples[pi].push(m[0]);
    }
  }
  return { counts: counts, samples: samples };
}

// ---------------------------------------------------------------- 单侧统计

const PUNCT = {
  破折号: /——|—/g,
  括号: /（|\)|\(|\)|\[|\]|【|】/g,
  问号: /？|\?/g,
  感叹号: /！|!/g,
  顿号: /、/g,
  冒号: /：|:/g,
  分号: /；|;/g,
  引号: /“|”|"|「|」/g
};

function analyzeSide(msgs) {
  const textMsgs = msgs.filter(function (m) { return m.k === "text" && m.text.length > 0; });
  const lens = textMsgs.map(function (m) { return hanzi(m.text); });
  const totalHan = sum(lens);
  const sentLens = [];
  let clauses = 0;
  const punct = {};
  for (const k of Object.keys(PUNCT)) punct[k] = 0;
  const forbCount = {};
  const forbMsg = {};
  const forbSample = {};
  const toneCount = {};
  const patCount = {};
  const patMsg = {};
  const patSample = {};
  const toneMsg = {};
  const toneSample = {};
  const skillCount = {};
  const skillMsg = {};

  for (const m of textMsgs) {
    const t = m.text;
    const parts = t.split(SENT_SPLIT).map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 0; });
    clauses += parts.length;
    for (const p of parts) {
      const h = hanzi(p);
      if (h > 0) sentLens.push(h);
    }
    for (const k of Object.keys(PUNCT)) {
      const mm = t.match(PUNCT[k]);
      if (mm) punct[k] += mm.length;
    }
    const fr = matchExclusive(t, FORB);
    FORB.forEach(function (p, i) {
      if (fr.counts[i] > 0) {
        forbCount[p.token] = (forbCount[p.token] || 0) + fr.counts[i];
        forbMsg[p.token] = (forbMsg[p.token] || 0) + 1;
        if (!forbSample[p.token]) forbSample[p.token] = [];
        if (forbSample[p.token].length < 3) {
          forbSample[p.token].push({
            inst: m.inst, date: m.date, chat: m.chat, match: fr.samples[i][0],
            text: t.slice(0, 160)
          });
        }
      }
    });
    const tr = countLoose(t, TONE);
    TONE.forEach(function (p, i) {
      if (tr.counts[i] > 0) {
        toneCount[p.name] = (toneCount[p.name] || 0) + tr.counts[i];
        toneMsg[p.name] = (toneMsg[p.name] || 0) + 1;
        if (!toneSample[p.name]) toneSample[p.name] = [];
        if (toneSample[p.name].length < 3) {
          toneSample[p.name].push({ inst: m.inst, date: m.date, match: tr.samples[i][0], text: t.slice(0, 160) });
        }
      }
    });
    const pr = countLoose(t, PATTERNS);
    PATTERNS.forEach(function (p, i) {
      if (pr.counts[i] > 0) {
        patCount[p.name] = (patCount[p.name] || 0) + pr.counts[i];
        patMsg[p.name] = (patMsg[p.name] || 0) + 1;
        if (!patSample[p.name]) patSample[p.name] = [];
        if (patSample[p.name].length < 3) {
          patSample[p.name].push({ inst: m.inst, date: m.date, match: pr.samples[i][0], text: t.slice(0, 160) });
        }
      }
    });
    const sr = countLoose(t, SKILL);
    SKILL.forEach(function (p, i) {
      if (sr.counts[i] > 0) {
        skillCount[p.name] = (skillCount[p.name] || 0) + sr.counts[i];
        skillMsg[p.name] = (skillMsg[p.name] || 0) + 1;
      }
    });
  }

  const fp = {
    startsAhba: 0, containsAhba: 0, emptyParens: 0, latinRun: 0, templateWarn: 0,
    long80: 0, long40: 0, startsWithWo: 0, endsQuestion: 0, endsParen: 0
  };
  for (const m of textMsgs) {
    const t = m.text;
    if (t.indexOf("啊吧啊吧") === 0) fp.startsAhba++;
    if (t.indexOf("啊吧啊吧") >= 0) fp.containsAhba++;
    if (t.indexOf("（）") >= 0 || t.indexOf("()") >= 0) fp.emptyParens++;
    if (/[A-Za-z]{2,}(?:\s+[A-Za-z']{2,}){3,}/.test(t)) fp.latinRun++;
    if (/^⚠/.test(t)) fp.templateWarn++;
    const hh = hanzi(t);
    if (hh >= 80) fp.long80++;
    if (hh >= 40) fp.long40++;
    if (/^我/.test(t)) fp.startsWithWo++;
    if (/[？?]\s*$/.test(t)) fp.endsQuestion++;
    if (/[）)]\s*$/.test(t)) fp.endsParen++;
  }

  // 附加指纹：markdown 残留、自指（讨论禁词本身）、单字禁词的语境分布
  const ex = {
    bold: 0, bullet: 0, arrow: 0, heading: 0, codeFence: 0,
    selfRef: 0, selfRefMsgIds: 0, hardContexts: {}, short10: 0
  };
  const selfRefRe = /禁词|AGENTS\.md|说人话|人话|口头禅|水印/;
  for (const m of textMsgs) {
    const t = m.text;
    if (t.indexOf("**") >= 0) ex.bold++;
    if (/^\s*[·•]\s/m.test(t) || t.indexOf(" · ") >= 0) ex.bullet++;
    if (t.indexOf("→") >= 0) ex.arrow++;
    if (/^\s*#{1,6}\s/m.test(t)) ex.heading++;
    if (t.indexOf("```") >= 0) ex.codeFence++;
    if (selfRefRe.test(t)) ex.selfRef++;
    if (hanzi(t) <= 10) ex.short10++;
    let idx = t.indexOf("硬");
    while (idx >= 0) {
      const ctx = t.slice(idx, idx + 3);
      ex.hardContexts[ctx] = (ex.hardContexts[ctx] || 0) + 1;
      idx = t.indexOf("硬", idx + 1);
    }
  }
  const topHard = Object.keys(ex.hardContexts)
    .map(function (k) { return { ctx: k, count: ex.hardContexts[k] }; })
    .sort(function (a, b) { return b.count - a.count; })
    .slice(0, 15);
  ex.hardTop = topHard;

  const nMsg = textMsgs.length;
  const kk = totalHan > 0 ? totalHan / 1000 : 0;
  const out = {
    msgs: nMsg,
    allMsgs: msgs.length,
    hanzi: totalHan,
    avgMsgChars: round(mean(lens), 1),
    medianMsgChars: median(lens),
    maxMsgChars: lens.length ? Math.max.apply(null, lens) : 0,
    avgClausesPerMsg: round(mean(textMsgs.map(function (m) {
      return m.text.split(SENT_SPLIT).filter(function (s) { return s.trim().length > 0; }).length;
    })), 2),
    totalSentences: sentLens.length,
    avgSentChars: round(mean(sentLens), 1),
    sentLenCV: mean(sentLens) > 0 ? round(stdev(sentLens) / mean(sentLens), 3) : 0,
    punctPerMsg: {},
    punctPer1k: {},
    forbidden: {},
    tone: {},
    patterns: {},
    skill: {},
    fingerprint: fp,
    extra: ex
  };
  for (const k of Object.keys(PUNCT)) {
    out.punctPerMsg[k] = round(nMsg > 0 ? punct[k] / nMsg : 0, 3);
    out.punctPer1k[k] = round(kk > 0 ? punct[k] / kk : 0, 2);
  }
  for (const p of FORB) {
    const c = forbCount[p.token] || 0;
    if (c === 0) continue;
    out.forbidden[p.token] = {
      count: c,
      msgCount: forbMsg[p.token] || 0,
      msgShare: nMsg > 0 ? round((forbMsg[p.token] || 0) / nMsg, 4) : 0,
      per1k: kk > 0 ? round(c / kk, 3) : 0,
      group: p.group,
      template: p.template,
      notes: p.notes,
      samples: forbSample[p.token] || []
    };
  }
  for (const p of TONE) {
    const c = toneCount[p.name] || 0;
    if (c === 0) continue;
    out.tone[p.name] = {
      count: c,
      msgCount: toneMsg[p.name] || 0,
      msgShare: nMsg > 0 ? round((toneMsg[p.name] || 0) / nMsg, 4) : 0,
      per1k: kk > 0 ? round(c / kk, 3) : 0,
      samples: toneSample[p.name] || []
    };
  }
  for (const p of PATTERNS) {
    const c = patCount[p.name] || 0;
    out.patterns[p.name] = {
      count: c,
      msgCount: patMsg[p.name] || 0,
      msgShare: nMsg > 0 ? round((patMsg[p.name] || 0) / nMsg, 4) : 0,
      per1k: kk > 0 ? round(c / kk, 3) : 0,
      samples: patSample[p.name] || []
    };
  }
  for (const p of SKILL) {
    const c = skillCount[p.name] || 0;
    if (c === 0) continue;
    out.skill[p.name] = {
      count: c,
      msgCount: skillMsg[p.name] || 0,
      msgShare: nMsg > 0 ? round((skillMsg[p.name] || 0) / nMsg, 4) : 0,
      per1k: kk > 0 ? round(c / kk, 3) : 0
    };
  }
  return out;
}

function forbiddenSplit(side) {
  let exact = 0;
  let tmpl = 0;
  for (const k of Object.keys(side.forbidden)) {
    if (side.forbidden[k].template) tmpl += side.forbidden[k].count;
    else exact += side.forbidden[k].count;
  }
  return { exact: exact, template: tmpl };
}

// ---------------------------------------------------------------- 分桶

function groupBy(list, keyFn) {
  const m = new Map();
  for (const it of list) {
    const k = keyFn(it);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(it);
  }
  return m;
}

function bucketOf(key, msgs) {
  const bot = msgs.filter(function (m) { return m.cls === "bot"; });
  const human = msgs.filter(function (m) { return m.cls === "human"; });
  const otherbot = msgs.filter(function (m) { return m.cls === "otherbot"; });
  const bucket = {
    key: key,
    msgs: msgs.length,
    bot: analyzeSide(bot),
    human: analyzeSide(human),
    otherbot: analyzeSide(otherbot)
  };
  bucket.forbiddenSplit = { bot: forbiddenSplit(bucket.bot), human: forbiddenSplit(bucket.human) };
  return bucket;
}

const buckets = {
  overall: bucketOf("全部", kept),
  byInstance: Array.from(groupBy(kept, function (r) { return r.inst; })).map(function (e) {
    return bucketOf(e[0], e[1]);
  }),
  byInstanceChat: Array.from(groupBy(kept, function (r) { return r.inst + "|" + r.chat; })).map(function (e) {
    return bucketOf(e[0], e[1]);
  }),
  byInstanceChatDate: Array.from(groupBy(kept, function (r) {
    return r.inst + "|" + r.chat + "|" + r.date;
  })).map(function (e) {
    return bucketOf(e[0], e[1]);
  })
};

const daily = Array.from(groupBy(kept, function (r) { return r.date; })).sort().map(function (e) {
  const b = bucketOf(e[0], e[1]);
  return {
    date: e[0],
    msgs: b.msgs,
    bot: b.bot,
    human: b.human,
    otherbot: b.otherbot
  };
});

// ---------------------------------------------------------------- n-gram 复读

function stripTics(t) {
  return t.replace(/啊吧啊吧[.。…]*/g, " ")
    .replace(/[（(]\s*[)）]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function ngramStats(msgs, minLen, maxLen, minCount, mode) {
  // mode: "raw" 原样；"strip" 去掉口头禅（啊吧啊吧、空括号）；"prose" 再去掉系统重试模板
  const src = msgs.filter(function (m) { return m.k === "text" && m.text.length > 0; })
    .filter(function (m) { return mode === "prose" ? !/^⚠/.test(m.text) : true; })
    .map(function (m) { return mode === "raw" ? m.text : stripTics(m.text); })
    .filter(function (t) { return t.length > 0; });
  const textMsgs = src.map(function (t) { return { text: t }; });
  const total = new Map();
  const docSet = new Map();
  textMsgs.forEach(function (m, idx) {
    const t = m.text;
    const seen = new Set();
    for (let i = 0; i < t.length; i++) {
      for (let L = minLen; L <= maxLen; L++) {
        if (i + L > t.length) break;
        const frag = t.slice(i, i + L);
        total.set(frag, (total.get(frag) || 0) + 1);
        seen.add(frag);
      }
    }
    for (const f of seen) {
      if (!docSet.has(f)) docSet.set(f, new Set());
      docSet.get(f).add(idx);
    }
  });
  const rows = [];
  for (const [frag, c] of total) {
    if (c < minCount) continue;
    if (!/[\u4e00-\u9fff]/.test(frag)) continue;
    rows.push({ frag: frag, count: c, msgCount: docSet.get(frag).size });
  }
  rows.sort(function (a, b) {
    if (b.count !== a.count) return b.count - a.count;
    if (b.msgCount !== a.msgCount) return b.msgCount - a.msgCount;
    return b.frag.length - a.frag.length;
  });
  const top = rows.slice(0, 30);
  const topFrags = top.map(function (r) { return r.frag; });
  let covered = 0;
  for (const m of textMsgs) {
    if (topFrags.some(function (f) { return m.text.indexOf(f) >= 0; })) covered++;
  }
  let repeated = 0;
  for (const m of textMsgs) {
    let hit = false;
    for (const r of rows) {
      if (r.count >= minCount && m.text.indexOf(r.frag) >= 0) { hit = true; break; }
    }
    if (hit) repeated++;
  }
  return {
    msgs: textMsgs.length,
    distinctFragments: rows.length,
    top: top,
    coveragePct: textMsgs.length ? round(covered / textMsgs.length * 100, 1) : 0,
    coveredMsgs: covered,
    anyRepeatedPct: textMsgs.length ? round(repeated / textMsgs.length * 100, 1) : 0,
    anyRepeatedMsgs: repeated
  };
}

const botMsgs = kept.filter(function (m) { return m.bot; });
const humanMsgs = kept.filter(function (m) { return m.cls === "human"; });
const otherbotMsgs = kept.filter(function (m) { return m.cls === "otherbot"; });

const ngramBot = ngramStats(botMsgs, 3, 10, 3, "raw");
const ngramHuman = ngramStats(humanMsgs, 3, 10, 3, "raw");
const ngramBotCore = ngramStats(botMsgs, 3, 10, 3, "strip");
const ngramHumanCore = ngramStats(humanMsgs, 3, 10, 3, "strip");
const ngramBotProse = ngramStats(botMsgs, 3, 10, 3, "prose");

// ---------------------------------------------------------------- 命中最多的机器人消息

function scoreMessage(m) {
  const fr = matchExclusive(m.text, FORB);
  const tr = countLoose(m.text, TONE);
  const sr = countLoose(m.text, SKILL);
  let forb = 0;
  let tone = 0;
  let skill = 0;
  const forbList = [];
  const toneList = [];
  FORB.forEach(function (p, i) {
    if (fr.counts[i] > 0) { forb += fr.counts[i]; forbList.push(p.token + "×" + fr.counts[i]); }
  });
  TONE.forEach(function (p, i) {
    if (tr.counts[i] > 0) { tone += tr.counts[i]; toneList.push(p.name + "×" + tr.counts[i]); }
  });
  SKILL.forEach(function (p, i) {
    if (sr.counts[i] > 0) { skill += sr.counts[i]; }
  });
  return { forb: forb, tone: tone, skill: skill, forbList: forbList, toneList: toneList };
}

const scored = botMsgs.filter(function (m) { return m.k === "text" && m.text.length > 0; }).map(function (m) {
  const s = scoreMessage(m);
  return {
    inst: m.inst, date: m.date, chat: m.chat, chars: hanzi(m.text),
    forbidden: s.forb, tone: s.tone, skill: s.skill,
    score: s.forb + s.tone,
    forbiddenHits: s.forbList, toneHits: s.toneList, text: m.text
  };
}).filter(function (r) { return r.score > 0; }).sort(function (a, b) {
  if (b.score !== a.score) return b.score - a.score;
  return b.chars - a.chars;
});

// ---------------------------------------------------------------- 抽样

function sample(list, n, seed) {
  const arr = list.slice();
  const rnd = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr.slice(0, Math.min(n, arr.length));
}

const sampledBot = sample(botMsgs.filter(function (m) { return m.k === "text" && m.text.length > 0; }), SAMPLE_BOT, SEED)
  .map(function (m) { return { inst: m.inst, date: m.date, chat: m.chat, chatType: m.chatType, t: m.t, n: m.n, text: m.text, chars: hanzi(m.text) }; });
const sampledHuman = sample(humanMsgs.filter(function (m) { return m.k === "text" && m.text.length > 0; }), SAMPLE_HUMAN, SEED + 1)
  .map(function (m) { return { inst: m.inst, date: m.date, chat: m.chat, chatType: m.chatType, t: m.t, n: m.n, text: m.text, chars: hanzi(m.text) }; });

// ---------------------------------------------------------------- 差异表

function diffTables(bot, human) {
  const forb = {};
  const keys = new Set(Object.keys(bot.forbidden).concat(Object.keys(human.forbidden)));
  keys.forEach(function (k) {
    const b = bot.forbidden[k];
    const h = human.forbidden[k];
    forb[k] = {
      botCount: b ? b.count : 0,
      humanCount: h ? h.count : 0,
      botPer1k: b ? b.per1k : 0,
      humanPer1k: h ? h.per1k : 0,
      deltaPer1k: round((b ? b.per1k : 0) - (h ? h.per1k : 0), 3),
      botMsgShare: b ? b.msgShare : 0,
      humanMsgShare: h ? h.msgShare : 0
    };
  });
  const tone = {};
  const tkeys = new Set(Object.keys(bot.tone).concat(Object.keys(human.tone)));
  tkeys.forEach(function (k) {
    const b = bot.tone[k];
    const h = human.tone[k];
    tone[k] = {
      botCount: b ? b.count : 0,
      humanCount: h ? h.count : 0,
      botPer1k: b ? b.per1k : 0,
      humanPer1k: h ? h.per1k : 0,
      deltaPer1k: round((b ? b.per1k : 0) - (h ? h.per1k : 0), 3),
      botMsgShare: b ? b.msgShare : 0,
      humanMsgShare: h ? h.msgShare : 0
    };
  });
  return { forbidden: forb, tone: tone };
}

const deltas = diffTables(buckets.overall.bot, buckets.overall.human);

// ---------------------------------------------------------------- 写出

const metrics = {
  generatedAt: new Date().toISOString(),
  params: {
    root: ROOT, agentsMd: AGENTS_MD, out: OUTDIR, since: SINCE, until: UNTIL_RAW,
    sampleBot: SAMPLE_BOT, sampleHuman: SAMPLE_HUMAN, seed: SEED,
    freeze: FREEZE_PATH,
    // 是否用了行数快照、快照里记了几个文件：看这两个字段就知道这次统计是冻结口径还是按最新数据
    freezeUsed: !!(freezeMap && freezeMap.files),
    frozenFileCount: freezeMap && freezeMap.files ? Object.keys(freezeMap.files).length : 0
  },
  corpus: {
    files: fileMeta,
    totalRecords: records.length,
    keptRecords: kept.length,
    droppedAfterUntil: droppedAfterUntil,
    botRecords: kept.filter(function (r) { return r.cls === "bot"; }).length,
    humanRecords: kept.filter(function (r) { return r.cls === "human"; }).length,
    otherbotRecords: kept.filter(function (r) { return r.cls === "otherbot"; }).length,
    byKind: kept.reduce(function (acc, r) { acc[r.k] = (acc[r.k] || 0) + 1; return acc; }, {}),
    uniqueIds: new Set(kept.map(function (r) { return r.id; })).size,
    instances: Array.from(new Set(kept.map(function (r) { return r.inst; }))).map(function (k) {
      const sub = kept.filter(function (r) { return r.inst === k; });
      const times = sub.map(function (r) { return r.t; });
      return {
        key: k, label: INST_LABEL[k] || k,
        msgs: sub.length,
        bot: sub.filter(function (r) { return r.cls === "bot"; }).length,
        human: sub.filter(function (r) { return r.cls === "human"; }).length,
        otherbot: sub.filter(function (r) { return r.cls === "otherbot"; }).length,
        firstT: Math.min.apply(null, times),
        lastT: Math.max.apply(null, times),
        dates: Array.from(new Set(sub.map(function (r) { return r.date; }))).sort(),
        chats: Array.from(new Set(sub.map(function (r) { return r.chat; })))
      };
    })
  },
  forbiddenList: FORB.map(function (p) {
    return { token: p.token, group: p.group, notes: p.notes, template: p.template, regex: p.re.source };
  }),
  buckets: buckets,
  daily: daily,
  deltas: deltas,
  ngram: {
    bot: ngramBot, human: ngramHuman,
    botCore: ngramBotCore, humanCore: ngramHumanCore,
    botProse: ngramBotProse,
    otherbot: ngramStats(otherbotMsgs, 3, 10, 3, "raw"),
    otherbotCore: ngramStats(otherbotMsgs, 3, 10, 3, "strip")
  },
  worstMessages: scored.slice(0, 20),
  samples: { bot: sampledBot, human: sampledHuman }
};

fs.mkdirSync(OUTDIR, { recursive: true });
fs.writeFileSync(path.join(OUTDIR, "metrics.json"), JSON.stringify(metrics, null, 2), "utf8");

function fmtTime(t) {
  if (!t) return "";
  return new Date(t).toLocaleString("sv-SE", { timeZone: "Asia/Shanghai" });
}

const md = [];
md.push("# QQ 机器人语料抽样（供人工对照）");
md.push("");
md.push("- 抽样方式：固定随机种子 seed=" + SEED + "（机器人 seed，聊天者 seed+1），可复现。");
md.push("- 抽样范围：" + SINCE + " 起，k=text 且正文非空的消息。");
md.push("- 字数列为汉字数；括号内为实例 / 群私聊 / 日期 / 发送者昵称。");
md.push("");
md.push("## 一、机器人消息 " + sampledBot.length + " 条");
md.push("");
sampledBot.forEach(function (m, i) {
  md.push((i + 1) + ". （" + INST_LABEL[m.inst] + " · " + m.chatType + " " + m.chat.slice(0, 8) + " · " + m.date + " · " + hanzi(m.text) + "字）" + m.text.replace(/\n/g, " ⏎ "));
});
md.push("");
md.push("## 二、聊天者消息 " + sampledHuman.length + " 条");
md.push("");
sampledHuman.forEach(function (m, i) {
  md.push((i + 1) + ". （" + INST_LABEL[m.inst] + " · " + m.chatType + " " + m.chat.slice(0, 8) + " · " + m.date + " · " + (m.n || "匿名") + " · " + hanzi(m.text) + "字）" + m.text.replace(/\n/g, " ⏎ "));
});
md.push("");
md.push("## 三、禁词与分析腔命中最多的机器人消息（全部命中项）");
md.push("");
scored.slice(0, 15).forEach(function (m, i) {
  md.push((i + 1) + ". （" + INST_LABEL[m.inst] + " · " + m.date + " · " + m.chars + "字 · 禁词 " + m.forbidden + " 处 · 分析腔 " + m.tone + " 处）");
  md.push("   - 命中：" + (m.forbiddenHits.join("、") || "无") + "；" + (m.toneHits.join("、") || "无"));
  md.push("   - 原文：" + m.text.replace(/\n/g, " ⏎ "));
});
md.push("");
fs.writeFileSync(path.join(OUTDIR, "samples.md"), md.join("\n"), "utf8");

console.log("instances:", metrics.corpus.instances.map(function (i) {
  return i.key + "(" + i.msgs + "条, 机器人" + i.bot + ", " + i.dates.join(",") + ")";
}).join(" | "));
console.log("records kept:", kept.length, "bot:", metrics.corpus.botRecords, "human:", metrics.corpus.humanRecords);
console.log("bot hanzi:", buckets.overall.bot.hanzi, "human hanzi:", buckets.overall.human.hanzi);
console.log("bot ngram coverage:", ngramBot.coveragePct + "%", "human:", ngramHuman.coveragePct + "%");
console.log("wrote:", path.join(OUTDIR, "metrics.json"), "and", path.join(OUTDIR, "samples.md"));
