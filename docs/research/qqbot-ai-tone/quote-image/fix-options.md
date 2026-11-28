# 被引用图片看不到：三个修法（都还没装）

## 事实
- 读图提示的文案写的是 `modlens_read_image / analyze_image`，两个工具都不存在；真实工具是 `read_image`（DSH 内置，由 `@deepseek-ai/dsh-tool-fs` 提供，跟 read/write/edit 一起给）。
- 两个实例的扩展工具表里只有 bing_search / qq_send / session_send / sessions_list，没有视觉工具。
- 引用块（`📷 被引用的图片: <本地路径>`）只拼在 agentBody 里，`msg.content` 没有它；而注入规则的条件匹配只看 `msg.content`（`inject-rules.js:75`），所以只引用图片、自己不配图的消息拿不到提示。
- 该实例的预设没有挂 `dsh-tool-fs`，所以它的会话里连 `read_image` 都没有；GPT 预设挂了，thinking-log 里有成功读图的记录。

## A. 只改提示文案（改实例设置，不动代码）
在 `qqbot-settings\desktop\im-qqbot-2.json` 和 `im-qqbot-3.json` 里加 `injectRules`：
```json
"injectRules": [
  {
    "id": "image-read",
    "enabled": true,
    "conditions": { "hasImage": true, "hasLink": false, "contentRegex": "", "contentKeywords": [], "matchScope": "any" },
    "prompt": "上方消息里的图片会给出地址（本地文件路径；下载失败时是 QQ 链接）。用 read_image 工具直接打开这个路径看内容再回答，不要只复述地址，也不要去找 modlens_read_image、analyze_image 这类工具。"
  }
]
```
作用：自己发图的消息能正确读图。**引用别人的图仍然是空**，因为条件匹配看不到引用块。

## B. A 再改一处 dist，让引用块也参与条件匹配
补丁 `option-b-inject-rules.patch`（已对当前 1.13.34 的 dist 验证：`git apply --check` 通过，打完 `node --check` 通过）。改动只有一行：
```js
const text = [msg.content ?? '', body].filter(Boolean).join('\n');
```
再在 `injectRules` 里加第二条：
```json
{
  "id": "quoted-image-read",
  "enabled": true,
  "conditions": { "hasImage": false, "hasLink": false, "contentRegex": "📷 被引用的图片", "contentKeywords": [], "matchScope": "any" },
  "prompt": "被引用的那条消息带图，路径在上面的引用块里。用 read_image 打开那个路径看图，再针对图里的内容回答。"
}
```
作用：自己发图和引用别人的图都能拿到提示。

## C. B 再给该实例挂文件工具
`cordis.patch.yml` 的 `preset-whale` 插件列表里加：
```yaml
          - id: tool-fs
            name: '@deepseek-ai/dsh-tool-fs'
```
（缩进照抄 preset-gpt 里 L2237 那两行。）作用：该实例会话里出现 `read_image`。不加这条，它拿到路径也读不了。

## 装法与回滚
（补丁可以用 `quote-image\install-patch.ps1` 一并打，带备份与 -Rollback；副本上已验证通过。）
1. 改实例设置：直接编辑 `im-qqbot-2.json` / `im-qqbot-3.json`，改完重启对应实例进程（或者等下一次配置重载）。
2. 打补丁：`git -C <插件>\dist apply -p1 <本目录>\option-b-inject-rules.patch`；回滚 `git -C <插件>\dist apply -R -p1 ...`。改 dist 会被插件升级覆盖，升级后要重打。
3. 改预设：备份 `cordis.patch.yml` 后再加两行，重启 DSH。

## 验法
1. 群里自己发一张图，问「图里是什么」，看它能不能说出来。
2. 引用别人的图再问一次，同上。
3. 看 `thinking-log.jsonl` 里还出现不出现 `modlens_read_image`、`analyze_image` 这类词。