# whale 预设语音音色选型调研

| 项 | 值 |
| --- | --- |
| 版本 | v1.0 |
| 日期 | 2026-12-01 |
| 调研人 | voice-timbre |
| 任务编号 | voice-timbre |
| 所属树 | tree-7fedacd4c45cdcef（分支规范化与语音唱歌功能调研） |
| 输出文件 | docs/research/voice/timbre-selection.md |
| 配套文档 | docs/research/voice/api-and-tts.md、docs/research/voice/plugin-implementation.md |
| 调研对象 | whale 预设，可爱搞笑胖子人格的 QQ 机器人 |

本报告只讨论“音色怎么选”。插件发送语音的链路已经支持 `msg_type=7` 与 `bot.sendVoice`，这个结论沿用同目录的 [api-and-tts.md](api-and-tts.md) 与 [plugin-implementation.md](plugin-implementation.md)，本报告不再重复。TTS 后端按既有结论执行：本地 GPU 环境优先 CosyVoice 2/3，没有 GPU 时降级 Edge-TTS；音色克隆和唱歌用 GPT-SoVITS，固定歌曲库可用 DiffSinger。

## 0. 结论速览

| 场景 | 推荐声线方向 | 实现工具 | 必备素材 |
| --- | --- | --- | --- |
| 日常念白 | 中低音区、圆润饱满、带一点鼻音的少年音或青叔音；语速比正常慢一档，尾音略上扬，听感憨厚但吐字清楚 | CosyVoice 2/3 零样本复刻；需要固定声线时用 GPT-SoVITS 少样本训练 | 3 到 10 秒干净单人中文人声作参考；训练用素材准备 1 到 3 分钟，同一人声，无伴奏、无混响，逐句标注文字 |
| 唱歌 | 中低音区、音域跨度不要太大；优先轻快歌曲，避开长音和强腹式唱腔 | GPT-SoVITS 歌声合成；固定歌曲库可用 DiffSinger | 30 到 60 分钟干净清唱，覆盖目标歌曲音域，没有伴奏，采样率不低于 16kHz |
| 无 GPU 降级 | 少年男声或青年男声，带 cheerful、embarrassed 风格 | Edge-TTS，优先 `zh-CN-YunxiNeural`，备选 `zh-CN-YunxiaNeural` | 不需要素材，选好音色、风格和语速即可 |

现有资料没有给出这个具体人格的性别、年龄感和性格关键词清单，所以以上方向按“可爱搞笑胖子”做首选假设。如果用户确认是女性设定，应改走少萝音或少女音方向，见第 5 节。

## 1. 音色克隆需要什么参考音频素材

### 1.1 GPT-SoVITS

| 指标 | 可用做法 | 来源 |
| --- | --- | --- |
| 最低素材量 | 官方 README 写明零样本 TTS 输入 5 秒人声样本；少样本微调建议 1 分钟。 | [GPT-SoVITS 官方 README](https://raw.githubusercontent.com/bilibili/GPT-SoVITS/main/README.md) |
| 训练素材量 | 社区教程建议 1 到 2 分钟即可，更长更好。 | [GPT-SoVITS 入门教程](https://vocus.cc/article/6658bbaafd89780001267ae5) |
| 切片长度 | 社区教程要求切分片段不超过 20 秒；推理参考音频建议 5 秒，太长的参考音频会让效果不稳定。 | [GPT-SoVITS 入门教程](https://vocus.cc/article/6658bbaafd89780001267ae5) |
| 采样率与格式 | 社区建议 16kHz 或 24kHz，推荐 24kHz，16bit PCM。 | [百度智能云：GPT-SoVITS 使用教程](https://cloud.baidu.com/article/4336428) |
| 信噪比与环境 | 社区建议信噪比不低于 35dB，无回声和混响。 | [百度智能云：GPT-SoVITS 使用教程](https://cloud.baidu.com/article/4336428) |
| 单段长度与总时长 | 社区建议单段 3 到 15 秒，总时长至少 3 分钟。 | [百度智能云：GPT-SoVITS 使用教程](https://cloud.baidu.com/article/4336428) |
| 是否要无伴奏 | 必须先把人声和伴奏分开，带伴奏的素材会让训练结果不可用。WebUI 自带 UVR5 人声分离工具。 | [GPT-SoVITS 入门教程](https://vocus.cc/article/6658bbaafd89780001267ae5) |
| 文本对齐 | 训练文本的标点和停顿要和音频一致，文字写错或停顿对不上会让发音不稳。 | [GPT-SoVITS 入门教程](https://vocus.cc/article/6658bbaafd89780001267ae5) |
| 数据集格式 | 官方 WebUI 使用 `vocal_path|speaker_name|language|text` 格式。 | [GPT-SoVITS 官方 README](https://raw.githubusercontent.com/bilibili/GPT-SoVITS/main/README.md) |

官方项目对信噪比数值的明确要求**没找到**。上表里的 35dB 来自社区教程，只能作为实操参考。

常见失败原因按来源归纳如下：素材里有伴奏或其他人声；房间回声和混响明显；切片超过 20 秒；推理参考音频超过 5 秒；文字稿和音频内容不一致；标点停顿对不上；不同片段音量波动太大。依据来自 [GPT-SoVITS 入门教程](https://vocus.cc/article/6658bbaafd89780001267ae5) 与 [百度智能云：GPT-SoVITS 使用教程](https://cloud.baidu.com/article/4336428)。

### 1.2 CosyVoice

| 指标 | 可用做法 | 来源 |
| --- | --- | --- |
| 复刻模式 | WebUI 列出“预训练音色”“3s极速复刻”“跨语种复刻”“自然语言控制”四种模式。 | [CosyVoice WebUI 源码](https://raw.githubusercontent.com/FunAudioLLM/CosyVoice/main/webui.py) |
| 参考音频时长 | WebUI 界面提示音频不超过 30 秒；3s 极速复刻模式按 3 秒设计。 | [CosyVoice WebUI 源码](https://raw.githubusercontent.com/FunAudioLLM/CosyVoice/main/webui.py) |
| 采样率 | WebUI 标注采样率不低于 16kHz，代码里 `prompt_sr=16000`；低于该值会提示采样率问题。 | [CosyVoice WebUI 源码](https://raw.githubusercontent.com/FunAudioLLM/CosyVoice/main/webui.py) |
| 文本对齐 | WebUI 要求 prompt 文本与音频内容一致。 | [CosyVoice WebUI 源码](https://raw.githubusercontent.com/FunAudioLLM/CosyVoice/main/webui.py) |
| 情绪与语速控制 | CosyVoice README 写明 instruct 模式可以控制情绪、语速和音量。 | [CosyVoice 官方 README](https://raw.githubusercontent.com/FunAudioLLM/CosyVoice/main/README.md) |

CosyVoice 官方对参考音频信噪比和混响的量化要求**没找到**。实操时直接沿用 GPT-SoVITS 的素材标准即可：单人、干净、无伴奏、无混响。

## 2. 中文音色分类与角色适配

中文配音社区常用的声线分类见 [百度经验的声线分类说明](https://jingyan.baidu.com/article/e4d08ffd74b8c60fd2f60de2.html)。女声分为萝莉、少萝、少女、少御、御姐、御妈、大妈；男声分为正太、少年、青受、青年、青攻、青叔、大叔。同文写明正太偏稚嫩且可爱，少年音吐字清晰并略带稚嫩，青叔尾音低沉磁性，大叔音浑厚饱满低沉。

| 声线 | 听感要点 | 适合的角色设定 |
| --- | --- | --- |
| 正太 | 稚嫩、带一点阳刚感、可爱 | 小男孩、年幼角色 |
| 少年音 | 吐字清晰、略稚嫩 | 学生、年轻主角、亲和型角色 |
| 青年男声 | 自然、年龄感居中 | 普通成年男性、旁白 |
| 青叔音 | 尾音低沉磁性 | 稳重但不高冷的角色、搞笑反差角色 |
| 大叔音 | 浑厚饱满、低沉 | 成熟男性、长辈、力量型角色 |
| 萝莉 | 音高高、幼态明显 | 幼女角色 |
| 少女音 | 清亮、年轻 | 年轻女性角色 |
| 御姐音 | 成熟、稳定 | 成熟女性角色 |

“可爱搞笑胖子”在配音实践里更接近憨厚喜剧声线。高音童声不符合这个方向。[CastDub 的卡通角色配音说明](https://castdub.com/zh/voices/cartoon-character-voice-generator) 写明卡通喜剧依靠音色对比，又慢又大的角色搭配又快又小的角色才容易出效果，全部角色都从同一条又窄又好听的中性音色里挑会让角色发糊。[Noiz AI 的熊大音色页](https://noiz.ai/lp/zh/voice/xiong-da-voice-dd534ebd) 把这类声音描述为“憨厚洪亮、自带喜剧感”，常用于搞笑短视频、角色二创和游戏配音。

针对“可爱搞笑胖子人格”的中文系统声线研究**没找到**。上面两条来源只能支持“憨厚、洪亮、语速偏慢、有喜剧感”这个方向，不能直接证明某个分类最适合这个人格。

## 3. Edge-TTS 与 CosyVoice 内置的中文声线

### 3.1 Edge-TTS

edge-tts 项目通过 `--list-voices` 列出音色，用 `--voice` 选择音色，用 `--rate` 和 `--pitch` 调整语速与音高。edge-tts 项目调用 Edge 在线服务，不属于离线引擎，依据见 [edge-tts 官方 README](https://raw.githubusercontent.com/rany2/edge-tts/master/README.md)。下表音色与风格来自微软官方的 [语音服务语言支持页](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=tts)。

| 音色 ID | 中文名 | 性别 | 官方风格或角色 | 适配说明 |
| --- | --- | --- | --- | --- |
| `zh-CN-YunxiNeural` | 云希 | 男 | cheerful、embarrassed、chat、narration-relaxed；角色 Boy、Narrator、YoungAdultMale | 少年感和青年感都有，带 cheerful 和 embarrassed 风格，最贴近憨厚搞笑男声 |
| `zh-CN-YunxiaNeural` | 云夏 | 男 | cheerful、calm、affectionate、excited、surprised 等 | 活泼程度高，适合更外向的搞笑语气 |
| `zh-CN-YunjianNeural` | 云健 | 男 | cheerful、sports-commentary、documentary-narration | 偏解说和体育解说，适合热血或夸张播报 |
| `zh-CN-YunyangNeural` | 云扬 | 男 | newscast、newscast-casual、customerservice | 偏新闻和客服，憨厚感弱 |
| `zh-CN-XiaoxiaoNeural` | 晓晓 | 女 | cheerful、affectionate、chat、excited 等 | 女声里风格最丰富，适合活泼女性角色 |
| `zh-CN-XiaoyiNeural` | 晓伊 | 女 | affectionate、embarrassed、gentle、cheerful | 温柔可爱方向，适合少女角色 |
| `zh-CN-XiaoshuangNeural` | 晓双 | 女，童声 | chat | 儿童角色，听感偏小 |
| `zh-CN-XiaoyouNeural` | 晓悠 | 女，童声 | 官方未列风格 | 儿童角色，听感偏小 |
| `zh-CN-liaoning-XiaobeiNeural` | 辽宁小北 | 女 | 东北方言 | 方言角色可用 |
| `zh-CN-shaanxi-XiaoniNeural` | 陕西小妮 | 女 | 陕西方言 | 方言角色可用 |

偏可爱或活泼的候选是云希、云夏、晓晓、晓伊；偏搞笑反差的候选是云希和云夏。云健也带 cheerful 风格，但解说属性更明显。晓双和晓悠是童声，只有当人格明确是儿童设定时才适合。

### 3.2 CosyVoice

[Xinference 的 CosyVoice 模型说明](https://inference.readthedocs.io/zh-cn/v1.6.1/models/model_abilities/audio.html) 列出预训练音色：`中文女`、`中文男`、`日语男`、`粤语女`、`英文女`、`英文男`、`韩语女`。[CosyVoice WebUI 源码](https://raw.githubusercontent.com/FunAudioLLM/CosyVoice/main/webui.py) 又通过 `list_available_spks()` 从模型读取音色名单。

内置音色里**没找到**单独标注“可爱”“活泼”“搞笑”的中文声线。CosyVoice 2/3 的主要办法是用 3 秒极速复刻从参考音频克隆音色，再用自然语言控制调整情绪和语速。因此可爱搞笑声线需要用户提供参考音频，不能只靠内置音色名称挑选。

## 4. 唱歌场景的素材与声线要求

[so-vits-svc 实战文章](https://xnum.github.io/2024/04/so-vits-svc/) 写明歌声合成素材总计需要 30 分钟到 1 小时，材料要干净，音域覆盖要广。文章同时写明素材里有伴奏时结果完全没法用，音域覆盖不够时某些音高会哑掉。文章还指出强腹式唱腔歌曲的长音和换气会消失或破碎，轻快歌曲在后期处理后差异很小。

[so-vits-svc 4.0 官方中文说明](https://raw.githubusercontent.com/justinjohn0306/so-vits-svc-4.0/4.0/README_zh_CN.md) 写明歌声转换不要启用自动 f0 预测，否则会严重跑调。GPT-SoVITS 与 so-vits-svc 属于同一类歌声转换思路，使用歌声功能时应检查同类参数。

| 问题 | 原因 | 规避办法 |
| --- | --- | --- |
| 某些音高发哑 | 训练素材的音域不够广 | 素材覆盖目标歌曲的最低音和最高音 |
| 声音里有伴奏残留 | 没有先做 UVR5 人声分离 | 训练前分离人声，只保留干净人声 |
| 长音和换气破碎 | 歌曲需要强腹式唱腔 | 先选轻快歌曲，避开长音密集的曲目 |
| 明显跑调 | 启用了自动 f0 预测 | 关闭自动 f0 预测 |
| 合成结果单薄 | 模型输出本身缺少厚度 | 后期加压缩和混响，再把伴奏音量调平衡 |

容易翻唱成功的是音域跨度不大、以中低音区为主、咬字清楚的声线，搭配轻快歌曲更容易得到自然结果。容易出现破音或不自然的是素材音域窄、需要高音支撑、歌曲带强腹式长音的组合。依据来自 [so-vits-svc 实战文章](https://xnum.github.io/2024/04/so-vits-svc/)。

按“青年男声”“少女音”“正太”逐类给出的 GPT-SoVITS 翻唱成功率数据**没找到**。目前只能按素材干净程度和音域覆盖判断，不能按声线分类给出成功率排序。

## 5. 综合建议

### 5.1 念白

首选方向是中低音圆润少年音或青叔音，语速放慢，尾音略上扬，带一点鼻音。这个方向能把“胖子”的憨厚感和“可爱搞笑”的反差放在同一个声线里。CastDub 强调角色之间要有音高和语速对比，所以这个人格的语速应当明显慢于群里其他角色的声线，不要挑一条普通好听的中性音色。

实现方式按环境分三档：

1. 有本地 GPU 并且要固定声线时，用 GPT-SoVITS 少样本训练。准备 1 到 3 分钟同一人声的干净中文素材，采样率 24kHz，单段 3 到 15 秒，无伴奏、无混响，逐句写对文字和标点。
2. 有本地 GPU 但只需要快速上线时，用 CosyVoice 2/3 的 3 秒极速复刻。准备 3 到 10 秒干净参考音频，文字逐字对齐。再用自然语言控制加“开心”“慢一点”这类指令。
3. 没有 GPU 时，用 Edge-TTS 的 `zh-CN-YunxiNeural`，加 `cheerful` 或 `embarrassed` 风格，语速调低一点，音微调低一点。备选 `zh-CN-YunxiaNeural`。

如果用户确认人格是女性设定，改用少萝音或少女音。Edge-TTS 对应 `zh-CN-XiaoyiNeural`，加 `affectionate` 或 `cheerful` 风格。CosyVoice 2/3 继续用参考音频克隆，参考音频换成同一角色方向的女声素材。

### 5.2 唱歌

唱歌用 GPT-SoVITS，素材准备 30 到 60 分钟干净清唱，采样率不低于 16kHz，覆盖目标歌曲的最低音和最高音，素材里不能有伴奏。曲目优先选轻快、中低音区、长音少的歌。合成时关闭自动 f0 预测，输出后加压缩和混响补厚度。要唱固定几首歌并且追求稳定，可以用 DiffSinger 建固定歌曲库，这条路径沿用同目录 [api-and-tts.md](api-and-tts.md) 的既有结论。

### 5.3 需要用户补充的信息

现有信息不足以把声线定死。请用户补充以下七项：

1. 角色性别，是男声、女声，还是童声。
2. 年龄感，是幼态、少年、青年，还是中年。
3. 性格关键词，例如憨厚、爱顶嘴、爱起哄、胆小、毒舌。
4. 是否要求全群固定一条声线，还是允许不同场景换声线。
5. 是否能提供一条现成参考音频，以及这条音频是否干净、无伴奏。
6. 是否接受男声承担搞笑胖子设定。
7. 唱歌目标歌曲的音域范围，或者至少给出几首目标歌曲。

## 6. 来源清单

1. [GPT-SoVITS 官方 README](https://raw.githubusercontent.com/bilibili/GPT-SoVITS/main/README.md)
2. [GPT-SoVITS 入门教程](https://vocus.cc/article/6658bbaafd89780001267ae5)
3. [百度智能云：GPT-SoVITS 使用教程](https://cloud.baidu.com/article/4336428)
4. [CosyVoice 官方 README](https://raw.githubusercontent.com/FunAudioLLM/CosyVoice/main/README.md)
5. [CosyVoice WebUI 源码](https://raw.githubusercontent.com/FunAudioLLM/CosyVoice/main/webui.py)
6. [Xinference CosyVoice 模型说明](https://inference.readthedocs.io/zh-cn/v1.6.1/models/model_abilities/audio.html)
7. [微软语音服务语言支持页](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=tts)
8. [edge-tts 官方 README](https://raw.githubusercontent.com/rany2/edge-tts/master/README.md)
9. [百度经验的声线分类说明](https://jingyan.baidu.com/article/e4d08ffd74b8c60fd2f60de2.html)
10. [CastDub 卡通角色配音说明](https://castdub.com/zh/voices/cartoon-character-voice-generator)
11. [Noiz AI 熊大音色页](https://noiz.ai/lp/zh/voice/xiong-da-voice-dd534ebd)
12. [so-vits-svc 实战文章](https://xnum.github.io/2024/04/so-vits-svc/)
13. [so-vits-svc 4.0 官方中文说明](https://raw.githubusercontent.com/justinjohn0306/so-vits-svc-4.0/4.0/README_zh_CN.md)

## 7. 调研限制

本次调研优先使用 crawl4ai 抓取网页。DuckDuckGo HTML 页两次返回验证码，已停止使用该入口。CSDN 的一篇文章两次返回安全验证页，未取到正文，相关结论改用其他来源支撑。GPT-SoVITS 中文语雀文档抓取结果为空，未作为依据。网络抓取失败的来源没有写入结论。
