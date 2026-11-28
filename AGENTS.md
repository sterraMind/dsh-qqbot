<!-- gitnexus:start -->
# GitNexus — Code Intelligence

This project is indexed by GitNexus as **dsh-qqbot** (11500 symbols, 33592 relationships, 637 execution flows).

> Index stale? Run `node .gitnexus/run.cjs analyze --index-only`. No `.gitnexus/run.cjs`? Bootstrap with `npx`, `bunx`, or `pnpm dlx`; e.g. `bunx gitnexus@latest analyze` (#1939).
> On query/context/impact/cypher object results, read staleness.status and branch/lastCommit. Re-analyze only for behind or diverged — current is clone HEAD, not main.

## Always Do

- **MUST run impact before editing.** Use `impact({target: "symbolName", direction: "upstream"})` or `node .gitnexus/run.cjs impact "symbolName" --direction upstream --repo .`; report callers/processes/risk. Never substitute grep for graph analysis.
- **MUST analyze changes before commit.** Run `detect_changes({scope: "all"})` or `node .gitnexus/run.cjs detect-changes --scope all --repo .`. `partial: true` or `truncated: true` is not a clean check — a zero means unseen, not unaffected; re-run it. For regression review, fetch target branch "main" from its remote; compute its merge base with the reviewed HEAD and pass that SHA to `detect_changes({scope: "compare", base_ref: "<merge-base SHA>"})` or `node .gitnexus/run.cjs detect-changes --scope compare --base-ref "<merge-base SHA>" --repo .`.
- MUST warn on HIGH/CRITICAL `risk` pre-edit; never use `riskSharedAxes` to waive a HIGH/CRITICAL `risk` warning. Compare File/symbol: MCP File omits axes; Graph-RAG expands File.
- **MUST treat `risk: UNKNOWN` as unresolved, not as low.** An empty caller set is not evidence the symbol is unused — it can also mean the callers are not resolvable by the index (plain-object property access, dynamic dispatch, cross-language calls). `impact` pairs `UNKNOWN` with a `riskNote` saying so. Confirm with a text search before treating the symbol as safe to change or delete; do not proceed on the strength of a zero.
- **MUST use `query({search_query: "concept"})` for concepts/flows, `context({name: "symbolName"})` for a named symbol, or `impact` for blast radius, on read-only callers, dependencies, imports, or execution flow.** Graph first; text search only for empty/`UNKNOWN`/literals.
- For security review, `explain({target: "fileOrSymbol"})` lists taint findings (source→sink flows; needs `analyze --pdg`).

## Never Do

- NEVER edit a function, class, or method before MCP/CLI impact analysis.
- NEVER ignore HIGH or CRITICAL risk warnings from impact analysis, and never read `UNKNOWN` as an all-clear — it means the walk could not answer, which is the one verdict that requires confirming by other means.
- NEVER rename symbols with find-and-replace — use `rename` with `dry_run: true`, review semantic spans and coverage, then apply with `dry_run: false` and its `plan_token`.
- NEVER commit before MCP/CLI graph change analysis.

## Resources

| Resource | Use for |
| --- | --- |
| `gitnexus://repo/dsh-qqbot/context` | Codebase overview, check index freshness |
| `gitnexus://repo/dsh-qqbot/clusters` | All functional areas |
| `gitnexus://repo/dsh-qqbot/processes` | All execution flows |
| `gitnexus://repo/dsh-qqbot/process/{name}` | Step-by-step execution trace |

## CLI

| Task | Read this skill file |
| --- | --- |
| Understand architecture / "How does X work?" | `.claude/skills/gitnexus-exploring/SKILL.md` |
| Blast radius / "What breaks if I change X?" | `.claude/skills/gitnexus-impact-analysis/SKILL.md` |
| Trace bugs / "Why is X failing?" | `.claude/skills/gitnexus-debugging/SKILL.md` |
| Rename / extract / split / refactor | `.claude/skills/gitnexus-refactoring/SKILL.md` |
| Tools, resources, schema reference | `.claude/skills/gitnexus-guide/SKILL.md` |
| Index, status, clean, wiki CLI commands | `.claude/skills/gitnexus-cli/SKILL.md` |

<!-- gitnexus:end -->

---

# 项目文档（AGENTS.md）

> 这份文档讲清楚「这个项目是什么、由哪些部分组成、一条消息怎么走、配置与数据放在哪」。
> 维护细节（已遇到的问题、纪律、发布流程）在 [MAINTAINER-NOTES.md](docs/MAINTAINER-NOTES.md)，本文只归纳不复制。
> 行号按 2026-11-28 核对；源码若已改动，按函数名与键名定位。

---

## 1. 定位

`@zaofan/dsh-qqbot` 是 deepseek-harness（dsh）的一个 **QQ 机器人通道插件**。它把 QQ 私聊与群聊当成 dsh agent 的前端协议来接：消息进来变成 agent 的一轮输入，agent 的输出再被整理成 QQ 消息发出去。

与上游的关系：官方原版是 `tencent-connect/dsh-qqbot`，增强版是 `zaofan-make/dsh-qqbot`，本仓库是后者的 fork。README 第 5-7 行说明了这一点。增强的部分（表情包、富媒体、定时、条件注入、多实例、好感度、审批、设置面板）都在 fork 这一侧，装上游会把它们冲掉。

功能按「谁在用」分成六组（详细对照表见 MAINTAINER-NOTES §4，240-259 行）：

| 组 | 能力 | 主要落点 |
|---|---|---|
| 通道与身份 | 扫码绑定、多实例并行（每个实例独立 appId、人格、图库、定时、闸门）、会话归档后自动回家 | `src/gateway/bootstrap.ts`、`src/features/qun-login.ts`、`settingsNs` |
| 消息与出站 | 出站方式六选一（adaptive / detail / active / passive / silent / nothink）、一回合单正文、引用目标、私聊流式、富媒体与撤回、Markdown 与长文拆条 | `src/transport/outbound.ts`、`outbound-buffer.ts`、`chunker.ts`、`rich-media.ts` |
| 内容资产 | 表情包图库（自动收藏、打标、挑图、限额）、图片全量下载与本地路径、历史图片不重发 | `src/features/sticker-*.ts`、`src/middleware/sticker-capture.ts`、`image-path-cache.ts`、`image-offload.ts` |
| 自动化 | 定时唤醒（到点自己开口）、价值评分闸门（本地小模型判断值不值得回）、无上下文模式、思考记录 | `src/features/scheduler.ts`、`value-score.ts`、`local-embed.ts`、`contextless-store.ts`、`thinking-log.ts` |
| 群管理 | 入群审批、禁言、两条踢人通道（官方接口 / 老网页版带 QQ 号）、群发与分组 | `src/api/group-admin.ts`、`src/features/qun-admin.ts`、`broadcast.ts`、`group-join-request.ts` |
| 交互与扩展 | Web 设置面板 + 悬浮球 dock（聊天回放、审批、出站、群管理）、四类用户扩展（斜杠命令 / 扩展工具 / botplay 卡片 / 出站扩展）、QQ 远程提问与远程审批 | `client/qqbot-settings.js`、`settings-host.js`、`src/features/ext-*.ts`、`src/commands/` |

---

## 2. 架构：一个包，三个半边

### 2.1 host 半边（跑在 dsh 进程里）

| 部分 | 位置 | 说明 |
|---|---|---|
| 插件主体 | `src/` 编译到 `dist/` | TypeScript，入口 `src/index.ts`；`name = 'im-qqbot'`（39 行）、`inject = ['agents','systemPrompt']`（42 行）、`apply()`（57 行） |
| 包入口守卫 | `entry.js` | 不参与编译，随包发布；启动时检查四件家当（`dist/index.js`、`client/qqbot-settings.js`、`settings-host.js`、`cordis.patch.yml`），缺哪件就把原因和修法打到控制台 |
| 设置桥 | `settings-host.js`（7109 行） | 挂在宿主进程里的 HTTP 后端，路由前缀 `/api/qqbot-settings/*`；主插件在 `apply()` 里用 `new URL('../settings-host.js', import.meta.url)` 动态 import 再 `ctx.plugin()` 挂上（`src/index.ts:525`），宿主没有 settings/webServer 服务时 fail-soft 跳过 |
| 通道声明 | `cordis.patch.yml`（仓库根 1324 字节） | 只 insert 自己一行（`id: im-qqbot`、`name: '@zaofan/dsh-qqbot'`），自指，不引用其它可选插件 |

### 2.2 client 半边（跑在浏览器里）

| 部分 | 位置 | 说明 |
|---|---|---|
| 设置页与 dock | `client/qqbot-settings.js`（8973 行） | 手写的 `__ModuleLoader__` bundle，通过 `exports['./client']` 暴露；`dsh.client = { platform: 'web', inject: ['@deepseek-ai/dsh-client-ui-settings','@deepseek-ai/dsh-client-ui-slots'], immediately: true }`（package.json 79-95 行） |
| 字段表 | 同文件里的 `FGROUPS` | 一个字段只写一处，同时驱动渲染、默认值与提交；保存只提交 diff（§4.5.2、§4.5.3） |

### 2.3 三者的关系

```
package.json                      dsh 读到的元数据
  ├─ dsh.bundle.patch  -------->  cordis.patch.yml        （决定「有这个实例」）
  ├─ dsh.client(platform:web) ->  client/qqbot-settings.js（决定「有设置页」）
  └─ main/exports      -------->  entry.js -> dist/index.js（决定「插件跑起来」）
                                     └─ apply() 里挂 settings-host.js（决定「设置页背后有后端」）
```

- `dsh.bundle` 与 `dsh.profile` 是两种装配层级：bundle 是「这个包自带的 patch」，profile 是「这台机器上装了什么」。同一个包可以装进多个 profile，每个 profile 有自己的 `cordis.patch.yml` 与 `node_modules`。
- 实例隔离靠 **`settingsNs`**（= 实例 id，默认 `im-qqbot`）。它决定配置命名空间、数据根、定时任务、闸门阈值、待答提问各自归属于哪个实例（§26）。
- 运行配置的**真源是插件自有存储** `{DSH_HOME}/qqbot-settings/<profile>/<ns>.json`（§8.2），patch 只声明实例存在。这一点直接决定了很多「改了没效果」的排查方向。

---

## 3. 一条消息的链路

```
QQ 服务端
  |  WebSocket（@tencent-connect/qqbot-connector 1.2.0）
  v
transport/inbound.ts  handleInbound()       拉消息、附件预检、引用块、消息缓冲
  |  闸门：价值评分（群消息未 @、不带图、分值低于阈值就不唤醒，消息仍进历史）
  v
transport/inject-rules.ts  applyInjectRules()   按条件追加 [系统提示]，预算 1500 字符
  v
session/session-manager.ts                  会话、历史、注入、工作目录
  v
dsh agent（宿主）                            读 prompt、调工具、产出正文与工具调用
  v
transport/outbound.ts                       事件分发：正文 / 流式块 / 工具调用 / 回合结束
  ├─ streaming-writer.ts（仅私聊，边生成边发）
  ├─ outbound-buffer.ts + chunker.ts（拆条、拼表情占位符）
  └─ strip-artifacts.ts  stripOutboundArtifacts()  清时间头、表情占位、注入与推理标签
  v
QQ 开放平台（text / markdown / card / 媒体）
```

出站方式（`outboundMode`）的差别只在「怎么发」：

| 取值 | 行为 |
|---|---|
| `adaptive`（默认） | 同一入站消息的前 5 条带 msg_id 走被动回复，超出或超时转主动发送 |
| `detail` | 与 adaptive 相同的发送行为，另外把工具调用与工具结果也推到群里 |
| `active` | 一律主动发送 |
| `passive` | 一律带 msg_id 被动回复 |
| `silent` | 不发正文，只落记录 |
| `nothink` | 不唤醒（`src/transport/inbound.ts` 里直接返回） |

实现位置：目标决策 `resolveTarget()` 与 `effectiveReplyTarget()`（`src/transport/outbound.ts:306`、`337`），被动与主动的时间窗口常量 `ADAPTIVE_MAX_PASSIVE`、`ADAPTIVE_RECENT_MS`（同文件 114、116 行一带）。

### 3.1 六套扩展点，各自在哪

| 扩展点 | 谁写的 | 放在哪 | 触发方式 |
|---|---|---|---|
| 斜杠命令 | 用户或本插件 | 内置在 `src/commands/`（14 个文件，`commands/index.ts` 汇总）；用户侧在 `{cwd}/.qqbot-extensions/commands/` | 命令中间件解析（`src/gateway/middleware-setup.ts`，能力包注入在该文件 233 行一带） |
| 扩展工具 | 用户 | `{dataRoot}/.qqbot-extensions/tools/` | agent 主动调用；注册名是「名字双下划线 tag」，工具名只允许 `^[a-zA-Z0-9_-]+$`（§4.6.2） |
| botplay 卡片 | 用户 | `{dataRoot}/.qqbot-extensions/botplay/` | 机器人主动发卡片，用户点按钮回传（契约见 [botplay-contract.md](botplay-contract.md)） |
| 出站扩展 | 用户 | `{dataRoot}/.qqbot-extensions/outbound/` | 每条出站消息过一遍钩子；3 秒硬超时（§11.34、§12.7） |
| 定时任务 | 用户或插件 | 状态落 `{dataRoot}/.qqbot/timers.json` | 到点伪造「主人发来」消息喂 `handleInbound`，走 `injectToPeer` 这条专用通道（§11.37） |
| 远程审批 | 插件内置 | `src/features/qq-approval.ts` | 订阅宿主 `approval/request`，把一次性码发到发起者的 QQ 会话，`/approve` 或 `/deny` 结算 |

共同点：四类用户扩展都拿到同一套能力包（`src/features/ext-capabilities.ts` 的 `makeExtCaps()`），包括发送、官方 API、持久化、上下文、身份、遥控器与自重启。契约在 [extension-contract.md](extension-contract.md)（1089 行），宿主侧服务清单在 [host-services.md](host-services.md)。

---

## 4. 配置总览

配置分两层：**schema 里的默认值**（`src/config.ts`，接口 879-1136 行、schema 1138-1285 行）与**实际值**（插件自有存储 JSON，一实例一份）。下面只列会经常动到的键，全部键请直接看 `src/config.ts`。

### 4.1 接入与身份

| 键 | 默认 | 作用 |
|---|---|---|
| `appId` / `appSecret` | 无（必填） | QQ 开放平台凭据；改它们会重挂插件（重建连接） |
| `settingsNs` | `im-qqbot` | 实例命名空间，决定配置与数据的归属 |
| `preset` | 无 | agent preset id（`src/config.ts:1143`） |
| `provider` / `model` | 空 | 模型路由；留空走宿主默认（见 PROJECT-MEMORY 第 2 组） |
| `cwd` | 宿主注入 | 实例工作目录；`dataRoot` 默认落在 `{cwd}/dshqqbot` |
| `dataRoot` | `{cwd}/dshqqbot` | 数据根，图片、历史、任务、扩展都在它下面 |
| `access.c2cMode` / `access.groupMode` | `open` | 私聊与群聊的准入策略 |
| `disabled` | `false` | 停用这个实例（保留配置） |

### 4.2 消息与出站

| 键 | 默认 | 位置 |
|---|---|---|
| `outboundMode` | `adaptive` | `src/config.ts:1257` |
| `textChunkLimit` | `4500` | `src/config.ts:1151` |
| `streaming` | `true`（群聊始终不走流式） | `src/config.ts:1153` |
| `turnSingleBody` | `true`：一回合只发一条正文 | `src/config.ts:1206` |
| `stripInjectedTags` | `true`：出站洗掉注入与推理标签 | `src/config.ts:1207` |
| `showToolResults` | `false` | schema 里与 `outboundMode` 同组 |
| `messageReference` | `true` | 是否携带引用信息 |
| `imageHint` | `true`：图片消息自动补一条看图提示 | `src/config.ts:1203` |
| `imageOffload` | `true`：历史图片不重发 | `src/config.ts:1217` |

### 4.3 注入规则

| 键 | 默认 | 说明 |
|---|---|---|
| `injectRules[]` | 空数组（`src/config.ts:1202`） | 每条规则含 `id`、`enabled`、`conditions`（`hasImage` / `hasLink` / `contentRegex` / `contentKeywords` / `matchScope`）、`prompt`；总预算 1500 字符 |
| 内置兜底 | 自动 | 没有任何启用的图片规则时补 `LEGACY_IMAGE_RULE`（`src/transport/inject-rules.ts:25`）；`imageHint=false` 时关掉 |

### 4.4 会话与上下文

| 键 | 默认 | 位置 |
|---|---|---|
| `requireMention` | `true`：群聊需要 @ 才触发 | `src/config.ts:1148` |
| `historyLimit` | `10` | `src/config.ts:1158` |
| `sessionIdleTimeout` | `30 分钟` | `src/config.ts:1154` |
| `maxQueue` | `20` | schema 同组 |
| `processingTimeoutMs` | `120000` | schema 同组 |
| `contextlessMode` / `contextlessWindow` | `false` / `5` | 无上下文模式 |
| `warmSessionsOnStart` / `warmMaxSessions` | `true` / `12` | `src/config.ts:1260` |

### 4.5 错误提示

| 键 | 默认 | 说明 |
|---|---|---|
| `turnErrorMode` | `notify`（本机两个实例都设成 `friendly`） | `notify` 原样报错；`friendly` 换成人话；`silent` 不发；`regex` 按匹配式拦截（`src/config.ts:830`，匹配式在同组 `turnErrorSilentPattern`） |
| `toolErrorMode` | `notify`（本机 `friendly`） | 同上，作用于工具结果（`src/config.ts:835`） |
| `turnErrorModeByScope` / `toolErrorModeByScope` | 空 | 按 `group` / `c2c` 分别覆盖 |

### 4.6 多实例与诊断

| 键 | 默认 | 说明 |
|---|---|---|
| `enableApprovals` | `false` | QQ 远程审批（`src/config.ts:1253`） |
| `approvalTimeoutMs` | `120000` | 审批超时 |
| `questionsMode` | `async` | 提问卡片是否卡住回合（`src/config.ts:1256`） |
| `debug` | `false` | 插件调试日志；另有环境变量 `DSH_QQBOT_DEBUG=1` 打开诊断输出 |
| `diagLog` | `false` | 诊断日志落文件 |
| `visibility.*` | 多数 `true` | 工具与界面可见性的细粒度开关（§35） |

两个必须知道的 schema 事实：

1. **顶层 Config 故意不标 `volatile`**（`src/config.ts:1287-1292` 是 2026-09-24 事故的回退记录）。标了会形成「插件写配置 → 宿主当热更新提交 → 又触发插件」的自反馈闭环。
2. **未在 schema 声明的字段会被直接丢掉**（`src/config.ts:557-559` 的注释写明了后果：面板勾了保存、重载又跳回默认）。新增配置项必须三处同步：接口、schema、设置页 `FGROUPS`。

---

## 5. 数据目录与文件

数据根 `dataRoot` 默认是 `{cwd}/dshqqbot`（`src/gateway/data-root.ts:28`）。根下的固定子项见 `data-root.ts:19`：`表情包`、`.qqbot`、`.qqbot-extensions`、`schedule-state.json`、`botplay-events.json`。

### 5.1 `{dataRoot}/.qqbot/` 里的文件

| 文件 / 目录 | 谁写 | 作用 |
|---|---|---|
| `msg-history/`、`msg-index/` | `src/features/msg-history.ts`、`msg-index.ts` | 群聊与私聊的历史缓冲，按会话分片 |
| `msg-content.jsonl` | `src/transport/msg-content-cache.ts` | 消息正文缓存，供引用还原与上下文补全 |
| `model-prefs.json` | `src/model/prefs-store.ts` | 会话级模型偏好（键形如 `sessionKey@sessionId`） |
| `thinking-log.jsonl` | `src/features/thinking-log.ts` | 思考（内心）记录，好感度判定会读它 |
| `value-scores.jsonl`、`value-samples.jsonl` | `src/features/value-score.ts`、`channel-tools.ts` | 价值评分记录与样例库（样例是带 m 与 y 两个字段的 JSON 行） |
| `referenced/` | `src/transport/quote-images.ts` | 引用消息里的图片缓存，保留 7 天，一次最多 3 张 |
| `quote-cache.json` | `src/features/quote-cache.ts` | 引用原文缓存，每会话最多 10 条 |
| `groups.json`、`target-groups.json` | `src/api/group-admin.ts`、`channel-tools.ts` | 群清单与群发分组 |
| `broadcast-tasks.json` | `src/features/broadcast.ts` | 群发任务状态机 |
| `attitude.json`、`affinity.json`、`four-source.jsonl` | `src/features/attitude.ts` 等 | 好感度与熟识度，四源分开记 |
| `bot-self.json` | `src/features/bot-avatar.ts` | 机器人自身身份缓存（头像、昵称） |
| `timers.json`、`contextless.json` | `src/gateway/bootstrap.ts` | 定时任务与无上下文状态 |
| `botplay-events.json`、`card-callbacks.json` | `bootstrap.ts`、`src/features/card-callback.ts` | 卡片事件与按钮回调记录 |
| `ext-tools-index.json`、`ext-meta-tool.json` | `src/channel-tools.ts` | 扩展工具清单缓存与元工具状态 |
| `debounce-dbg.log` | `src/gateway/debounce.ts` | 诊断日志，默认关；开过一次涨到 3.8MB，按 §22 清理 |
| `people/<openid>.md` | 小传子系统 | 每个群友一份纯文本小传，人和机器都能读写（README 第 16-21 行） |

### 5.2 其它

- `{dataRoot}/表情包/`：图库本体（`index.json`、`lib/`、`group-members.jsonl`、`image-url-ledger.jsonl`）。
- `{dataRoot}/.qqbot-extensions/`：用户扩展（`commands/`、`tools/`、`botplay/`、`outbound/`）。
- `{DSH_HOME}/qqbot-settings/<profile>/<ns>.json`：**实例运行配置的真源**，同目录常有 `.bak-*` 备份。

---

## 6. 构建与发布

### 6.1 构建

| 动作 | 命令 | 产物 |
|---|---|---|
| 编译 | `pnpm build`（= `tsc`） | `dist/` |
| 单包自检 | `node scripts/check-package.mjs` | 检查四件家当与 `files` 白名单 |
| 自测 | `pnpm test`（= `vitest run`） | 52 个 `*.test.ts` |
| 打包 | `pnpm pack --pack-destination <无空格目录>` | `.tgz`（已 gitignore） |

`tsconfig` 输出到 `dist/`，`entry.js` 与 `client/` 不经编译。宿主沙盒里 `npx` 与 `npm run` 可能被拦，可以直接跑 `node node_modules/typescript/lib/tsc.js -p tsconfig.json`（§2）。

### 6.2 dist 入库这件事

- 仓库**当前把 `dist/` 一起提交**（`git ls-files dist` 有 602 个文件；`bee168b` 的提交信息就是「提交 1.13.34 的 dist 构建产物，与 src 保持一致」）。
- 历史说明里两种说法并存：MAINTAINER-NOTES §3（236 行）写「仓库 gitignore 排除 dist/，clone 后必须 build」，`entry.js` 的注释也这么写，而 `.gitignore` 里并没有 dist 规则。**以仓库实况为准**，并注意这条规则变更后老文档没有同步。
- 直接后果：`dist` 可能与 `src` 不同步。做题顺序永远是「先让 `src` 正确，再 build，再提交」；反过来会让 build 把线上行为覆盖回旧版本。

### 6.3 发布

1. `pnpm build` + `node scripts/check-package.mjs`。
2. `pnpm pack --pack-destination <无空格目录>`。
3. **先停宿主**，再 `dsh plugin --profile desktop add <tgz>`；只更新版本时用 `update --latest`。宿主运行中跑 update 会卡死（§6）。
4. GitHub：`git push` 需要代理（本机 `127.0.0.1:29290`），GitHub Release 默认**只写说明、不带资产**（§10.2）。
5. npm：本机 npm 12 加账号开了 2FA，走暂存流 `npm stage publish` → `npm stage list` → `npm stage approve <id> --otp=<码>`；连发多个版本时按版本先后依次批准，`latest` 标签才落在最新那个上（§2、§10.3）。

### 6.4 依赖与锁文件的坑

- **必须用 pnpm**。用 npm install 装 pnpm 仓库会 ERESOLVE（§1 七坑表第 5 条）。
- `deploy.ps1` 用 robocopy 搬文件，不动 `pnpm-lock.yaml`；部署后 pnpm 视角仍是旧版本，必须补一次 `dsh plugin --profile desktop update --latest`（§6）。
- 宿主服务绝不能写进 `dependencies`（§11.5）；`peerDependencies` 是宿主判断兼容性的依据，给依赖写死版本上界的写法会让插件在宿主升级后被跳过（§6、§7）。

---

## 7. 测试与验证

| 手段 | 覆盖什么 | 怎么跑 |
|---|---|---|
| 单元测试 | 52 个文件，集中在 `src/transport/`（出站缓冲、拆条、清洗、引用、标签）、`src/features/`（评分、扩展、好感度、小传）、`src/gateway/`（debounce）、`src/session/`、`settings-host` 路由与去重 | `pnpm test`，或 `node node_modules/vitest/vitest.mjs run <文件>` |
| 单包自检 | 四件家当、`files` 白名单、`dsh.client(web)`、`exports['./client']` | `node scripts/check-package.mjs` |
| 语法自检 | 改过的 JS 产物与手写文件 | `node --check <文件>` |
| 隐私扫描 | 人格昵称、QQ 号、群号、私密路径、`.rar/.bak/.log`、凭据 | `node` 递归 grep（排除 `node_modules`、`dist`），零残留才可发布（§3） |
| 真机验证 | 群聊 @ 一句、私聊直发、看图、引用、定时、按钮 | 停宿主，装 tarball，起宿主，在 QQ 里操作 |

其它一次性脚本在 `scripts/`：`check-ui-settings-install.mjs`（设置页安装自检）、`dedupe-patch.ps1`（清理 profile patch 里的重复项）、`fix-preset-cwd.mjs`、`migrate-presets-017.ps1`、`thinking-export.mjs`、`intimacy-report.mjs`、`verify-tendency.mjs`、`download-model.mjs`（下载本地小模型）。

---

## 8. 文档地图

| 文档 | 面向谁 | 内容 |
|---|---|---|
| [README.md](../README.md) / [README_EN.md](../README_EN.md) | 用户 | 功能展示、安装、用法 |
| [USER-GUIDE.md](docs/USER-GUIDE.md) | 用户 | 配置项、内置命令、扩展写法、群管理、智能回复、架构（1626 行） |
| [MAINTAINER-NOTES.md](docs/MAINTAINER-NOTES.md) | 维护者 | 唯一维护主文档：目录地图、11 条新铁律、部署与发布纪律、数十个专题（5013 行） |
| [HANDOVER.md](docs/HANDOVER.md) | 接手者 | 半小时上手、链路地图、最要命的坑、待办 |
| [PROJECT-MEMORY.md](MEMORY.md) | 未来的 agent | 事实加依据，条目化，便于 grep |
| [extension-contract.md](extension-contract.md) / [botplay-contract.md](botplay-contract.md) / [host-services.md](host-services.md) / [dsh-injection-guide.md](dsh-injection-guide.md) | 扩展作者 | 四类扩展的契约与宿主服务清单 |
| [research/README.md](research/README.md) | 调研者 | AI 腔调调研、人格草稿、补丁草案、验收指标的归档索引 |
| [upstream-studies/](upstream-studies/) | 调研者 | 上游与同类项目的对照笔记 |
| [CHANGELOG.md](../CHANGELOG.md) | 所有人 | 版本纪要（4374 行） |
