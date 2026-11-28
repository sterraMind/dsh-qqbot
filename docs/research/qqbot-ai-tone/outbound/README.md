# 出站清洗模块（已实现，未装到实例）

## 做什么
只改排版，不改意思：去掉 markdown 加粗标记、行首分点符号、行内分点符号（改成逗号）、强调式引号；长消息按句号切条。
引述原话（内容以 吧/了/吗/呢/啊/呀 等语气词收尾）的引号保留，避免把正常对话改成干巴巴的陈述。

## 文件
- `clean.mjs`：`cleanText(text)`、`splitOutbound(text, max=120)`，纯函数
- `clean.test.mjs`：6 条单测，全部通过
- `effect.mjs`：在真实语料上量清洗前后的差别

## 实测效果（307 条去重后的机器人消息）
| 项目 | 清洗前 | 清洗后 |
| --- | ---: | ---: |
| markdown 加粗 | 39 处 | 0 处 |
| 分点符号 · / • | 26 处 | 0 处 |
| 引号包词 | 145 处 | 18 处（留下的是引述原话） |
| 被改动的消息 | — | 65 条 |

## 能解决哪几项指标
排版三项里解决加粗与分点（两项），引号包词压到 18 处且都是有语境的引述。**平均长度和复读这两项它管不了**，长度来自模型写多长，清洗不会把长句变短；复读要删人格示例。

## 装法（需要时）
1. 拷到实例的 `{dataRoot}\.qqbot-extensions\outbound\clean-outbound.mjs`，导出 `name` 与 `default async function onOutbound(ctx, next)`，内部调 `cleanText` 后再 `next()`。
2. QQ 里发 `/tools-reload` 让扩展生效。
3. 看 `msg-history` 新消息里还有没有 `**`、`·`。

## 限制（来自 patch/draft.md 的核实）
AI 正文走流式通道（streaming-writer 直接 openStream/update/complete），**不经过出站扩展链**；出站扩展只能盖到工具提示、轮次通知这类静态消息。要让正文也清洗，只能改 dist 的 streaming-writer（第三处补丁）或等到上游合并 PR 96。

所以这份模块现在的用处：工具提示类的加粗与分点能立刻清掉；正文的排版问题仍然靠人格里禁 markdown 那条约束。