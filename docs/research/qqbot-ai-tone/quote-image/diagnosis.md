# 机器人看不到被引用图片：诊断报告

日期：2026-11-28　范围：插件 @zaofan/dsh-qqbot（部署版 1.13.34），实例 im-qqbot-2（gpt）、im-qqbot-3（whale）

## 结论
被引用的图片看不到图，是三个原因叠在一起：

1. 提示文案点名了两个不存在的工具。`dist/transport/inject-rules.js:17` 的内置读图提示写「请直接把它交给桥接视觉工具（modlens_read_image / analyze_image）」。这两个工具在本机都不存在；真正能读图的工具是 DSH 内置的 `read_image`。
2. 引用图不会触发读图提示。`inject-rules.js:25-27` 的 `hasImage(msg)` 只看当前消息自己的附件；`applyInjectRules(body, msg, ...)`（`inject-rules.js:74`，调用点 `transport/inbound.js:289`、`gateway/debounce.js:273`）做条件匹配时用的是 `msg.content`，而引用块只存在于拼好的 `agentBody` 里。只引用图、自己不附图的消息，一条提示都拿不到。
3. 该鲸鱼人格实例连 `read_image` 都没有。`cordis.patch.yml` 的 preset-whale（L2795）plugins 只有 persona（L2803）和 tool-web（L2860）；而 `read_image` 由 `@deepseek-ai/dsh-tool-fs` 注册（asar 内 `applyReadImageTool`），gpt 预设（L2163）在 L2237 挂了它，该实例没挂。

## 证据

- whale 实例 `thinking-log.jsonl`：turn 15 step 1「pass this image to a bridge vision tool (modlens_read_image / analyze_image). Let me try to find that tool.」；step 2「Neither found the vision tool... search gain_qq_tools」；step 3「not in the list of QQ extension tools」；turn 16 step 2「The modlens_read_image tool doesn't exist as an MCP tool. Let me try "analyze_image"」；step 7「Playwright is blocking the file:// protocol」；step 9「...the windows PowerShell tool timed out」。整轮都在找不存在的工具。
- 两个实例的 `ext-tools-index.json` 只有 bing_search / qq_send / session_send / sessions_list 四个扩展工具，没有那两个名字。
- gpt 实例 `thinking-log.jsonl` 里有成功用例：「In the read_image I did earlier, I was able to confirm a decent chart」——它挂了 dsh-tool-fs，所以能读。
- 引用图的通路本身是好的：`transport/quote-images.js:61` `prefetchQuoteImages` 会把被引图下载到 `{dataRoot}/.qqbot/referenced`；`transport/inbound.js:1447` `buildQuoteBlock` 调 `describeQuoteAttachment`（`inbound.js:1514`），输出一行 `📷 被引用的图片: <本地路径>`（L1530）。
- 现场：gpt 与 whale 两个 dataRoot 下都没有 `.qqbot/referenced` 目录（只有旧 dataRoot `%USERPROFILE%\Documents\dsh-qqbot\dshqqbot` 下有 1 张，2026-11-27 20:10）。说明被引图预取在这两个新实例上还没落过盘，需要连同第 2 条一起验证。
- 配置项：`config.js:334` `imageHint` 默认 true（关掉就完全不注入读图提示）；`config.js:333` `injectRules` 支持按实例配置规则，规则命中后追加 `[系统提示] <prompt>`（`inject-rules.js:88`）。

## 修复选项

### A. 只改提示文案（配置层，不动 dist、不动预设）
给 `qqbot-settings/desktop/im-qqbot-2.json` 与 `im-qqbot-3.json` 各加一条 `injectRules`，条件 `hasImage: true`，prompt 改成：

```
上方消息里的图片会给出地址（本地文件路径，下载失败时是 QQ 链接）。请用 read_image 工具读这个路径看图，不要只复述地址。
```

覆盖内置那条（`inject-rules.js:77-78`：存在启用的 hasImage 规则时不再追加内置兜底）。生效要重载插件或重启宿主。
覆盖范围：只对「当前消息自己带图」有效。引用图仍然没有提示。

### B. A + 引用块也补提示（改 dist）
在 `inject-rules.js` 的 `applyInjectRules` 里加一条判定：`body` 中出现 `📷 被引用的图片: `（正则见 `transport/quote-text.js:105` 的 `ATT_LINE_RE`）时，同样追加那句提示（同一轮只加一次，算进 1500 字符预算）。
改前把 `dist/transport/inject-rules.js` 备份到 `%USERPROFILE%\Documents\dsh-qqbot\` 下带日期的文件名；插件升级会覆盖，需要重打。

### C. B + 给该实例加读图工具（改预设）
在 `cordis.patch.yml` 的 preset-whale plugins 里加：

```
          - id: tool-fs
            name: '@deepseek-ai/dsh-tool-fs'
```

这一步会让该实例拿到 read / write / edit / glob / grep / read_image 一整套文件工具，作用范围是它自己的 cwd（`%USERPROFILE%\Documents\dsh-qqbot\whale`）。群里有不受信任的人，写权限会扩大提示注入的影响面。

## 验证方法

1. 重载后先在群里发一张图（自己带图），看回复有没有描述内容而不是复述路径；whale 实例 `thinking-log.jsonl` 里应出现 `read_image` 的调用记录。
2. 再引用一张图发一句话，看是否也能描述；同时看 `{dataRoot}/.qqbot/referenced` 是否出现新文件。
3. 失败时按 thinking-log 的 turn/step 定位是「提示没注入」还是「工具不存在」。
