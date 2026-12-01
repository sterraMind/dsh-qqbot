# 语音消息与 TTS / 唱歌合成调研报告

| 项目 | 内容 |
| --- | --- |
| 版本 | v1.0 |
| 日期 | 2026-12-01 |
| 调研者 | voice-api（子智能体，受 lead 指派） |
| 目的 | 为 dsh-qqbot 插件增加「发送语音消息」能力（文字→语音条）与后续「唱歌」能力，提供选型依据 |
| 方法 | 官方文档（bot.q.qq.com）与官方仓库（GitHub）、论文（arXiv）优先抓取核实；所有结论附来源链接；未找到之处明确标注 |

## 0. 结论速览

**一句话结论**：QQ 开放平台 v2 完整支持机器人发语音（富媒体 `msg_type=7`，语音格式 silk/mp3/wav/ogg），本插件已有 `bot.sendVoice` 通道，加「发语音」只需补上「文字→mp3」的 TTS 环节；TTS 首选 CosyVoice 2/3（本地、免费、开源 Apache 2.0、中文效果开源第一梯队、150ms 流式），无 GPU 时降级 Edge-TTS；「唱歌」作为二期，选 GPT-SoVITS 音色克隆翻唱（社区验证）或 DiffSinger（固定虚拟歌手路线），CosyVoice 官方未声明歌声能力，不采纳。

**分步路线**：
1. **阶段 0 · 通道验证**（半天）：用现有 `bot.sendVoice` 通道对测试会话发一条 TTS 生成的 mp3，确认语音条正常展示、未报 850019（不支持文件格式）。
2. **阶段 1 · 念白（TTS）**：把 CosyVoice（0.5B 模型，本地 GPU，vLLM 部署）接入为本地合成服务，输出 mp3 走插件已有的 `[MEDIA:voice]` 通道；无 GPU 环境用 Edge-TTS（零硬件、免费，但依赖非官方接口，存在失效风险）。
3. **阶段 2 · 唱歌**：按路线选择 GPT-SoVITS 少样本（1 分钟音色素材训练人格音色，做翻唱）或 DiffSinger（需要乐谱，做固定歌曲库）。
4. **边界项**：平台存在每日文件发送容量上限（错误码 40093002）、20MB 软大小限制（超出降级为文件消息）、官方文档未给出语音时长上限。

## 1. QQ 机器人平台是否支持发送语音消息

**结论：支持，无需额外权限或资质**（富媒体是发消息接口的标准能力，没找到单独的「语音权限」）。

### 1.1 消息类型与语音格式

来源：官方《富媒体概述》 https://bot.q.qq.com/wiki/develop/api-v2/server-inter/message/rich-media.html

- 语音属于「富媒体（文件上传）」：先调用文件上传接口取得 `file_info`，再在发消息接口里以 `msg_type=7` 携带 `media.file_info` 发送，接收端展示**语音条**。
- 语音支持格式：**silk / mp3 / wav / ogg**（概述页明确列出）。注意：上传接口页只写「语音支持 silk」（ https://bot.q.qq.com/wiki/develop/api-v2/autogen/api/v2_users_user_openid_files.post.html ），两页表述不一致。实践建议：TTS 产物优先发 **mp3**（免转码），若返回 850019（不支持文件格式）则转 silk 或降级 `file_type=4` 按文件发送。
- 大小上限（软/硬）：语音软限 20MB、硬限 200MB；超软限降级为文件消息，超硬限报错（850031）。
- **语音时长上限：官方文档未找到**（只给大小限制，未给时长限制）。
- **采样率要求：官方文档未明确**（只列格式）。参考：silk 是 QQ/微信语音的原生编码（SILK v3，常见 8kHz/24kbps 量级），见 https://graiax.cn/before/introduction/project/silkcoder 、 https://blog.csdn.net/gitblog_00652/article/details/152189311 、 https://github.com/iptag/silk-to-mp3-docker ；TTS 产出的 mp3（常见 24kHz 及以上）被概述页的 mp3 格式覆盖，通常无需转码。

### 1.2 上传接口（取得语音的 file_info）

- 单聊：`POST /v2/users/{user_openid}/files`，QPS 限制 50。文档： https://bot.q.qq.com/wiki/develop/api-v2/autogen/api/v2_users_user_openid_files.post.html
- 群聊：`POST /v2/groups/{group_openid}/files`，同形。
- 请求体字段：`file_type`（1=图片 png/jpg，2=视频 mp4，3=语音 silk，4=文件）、`url`（http 地址，平台下载转存）、`srv_send_msg`（true=直接发送消息并占用主动消息频次、返回消息 id；false=仅返回 `file_info`）、`upload_id`（分片上传合并用）、`file_name`、`file_data`（二进制直传，≤5MB）。
- 响应字段：`file_uuid`、`file_info`（序列化二进制，透传给发消息接口）、`ttl`（有效期秒数，0=长期有效）、`raw_url`（预签名 GET 链接，仅分片上传且为图片/视频/语音时返回）、`id`（仅 `srv_send_msg=true` 时返回）。
- 关键错误码：850018 禁言、850019 不支持文件格式、850026 URL 下载失败、850031 超过大小限制、40093002 超过今天发送文件容量上限（**存在每日文件容量配额**）。
- 大文件分片上传四步：`upload_prepare`（获得 upload_id、分片大小与预签名 URL）→ 逐片上传 → `upload_part_finish` → 带 `upload_id` 调用 files 接口合并得到 `file_info`。

### 1.3 发消息接口（携带 file_info 发送语音）

- 单聊：`POST /v2/users/{user_openid}/messages`，QPS 限制 100。文档： https://bot.q.qq.com/wiki/develop/api-v2/autogen/api/v2_users_user_openid_messages.post.html
- 群聊：`POST /v2/groups/{group_openid}/messages`，QPS 限制 100。文档： https://bot.q.qq.com/wiki/develop/api-v2/autogen/api/v2_groups_group_openid_messages.post.html
- 发语音的请求体：`{"msg_type": 7, "media": {"file_info": "<上传接口返回的 file_info>"}}`。
- 其他 `msg_type`：0=纯文本（`content`）、2=Markdown、6=输入中（仅单聊）、8=图文卡片。
- 辅助字段：`msg_id`（被动回复，60 分钟内有效）、`event_id`（场景绑定）、`message_reference`（引用回复）。

### 1.4 权限与资质

- **单独的「语音发送权限」：没找到**。富媒体是发消息接口的标准能力，机器人创建并上架后即可使用，内容需符合运营规范。
- 资质相关事实（官方 FAQ： https://bot.q.qq.com/wiki/bot_FAQ/ ）：个人主体可创建 5 个机器人，企业主体 10 个（同一企业主体共 50 个）；个人主体暂不支持公开使用（企业主体公开使用已开放），个人主体的机器人可加入创建者自己是群主/管理员的群聊、可添加开发体验用户；旧版管理端已停止审核上架，使用新版管理端（ https://q.qq.com/#/app/bot ）。
- 鉴权与 SDK：AppID + AppSecret 换取 Access Token（旧 Token 方案已废弃）；官方 SDK：Go botgo / Python botpy / NodeJs（tencent-connect 组织）。文档： https://bot.q.qq.com/wiki/develop/api-v2/dev-prepare/getting-started.html

### 1.5 本插件现状（仓库只读核对）

- 语音发送通道已具备：`src/gateway/bootstrap.ts:781` 在 `sender.sendMedia` 分派里，`kind === 'voice'` 走 `bot.sendVoice(target, srcOpt)`（kind 分别为 image/video/voice/file，对应 bot.sendImage/sendVideo/sendVoice/sendFile，分派位置在 bootstrap.ts:753 一带）。
- 触发入口已具备：`src/transport/rich-media.ts:17` 定义 `MediaKind = 'image'|'video'|'voice'|'file'`，agent 输出 `[MEDIA:voice|url|本地路径]` 标记即可触发语音发送（解析在 `parseOutbound()`）。
- SDK 为 `@tencent-connect/qqbot-connector@1.2.0`（package.json），`baseUrl` 默认 `https://api.bot.qq.com`（ `src/gateway/bootstrap.ts:206` ，可用环境变量 `QQBOT_BASE_URL` 覆盖）；源码注释（2026-10-29 实测）记录 SDK `bot.send()` 的消息体白名单只含 `msg_id/msg_type/content/markdown/ark/embed/media/keyboard/messageReference/extra`。
- 因此「发语音」的通道侧是完整的，缺的是「文字→音频文件」（TTS）与触发策略，这是阶段 1 的主要工作量。

## 2. TTS（文字转语音）方案对比

打分图例：● 强 / ◐ 中 / ○ 弱。「用户规模」用 GitHub Stars（2026-12-01 经 GitHub API 核实）；商用服务无 Stars，以官方服务页为据。

| 方案 | 成熟度 | 中文效果 | 免费 | 本地 | 开源 | 用户规模 | 社区评价 | 上手难度 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CosyVoice 2/3 | ● 2024-12 / 2025-12 两代 0.5B 模型 | ● 开源第一梯队 | ● 免费 | ● 可本地 | ● Apache 2.0 | 24587⭐ | ● 积极 | ◐ 中 |
| GPT-SoVITS | ● v2 ProPlus 持续更新 | ● 好 | ● 免费 | ● 可本地 | ● MIT | 64336⭐ | ● 活跃 | ○ 训练流程较繁 |
| fish-speech | ◐ 开源仓库 + 商业旗舰 | ● 好 | ● 开源仓库免费 | ● 可本地 | ◐ 许可标识未取到 | 33943⭐ | ● 积极 | ◐ 中 |
| Edge-TTS | ○ 非官方逆向接口 | ◐ 一般到好 | ● 免费 | ○ 在线服务 | ● MIT/LGPLv3 混合 | 12686⭐ | ◐ 便利但担忧稳定性 | ● pip 即装即用 |
| 讯飞在线 TTS | ● 商用成熟 | ● 好 | ◐ 免费试用+付费 | ○ 云端 API | ○ 闭源 | 官方服务页 | ● 稳定 | ● 需 key 与 WebSocket 接入 |
| 百度语音合成 | ● 商用成熟 | ● 好 | ◐ 免费额度+付费 | ○ 云端 API | ○ 闭源 | 官方服务页 | ● 稳定 | ● |
| 阿里 ISI/百炼 | ● 商用成熟 | ● 好 | ◐ 免费额度+付费 | ○ 云端 API | ○ 闭源 | 官方服务页 | ● 稳定 | ● |

### 2.1 CosyVoice（首选）

- 项目： https://github.com/QwenAudio/CosyVoice （原 FunAudioLLM/CosyVoice；24587⭐/2814 fork，Apache 2.0）。
- 版本：CosyVoice2-0.5B（2024-12， https://arxiv.org/abs/2412.10117 ）、Fun-CosyVoice3-0.5B-2512（2025-12， https://arxiv.org/abs/2505.17589 ）。
- 能力：9 种语言 + 18 种以上中文方言，零样本声音克隆，双向流式 150ms 延迟，instruct 控制（语言/方言/情绪/语速/音量），支持 vLLM 0.11.x+ 部署。
- 官方评测：Fun-CosyVoice3 在 test-zh 上 CER 1.21%（RL 增强版 0.81%）、说话人相似度 SS 78.0，开源第一梯队，接近闭源 Seed-TTS / MiniMax-Speech。
- 模型获取：ModelScope（iic/CosyVoice2-0.5B）与 Hugging Face（FunAudioLLM/）。
- 商用：社区认为可免费商用（ https://zhuanlan.zhihu.com/p/2074952445529276815 ）；同系列另有阿里云百炼商用服务（ https://help.aliyun.com/zh/model-studio/speech-synthesis-api-reference/ ），本地与云端两条路可互相迁移。
- 风险：需要 GPU（0.5B 模型建议本地 GPU 运行，CPU 推理偏慢）。

### 2.2 GPT-SoVITS（人格音色克隆首选）

- 项目： https://github.com/bilibili/GPT-SoVITS （64336⭐/6820 fork，MIT；原作者组织为 RVC-Boss）。
- 能力：少样本 TTS（1 分钟数据微调新音色）、零样本（5 秒样本），支持中/英/日/韩/粤。
- 部署：WebUI + Google Colab + Docker（xxxxrt666/gpt-sovits）；环境 Python 3.10–3.12 + PyTorch 2.5.1 + CUDA 12.4。
- 速度：RTF v2 ProPlus 实测 4060Ti 0.028 / 4090 0.014 / M4 CPU 0.526。
- 文档： https://www.yuque.com/baicaigongchang1145haoyuangong/ib3g1e ；在线演示：lj1995-gpt-sovits-proplus（Hugging Face Space）。
- 定位：五案里「人格音色克隆」能力最强（适合给机器人人格配固定音色），但训练与上手流程最繁。
- 备注：官方 README 未声明唱歌能力（已用关键词检索原文确认），唱歌属社区玩法，见第 3 节。

### 2.3 fish-speech

- 项目： https://github.com/fishaudio/fish-speech （33943⭐/2973 fork；组织由 302-Fish-Speech / 302-Fish-Audio 改名为 fishaudio，旧地址已失效）。
- 技术：VQGAN + Llama 的 LLM 类 TTS，可本地运行与微调。
- 商业线：Fish Audio S1/S2-Pro（ https://speech.fish.audio/ ），S2-Pro 宣称以 1000 万小时以上音频训练、覆盖 80 种以上语言——商业旗舰强，开源仓库是社区版。
- 许可：GitHub API 未返回许可标识，未取到（以仓库 LICENSE 文件为准）。
- 风险：开源仓库的更新重心向商业平台倾斜。

### 2.4 Edge-TTS（无 GPU 时的降级项）

- 项目： https://github.com/rany2/edge-tts （12686⭐/1213 fork，默认分支 master）。
- 原理：微软 Edge 在线神经语音的非官方逆向接口，无需安装 Edge、无需 API key；输出 MP3 与 SRT 字幕。
- 许可：`src/edge_tts/srt.py` 单文件 MIT，其余文件 LGPLv3（以仓库 LICENSE 为准）——LGPLv3 对链接与分发方式有约束，接入插件前需确认集成方式。
- 优点：零硬件、零成本、pip 安装即用、中文神经音色数量多。
- 缺点：**非官方接口**，微软随时可能封禁或变更（社区的主要担忧），不适合作为长期在线服务的唯一依赖。
- 定位：无 GPU 环境、快速验证通道的降级方案。

### 2.5 商用 TTS（讯飞 / 百度 / 阿里）

- 讯飞在线 TTS： https://www.xfyun.cn/doc/tts/online_tts/API.html （在线语音合成流式接口，WebSocket）；100+ 发音人、多语种/方言/中英混合（ https://www.xfyun.cn/service/online_tts ）；免费试用每日 500 次（ https://www.xfyun.cn/doc/tts/online_tts/tts_description.html ）；发音人自训练平台（ https://www.xfyun.cn/services/train ，企业 50 小时套餐、赠送 2 次体验）。
- 百度语音合成： https://ai.baidu.com/ai-doc/SPEECH/mlbxh7xie （短文本在线合成 REST 接口，endpoint `tsn.baidu.com/text2audio`）；长文本合成 ≤10 万字（ https://cloud.baidu.com/discover/guide-speech-synthesis.html ）；产品页（大模型语音合成， https://cloud.baidu.com/product/SPEECH/tts.html ）。
- 阿里云：智能语音交互（ISI）RESTful API（ https://help.aliyun.com/zh/isi/user-guide/restful-api-3 ，可设置格式/采样率/发音人/语速/语调/音量）；百炼 Model Studio 语音合成（ https://help.aliyun.com/zh/model-studio/speech-synthesis-api-reference/ ，含 CosyVoice 与 Qwen-Audio-TTS，同一模型的云服务版本）。
- 优点：SLA 稳定、无需 GPU、中文效果好；缺点：依赖外网、免费额度有限、长期用有成本，发音人定制（自训练）需要企业套餐。

## 3. 唱歌（带旋律的歌声合成）方案

**概念区分**：TTS 念白只处理「把文字读出来」，无旋律；歌声合成需要额外建模音高曲线/旋律，算法复杂度与算力需求明显更高。平台的语音接口对两者无差别（只接收音频文件），因此**「先念白、后唱歌」的分步路线成立**。

### 3.1 候选对比

| 方案 | 类型 | 成熟度 | 效果/定位 | 来源 |
| --- | --- | --- | --- | --- |
| GPT-SoVITS 音色克隆翻唱 | 翻唱（少样本） | ● 社区验证可行 | 人格音色，1 分钟素材即可克隆，适合中文歌曲，社区活跃、配置相对友好 | https://blog.csdn.net/weixin_30694389/article/details/170599321 |
| DiffSinger | 专用歌声合成（需乐谱） | ● AAAI 2022，中文调教社区活跃 | 需乐谱（MIDI）+ 歌词，音高稳定，适合固定虚拟歌手/歌曲库路线；官方仓库含中文普通话词典，可建中文音色库 | https://github.com/MoonInTheRiver/DiffSinger 、 https://diffsinger.com/ 、 https://vcpedia.cn/zh-cn/DiffSinger |
| TCSinger2（浙江大学） | 零样本歌声合成 | ◐ ACL 2025 论文，学术阶段 | 自然语言/语音/歌声提示做风格控制，无需训练；工程成熟度低 | https://arxiv.org/abs/2505.14910 、 https://aaronz345.github.io/TCSinger2Demo/ （前作 TCSinger： https://arxiv.org/abs/2409.15977 ） |
| CosyVoice 2/3 | —（官方未声明） | — | 论文摘要（arXiv:2412.10117）与 README 均无唱歌能力声明（已检索确认），**不采纳** | https://arxiv.org/abs/2412.10117 、 https://github.com/QwenAudio/CosyVoice |
| VibeVoice-1.5B（微软） | 长语音 TTS（宣称支持歌唱） | ◐ 2025-08 技术报告，开源 | 长语音多说话人（最长 90 分钟、4 说话人）；「支持歌唱」的说法来自第三方报道，官方细节未取到 | https://arxiv.org/abs/2508.19205 、 https://microsoft.github.io/VibeVoice/ |
| SongGeneration（腾讯 AI Lab） | 音乐生成大模型 | ◐ 开源，算力要求高 | LLM-DiT 架构生成完整歌曲（音乐+演唱），属音乐生成而非语音合成 | https://www.pingwest.com/a/305676 |

### 3.2 效果差距

- **固定曲目场景**（翻唱某首歌）：DiffSinger 最成熟（需要乐谱）；GPT-SoVITS 翻唱接近但依赖参考旋律素材且需要调教；TCSinger2 免训练但处于论文阶段。
- **自由发挥场景**（任意歌词+旋律）：TCSinger2 / SongGeneration 更接近需求，但效果稳定性与算力成本更高。
- **人格音色唱歌**：GPT-SoVITS 是唯一同时具备「人格音色 + 翻唱」的候选。
- **商用歌声合成服务：没找到**（讯飞只有音乐素材授权平台与 TTS，未找到公开歌声合成服务；其他厂商也未找到）。

### 3.3 分步路线评估

「先普通 TTS 念白、唱歌作为进阶」合理，理由有三：
1. 平台语音接口对念白与歌声无差别（都只接收音频文件），唱歌阶段不需要动发送通道，只换合成后端。
2. 念白阶段可先验证「文字→音频文件→上传→语音条展示」的完整链路（含 mp3 格式接受度、大小限制、每日容量上限），唱歌阶段只需解决「质量」问题，不用重做「通道」问题。
3. 歌声合成的算力与调教成本明显高于念白，先上念白能让用户更早拿到可用能力。

## 4. 综合建议

**一句话结论**：插件已具备完整语音发送通道（`bot.sendVoice` + `msg_type=7` 富媒体），加「发语音」只需接入 TTS 后端——首选 CosyVoice 2/3（本地、免费、开源 Apache 2.0、中文效果开源第一梯队、支持流式），无 GPU 时降级 Edge-TTS；「唱歌」放二期，路线选 GPT-SoVITS 音色克隆翻唱（人格音色）或 DiffSinger（固定歌曲库）。

**分步路线**：
1. **阶段 0 · 通道验证**（成本低）：用现有 `sendVoice` 通道对测试会话发一条 TTS 生成的 mp3，验证语音条展示与 mp3 格式接受度；若返回 850019，则转 silk 或降级 `file_type=4` 文件消息。
2. **阶段 1 · 念白**：CosyVoice 作为本地合成服务部署（ModelScope 权重 + vLLM），插件以 HTTP 调用生成 mp3，走现有 `[MEDIA:voice]` 通道；配置项增加合成服务地址、发音人、开关；无 GPU 环境改接 Edge-TTS（注意 LGPLv3 的集成方式与非官方接口失效风险）。
3. **阶段 2 · 唱歌**：人格音色路线收集约 1 分钟音色素材训练 GPT-SoVITS 少样本模型，用歌词 + 参考旋律生成翻唱；固定歌曲库路线选 DiffSinger（需准备乐谱）；TCSinger2 作为学术备选持续观察。
4. **风险与边界**：每日文件容量上限（40093002）、20MB 软限制、silk/mp3 文档不一致（概述页列 4 种格式、上传页只列 silk）、Edge-TTS 非官方接口可能失效——均需在实现里留降级策略。

## 来源清单

主要官方文档：
- 富媒体概述： https://bot.q.qq.com/wiki/develop/api-v2/server-inter/message/rich-media.html
- 单聊文件上传： https://bot.q.qq.com/wiki/develop/api-v2/autogen/api/v2_users_user_openid_files.post.html
- 单聊发消息： https://bot.q.qq.com/wiki/develop/api-v2/autogen/api/v2_users_user_openid_messages.post.html
- 群聊发消息： https://bot.q.qq.com/wiki/develop/api-v2/autogen/api/v2_groups_group_openid_messages.post.html
- 机器人 FAQ（主体资质）： https://bot.q.qq.com/wiki/bot_FAQ/
- 接入准备（AppID/Access Token/SDK）： https://bot.q.qq.com/wiki/develop/api-v2/dev-prepare/getting-started.html

开源项目：
- CosyVoice： https://github.com/QwenAudio/CosyVoice （Apache 2.0）
- GPT-SoVITS： https://github.com/bilibili/GPT-SoVITS （MIT）
- fish-speech： https://github.com/fishaudio/fish-speech
- Edge-TTS： https://github.com/rany2/edge-tts （MIT/LGPLv3 混合）
- DiffSinger： https://github.com/MoonInTheRiver/DiffSinger

论文：
- CosyVoice 2： https://arxiv.org/abs/2412.10117
- Fun-CosyVoice 3： https://arxiv.org/abs/2505.17589
- TCSinger 2： https://arxiv.org/abs/2505.14910 （TCSinger： https://arxiv.org/abs/2409.15977 ）
- VibeVoice： https://arxiv.org/abs/2508.19205

商用服务：
- 讯飞在线 TTS： https://www.xfyun.cn/doc/tts/online_tts/API.html
- 百度语音合成： https://ai.baidu.com/ai-doc/SPEECH/mlbxh7xie
- 阿里云 ISI： https://help.aliyun.com/zh/isi/user-guide/restful-api-3 ；百炼语音合成： https://help.aliyun.com/zh/model-studio/speech-synthesis-api-reference/

## 版本记录

| 版本 | 日期 | 变更 |
| --- | --- | --- |
| v1.0 | 2026-12-01 | 初版：语音 API 支持情况、TTS 方案对比、唱歌方案、综合建议 |
