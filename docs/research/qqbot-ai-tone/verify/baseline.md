# 改前基线（已冻结）

生成时间：2026-11-28T23:28+08:00　语料：`%USERPROFILE%\Documents\dsh-qqbot` 下三个数据根（旧根、gpt、whale）

| 指标 | 改前实测 | 目标 | 真人对照 |
| --- | ---: | ---: | ---: |
| 平均每条汉字 | 34.9 | ≤15 | 6.9 |
| ≤10 汉字占比 | 19.4%（65/335） | ≥55% | 76.7% |
| 引号包词次数 | 79（37 条消息） | 0 | 0 |
| markdown 加粗次数 | 39（10 条消息） | 0 | 0 |
| 含重复片段占比 | 87.8% | ≤50% | 37.3% |
| 我认 / 实锤 / 收口 | 10 / 5 / 3 = 18 | ≤2 | 1 / 0 / 0 |

样本：机器人 335 条（11702 汉字），真人 322 条（2016 汉字），群内另一个机器人 234 条。

## 文件
- `before/metrics.json`：全量指标（含每实例、每日期、每群聊、禁词明细、片段样本）
- `before/samples.md`：抽样消息
- `compare.mjs`：拿两份 metrics.json 出六项对照表并判定

## 改后怎么算
```
node ../corpus/analyze.mjs --root %USERPROFILE%\Documents\dsh-qqbot --out ./after --since 2026-11-29
node compare.mjs ./before/metrics.json ./after/metrics.json
```
`--since` 换成实际重启后的日期；`--freeze` 不传就不锁定文件清单，只按时间窗口取。

## 判定
六项里至少四项达标且人工抽查没有变傻，算这一版可用；长度和排版如果只靠人格没达标，再把出站切条与清洗一起装。