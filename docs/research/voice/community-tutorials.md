# 社区语音教程汇总与可执行步骤

| 项目 | 内容 |
| --- | --- |
| 版本 | v1.0 |
| 日期 | 2026-12-01 |
| 用途 | 给人格化 QQ 机器人接上文字转语音与语音发送，汇总社区教程并给出照着做的步骤 |
| 依据 | community-repo.md（12 个开源仓库）与 community-cn.md（9 份中文教程、3 份官方文档） |

## 0. 结论

我们自己的插件已经铺好发送语音的链路。要补的内容只有四项：合成音频的模块、配置开关、失败回退、音频缓存。

社区里可以照抄的有三条路线。第一条是通用框架路线，用 NapCat 加 AstrBot 加 GPT-SoVITS，教程最完整。第二条是 DSH 插件路线，用 dsh-qqbot-voice，和我们插件的结构最接近。第三条是同类插件代码路线，照 master1Sun/dsh-QQbot 的 voice.ts 写生成与发送代码。

建议按顺序做。先照第三条路线打通一个最小例子，再用第一条路线调人格音色，最后把第二条路线的配置方式搬进我们插件。

## 1. 三条路线对照

| 路线 | 资料 | 强项 | 不能直接用的部分 |
| --- | --- | --- | --- |
| 通用框架 | S1 掘金《让「大肥鱼」在群里开口说话：NapCat + AstrBot + GPT-SoVITS 语音机器人搭建实录》 | 人格角色与需求一致，分层验证、SILK 转码、时序差、触发概率写具体 | NapCat 与 AstrBot 的配置不能直接搬进 DSH 插件 |
| DSH 插件 | S6 dsh-qqbot-voice、S7 yeyupiaoling 博客 | 面向 DSH 插件，配置方式可参考 | 面向上游 @tencent-connect/dsh-qqbot，补丁注入点与服务名要重新核对 |
| 同类代码 | S8 master1Sun/dsh-QQbot 的 voice.ts 与 reply.ts | 有可照抄的生成与发送代码，失败回退完整 | 只支持私聊，群聊触发规则要另定 |

## 2. 可执行步骤

### 第 1 步：先打通最小例子

照 S8 的 voice.ts 第 190 到 218 行做。调用 OpenAI 兼容的语音合成接口，请求地址是 POST {base}/audio/speech，参数 response_format 设为 wav。合成结果按文本哈希缓存成 WAV 文件。

照 S8 的 reply.ts 第 195 到 215 行发送。在私聊里调用 bot.client.sendVoice(record.target, {localPath:audioPath}, {msgId})。发送失败时改回文字回复。

我们插件里这一步不用重写。src/gateway/bootstrap.ts 第 753 到 781 行的 sendMedia 已经分发到 bot.sendVoice。要补的只是生成模块与调用点。

### 第 2 步：处理文本与长度

合成前先清洗文本。去掉 Markdown 标记、链接和表情符号。只让语音朗读可以朗读的句子，按完整句子分段。

长度按两处社区建议取较小值。S8 说长文本按 400 字上限拆分，S6 说 tts.maxChars 设 180、tts.timeoutMs 设 60000。实现时按 180 字分段，超时设 60 秒。

### 第 3 步：确认音频格式

社区资料对格式的说法有冲突。概述页说可以用 silk、mp3、wav、ogg，上传页只写 silk。要用同一个实例实测 mp3、wav、SILK 三种格式，确认哪种能发。

按 S5 的官方接口写法，上传时 file_type 设 3，拿到 file_info 后用 msg_type 7 发送。文件大小软上限 20MB，硬上限 200MB。格式不支持、每日文件容量配额用完这两种情况都有对应的错误码，排查时查 S5 文档里的错误码表。

### 第 4 步：接人格音色

按 S1 的顺序分层验证。先确认 WebUI 能出声，再确认文字回复正常，再确认语音发送正常，最后调音色。

参考音频按 S9 与 S10 准备。准备 3 到 10 秒干净的单人中文音频，先用授权音频试听，确认效果后再换正式音频。

这个人格是年轻女性角色，说话短句、反串、毒舌、傲娇。社区里没找到专门讲傲娇女声参数的教程。这一步要自己试听后调。

### 第 5 步：定触发规则

按 S1 的写法，把关键词触发和 @ 触发并列使用。不要只用低概率接话，否则机器人很少开口。

群聊触发规则要在我们插件里另定。S8 的实现只覆盖私聊，不能直接搬到群里。

## 3. 我们插件的最小改动面

| 位置 | 要做的事 |
| --- | --- |
| src/gateway/bootstrap.ts 第 753 到 781 行 | 已有 sendMedia 发语音，不用改 |
| 新增合成模块 | 调用 OpenAI 兼容接口，生成 WAV，按哈希缓存 |
| 配置接口与 schema | 补 tts 开关、接口地址、模型、音色、最大字数、超时 |
| 设置页 | 补上面几项配置的输入框 |
| 发送失败处理 | 发送语音失败时改回文字回复 |

## 4. 待确认事项

1. mp3、wav、SILK 三种格式里哪种能在我们实例上直接发，要真机试。
2. 采样率要求在社区资料里没有统一说法，要按实测结果定。
3. 人格音色要试听后定。傲娇女声的参数没有现成教程。
4. 群聊触发条件要单独定，S8 的私聊实现不能用。

## 5. 参考链接

- S1 掘金语音机器人搭建实录：https://juejin.cn/post/7706115775883149312
- S5 官方接口上传与发送写法：https://llmood.cn/tutorials/tutorial-mw1inapj
- S6 DSH Hub dsh-qqbot-voice：https://dsh-hub.cc/plugins/ChencLi819/dsh-qqbot-voice
- S7 语音插件技术博客：https://blog.yeyupiaoling.cn/article/1793786709375
- S8 master1Sun/dsh-QQbot 的 voice.ts：https://github.com/master1Sun/dsh-QQbot/blob/master/src/host/messaging/voice.ts
- community-repo.md 与 community-cn.md 的完整索引见同目录两份报告。
