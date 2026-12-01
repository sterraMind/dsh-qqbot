# 插件发送语音的本地实现面调研（只读）

| 项目 | 内容 |
| --- | --- |
| 版本 | v1.0 |
| 日期 | 2026-12-01 |
| 调研者 | lead（本地只读代码核对，voice-code/voice-impl 两个子智能体先后中断，由 lead 直接核实补写） |
| 目的 | 确认给 dsh-qqbot 插件加"发语音"能力需要改哪些地方 |
| 方法 | 只读 src 源码，逐文件核实，结论带 文件:行号 |

## 0. 结论速览

**插件已经完整实现了发语音，不需要新增消息类型，也不需要新增上传接口。** 只要给插件一个音频文件（本地路径或 URL），它就会自己走"上传 + msg_type=7 发送"这一整段。真正缺的只有"文字 → 音频文件"的 TTS 后端。

可用的触发入口有三条，都不需要改插件核心代码：
1. 模型在回复正文里写 ``[MEDIA:voice|<音频文件路径或 URL>]，富媒体解析器把它拆出来走 sendMedia。
2. 出站扩展或工具通过 caps.voice / send_media(kind='voice') 请求发送。
3. SDK 层的 bot.sendVoice 本身已就绪。

## 1. 富媒体标记解析（voice 已被识别）

文件 src/transport/rich-media.ts：
- 头部注释列了四种标记 image / video / voice / file（rich-media.ts:5-8）。
- MediaKind = 'image' | 'video' | 'voice' | 'file'（rich-media.ts:17），voice 是一等公民。
- 正则 MEDIA_RE（:25）和角括号形式 ANGLE_MEDIA_RE（:38）都把 voice 列入捕获组。
- parseOutbound()（:76-101）把正文切成 text / media 段，media 段带 kind 和 source。
- resolveSource(source, cwd)（:142-152）把 source 解析成 { kind:'url', url } 或 { kind:'localPath', path }。所以一个本地 mp3 文件路径可以直接作为 source，无需额外处理。

## 2. 中央发送分发（voice 分支已存在）

文件 src/gateway/bootstrap.ts，函数 sendMedia(target, kind, source)（:753）：
- 这是所有非文本媒体的唯一咽喉，[MEDIA] 标记和 send_media 工具都汇到这里（:754 注释）。
- kind === 'image' → bot.sendImage（:779）；kind === 'video' → bot.sendVideo（:780）；kind === 'voice' → bot.sendVoice（:781）；其余 → bot.sendFile（:782）。
- srcOpt 由 source.url 或 source.localPath 组装（:765-769），所以语音既可来自 URL 也可来自本地文件。
- 被动→主动降级（:777-809）：target 带着过期 msgId 时先去 msgId 转主动重发，失败会 warn + 落 qqbot-send-diag 日志。这条降级对 voice 同样生效。

## 3. 能力面 caps（扩展/工具侧入口）

- caps 由 makeExtCaps 现场组装（src/gateway/bootstrap.ts:1124，import 自 :47 features/ext-capabilities.js）。
- 注释明确扩展拿到的是 caps.image / voice / video / file / media，全部汇到 sendMedia（:775）。
- 也就是说出站扩展或 send_media 类工具只要请求 kind='voice' + 一个音频来源，就复用同一条发送链，不用再写发送逻辑。

## 4. SDK 发送层（bot.sendVoice 已就绪）

- bot 是 QQ SDK（tencent-connect qq-bot-api）的机器人对象，sendVoice / sendImage / sendVideo / sendFile 都是 SDK 方法。
- bot.sendVoice 内部完成 QQ 平台"先上传文件拿 file_info（file_type=3 语音）、再发消息接口带 msg_type=7"这两步（对应 api-and-tts.md 第 1.2、1.3 节的官方接口）。
- 插件侧不直接拼 HTTP，上传与格式约束都交给 SDK，插件只管给 localPath 或 url。

## 5. 与 TTS / 歌声合成的衔接点（最小改动面）

结论：**发语音在插件侧是"零新增"**。TTS 产物是一个本地音频文件（mp3 或 silk），接入方式二选一：
1. 模型侧：让模型在回复里输出 ``[MEDIA:voice|{DSH_HOME}/…/tts-输出.mp3]，resolveSource 认出本地路径，sendMedia 走 bot.sendVoice。只需在 persona / prompt 里告诉模型有这个标记可用，以及在合成完成后再发。
2. 工具 / 扩展侧：写一个薄封装——调 TTS 服务生成 mp3 到一个约定目录，然后调 caps.voice / send_media(kind='voice', localPath=该 mp3)。这属于新增一个"合成 + 发送"的小工具，不动核心发送链。

要确认的边界（交给实测，对应 api-and-tts.md 阶段 0）：
- 官方两页语音格式表述不一致（概述页 silk/mp3/wav/ogg，上传页只写 silk）。建议先发一条 mp3 实测，若报 850019 再转 silk 或降级 file_type=4 按文件发。
- 语音软限 20MB（超出降级文件消息），有每日文件容量配额（40093002），时长上限官方没给。
- 音频文件读取位置就是 resolveSource 给出的 localPath（rich-media.ts:142-152），TTS 产物放哪个目录都行，只要模型 / 工具能给出该路径。

## 6. 待确认项
- bot.sendVoice 在 SDK 里对"本地路径"是否内部做 base64 上传还是要求 http url（本仓库 dist 未展开 SDK 内部，需实测一条本地 mp3 确认）。
- 唱歌（带旋律音频）走同一 sendVoice 通道没有格式障碍，只是换 TTS 后端，本插件侧无需额外改动。
