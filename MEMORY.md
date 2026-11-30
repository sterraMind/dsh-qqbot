# 项目记忆（MEMORY.md）

> 写法：一条事实配一条依据。依据给到文件与行号，或给到主文档章节号；口述来源会明确标注。
> 行号按 2026-11-28 核对。源码改动后按函数名或键名检索，不要死信行号。
> 隐私：本文只写「gpt 预设实例」「whale 预设实例」，appId 只留后四位；不写真实昵称、QQ 号、群号、私密绝对路径、凭据。

---

## 1. 环境与路径事实

| 事实 | 值 | 依据 |
|---|---|---|
| DSH 主目录 | `%LOCALAPPDATA%\scoop\persist\deepsek-harness-pre`（Scoop persist，持久化目录，升级不丢） | 本机实测存在；`DSH_HOME` 环境变量指向它 |
| dsh 版本 | `0.2.3-alpha.2` | 宿主安装目录与 `dsh --version` 一致 |
| profile | 只有 `desktop` 与 `web`；QQ 机器人只装在 `desktop` | 本机实测 `%DSH_HOME%\profiles` 下两个目录，`web` 的 patch 里没有 `im-qqbot` 插入项 |
| 插件安装位置 | `%DSH_HOME%\profiles\desktop\node_modules\@zaofan\dsh-qqbot`，version 1.13.34 | 该目录 `package.json` 第 3 行 |
| 实例 1 | 行 id `im-qqbot-2`、appId 尾号 `4889`、settingsNs `im-qqbot-2`、preset `gpt` | `cordis.patch.yml` 的实例块（3728-3751 行）；完整 appId 不写 |
| 实例 2 | 行 id `im-qqbot-3`、appId 尾号 `3594`、settingsNs `im-qqbot-3`、preset `whale` | 同文件同区间 |
| 实例 1 工作目录 / 数据根 | `%USERPROFILE%\Documents\dsh-qqbot\gpt` / 其下 `dshqqbot` | `qqbot-settings\desktop\im-qqbot-2.json` 的 `cwd` |
| 实例 2 工作目录 / 数据根 | `%USERPROFILE%\Documents\dsh-qqbot\whale` / 其下 `dshqqbot` | 同目录 `im-qqbot-3.json` 的 `cwd` |
| profile 声明文件 | `%DSH_HOME%\profiles\desktop\cordis.patch.yml`，实测 3751 行 / 137762 字节（按末尾换行计法常见写 3752 行） | 本机实测；实例块在 3728-3751 行 |
| 该文件里的两份 appSecret | 明文 | 只可读，不可抄进文档、issue、截图 |
| 实例运行配置真源 | `%DSH_HOME%\qqbot-settings\desktop\<settingsNs>.json` | 与 patch 的 `cwd` 不一致即为证（patch 里实例 1 写 `...\dsh-qqbot`，实例 2 写另一个旧目录） |
| 两实例当前模型 | `provider: magpie-anthropic`、`model: group/local` | 上述两个 JSON；`agent-default-model` 现值：**没有**（见第 2 组） |
| 两实例错误提示策略 | `turnErrorMode: friendly`、`toolErrorMode: friendly` | 同上两个 JSON（schema 默认是 `notify`，见第 3 组） |
| 宿主 `settings.yaml` | 2129 行 / 67KB，顶层键只有 `llm-pi-ai`，没有 `agent-default-model`，也没有 `im-qqbot` 段 | 本机实测 `%DSH_HOME%\settings.yaml` 第 1 行起 |
| 旧主目录 `~/.dsh` | 已不存在（`%USERPROFILE%\.dsh` 无此目录） | 本机实测 |
| 旧数据根 | `%USERPROFILE%\Documents\dsh-qqbot\dshqqbot`（11-27 前后）与 `C:\Document\dsg-qqbot\whale\dshqqbot`（11-27 前后，含 `model-prefs.json`、`msg-content.jsonl`、`value-scores.jsonl`） | 目录时间戳；不要再往这两处写 |
| 判断哪个数据根在跑 | 看 `{cwd}\dshqqbot\.qqbot\` 下最近写入时间；活跃的两份在 2026-11-28 23:50 量级 | 本机实测 |

---

## 2. 模型链事实

### 2.1 解析顺序（四层）

| 层 | 读什么 | 代码位置 |
|---|---|---|
| ① 会话级覆盖 | `{dataRoot}/.qqbot/model-prefs.json`，键为 `sessionKey@sessionId` | `src/model/model-resolver.ts:271-273`（`overrideKey`）、`54-57`（`getEffectiveRoute = prefs.getOverride(key) ?? resolveDefault()`） |
| ② 实例配置 | 配置里的 `provider` / `model` | `src/model/model-resolver.ts:167-182`（`resolveDefault` 先看 config） |
| ③ 宿主设置文件 | `settings.yaml` 的 `agent-default-model` | `src/model/settings-reader.ts:31-41`（`readDefaultRoute`）；文件路径在 `:110` 由 `resolveDshHome()` 拼 |
| ④ 宿主当前默认 + 兜底 | 宿主 agent 的默认；取不到就用 `deepseek-official` / `deepseek-flash` | `src/model/model-resolver.ts:181` |

### 2.2 已知事实

- **第 ③ 层现在恒为空**，两个独立原因：`%DSH_HOME%\settings.yaml` 里根本没有 `agent-default-model` 这个键；而且这一层「宿主配置」与「插件配置」是两套文件，实例配置里写再多次也不会落到 settings.yaml。
- **反向同步会覆盖 QQ 侧偏好**：`adoptHostModel()` 在每轮第一步比较宿主当前模型选择（`agent.model.current()`），只要与「上次看到的」不同，就把宿主的 provider/model/思考档位写进 `model-prefs.json`（`src/session/session-manager.ts:1074-1120`，调用点在 `:1775`）。哨兵是 `lastHostModel`（`:1072`、`:1093`），目的是防止 QQ 侧与宿主侧来回改写。
- 直接后果：**在宿主界面右下角切一次模型，这个会话的 QQ 侧偏好就被宿主值固定住**，之后换 provider 也沿用旧值，直到再次在宿主里切换或清掉 `model-prefs.json`。依据：上述代码注释（`1055-1071` 行写明机制与 2026-11-08 的要求）。
- 口述记录：迁移初期宿主默认模型指向某个第三方模型池，会话被 `adoptHostModel` 写成那个池，群里一直用错 provider。依据：维护者口述（本次排查），代码里没有单列这条记录。
- `getResumeRoute()` 必须返回一个路由，否则 system prompt 里 `{{model}}` 取不到值，整轮直接报 `prompt variable {{model}} has no value for this assembly`（`src/model/model-resolver.ts:64-69` 注释给了报错原文）。
- 模型目录 `listModels()` 合并两处：宿主 `llm` 服务的目录，与 `settings.yaml` 的 `llm-pi-ai.providers`（`src/model/model-resolver.ts:190-234`）。
- `getService()` 先 `ctx.get(name)` 再尝试属性访问（`src/model/model-resolver.ts:299-312`），这是适配不同宿主版本的写法，不要改成直接属性访问。

### 2.3 路径类残留（迁移后仍会读错）

| 位置 | 现状 | 影响 |
|---|---|---|
| `src/shared/utils.ts:23-26` | `resolveDshHome()` 已优先 `DSH_HOME`，否则回落 `~/.dsh` | 这是正确写法，其它地方应调它 |
| `src/model/settings-reader.ts:110` | 已改成 `resolveDshHome()`（2026-11-28 的 fork 修复） | 该文件不再是问题点 |
| `src/shared/diag.ts:53` | 仍直接 `join(homedir(), '.dsh')` | 诊断输出会写到旧路径 |
| `src/features/contextless-store.ts:72` | 用 `USERPROFILE/.dsh`，不看 `DSH_HOME` | 无上下文状态写到旧路径 |
| `settings-host.js:56、663、1615、1712、3764、6443` | 2026-11-29 已改成 `DSH_HOME_DIR`（该常量在文件第 114 行，优先 `process.env.DSH_HOME`，否则回落 `homedir()/.dsh`） | 这一项不再是问题点 |

---

## 3. 错误提示事实

| 事实 | 依据 |
|---|---|
| 四档模式：`notify`（原样报）、`friendly`（换人话）、`silent`（不发）、`regex`（按匹配式拦截） | `src/transport/turn-error.ts:30`（类型）、`:57`（合法值表） |
| schema 默认是 `notify`；本机两实例都改成 `friendly` | `src/config.ts:830`、`:835`；实例 JSON |
| 取值规则：全局值 `?? 'notify'` 兜底，非法值回落 `notify`；再按 `group` / `c2c` 覆盖 | `src/transport/turn-error.ts:65-78`（`:70` 是 `??`，`:71` 是非法值回落，`:72-77` 是渠道覆盖） |
| `friendly` 文案 | 回合：`⚠️ 这轮卡住了，再说一次试试~`（`:81`）；工具：`⚠️ 有个工具没跑通，这轮先这样~`（`:84`） |
| `notify` 的格式 | `` `⚠️ 本轮异常结束\n\`${code}\`: ${message}` ``（`:151-152`） |
| 「⚠️ 本轮异常结束」后面没有错误码的机制 | 上游把 `code` 传成**空字符串**时，模板里的冒号前是空的，于是只剩一行提示；`?? 'notify'` 与 `${code}` 都不判空串，属于放大器。`:9` 的注释留了带错误码的原始样例 |
| 同一个会话里既有「本轮异常结束」又有人话提示时，二者来自不同模式，不应混着配 | `:100-102`（工具）、`:128`（回合）分别取模式 |

---

## 4. 引用图事实

### 4.1 三个成因

| # | 事实 | 依据 |
|---|---|---|
| ① | 引用块的 `📷` 行只出现在 **agent body** 里，注入规则过去只拼 `msg.content`，而用户只引用一张图时 `msg.content` 是空的 | `src/transport/inbound.ts:1538`（`buildQuoteBlock`）、`:1604`（`describeQuoteAttachment`）；`src/transport/inject-rules.ts:103`（现行写法把 `[msg.content, body]` 合拼，历史上只取 `msg.content`） |
| ② | 内置提示文案点名的 `modlens_read_image`、`analyze_image` 两个工具在宿主里都不存在，真正注册读图工具的是 `@deepseek-ai/dsh-tool-fs`，工具名 `read_image` | `src/transport/inject-rules.ts:25-41`（`LEGACY_IMAGE_RULE`，`:37-39` 的注释写明两个名字都不存在，现行文案已改成 `read_image`） |
| ③ | whale 预设实例的 preset 没挂 `@deepseek-ai/dsh-tool-fs`，所以它的会话里连 `read_image` 都没有；gpt 预设实例挂了 | `cordis.patch.yml` 的 `preset-whale` 块（插件列表只有 persona 与 tool-web）与 `preset-gpt` 块（多了 tool-fs）；修法脚本 `docs/research/qqbot-ai-tone/quote-image/add-tool-fs.mjs` |

### 4.2 引用通路本身是好的

- 下载：`prefetchQuoteImages()`（`src/transport/quote-images.ts:67`）把被引用的图片下载到 `{dataRoot}/.qqbot/referenced/`。
- 限额与保留：一次最多 3 张（`MAX_IMAGES = 3`，`:21`）、超时 8 秒（`:23`）、保留 7 天（`KEEP_DAYS = 7`，`:29`）、每天清理一次（`:30`）。
- 判定：`inferMediaKind()` 是唯一判据（`src/transport/inject-rules.ts:49-51`），QQ 群图片的 `content_type` 实测是 `file` 而不是 `image`，按老写法会漏判（`:44-48` 注释）。
- 开关：`imageHint` 默认 `true`（`src/config.ts:1203`）；没有任何启用的图片规则时自动补内置兜底（`inject-rules.ts:106`）。

---

## 5. AI 腔调事实（数字来自 `docs/research/qqbot-ai-tone/corpus/report.md` 与 `verify/baseline.md`）

语料范围：三个数据根下 911 条聊天记录，冻结在 2026-11-28T15:00:00Z。分组：机器人 335 条，真人 322 条，同群另一机器人 234 条。逐条明细（含真实会话 id 与原文）按隐私红线不入库，只保留统计报告与复现脚本。

| 指标 | 机器人 | 真人 | 说明 |
|---|---|---|---|
| 平均每条汉字数 | 34.9 | 6.9 | 11702 / 335 对 2016 / 322，差 5.06 倍 |
| 不超过 10 个汉字的消息占比 | 19.4%（65/335） | 76.7% | 验收目标是机器人侧 ≥55% |
| 引号包词 | 79 次（37 条，11.0%） | 0 | 验收目标 0 |
| Markdown 加粗 | 39 次（10 条，3.0%） | 0 | 验收目标 0 |
| 分点列表 | 25 次 | 0 | 同样来自排版习惯 |
| 含重复片段的条数占比 | 87.8% | 37.3% | 验收目标 ≤50% |
| 「我认」 | 10 | 1 | 禁词表命中 |
| 「实锤」 | 5 | 0 | 同上 |
| 「收口」 | 3 | 0 | 同上 |
| 分析腔（意味着 / 说白了 / 先说结论这类） | 0 命中 | 0 | 分析腔**不是**原因，别在这上面花力气 |
| 同群另一机器人平均长度 | 36.0 | — | 两个机器人的数据几乎重合，说明是模型与设定的共性，不是单个 bot 的偶发 |

结论（`attr/attr.md`）：AI 腔调有四个来源，按影响排序是 ①长句与排版（引号、加粗、分点、小结词）②复读（把示例当模板，19.1% 的消息以全角括号结尾）③六个高频词（上表前三行三个，另有热态、对账、我接）④两个机器人互相模仿。人格里有三处口子：允许「不情愿地搜索并简短总结」、允许「群友要表格就发 Markdown 表格」、示例本身太长。

验收标准：六项指标里至少四项达标才算可用（`verify/plan.md`）。禁词表只会把词递给模型，拦截必须放在发送前（`outbound/README.md`）。

### 5.1 27B 级模型的语气控制方案

人设写法调研（含四篇来源与「问题 → 改法」对照）在 `docs/research/qqbot-ai-tone/rp-qwen38.md`：人设要短、锋利靠短句节奏不靠脏字、结构词全禁、回复要求约束格式（纯文本禁 markdown）、工具调用声明为后台能力。27B 对「短人设 + 末尾格式约束 + 语气词锚点」的遵循度最好，对长人设与禁词表的遵循度有限。

---

## 6. 历史事故与决定

| 事故 / 决定 | 事实 | 依据 |
|---|---|---|
| 旧会话目录被删 | 历史会话目录被删过一次，无法恢复。之后的规矩：**任何情况下不删旧会话目录**，清理类操作先请示，删除走回收站 | 维护者口述；`USER-GUIDE.md:879` 里 `/bot-new` 的语义也强调「保留旧会话历史」 |
| 迁移 DSH_HOME 后的工作目录报错 | 宿主主目录从 `~/.dsh` 搬到 Scoop persist 目录后，插件里多处写死 `join(homedir(), '.dsh', ...)` 的读取点取不到文件，表现为实例 cwd 读不到、设置页改了没用 | `src/shared/utils.ts:18-21` 的注释（2026-11-28 fork）直接写明这一事故与统一修法 |
| 模型被写死到某个第三方池 | `adoptHostModel` 每轮把宿主值反向写进 `model-prefs.json`，宿主默认指错池时，群里一直用错 provider | 机制见第 2 组；具体池名属口述 |
| 设置页显示「读取异常」（路径原因） | 设置页的会话列表与诊断日志由 `settings-host.js` 读取，它原先按 `~/.dsh` 找 sessions；`DSH_HOME` 搬迁后路径对不上，列表读空或报错。2026-11-29 已把这几处改成 `DSH_HOME_DIR` | `settings-host.js:1615`、`:1712`、`:3764`、`:6443`；改动见第 6 组「设置面板 404」一行 |
| 整份 Config 标 `volatile` 引发自反馈 | 2026-09-24：插件写 profile patch → 宿主当热更新提交 → 插件重读配置 → 再写 → 无限循环，dsh 启动卡死刷二维码。决定：顶层 Config 永不标 `volatile` | `src/config.ts:1287-1292` |
| 未声明字段会被静默丢弃 | 面板上勾了保存、重载又跳回默认，原因是字段没有进 schema。决定：新增配置项必须同时改接口、schema、设置页 `FGROUPS` 三处 | `src/config.ts:557-559`、`:1138` 起 |
| 回复闸门自相矛盾 | 模型同时传 `reply:false` 与正文时，闸门按「说了不开口又发了字」取消整轮，用户看到一个字不回。修法在 `d86a265`、`57ba27c` 两个提交 | `src/transport/outbound.ts:33-34`（`CONTRADICTORY_REPLY_FALSE_RE`）、`:79`（`buildViolationNotice`） |
| 流式标签漏出 | 流式通道早期直接推模型原文，`<system-reminder>`、`<thinking>` 这类标签原样进群。修法：`stripInjectedTags()` 在流式两处调用，静态通道走 `stripOutboundArtifacts()` | `src/transport/strip-artifacts.ts:45`、`:57`、`:87`；`src/transport/streaming-writer.ts:147`、`:165` |
| `/new` 之后整群静默 | 2026-11-28 23:18 与 11-29 00:36 两次 `/new` 之后群里零回复，新会话档里只有 `agent/inbox/spliced`、`turn/start` 为 0。上一回合卡在工具报错里，`turn/end` 没到，`record.turnActive` 停在真值；fork 只换 `sessionId`/`agent`/`handle`，新档继承这个标记；旧档 `turn/end` 到达时按旧 id 查不到记录被 `route()` 丢弃，标记再也复位不了，入站全走 `agent.inject`。修法：`turn-activity.ts` 把这些标记的读写收到一处，开新会话时清掉旧值，`healStuckTurn` 在超时后自己清零，`/new` 加超时与 try/catch，命令回执发不出去时改用主动消息再发一次 | `src/session/turn-activity.ts`、`src/session/session-manager.ts`（`forkCurrentSession`、`healStuckTurn`）、`src/transport/inbound.ts`、`src/gateway/debounce.ts`、`src/commands/session.ts`、`src/gateway/middleware-setup.ts`；提交 `4eefd27` |
| 设置面板 404「读取异常: not found is not valid JSON」 | 2026-11-29 查清：插件的 91 条 exact 路由一条都没注册进宿主 webServer，请求落到 `dsh-client-connection` 的 `/api` 共享处理器，回纯文本 404。原因是 `settings-host.js` 的 `route()` 用模块级 Map 按 path 去重、只 register 一次；承载它的 fiber 一旦 dispose（插件重载、实例重建、宿主重挂插件树、/tools-reload），宿主表里的路由随 fiber 撤销，而 Map 仍认为注册过，之后的 apply 全部跳过。修法：路由表改成进程单例（`globalThis.__qqbotSettingsRouteHub`），带 `owners` 集合与 2 秒一次的 keep-alive，掉线的路由自动用还活着的 ctx 补注册；`mountRoute` 抛 duplicate 时不中断 apply | `settings-host.js` 的 `ROUTE_HUB`、`mountRoute`、`startKeepAlive`、`routeCount`；`src/index.ts` 的 `mountBridge` 会把 `routeCount()` 打进日志 |
| dist 已入库 | `bee168b` 的提交信息是「提交 1.13.34 的 dist 构建产物，与 src 保持一致」；`.gitignore` 里没有 dist 规则。老文档（`MAINTAINER-NOTES` §3、`entry.js` 注释）仍写「不提交 dist」 | `git ls-files dist` 有 602 个文件；`.gitignore` 实测 |
| 卡片工具只能在 agent 作用域屏蔽 | 维护者要求对两个机器人预设禁用交互卡片工具（`render_ui` / `ask_with_ui`）。核实结论：这两个工具由 `@an-an-618/dsh-intelligent-ui` 在宿主全局层注册，preset 清单的 `disabled: true` 只作用于 preset 自己那棵 PresetTree，移除不了全局注册（`@deepseek-ai/dsh-tools` 的 `view()` 对继承来的全局工具仍可见，只有本层限制或同名遮蔽能去掉）。修法：在 agent 作用域上 `tools.restrict({ deny: [...] })`，只影响本实例管理的 bot agent | `src/session/session-manager.ts` 的 `syncScopedToolsOnClaim` 与 pre-step 两处调用 `maskCardTools`（WeakSet 防重复）；先例 `@deepseek-ai/dsh-tools/src/index.ts` 的 `restrict` 与 `dsh-timeline` delegation 的同款用法 |
| 模型复述时间注入行 | `dsh-time-context` 每步注入三行英文时间文本，27B 本地模型会原样复述到 QQ 正文。修法：`stripTimeContextTail()` 与 `TIME_CONTEXT_LINE_RE` 整行清洗，流式与静态两路都过 | `src/transport/strip-artifacts.ts`（2026-11-30 提交）；`src/transport/streaming-writer.ts` 流式调用 |
| 两个预设补上 skill 与 fs 工具 | gpt 预设实例补 `skill-filesystem` 与 `tool-skill`（此前不能调 skill），whale 预设实例补同样两项加 `tool-fs`（此前引用图读不了）。改的是运行配置 `profiles/desktop/cordis.patch.yml` 的 insert 块内插件清单，重启宿主生效 | 备份 `.bak-skill-2026-11-30T21-15-00`；写法和 `preset-standard` 的两行式一致；whale 原有三个插件（persona、tool-web、tool-executor-ptc） |
| 上游 PR#96 的审查意见（CodeRabbit 八条） | 上游 zaofan-make/dsh-qqbot 的 PR#96 已于 2026-11-28 合并，CodeRabbit 留下的八条意见当时没修（历史消息里 sterraMind 表示「原本只想提交硬编码部分」）。2026-11-30 在 fork main 的 `fc83831` 里全部修掉：多实例按 dataRoot 分根（history 写入计数、LINKED 缓存键、image-aggregate 注册表与钩子）、groupAdminOf 返回 dataRoot、恢复会话时无覆盖只补 reasoningEffort、index.ts 走 `resolveDshHome()`、转发意图判定独立成 `gate-intent.ts`、私聊闸门不再误判静默。新增测试 8+3+2 条，扩写 gate-silence 9 条 | `src/channel-tools.ts`、`src/features/{image-aggregate,msg-history,gate-intent}.ts`、`src/session/session-manager.ts`（`applyModelRoute` 的 `effortOnly`）、`src/index.ts`、`src/transport/outbound.ts`；这八条修复目前只在 fork main，是否再向上游提 PR 待维护者决定 |
| settings-host.js 的 DSH_HOME_DIR 未初始化报错 | `settings-host-dedupe.test.ts` 整个文件挂 `ReferenceError: Cannot access 'DSH_HOME_DIR' before initialization`：`resolveProfileRoot`（L56）引用了 L114 才声明的 `const DSH_HOME_DIR`，环境变量 DSH_HOME 为空时才走这一行（测试环境就是空，生产环境有值所以不炸）。修法：把声明上移到 `resolveProfileRoot` 之前。`settings-host.js` 是仓库根目录的手写 bundle，不是 tsc 产物，改它不需要重新构建 dist | `settings-host.js` 的 `DSH_HOME_DIR` 声明位置；修复后该测试文件 9 条全过，全量 548 条中 543 过、5 条失败均为已知问题 |

---

## 7. 禁止与偏好

1. **不许直接改运行时与 `dist/`**。改 `node_modules/@zaofan/dsh-qqbot/dist` 等于改生产环境，升级即覆盖。一律走 `src/` → `pnpm build` → tarball → 停宿主 → 安装（HANDOVER §7）。
2. **不许删旧会话目录**。见第 6 组；删除文件或结束进程前先请示，删除优先用 send2trash。
3. **临时文件放** `%TEMP%\.tmp-run\<会话 id>\`，不要扔进仓库或工作区根目录。
4. **包管理只用 pnpm**。`npm install` 会 ERESOLVE；`npx`、`npm run` 在宿主沙盒里可能被拦，可直接跑 `node node_modules/typescript/lib/tsc.js -p tsconfig.json`。
5. **隐私**：文档、issue、截图里不出现真实人格昵称（不举例以免二次扩散）、QQ 号、群号、本机带用户名的绝对路径、`.rar/.bak/.log`、任何真实凭据。实例只写「gpt 预设实例」「whale 预设实例」，appId 只留后四位。依据：`MAINTAINER-NOTES` §3（231-236 行）。
6. **凭据管理**：GitHub 凭据放仓库外的本地文件，`credential.helper` 叠加前先置空再挂 store，配套 `useHttpPath`（§2）。git 远程 URL 里带 token，任何文档都不要抄 URL 原文。
7. **发布节奏**：commit 可以细，部署要攒；功能成形再部署；宿主运行中不跑 `dsh plugin update`（§5、§6）。
8. **写文档的要求**：事实要带来源（文件加行号或章节号），不写「本次会话做了什么」；能表格就表格；避免空话（本项目的文档习惯见 `docs/MAINTAINER-NOTES.md` 开头几节）。
9. **自己的仓库不用 PR**。sterraMind 名下的仓库直接提交 `main` 再推送，不走分支加 PR（维护者 2026-11-29 的要求）。
10. **对外文字先过「去 AI 味」技能**（`lieflat-less-ai-tone`）：提交信息、文档、汇报发出前自查一遍。第一版 PR 文案被维护者指出「太 AI」。
