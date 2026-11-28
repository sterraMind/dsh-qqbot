# 接手文档（HANDOVER）

> 读者：下一个接手这个 fork 的 agent 或人。目标：半小时内把本地跑起来，并知道哪里最容易坏。
> 细节不在这里重抄：**唯一的维护主文档是 [MAINTAINER-NOTES.md](MAINTAINER-NOTES.md)（5013 行）**，本文只给入口与索引，引用时写章节号。
> 本文行号与路径按 2026-11-28 核对；源码若已改动，按函数名或键名定位。

---

## 1. 一句话现状

- 这是 **`@zaofan/dsh-qqbot` 的增强 fork**：把 QQ 消息平台当成 dsh agent 的前端协议驱动，并在上游之上加了表情包图库、富媒体收发、定时唤醒、条件注入、多实例人格、好感度/熟识度、QQ 远程审批、可视化设置面板等能力。
- 血缘：`tencent-connect/dsh-qqbot`（官方原版） → `zaofan-make/dsh-qqbot`（增强版，README 第 7 行写明） → 本仓库 `sterraMind/dsh-qqbot`。升级或重装上游会把这一侧的改动冲掉。
- 当前版本 **1.13.34**（[package.json](../package.json) 第 2-3 行），主分支 `main`，最新标签 `v1.13.34`。
- 已装位置：`{DSH_HOME}\profiles\desktop\node_modules\@zaofan\dsh-qqbot`（version 也是 1.13.34）。
- 本机是为了写文档与提交两处修复而做的**独立 clone**：`%USERPROFILE%\Projects\dsh-qqbot-fork`，它与生产 profile 里的那份代码互不影响。

---

## 2. 环境事实（照着填，不要靠猜）

| 项 | 值 |
|---|---|
| `DSH_HOME` | `%LOCALAPPDATA%\scoop\persist\deepsek-harness-pre`（Scoop 的 persist 目录） |
| dsh 版本 | 0.2.3-alpha.2（Scoop 安装的 `deepsek-harness-pre`） |
| profiles | 只有 `desktop` 与 `web` 两个；QQ 机器人实例只装在 **desktop** |
| 插件目录 | `{DSH_HOME}\profiles\desktop\node_modules\@zaofan\dsh-qqbot` |
| 实例 1（GPT 人格实例） | 行 id `im-qqbot-2`，appId 尾号 4889，settingsNs `im-qqbot-2`，preset `gpt` |
| 实例 2（鲸鱼人格实例） | 行 id `im-qqbot-3`，appId 尾号 3594，settingsNs `im-qqbot-3`，preset `whale` |
| 实例 1 工作目录 / 数据根 | `%USERPROFILE%\Documents\dsh-qqbot\gpt` / 其下 `dshqqbot` |
| 实例 2 工作目录 / 数据根 | `%USERPROFILE%\Documents\dsh-qqbot\whale` / 其下 `dshqqbot` |
| 两份实例运行配置（真源） | `{DSH_HOME}\qqbot-settings\desktop\im-qqbot-2.json`、`im-qqbot-3.json` |
| 两实例的模型 | `provider: magpie-anthropic`、`model: group/local` |
| 两实例的错误提示策略 | `turnErrorMode: friendly`、`toolErrorMode: friendly` |
| profile 声明文件 | `{DSH_HOME}\profiles\desktop\cordis.patch.yml`（实测 3751 行，实例块在 3728-3751 行） |

三个必须记住的环境结论：

1. **`cordis.patch.yml` 里的 `cwd` 不是运行值。** 该文件里实例 1 写的是 `...\dsh-qqbot`、实例 2 写的是另一个旧目录；真正生效的是上表两个 JSON 里的 `cwd`。判运行值只看 JSON，或直接看哪个 `dshqqbot` 目录在写（活跃的两份最后写入时间是 2026-11-28 23:50 量级）。
2. **`{DSH_HOME}\settings.yaml` 当前没有 `agent-default-model` 键**（该文件 2129 行，顶层只有 `llm-pi-ai`），所以模型链里「settings.yaml 这层」取不到值；再叠加 `settings-reader.ts` 拼路径的老写法，这一层实际是空的。见 [PROJECT-MEMORY.md](../MEMORY.md) 第 2 组。
3. **用户家目录下的旧路径 `~/.dsh`（即 `%USERPROFILE%\.dsh`）已经不存在**。凡文档或代码里写 `~/.dsh` 的地方都要先确认是不是死路径。

---

## 3. 五分钟上手

```powershell
cd %USERPROFILE%\Projects\dsh-qqbot-fork
git status                  # 确认当前分支与未提交改动；生产代码不在这个目录
pnpm install                # 必须 pnpm；npm install 会 ERESOLVE（§1 七坑表第 5 条）
pnpm build                  # = tsc，产物写 dist/
pnpm test                   # = vitest run，52 个 *.test.ts
node scripts/check-package.mjs   # 单包四项家当自检：dist/client/patch/settings-host
```

本地怎么验证（按改动类型选）：

| 改了什么 | 怎么验 | 代价 |
|---|---|---|
| `src/**` | build → `node --check` 逐个产物 → 起一个测试 profile 装 tarball → QQ 里 @ 一句 | 要重启宿主 |
| `client/qqbot-settings.js` | 浏览器 `Ctrl+Shift+R` 强刷；改完先 `node --check client/qqbot-settings.js` | 不重启 |
| `settings-host.js` | 必须重启宿主（桥在后端进程里） | 重启 |
| 人格 / preset | 改 `profiles\desktop\cordis.patch.yml` 的 preset 块 → 重启 → 群里发一句看语气 | 重启 |

改完怎么发布（细节直接看主文档，这里只给入口）：

- 命令清单与 tarball 打包：[MAINTAINER-NOTES §2](MAINTAINER-NOTES.md)（139-176 行）。
- 变更纪律（commit 可以细，部署要攒）：[§5](MAINTAINER-NOTES.md)（430 行）。
- 部署纪律（少部署、inject 声明、`deploy.ps1` 与 `pnpm-lock` 的关系、`dsh plugin update` 必须在宿主停掉后跑）：[§6](MAINTAINER-NOTES.md)（439-529 行）。
- 发布流程（git 代理、GitHub Release 只写说明、npm 暂存流与 OTP、改 dist 后做数据清理会被运行中进程盖回去）：[§10](MAINTAINER-NOTES.md)（678-735 行）。
- 宿主版本兼容声明怎么写：[§7](MAINTAINER-NOTES.md)（530 行）：只写实测精确版本，用 `||` 并列，不要写 `>=` / `^` / `~`。

发布到本机的完整动作（Windows）：

```powershell
pnpm build; node scripts/check-package.mjs
pnpm pack --pack-destination <无空格目录>
# 先停宿主，再装（宿主运行中跑 plugin update 会卡死，pnpm.log 会停在 0 字节）
dsh plugin --profile desktop add <tgz>
# 如果只更新已有版本：先停宿主，再 dsh plugin --profile desktop update --latest
```

推送远程需要代理（本机实测 `127.0.0.1:29290`）：`git -c http.proxy=http://127.0.0.1:29290 push origin main`。凭据文件在仓库之外，见 §2「GitHub 凭据」小节（180 行起）。

---

## 4. 关键链路地图

一条 QQ 消息从进来到发出去，按顺序经过下面这些位置。改任何一段之前先确认自己改的是哪一段。

| 环节 | 位置 | 要点 |
|---|---|---|
| 入站 | `src/transport/inbound.ts` 的 `handleInbound()`（171 行） | 拉消息、附件预检、引用块解析、组装 agent body；回合起点在这里写 `replyTargetSnapshot`（1129 行） |
| 闸门 / 价值评分 | 同一文件入站流程内；评分在 `src/features/value-score.ts`，本地小模型在 `local-embed.ts` | 低于 `minScore`、未被 @、不带图的群消息不唤醒 agent（记 `value-scores.jsonl`） |
| 注入规则 | `src/transport/inject-rules.ts` 的 `applyInjectRules()`（91 行） | 按条件往 body 追加 `[系统提示]`；预算 `BUDGET_CHARS=1500`（16 行）；没有任何启用的图片规则时自动补内置规则 `LEGACY_IMAGE_RULE`（25 行） |
| agent | 宿主 dsh agent，本插件只做上下文注入与会话管理 | 会话文件、历史、注入都经 `src/session/session-manager.ts` |
| 出站分发 | `src/transport/outbound.ts` | 事件表在 594-613 行；`assistant/message` → `onMessage()`（679 行）、`assistant/chunk` → `onChunk()`（646 行）、`tool/call` → `onToolCall()`、`turn/end` → `onTurnEnd()` |
| 发送目标决策 | 同文件 `resolveTarget()`（306 行附近）与 `effectiveReplyTarget()`（337 行） | `passive` 一律带 msg_id；`adaptive` 前 5 条带 msg_id、且要求最近 5 分钟内有入站；回合起点快照优先 |
| 流式 | `src/transport/streaming-writer.ts` | 仅私聊（`scope==='c2c'`）且带 msgId 时启用，群聊不走流式 |
| 清洗 | `src/transport/strip-artifacts.ts` 的 `stripOutboundArtifacts()`（87 行）、`stripInjectedTags()`（57 行） | 时间头、表情占位、注入/推理标签、`[rf:短号]` |
| 发送 | `outbound-buffer.ts` / `chunker.ts` / `rich-media.ts` | 拆条、表情包占位符、`[MEDIA:...]` 富媒体 |
| 配置 | `src/config.ts` | 接口 879-1136 行、schema 1138-1285 行；**故意不给顶层标 volatile**（1287-1292 行有事故记录） |
| 多实例隔离 | `settingsNs`（= 实例 id） | 每个实例独立的 cwd、图库、定时、闸门、待答提问；模块级可变状态一律按实例分桶（§26） |

---

## 5. 一定会遇到的坑（按“救命的程度”排）

| # | 症状 | 原因 | 怎么办 |
|---|---|---|---|
| 1 | 改了配置，重启后又变回旧值；或改 `cordis.patch.yml` 里的 cwd 完全没效果 | 运行配置的真源是 `{DSH_HOME}\qqbot-settings\desktop\<ns>.json`，不是 patch（§8.2） | 改 JSON 或走设置面板；patch 只负责“有这个实例” |
| 2 | 直接改 `node_modules\@zaofan\dsh-qqbot\dist` 后好了，下次升级全丢 | dist 是构建产物，改它等于改生产环境，升级即覆盖 | 一律改 `src/` → build → tarball 安装；紧急打过补丁的，升级后必须重打（patch 目录里有 `install-patch.ps1 -DryRun`） |
| 3 | `dsh plugin update` 卡住不动，`pnpm.log` 是 0 字节 | 宿主还在运行，pnpm 被文件占用 | 先停宿主再 update（§6） |
| 4 | 部署完发现版本号变了但行为没变 | `deploy.ps1` 用 robocopy 搬文件，不动 `pnpm-lock.yaml`；pnpm 视角还是旧版本 | 补一次 `dsh plugin --profile desktop update --latest`（§6「deploy.ps1 与 pnpm-lock 的关系」） |
| 5 | 设置页保存成功，但插件行为没变，要重启才生效 | 新设置项没有同时进 `installLiveSettings` 的两处（`entry` 注册值 + `sync()` 应用） | 按 §1 新铁律第 2 条检查两处都改了 |
| 6 | 设置页保存后刷新又跳回默认；图片只剩 `[图片]` | 面板读到的是 patch 里的旧值，或出现空对象 `{}` 把整块配置顶掉（§8.3、§9 排查表） | 确认读的是自有存储；不要写空对象 |
| 7 | 启动日志刷 `cannot get property "xxx" without inject` | 用了宿主服务但没在插件 `inject` 里声明（当前声明是 `['agents','systemPrompt']`，见 `src/index.ts:42`） | 必须声明的写进 `inject`，可选服务用 `ctx.get()` 探测（§6） |
| 8 | 机器人离线但没有任何醒目报错 | `watchJoinRequests` 打开而平台没开通入群事件（4914/4915） | 关掉它，改用 `pollJoinRequests`（§8.4） |
| 9 | 群里突然连发好几条，或者带引用的回复挂错了消息 | 出站按每个 step 发一次；引用目标被后一条入群消息改写 | 出站侧有 `holdTurnText()`（单正文）与 `replyTargetSnapshot`（回合起点快照）；开关是 `turnSingleBody`（默认开，`src/config.ts:828`） |
| 10 | 群里出现 `<system-reminder>`、`<thinking>` 这类标签原文 | 流式通道直接推原文，或清洗开关被关 | `stripInjectedTags` 默认开（`src/config.ts:829`）；流式在 `streaming-writer.ts` 两处调用（147、165 行） |
| 11 | 磁盘莫名被日志吃掉 | 诊断文件会持续增长（`debounce-dbg.log` 曾到 3.8MB）、诊断日志堆放（§22） | 按 §22 清理；热路径日志一律 `logger.debug`，诊断用 `DSH_QQBOT_DEBUG=1` |
| 12 | 群里 `/new` 之后提问没人回，宿主侧也没开新回合 | 上一回合 `turn/end` 没到插件，`record.turnActive` 停在真值；开新会话时新档照抄这个标记，旧档 `turn/end` 又按旧 session id 查不到记录被丢，标记再也复位不了 | 已修（`turn-activity.ts` 的 `resetTurnState` / `healStuckTurn`）。旧进程仍卡时重启插件或宿主 |
| 13 | 引用别人的图片，机器人说看不到 / 反复找不存在的视觉工具 | ①注入规则过去只匹配 `msg.content`，而引用块只在 agent body 里；②内置提示文案里点名的 `modlens_read_image` / `analyze_image` 两个工具都不存在，宿主真名是 `read_image`；③鲸鱼人格示例的 preset 没挂 `dsh-tool-fs` | 见 [PROJECT-MEMORY.md](../MEMORY.md) 第 4 组，依据在 `docs/research/qqbot-ai-tone/quote-image/` |

---

## 6. 已知未完成 / 待办

| 事项 | 现状依据 | 不做会怎样 |
|---|---|---|
| 人格改写还没有落盘 | 草稿在 `docs/research/qqbot-ai-tone/persona/`（`gpt-prefix.draft.md`、`whale-prefix.draft.md`、`changes.md`、`落地清单.md`），应用脚本 `apply-persona.mjs`（会先备份）、自检 `lint-persona.mjs` | 平均每条 34.9 个汉字、引号包词 79 次、加粗 39 次的问题保持原样（数字见第 5 组） |
| 两处修复已进 `main` | ①引用图提示（`inject-rules.ts` 的文案与匹配范围）②单正文 / 引用快照 / 注入标签清洗（`outbound.ts`、`inbound.ts`、`strip-artifacts.ts`、`streaming-writer.ts`）。提交 `fd7b550`；验收记录在 `docs/research/qqbot-ai-tone/patch/`（`draft.md`、`patch.diff`） | 生产插件目录仍是 1.13.34 的旧构建，要等下次 build 安装才生效 |
| `/new` 后整群静默的修复已进 `main` | 提交 `958c8d3`（`turn-activity.ts` + `forkCurrentSession` 开新会话时清标记 + `healStuckTurn` + `/new` 超时与 try/catch + 回执兜底发送）；根因见 [PROJECT-MEMORY.md](../MEMORY.md) 第 6 组 | 线上进程里的 `turnActive` 还是卡死值，重启插件或宿主才恢复 |
| `settings-reader.ts` 仍按约定的老路径拼 `settings.yaml` | `src/model/settings-reader.ts:110` 用 `resolveDshHome()`；`src/shared/utils.ts:23` 是 `DSH_HOME` 优先、否则 `~/.dsh` | 一旦 `DSH_HOME` 与 `~/.dsh` 不一致，`agent-default-model` 这层永远读不到（本机就是这种情况） |
| 鲸鱼人格示例的 preset 缺 `dsh-tool-fs` | `{DSH_HOME}\profiles\desktop\cordis.patch.yml` 里两个 preset 块的注入列表不一致；修法脚本 `docs/research/qqbot-ai-tone/quote-image/add-tool-fs.mjs`（会备份，副本上验过只多两行） | 该人格读不了本地图片，给了路径也打不开 |
| 出站清洗脚本还只是设计 | `docs/research/qqbot-ai-tone/outbound/`（`clean.mjs` 单测已过，实测加粗 39→0、分点 26→0、引号包词 145→18） | 排版类问题要靠人格改写先压住 |
| 仓库里 `dist` 与 `src` 可能不同步 | 历史提交 `bee168b` 是“提交 1.13.34 的 dist 构建产物，与 src 保持一致”，但源码改动一度没有一起提交 | **build 之前先确认 `src` 含你要的行为**，否则 build 会把已经发出去的 dist 覆盖回旧版本；同步方法：`git status` 与 `git stash list` 都看一遍 |

---

## 7. 硬约束（违了就别提交）

1. **不许删旧会话目录**。历史上误删过一次，不可恢复；之后按规矩一律不删（见 [PROJECT-MEMORY.md](../MEMORY.md) 第 6 组）。清理类操作先请示，删除走回收站（本机用 send2trash）。
2. **改运行时 / dist 等于改生产环境**。一律走 `src/` → `pnpm build` → tarball → 停宿主 → 安装这条链。
3. **隐私红线（§3，231-236 行）**：仓库里不许出现真实人格昵称（不举例，避免二次扩散）、QQ 号、群号、本机带用户名的绝对路径、`.rar/.bak/.log`、任何真实凭据。发布前用脚本递归扫描，零残留才可以发。
   - 本文件的写法：实例只写「GPT 人格实例」「鲸鱼人格实例」，appId 只留后四位。
   - 代码里的中性埋点（`senderName: '主人'`）保留，不要替换成真实昵称。
4. **不写真实凭据**：`cordis.patch.yml` 里两个实例的 `appSecret` 是明文，任何文档、issue、截图都不要抄。
5. **临时文件与一次性脚本放** `%TEMP%\.tmp-run\<会话 id>\`，不要扔在工作区或仓库里。
6. **自己的仓库不用 PR 流程**。sterraMind 名下的仓库直接提交到 `main` 再推送，不走分支+PR（维护者 2026-11-29 的要求）。别人提的 PR 照旧走审查。
7. **对外文字先过一遍「去 AI 味」技能**（`lieflat-less-ai-tone`）：提交信息、文档、给维护者的汇报发出前自查；第一版 PR 文案被指「太 AI」。

---

## 8. 去哪查细节

| 想了解 | 看哪 |
|---|---|
| 目录地图、安装三个铁律、11 条新铁律、跨平台自查清单 | [MAINTAINER-NOTES §0-§1](MAINTAINER-NOTES.md) |
| 常用命令、GitHub 凭据、发布流程、npm 暂存流 | [§2](MAINTAINER-NOTES.md)、[§10](MAINTAINER-NOTES.md) |
| 功能速览、设置面板 UI 维护、扩展工具的四个铁律 | [§4](MAINTAINER-NOTES.md)、[§4.5](MAINTAINER-NOTES.md)、[§4.6](MAINTAINER-NOTES.md) |
| 静默失效排查表、图片两条链路 | [§9](MAINTAINER-NOTES.md)（650-675 行） |
| 多实例隔离的完整结论、每个实例一份状态的审查方法 | [§26](MAINTAINER-NOTES.md) |
| 工具注册与可见性、条件可见性 | [§24](MAINTAINER-NOTES.md)、[§35](MAINTAINER-NOTES.md) |
| 数据根（dataRoot）推导、为什么必须只有一个真源 | [§16](MAINTAINER-NOTES.md)、[§13.1-§13.2](MAINTAINER-NOTES.md) |
| 架构与消息链路的成文说明 | [PROJECT.md](../AGENTS.md) |
| 事实与依据，写代码前当资料库用 | [PROJECT-MEMORY.md](../MEMORY.md) |
| 扩展点契约（命令、工具、卡片、出站扩展） | [extension-contract.md](extension-contract.md)（1089 行）、[botplay-contract.md](botplay-contract.md)、[host-services.md](host-services.md)、[dsh-injection-guide.md](dsh-injection-guide.md) |
| 面向用户的功能说明 | [USER-GUIDE.md](USER-GUIDE.md)（1626 行）、[../README.md](../README.md) |
| AI 腔调相关的调研与改法（语料、归因、人格草稿、验收、引用图） | [research/README.md](research/README.md) |
