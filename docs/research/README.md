# 调研归档索引（research）

> 这里存放与「机器人说话像 AI」这一主题相关的调研、归因、人格草稿、补丁草案与验收方案。
> 归档日期 2026-11-28；内容整目录搬运自工作区的 `research/qqbot-ai-tone`，本 README 是唯一入口。
> **隐私优先**：本目录只保留统计报告与可复现脚本，**不保留原始语料、逐条明细、会话 id**（原因见第 3 节）。

---

## 1. 目录内容

| 路径 | 内容 | 拿来做什么 |
|---|---|---|
| [qqbot-ai-tone/README.md](qqbot-ai-tone/README.md) | 调研总览与三条结论 | 先读它，再按需进子目录 |
| [qqbot-ai-tone/落地手册.md](qqbot-ai-tone/落地手册.md) | 从改人格到装补丁的执行顺序、每一步的验证方法 | 真正要动手时按这份走 |
| `qqbot-ai-tone/corpus/analyze.mjs` | 语料统计脚本（只用 Node 内置模块，Node 18+ 可跑） | 换参数重跑，产出数字与抽样 |
| `qqbot-ai-tone/corpus/report.md` | 911 条语料的统计报告（六项指标、分组对比、统计标准） | 引用数字时的出处 |
| `qqbot-ai-tone/attr/attr.md` | 归因：四个方面（长句排版、复读、六个高频词、两个机器人互抄）与人格里的三处口子 | 决定先改哪一处 |
| `qqbot-ai-tone/web/notes.md` | 网络调研笔记（15 个来源：拟人化由来、去 AI 腔调的公开做法、检测工具） | 找外部依据时查 |
| `qqbot-ai-tone/persona/` | 两份人格前缀草稿（`gpt-prefix.draft.md`、`whale-prefix.draft.md`）、改动说明 `changes.md`、落地清单、`apply-persona.mjs`（带备份的应用脚本）、`lint-persona.mjs`（自检） | 人格改写待落盘时的全部材料 |
| `qqbot-ai-tone/patch/` | 补丁草案 `draft.md` 与可套用的 `patch.diff`：引用目标快照、一回合单正文、注入标签清洗、流式清洗 | 两处修复的原始设计与改动内容 |
| `qqbot-ai-tone/verify/` | 验证方案 `plan.md`、改前实测 `baseline.md`、`compare.mjs`（对照两份统计）、`metric6.mjs`（六项指标单独计算） | 改完以后判断够不够格 |
| `qqbot-ai-tone/quote-image/` | 引用图问题诊断 `diagnosis.md`、三个修法 `fix-options.md`、`add-tool-fs.mjs`（给预设加文件工具）、`install-patch.ps1`（打 dist 补丁）、`option-b-inject-rules.patch` | 引用图看不到的完整材料 |
| `qqbot-ai-tone/outbound/` | 出站清洗脚本 `clean.mjs` 与其单测、效果实测 `effect.mjs`、调试脚本、说明 `README.md` | 排版类问题的发送前拦截 |

---

## 2. 结论摘要（详见各文件）

1. 机器人的问题集中在**排版、句长、复读**，不在词表。实测：平均每条 34.9 个汉字（真人 6.9）、引号包词 79 次、Markdown 加粗 39 次、分点 25 次，真人对这三项都是 0；含重复片段的条数占 87.8%（真人 37.3%）。依据 `corpus/report.md`、`verify/baseline.md`。
2. 禁词表如果直接写进人格，等于把词递给模型。拦截要放在**发送前**（出站清洗），人格里只保留行为约束。依据 `attr/attr.md`、`outbound/README.md`。
3. 还没做完的两件事：人格改写没有落盘（草稿在 `persona/`），出站清洗与 dist 补丁没有安装（脚本在 `outbound/`、`quote-image/`）。依据 `README.md`、`落地手册.md`。

改完怎么算可用：六项指标里至少四项达标，并且人工抽查 20 条确认没有变傻。六项指标与目标值见 `verify/plan.md`。

---

## 3. 隐私处置（为什么有些文件不在这里）

本仓库要公开发布，按 `docs/MAINTAINER-NOTES.md` §3 的红线，以下文件**不入库**：

| 未入库文件 | 原内容 | 不入库的原因 |
|---|---|---|
| `corpus/metrics.json` | 每条消息的逐条指标（约 1.1MB） | 含会话目录 id（32 位十六进制，由群与私聊的 openid 派生）与消息级明细 |
| `corpus/samples.md` | 抽样原文 | 含真实群聊原文与发言者 id |
| `verify/before/metrics.json`、`verify/before/samples.md` | 改前那一轮的同一份明细 | 同上 |
| `corpus/freeze.json` | 行数快照（11 个 msg-history 文件的路径与行数） | 键名里带群与私聊的 32 位会话 id，等同 openid 派生标识 |

因此本目录保留的是**统计报告 + 可复现脚本**：报告里的数字可以复核，原始明细要用本机数据重新生成，生成物留本机、不要提交。

另外做过三类文字处理，不影响结论：

- 带用户名的绝对路径统一替换为 `%USERPROFILE%\...` 或 `%LOCALAPPDATA%\...`。脚本里出现的这两个占位符**不能直接运行**，要替换成本机真实路径或改用环境变量（如 `process.env.USERPROFILE`）。
- 人格昵称统一替换为「该实例」「鲸鱼人格实例」这类中性说法。人格草稿里的设定文本本身保留，只去掉名字。
- `corpus/report.md` 里原有两个群的 32 位会话标识，已改为「群 A」「群 B」，条数与字数不变。

---

## 4. 复现方法

统计脚本只依赖 Node 内置模块。参数说明在 `corpus/analyze.mjs` 第 5-18 行，常用写法：

```bash
# 1) 指向本机的数据根父目录（其下每个含 .qqbot 的目录算一个实例）
node docs/research/qqbot-ai-tone/corpus/analyze.mjs \
  --root <本机实例目录的父目录> \
  --agents-md <DSH_HOME>/AGENTS.md \
  --out <本机临时输出目录> \
  --since 2026-11-20
```

输出三类文件：`metrics.json`（逐条统计）、`samples.md`（抽样原文）、`freeze.json`（行数快照，删掉即按新数据重算）。这三类都含明细，**生成后留在本机**，只把结论写回 `report.md` 或新文档。

改前与改后对比：`node verify/compare.mjs <改前 metrics.json> <改后 metrics.json>`，输出六项指标对照与是否达标；只想看六项指标时用 `verify/metric6.mjs`。

引用图相关的修法脚本用 `--write` 才落盘，默认只打印改动；`install-patch.ps1` 默认 `-DryRun`，两个脚本都会先备份目标文件。

---

## 5. 建议的执行顺序

1. 先落人格（`persona/apply-persona.mjs` 会先备份 `cordis.patch.yml`），跑两小时，用 `analyze.mjs` 重新统计一轮。
2. 指标不够再上出站清洗与补丁（`outbound/clean.mjs`、`patch/patch.diff`、`quote-image/`）。
3. 引用图可以单独先修：给缺文件工具的预设补 `dsh-tool-fs`，再按需改注入规则的匹配范围。

每一步的验收标准都在 `verify/plan.md`，不要凭感觉判断。
