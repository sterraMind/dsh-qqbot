# QQ 机器人 AI 味与错位问题：四份交付

目标：查清聊天回复的 AI 味从哪来，并给出可执行的改法；顺带把引用挂错、一回合发多条两个缺陷的补丁草案备好。

| 文件 | 内容 | 一句话结论 |
|---|---|---|
| [corpus/report.md](corpus/report.md) | 911 条语料的量化统计，14 节 | AI 味主要在排版、句长、复读，不在词 |
| [web/notes.md](web/notes.md) | 15 个来源的调研，含 6 个英文 | 禁词表会递词，拦截要放在发出前 |
| [attr/attr.md](attr/attr.md) | 四个来源分开算账 | 长句与排版、复读、六个词、互抄 |
| [persona/gpt-prefix.draft.md](persona/gpt-prefix.draft.md) | gpt 人格改写草稿，可直接替换 2174–2223 行 | 五处改动，短语清单不动 |
| [persona/whale-prefix.draft.md](persona/whale-prefix.draft.md) | whale 人格改写草稿，替换 2809–2856 | 六处改动，补工具纪律 |
| [persona/changes.md](persona/changes.md) | 改动清单、取舍理由、回退方法 | 为什么不写禁词表 |
| [patch/draft.md](patch/draft.md) | 引用挂错与一回合多条的最小补丁 | 方案 b 快照，13 个改动块已在副本验收 |
| [verify/plan.md](verify/plan.md) | 改前后怎么量、怎么判 | 六项指标，真人基准当靶子 |

## 三个最该先看的数字

1. 机器人平均一条 34.9 个汉字，真人 6.9 个。
2. 87.8% 的机器人消息含出现 3 次以上的片段，真人 37.3%。
3. 引号包词、加粗、分点，机器人 79 / 39 / 25 次，真人全部 0 次。

## 还没做的

- 出站清洗脚本（去加粗、去分点、切条、词替换）只有设计，没写代码。
- dist 补丁没装，dist 一个字节没动。
- 语料只有 11-27 和 11-28 两天，趋势只能看两天。