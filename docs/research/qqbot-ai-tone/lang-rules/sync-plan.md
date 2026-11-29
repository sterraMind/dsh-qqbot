# 全局语言规范与禁词表同步进机器人预设

日期：2026-11-29。来源：%USERPROFILE%\AppData\Local\scoop\persist\deepsek-harness-pre\AGENTS.md（v0.3.1，2026-11-29）第 2 条语言规范与「禁词列表」整节。用户指令（m06676）：把全局 Agents.md 里的语言规范和禁词表同步到机器人预设里面。

## 为什么必须放进预设

机器人在 QQ 里发言的语气由 preset-gpt 与 preset-whale 两个 persona prefix 控制（profiles\desktop\cordis.patch.yml：preset-gpt 在 2163 行起，persona prefix 在 2173-2223；preset-whale 在 2795 行起，persona prefix 在 2808-2860）。全局 AGENTS.md 只约束宿主会话，机器人会话读不到它，所以必须把语言规范抄进 persona prefix。

## 三类内容的处理方式

1. 语言规范（AGENTS.md 第 2 条的通用部分：主谓宾完整、不用意象与比方、不缩写词汇、避免直译）抄成预设里的「-语言纪律」节。
2. 禁词列表抄成清单放进「-语言纪律」。之前调研（见 ../attr/attr.md 与 ../persona/changes.md）的结论"禁词表不要写进人格"针对的具体问题是：示例短语清单（难绷/闹麻了等）与禁令文字同段出现时，模型连禁令带示例一起照抄；这次只加清单本身，不动示例节，禁令写成明确指令（"出现就换普通说法"）。禁令是第一道防线，出站清洗（../outbound/）仍是第二道防线，两者不冲突。
3. 与 QQ 聊天语境无关的条款不抄：网络搜索规则（第 1 条）、删除文件规则（第 3 条）、临时文件路径（第 4 条）、开发流程（第 5/6/7 条）、话术复核（第 9 条）。机器人已有自己的工具纪律（gpt 预设 2219-2223 行）。

## 追加块内容

见 persona-add-gpt.txt 与 persona-add-whale.txt（两份内容相同，均两行：禁用说法清单 + 说话方式）。追加块本身先过了 lint：叙述行不含禁词（清单行除外）、没有照抄反例句子（调研结论：引用坏句子会把坏句子交给模型）。

## 落地方式

apply-langrules.mjs：向 preset-gpt 与 preset-whale 的 persona prefix 末尾各插入「-语言规范」节（12 行：4 行表达规范 + 7 行分系禁词清单 + 1 行空行），缩进自动对齐各预设正文；--write 前自动备份；CFG 环境变量可指定副本试跑。

追加块内容见 persona-add-gpt.txt 与 persona-add-whale.txt（两份相同）。第一版只有 3 行摘要（2026-11-29 16:04 写入），用户 (m06742) 指出太少，要求全量禁词表与语言规范都进去；第二版扩成 12 行并把第一版删除（备份 .bak-dedupe-2026-11-29T08-13-56）。

## 验证记录（2026-11-29 第二版）

1. 副本试跑：插入位置正确，没碰 plugins 列表。
2. YAML 校验（!!js 标签行替换占位符后 safe_load）：3780 行通过。
3. lint：叙述行无禁词命中。
4. 最终落盘：preset-gpt 的「-语言规范」在 2225-2240 行，preset-whale 在 2872-2883 行；残留旧块 0 处。
5. 写入的备份链：.bak-langrules-2026-11-29T08-04-52（改前原件）→ .bak-langrules-2026-11-29T08-12-47（第一版加 8 行后）→ .bak-dedupe-2026-11-29T08-13-56（第二版删重前）。

## 生效条件

需要重启 DSH；/new 开新会话后新 persona 才进入上下文。

## 2026-11-29 19:45 复核

- 配置里的语言规范块已经写进去了：`profiles/desktop/cordis.patch.yml` 第 2295 行起是 preset-gpt 的「-语言规范（QQ 会话必须遵守）：」，第 2965 行起是 preset-whale 的同名块。
- 宿主把配置重新序列化之后，preset-gpt 的 persona prefix 从块标量（prefix: |）变成了双引号标量（prefix: "…"），内容里的换行写成 \n。因此 apply-langrules.mjs 现在会在 preset-gpt 上报「块内 prefix 是双引号标量（宿主重写过配置），需要手工追加」，不再误报「块内没有 prefix 块」。preset-whale 的 prefix 仍是块标量，脚本对它照旧可用。
- 这次复核没有改配置文件，只改了脚本的报错提示，并把脚本里的本机路径改成用 DSH_HOME 环境变量拼。