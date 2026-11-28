# QQ 机器人两处缺陷的源码核实与最小补丁草案

版本：v1（2026-11-28）
核查对象：`@zaofan/dsh-qqbot` 1.13.34（package.json，type=module）
dist 根目录：`%USERPROFILE%\\AppData\\Local\\scoop\\persist\\deepsek-harness-pre\\profiles\\desktop\\node_modules\\@zaofan\\dsh-qqbot\\dist`
说明：本次只读核查，没有修改 dist 与 node_modules 里的任何文件；补丁在临时副本上验收（见第 6 节）。另外 `@zaofan` 下只有 `dsh-qqbot` 一个包，另一候选名不存在。

## 1. 结论

- 两处缺陷都在插件本体里，四处改点全部核实到具体行：
  - 引用挂错：`gateway/debounce.js:729-736` 每条入群消息都重写 `rec.replyTarget`，同一回合内后续入站把出站引用目标顶到最新一条。
  - 一回合多条：`transport/outbound.js:570-590` 的 `OutboundRouter.onMessage` 每个 step 的 assistant/message 都直接发一条，没有回合级聚合。
  - 顺带两处出站清洗缺口：`transport/streaming-writer.js:103` 流式通道直接推模型原文；`transport/strip-artifacts.js:44` 只清时间头与表情占位符。
- 第一处推荐「回合起点快照」（方案 b），不推荐直接删掉 debounce 的刷新（方案 a）：a 会把 2026-11-02 修掉的旧问题重新带回来。
- 补丁 `patch.diff` 已在 dist 文件的副本上 `git apply` 通过，四个改后文件 `node --check` 全部通过；`stripInjectedTags` 与暂存/丢弃逻辑另有行为测试（第 6.3 节）。
- 出站扩展（`.qqbot-extensions/outbound`）只能覆盖第三处的静态发送路径与第四处的标签清洗，覆盖不到引用目标与回合聚合，也覆盖不到流式路径（第 7 节）。

## 2. 第一处：引用挂到最新一条入群消息

### 2.1 现状原文

位置：`gateway/debounce.js:729-736`，所在函数是 `debounceLayer(config, manager, logger, cooldownAt)`（`gateway/debounce.js:337`）返回的那个匿名中间件（`return async (ctx, next) => {`，`gateway/debounce.js:660`），也就是每条入站消息进入聚合窗口时执行的那一段。

```js
// gateway/debounce.js:721-736
// ★★ 2026-11-02（主人实测：群里同一个人一直说话，send_media 报「msgid 已经过期,不能回复」）——
//   根因：`record.replyTarget.msgId` 只在 **flush（真正派发）** 时才更新；而聚合窗口的逻辑是
//   「说话的人还在说 → 重新计时」，所以同一人连续刷屏时窗口迟迟不 flush，
//   msgId 就停在很久以前那条消息上（QQ 的被动回复窗口只有 5 分钟）
//   ⇒ 这时发文件/图片自然 msgid 过期。别人插一句（或 @ 触发立即派发）才会刷新，所以看起来
//   「别人说话才更新」。
//   修法：**每条入站群消息都顺手刷新 replyTarget.msgId**（不等 flush）——
//   「正在说话的那个人」本身就是当前最新的可回复目标。
try {
    const scopeKey = (kind === 'group' ? 'group' : 'c2c');
    const rec = manager.findByPeer(scopeKey, String(peerId));
    const mid = String(msg.messageId ?? '');
    if (rec && mid)
        rec.replyTarget = { scope: scopeKey, targetId: String(peerId), msgId: mid };
}
catch { /* ignore */ }
```

这条刷新本身有它要解决的问题，不能简单删。它的问题在于作用范围：整个 record 只有一个 `replyTarget`，而正文出站和通道工具（send_media、caps.file 等）都读它，于是「让媒体拿到最新 msgId」的刷新顺带把「正文引哪条」也一起改了。

### 2.2 回合内还有第二处写入点

- `gateway/debounce.js:364` 的 `flush(key, w)` 在群分支调用 `handleInbound(curMsg, ...)`（`gateway/debounce.js:587`），私聊分支调用 `handleInbound(merged, ...)`（`gateway/debounce.js:608`）。
- `transport/inbound.js:109-113` 构造 `const replyTarget = { scope, targetId: peerId, msgId: msg.messageId };`，`transport/inbound.js:360` 调 `record = await manager.getOrCreate(scope, peerId, msg.senderId, replyTarget);`。
- `session/session-manager.js:717` 的 `async getOrCreate(scope, peerId, senderId, replyTarget, opts)` 在 `session/session-manager.js:737` 与 `session/session-manager.js:747` 各写一次 `replyTarget`。
- 群聊 flush 派发的就是窗口里最后那条（`gateway/debounce.js:508-510`：`const cur = (lastMid ? merged.find(...) : undefined) ?? merged[merged.length - 1];`）。

所以实际行为是：回合开始那一刻 replyTarget 指向触发消息，之后每来一条新入站就被 729-736 改一次，越晚的正文越可能引到「用户刚补的那句」。

### 2.3 两种改法对比

方案 a：回合开始时固定 replyTarget，之后不再刷新（删掉 729-736 这段，靠 flush 的 getOrCreate 写入）。

- 改动量最小，只动一个文件。
- 副作用明确且不小：回合内 `record.replyTarget.msgId` 会长期停在回合起点那条。回合一长（工具多、生成慢）就超过 QQ 被动回复的 5 分钟窗口；这期间 send_media、caps.file 这类通道工具按 `record.replyTarget` 现算被动目标（`channel-tools.js:269` 的注释写着「没有窗口 / msg_id 已过期 / 被动配额用尽 ⇒ 去掉 msgId 重发 = 主动」），于是媒体发送会先被拒再降级成主动消息：掉引用，用户关掉主动消息时直接发不出。
- 也就是说 a 把 2026-11-02 修掉的现象按另一种形式带回来了，只是这次受影响的不是正文而是媒体与文件。

方案 b：保留 729-736 的刷新，另在回合起点存一份 `replyTargetSnapshot` 供正文出站使用。

- 改动两个文件：`transport/inbound.js` 加 9 行写入快照，`transport/outbound.js` 加一个 `effectiveReplyTarget()` 并让 `resolveTarget()` 读它，另在 turn/end 清掉快照。
- 两边互不打扰：通道工具仍旧读会被刷新的 `record.replyTarget`（最新 msgId，媒体发送的旧修复继续有效），正文出站读快照（引用固定为回合起点那条）。
- 多一层兜底：快照超过 `ADAPTIVE_RECENT_MS`（5 分钟）就作废退回当前 replyTarget，避免拿平台已经不认的 msgId 去做被动回复。
- 代价：record 上多一个字段，回合结束要清；回合中途被插话（interject）时正文仍引触发那条——这符合「引的是你正在回的那句」，但如果期望改成引最新插话，需要额外一条规则。

副作用比较：b 小于 a。a 的副作用落在发送通道（媒体/文件发不出去，且是用户看得见的功能退化），b 的副作用只是一个多余字段和一条 5 分钟时限规则。

方案 a 的 diff（仅供对比，未放进 patch.diff）：

```diff
--- a/gateway/debounce.js
+++ b/gateway/debounce.js
@@ -718,19 +718,6 @@
         const ts = msgTs(msg);
         const arrivedAt = Date.now();
-        // ★★ 2026-11-02（主人实测：群里同一个人一直说话，send_media 报「msgid 已经过期,不能回复」）——
-        //   根因：`record.replyTarget.msgId` 只在 **flush（真正派发）** 时才更新；而聚合窗口的逻辑是
-        //   「说话的人还在说 → 重新计时」，所以同一人连续刷屏时窗口迟迟不 flush，
-        //   msgId 就停在很久以前那条消息上（QQ 的被动回复窗口只有 5 分钟）
-        //   ⇒ 这时发文件/图片自然 msgid 过期。别人插一句（或 @ 触发立即派发）才会刷新，所以看起来
-        //   「别人说话才更新」。
-        //   修法：**每条入站群消息都顺手刷新 replyTarget.msgId**（不等 flush）——
-        //   「正在说话的那个人」本身就是当前最新的可回复目标。
-        try {
-            const scopeKey = (kind === 'group' ? 'group' : 'c2c');
-            const rec = manager.findByPeer(scopeKey, String(peerId));
-            const mid = String(msg.messageId ?? '');
-            if (rec && mid)
-                rec.replyTarget = { scope: scopeKey, targetId: String(peerId), msgId: mid };
-        }
-        catch { /* ignore */ }
         // 到达日志: 记录「到达本中间件的时刻」+「服务器时间戳」, 用于对比官方帧序与真实发送序
         dbg(`arrive key=${key} at=${arrivedAt} ts=${String(msg.timestamp ?? '')} parsedTs=${ts} id=${String(msg.messageId ?? '').slice(0, 14)} mention=${wasMentioned} content=${JSON.stringify(content.slice(0, 30))}`);
```

## 3. 第二处：一个回合发多条中间消息

### 3.1 现状原文

位置：`transport/outbound.js:569-590`，所在函数是 `OutboundRouter.onMessage(sessionId, record, event)`（类声明在 `transport/outbound.js:125`）。

```js
    /** 完整 assistant 消息：有流式 buffer 则 flush，否则直接发送文本块 */
    onMessage(sessionId, record, event) {
        const buffer = this.buffers.get(sessionId);
        if (buffer !== undefined && buffer.text.trim()) {
            // 记账放**生成侧**(不看发送成败): 这块正文已经产生了, 就该入账
            this.noteGenerated(record.sessionKey, record.replyTarget.msgId ?? '', buffer.text);
            void this.trackSend(record, buffer.flush());
            this.buffers.delete(sessionId);
            return;
        }
        const textParts = [];
        for (const block of event.content) {
            if (block.type === 'text' && block.text)
                textParts.push(block.text);
        }
        const fullText = textParts.join('\n');
        if (!fullText.trim())
            return;
        this.noteGenerated(record.sessionKey, record.replyTarget.msgId ?? '', fullText);
        void this.trackSend(record, this.send(record, fullText, 'sendMarkdown', 'assistant/message'));
        this.buffers.delete(sessionId);
    }
```

派发点：`transport/outbound.js:503-522` 的 switch，`case 'assistant/message': this.onMessage(session.header.id, record, event); break;`（`transport/outbound.js:507-509`）。宿主每个 step 结束派一次这个事件，所以 step 越多、消息越多。

### 3.2 实现建议

在 `onMessage` 里把正文改成「先暂存、再看有没有下一步」，只有确认这一步是最后一步才发。要点：

1. 暂存键用 `record.sessionKey`，暂存内容是文本加一个定时器（`TURN_TEXT_HOLD_MS`，取 1500ms）。
2. 判定信号只有两个：又来了一步正文（说明上一块是过程叙述）、来了工具调用（同理）。命中就把暂存丢掉，只留一条 debug 日志。
3. 定时器到点仍无信号 ⇒ 这块就是这句回复的正文，发出去。
4. `turn/end` 兜底把还在暂存的发出去（静默回合直接丢），保证最后一块不丢。
5. 工具提示走自己的通道，不动：`flushToolNotices`（`transport/outbound.js:617-627`）在 `onTurnEnd` 里发 `**🔧 工具调用**` 聚合行，`onToolResult`（`transport/outbound.js:650-682`）按 `shouldShowToolResults()` 发结果。这两条与正文暂存互不影响。
6. 开关：读 `this.config.turnSingleBody === false` 时退回旧行为（每步都发），方便出问题时一键回退。

伪代码：

```js
onMessage(sessionId, record, event) {
  // 流式 buffer 分支保持原样（它自带 writer，最后 flush 一次）
  ...
  const fullText = 拼接 event.content 里的 text 块;
  if (!fullText.trim()) return;
  this.buffers.delete(sessionId);
  this.holdTurnText(record, fullText);   // 不再直接 send
}

holdTurnText(record, text) {
  if (config.turnSingleBody === false) { send(text); return; }   // 回退开关
  dropHeldTurnText(key, '又来了一步正文');                        // 上一块是过程叙述
  hold = { record, text, timer: setTimeout(() => flushHeldTurnText(key), TURN_TEXT_HOLD_MS) };
}

onToolCall(record, event) {
  ...原有逻辑
  dropHeldTurnText(record.sessionKey, '后面还有工具调用');
}

onTurnEnd(...) {
  ...原有 flushToolNotices / buffer 收尾
  if (!silenced) flushHeldTurnText(key); else dropHeldTurnText(key, '闸门静默回合');
}
```

已知取舍：

- 回合只出一块正文时，用户会晚 1.5 秒左右看到这句话（等的是「有没有下一步」）。要更快可以把 `TURN_TEXT_HOLD_MS` 调小，代价是长回合里更容易误发中间段。
- 被丢掉的过程叙述不再进 `noteGenerated` 记账（四源统计里的正文量会少一点）。如果这几处统计要继续算，需要把丢弃也记一笔。
- 流式通道（c2c）本来就是逐步显示，聚合不适用；`shouldStream()`（`transport/outbound.js:563-568`）只在 c2c 且有 msgId 时开，群聊不受影响。

## 4. 第三处与第四处：出站清洗

### 4.1 第三处现状

位置：`transport/streaming-writer.js:85-125`，类 `StreamingWriter`（`transport/streaming-writer.js:1`）的方法 `async pushUpdate()`，关键行 `transport/streaming-writer.js:103`：

```js
        try {
            await this.session.update(this.fullText);
            this.sentChunkCount++;
        }
        catch (err) {
            ...
            try {
                await new Promise((r) => setTimeout(r, 200));
                if (this.aborted)
                    return;
                await this.session.update(this.fullText);
                this.sentChunkCount++;
            }
```

全文没有任何清洗调用。因为 `update()` 每次推的是全量 `this.fullText`（不是逐增量），对全文统一清洗是安全的。

### 4.2 第四处现状

位置：`transport/strip-artifacts.js:44-68` 的 `stripOutboundArtifacts(text, cfg)`。三条正则分别在第 25、32、34 行：`TIME_HEAD_RE`、`TIME_HEAD_WHOLE_LINE_RE`、`FACE_PLACEHOLDER_RE`；两个分支由 `cfg?.stripTimeHead === true` 与 `cfg?.stripFacePlaceholder === true` 控制（第 38-40 行注释写明两个开关默认都关）。函数内没有任何针对 `<system-reminder>`、`<thinking>`、`</thinking>` 的处理。

### 4.3 stripInjectedTags 实现（补丁里已包含）

```js
const PAIRED_INJECTED_RE = /<(system-reminder|thinking|analysis|reasoning)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const LONE_INJECTED_TAG_RE = /<\/?(?:system-reminder|thinking|analysis|reasoning)\b[^>]*>/gi;
const OPEN_TAIL_INJECTED_RE = /<(system-reminder|thinking|analysis|reasoning)\b[^>]*>[\s\S]*$/i;
const REF_TAG_LOOSE_RE = /\[rf:[^\]\s]{1,32}\]/gi;

export function stripInjectedTags(text, opts) {
    let out = String(text ?? '');
    if (!out) return out;
    out = out.replace(PAIRED_INJECTED_RE, '');
    // 顺序要紧：未闭合的块必须在删落单标记之前处理，否则开标签先被删掉就认不出这个块了
    if (opts?.partialTail === true)
        out = out.replace(OPEN_TAIL_INJECTED_RE, '');
    out = out.replace(LONE_INJECTED_TAG_RE, '');
    if (opts?.stripRefTag === true)
        out = out.replace(REF_TAG_LOOSE_RE, '');
    return out;
}
```

几个设计点：

- 只匹配这四个固定标签名（system-reminder / thinking / analysis / reasoning），正文里的 `a<b`、`3 < 5`、`<div>` 一律不碰。
- 成对标签连内容一起吃掉；只抄了一半的落单标记只吃标记本身。
- `partialTail` 给流式用：文本可能只是半截，未闭合的块从开标签起全部丢掉，否则流式过程中思考内容会先露出来。
- `stripRefTag` 只在流式通道打开。静态通道不能删 `[rf:xxx]`：`send()` 的清洗（`transport/outbound.js:840-850`）早于 `transport/outbound-buffer.js:175` 的 `extractRefTag(message.text)`，在那里删掉会让引用功能整体失效。
- 挂进 `stripOutboundArtifacts` 时用 `cfg?.stripInjectedTags !== false`（默认就清，可配 false 关掉）。理由：注入标签不是用户的排版，是上下文渲染残留，与「清洗类默认放开」的考虑不属于同一类。

### 4.4 流式通道的改法

`pushUpdate()` 里先算清洗后的文本再推，并在整段都是注入内容时跳过这一次推送（等后续增量）：

```js
const outText = stripInjectedTags(this.fullText, { stripRefTag: true, partialTail: true });
if (!outText.trim())
    return; // 当前整段都是注入内容（例如只吐了一个 thinking 块）→ 这条不推，等后续增量
await this.session.update(outText);
```

重试那次也一样处理（用当时的 `this.fullText` 重新算一遍）。

## 5. 补丁清单

`patch.diff` 四个文件、7 处改动，路径相对插件 dist 目录：

| 文件 | hunk（改前 → 改后） | 改动 |
| --- | --- | --- |
| `transport/inbound.js` | `@@ -1050,6 +1050,15 @@` | 回合起点（`record.turnStartAt = Date.now();` 之后）写 `record.replyTargetSnapshot`（9 行） |
| `transport/outbound.js` | `@@ -187,6 +187,10 @@` | 新增 `turnTextHold` 字段与 `TURN_TEXT_HOLD_MS = 1500` |
| `transport/outbound.js` | `@@ -238,7 +242,7 @@` | `resolveTarget` 里改成 `const rt = this.effectiveReplyTarget(record);` |
| `transport/outbound.js` | `@@ -262,6 +266,24 @@` | 新增 `effectiveReplyTarget(record)`（快照优先、超时作废） |
| `transport/outbound.js` | `@@ -581,13 +603,65 @@` | `onMessage` 尾部改成 `holdTurnText`，新增 `holdTurnText` / `dropHeldTurnText` / `flushHeldTurnText` |
| `transport/outbound.js` | `@@ -628,6 +702,8 @@` | `onToolCall` 里丢掉暂存正文 |
| `transport/outbound.js` | `@@ -693,6 +769,11 @@` | `onTurnEnd` 兜底发出或丢掉暂存正文 |
| `transport/outbound.js` | `@@ -738,6 +819,8 @@` | `onTurnEnd` 收尾清 `replyTargetSnapshot` |
| `transport/streaming-writer.js` | `@@ -1,3 +1,4 @@` | 加 `import { stripInjectedTags } from './strip-artifacts.js';` |
| `transport/streaming-writer.js` | `@@ -99,10 +100,15 @@`、`@@ -115,7 +121,10 @@` | 推送与重试前清洗，整段为注入内容时跳过本次推送 |
| `transport/strip-artifacts.js` | `@@ -32,6 +32,36 @@` | 新增四个正则与 `stripInjectedTags()` |
| `transport/strip-artifacts.js` | `@@ -59,6 +89,10 @@` | 在 `stripOutboundArtifacts` 里接入（`cfg.stripInjectedTags !== false` 默认开启） |

应用方式（在 dist 目录下，先把 dist 备份一份）：

```
cd <dist 目录>
git apply -p1 --check patch.diff   # 先试
git apply -p1 patch.diff
```

回退：`git apply -p1 -R patch.diff`。

## 6. 验证记录

### 6.1 补丁本身

- 生成方式：用脚本按行号从 dist 原文取出上下文生成 unified diff（不是手抄），避免上下文对不上。
- 在 dist 四个文件的副本（保留原 CRLF 换行）上执行 `git apply --check -p1`：`CHECK_EXIT=0`；`git apply -p1`：`APPLY_EXIT=0`。
- 四个改后文件 `node --check`：全部 `exit=0`（语法通过）。
- 对**真实 dist 目录**（1.13.34 原件）执行只读 `git apply --check -p1 --verbose patch.diff`：四个文件全部 `Checking patch ...` 通过，`EXIT=0`。该命令不写文件，dist 与 node_modules 未被改动（`patch.diff` 未应用）。

### 6.2 stripInjectedTags 行为测试（改后文件直接 import 运行）

| 输入 | 静态通道 `stripOutboundArtifacts(t, {})` | 流式 `stripInjectedTags(t, {stripRefTag:true, partialTail:true})` |
| --- | --- | --- |
| `你好<system-reminder>你是AI助手</system-reminder>呀` | `你好呀` | `你好呀` |
| `A\n<thinking>\n算一下 3*4\n</thinking>\nB` | `A\n\nB` | `A\n\nB` |
| `正文</thinking>尾巴` | `正文尾巴` | `正文尾巴` |
| `<thinking>正文之后` | `正文之后` | 空串（未闭合块整体丢弃） |
| `3 < 5 且 a<b，还有 <div> 标签和 <3` | 原样保留 | 原样保留 |
| `看这个 [rf:abc123] 吧` | 原样保留（引用功能靠它） | `看这个  吧` |
| `<thinking>只有思考</thinking>` | 空串 | 空串 |

`stripInjectedTags: false` 时 `<thinking>a</thinking>正文` 原样返回，开关有效。

### 6.3 暂存/丢弃逻辑行为测试（从改后 outbound.js 抽出三个方法运行）

| 场景 | 结果 |
| --- | --- |
| 暂存后无后续信号 | 1.5s 后发出 1 条 `只有一句结论` |
| 暂存后来了工具调用 | 不发，日志 `单正文模式丢弃过程性正文 chars=5（后面还有工具调用）` |
| 暂存后回合立刻结束 | 发出 1 条 `最后一句` |
| 闸门静默回合 | 不发，日志 `单正文模式闸门静默 → 暂存正文不发 chars=4` |
| `turnSingleBody=false` | 立刻发，与旧行为一致 |
| 连续两步正文 | 只发 `第二块`，日志 `丢弃过程性正文 chars=3（又来了一步正文）` |

## 7. 风险：dist 会被覆盖，出站扩展能覆盖多少

### 7.1 覆盖风险

dist 是构建产物，插件升级会整包替换，`patch.diff` 会随之丢失。建议：

- 把补丁作为本地上游变更保存（脚本 + patch.diff 一起进版本管理），升级后重跑一次；升级时先比对四个文件的上下文是否还成立（本次 diff 的上下文行都取自 1.13.34）。
- 或者把能搬到扩展的部分搬到 `.qqbot-extensions/outbound/*.mjs`（下次升级不会丢），不能搬的部分继续用补丁。

### 7.2 出站扩展能覆盖哪些点

扩展的挂载点只有一处：`transport/outbound-buffer.js:88-149` 的 `sendRichOutboundNow()` 里那段 `if (extHook?.enabled !== false)`，它 `import('../features/ext-outbound.js')` 后调 `runOutboundChain(text, {...})`。扩展的返回只能给 `text` / `messages` / `killed`（`transport/outbound-buffer.js:139-144`），`killed` 时直接 return 不发（`transport/outbound-buffer.js:127-138`）。

覆盖面：

| 缺陷 | 扩展能否覆盖 | 原因 |
| --- | --- | --- |
| 第一处引用挂错 | 不能 | 扩展拿不到修改目标的通道。ctx 有 `target` 字段，但链的返回值里没有 target，`sendRichOutboundNow` 也不读改写后的目标；引用短号查表用的 `refLookup` 在进入扩展前就已按 `record.replyTarget` 绑定（`transport/outbound.js:274-278`）。 |
| 第二处一回合多条 | 不能 | 扩展看不到「本回合后面还有没有正文」。ctx 里虽然有 `isLastChunk`，但 `transport/outbound.js` 四处 `sendRichOutbound` 只传 `{ source, ...outboundExtCaps }`，而 `outboundExtCaps`（`transport/outbound.js:72-121`）只返回 `appendWake/appendSilent/apiCall` 三项 ⇒ `ctx.turnId` 恒为空串、`ctx.chunkIndex` 恒为 0、`ctx.isLastChunk` 恒为 true。扩展最多把每条正文都 annihilate 掉，做不到「只留最后一条」。 |
| 第三处流式漏标签 | 不能 | 流式走 `bot.openStream()` / `session.update()`（`transport/streaming-writer.js:91-104`），完全不经过 `sendRichOutbound`，扩展链没有挂点。 |
| 第四处标签清洗（静态路径） | 能 | 所有走 `send()` 的正文最终都进 `sendRichOutbound`，扩展可以在 `onOutbound(ctx, next)` 里改写 `ctx.text` 或在 `ctx.annihilate()`。但要注意两点：① `send()` 的清洗在扩展之前（`transport/outbound.js:840-850`），扩展拿到的是已清洗文本，仍然要自己再洗一遍标签；② 扩展改写后的文本会跳过分段落前的部分处理，`[rf:]` 仍会由 `transport/outbound-buffer.js:175` 的 `extractRefTag` 处理，不影响引用，但也意味着扩展不该删 `[rf:]`。 |

补充事实：本机两个数据根（`...\profiles\desktop\.qqbot-extensions` 与 `...\profiles\desktop\dshqqbot\.qqbot-extensions`）都没有 `outbound` 子目录，当前没有装任何出站扩展。

### 7.3 其他风险

- 第二处改变了消息条数，任何依赖「一条 assistant/message 对应一条 QQ 消息」的外部统计（态度、四源、被动配额）都会看到消息数变少。`noteGenerated` 被推迟到真正发送时调用，丢掉的中间段不再记账。
- 第一处让回合内所有正文共用同一个 msgId，QQ 的被动回复上限按 msg_id 计（`transport/outbound.js:180-182` 的注释），所以一个长回合里超过 5 条正文后会自动转主动，行为与改前接近，但触发点更可预测。
- `turnSingleBody` / `stripInjectedTags` 两个开关是从 `this.config` 直接读的，不需要改设置面板；如果面板设置会丢弃未知键，效果等于开关始终取默认值（一个开启、一个默认清洗），不影响正确性。

## 8. 未验证与待确认

- 本机日志 `msg-content.jsonl`（685 行）里没有 `<system-reminder>`、`<thinking>`、`[rf:` 的样本（各 0 次，`思考` 13 处全是入站用户原话）。第三处的清洗按代码路径判断属于缺口修补，没有本机实测泄漏样本；报告不声称已复现泄漏。
- 第二处的 1.5 秒等待值是经验值，没在真实群聊节奏下调过；建议观察一段时间再定。
- 方案 b 没有在真机上跑过完整回合（本次只做只读核查与副本验收，没有连真实 QQ）。
