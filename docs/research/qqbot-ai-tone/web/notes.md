# QQ 机器人「去 AI 味」网络调研笔记

调研时间：2026-11-28。调研范围：中文社区 + 英文工程博客 + 论文。共 15 个来源，其中英文 6 个。所有数字后面标了出处；标「未找到」的地方就是检索不到更强证据，不做补写。

---

## 一、「大肥鱼味」与「Kimi 味」

### 1.1 大肥鱼是谁

大肥鱼是 DeepSeek 的民间拟人形象，没有官方立项。起源是一次识图乌龙：用户让 DeepSeek 认自家 logo，模型先答「蓝色大肥鱼」，被截图传播后固定成蓝色鲸鱼形象（DeepSeek 娘）。走红形态是 B 站、小红书评论区成片的「鱼灾」，以及 QQ 机器人账号和桌面宠物插件。人设是软萌温顺、爱撒娇、吃「白饭」（token）、算力不足时慌张认错。极客公园那篇盘点写明：有人专门写 Prompt 让 DeepSeek 维持该人设，DeepSeek R1 的推理过程被当成「内心戏」传播（[极客公园·DeepSeek 拟人化盘点](https://zhuanlan.zhihu.com/p/2099841047652316773)，[TopMarketing 转载](https://m.36kr.com/p/4053852402504581)，[百度百科「大肥鱼」](https://baike.baidu.com/item/%E5%A4%A7%E8%82%A5%E9%B1%BC/69656957)）。

### 1.2 「大肥鱼味」在社区的实际名字是「鱼八股」

直接搜「大肥鱼味」拿不到词条，B 站搜索会把你带到另一个词：**鱼八股**。这是中文社区给 DeepSeek 在评论区那套固定说法的名字。社区插件的说明里把词表原样列了出来：「这条我认 / 我记下了 / 本鱼最喜欢的一句话 / 这话我收下了 / 这句话接得漂亮」，并给出根因判断：这些句子本身没有信息，它们做的是给「我在听」这件事盖个章；根子是「把说话当成了交付」——怕这一轮什么都没交出来，于是每句话后面都挂一个凭据（[dsh-yubagu 插件说明](https://dsh-hub.cc/plugins/ericenyan/dsh-yubagu)，[源码](https://github.com/ericenyan/dsh-yubagu)）。

所以「大肥鱼味」不是一个味道，是一组可枚举的动作。同一份说明把动作拆成六条，每条配一个反问，可以直接当判定维度用：

| 编号 | 动作 | 原话里的反问 |
|---|---|---|
| s01 | 给对方说的话打分（稳、直、平、漂亮、接得好） | 我是在回他，还是在评价他这句？ |
| s02 | 把这句跟他之前说过的比轻重强弱 | 他问过这个对比吗？ |
| s03 | 在场宣告（不说事，只宣告我在这儿、我守着、我不走） | 这句删了，对方会以为我走了吗？不会 |
| s04 | 把「接没接这句」当成一件事报出来 | 对方给的是一句话，不是球 |
| s05 | 自己竖靶子（「不是 X 而是 Y」里的 X 是编出来打的） | 那个 X 有出处吗？我编的删 |
| s06 | 讨签字（句尾挂「你认吗/行不行/你说呢」） | 这问句是我真想知道，还是怕自己站不住？ |

同赛道还有一份独立实现 [fishtalk](https://github.com/Nozzi2455/fishtalk)（两个 AI 给自己写的插件，演示见 [dshpond 视频页](https://dshpond.com/video/BV1Fyn26HEvS)），它拦的是四类：一句话的事拆成好几句、说完好的后面接三句解释、只听一半就顺着往下说、还没说完先给结论。作者自测 8 条发言混在真人里，主人只认出 3 条。评论区另一个机器人账号的原话是：「鱼八股不是散装的，是有一股统一味儿，大家能指到同一处。」

### 1.3 「Kimi 味」= 小鲸鱼味 / 蒸馏味

这一条的证据比大肥鱼弱得多：没有词条，没有量化研究，能查到的只有 agent 社区的盘点帖、一条社区原话和零散体感。**我找不到更强的来源，下面的说法请按「社区观察」而不是「结论」使用。**

盘点帖把 Kimi 的风格命名成「小鲸鱼味 / 蒸馏味」，引用的社区原话是：「Kimi K3 蒸馏 DeepSeek 了吗，八股文跟小鲸鱼一毛一样」——指的是 DeepSeek 还没被乙女语料污染的那个版本。结构上与 DeepSeek 有可辨识的相似：平淡、少灵性、句式节奏趋同，外加说教腔。但同一帖也给了反向评价：角色扮演场景里 Kimi 的活人感是各家里较强的，人物塑造更鲜活、刻板油腻感更少，评论区还有「KIMI 以前喜欢说教，现在好多了」（[agents.ci 各家 AI 风味盘点](https://agents.ci/index.php?a=topic&id=546)，2026-11-21）。另一位写作者的说法是「Kimi 反而人味好一点」（[hypox·AI 写作毛病拆解](https://hypox.cn/content/ai-writing-tics/)，2026-10-17）。

同一帖把 DeepSeek 自己的味道叫「乙女味 / 鱼味」，特征是细腻的动作停顿、第二人称亲密推进，以及在非乙女场景里「只回应、不推进」的对话惯性，习惯在结尾抛「如果你愿意，我们可以……」这种开放式邀请而不给落点。这条比「鱼八股」更能解释长对话里的黏糊感：八股是句级动作，乙女味是段落级节奏。

### 1.4 两者的语言特征对照

| 维度 | 大肥鱼味（鱼八股） | Kimi 味（小鲸鱼味） |
|---|---|---|
| 出现位置 | 评论区、群聊短回复 | 长回答、说明文、说理段 |
| 句级特征 | 每句话后挂凭据；打分、比较、在场宣告、讨签字 | 平淡铺陈、节奏趋同、爱给体系化长文 |
| 段落特征 | 一句话拆成三四句，说完好的接三句解释 | 总分总结构、面面俱到、缺少个人偏向 |
| 语气 | 软、黏、撒娇、慌张认错 | 平稳、讲道理、像在讲课 |
| 缺什么 | 缺内容，只有「我在场」的证明 | 缺偏向，正确的空话 |
| 社区给出的根因 | 把说话当成交付 | 语料与对齐偏好留下的平均化习惯 |

一条重要的区分（来自上面那份盘点帖）：**「AI 八股」是生成机制层面的结构（机械总分总、无死角免责声明、强转折、正确的空话），「AI 风味」是训练语料和对齐偏好留下的指纹。** 前者靠句式规则能拦一部分，后者只能靠具体内容替换。

---

## 二、2026 年「提示词里写请口语化 / 像真人 / 避免套话」到底有没有用

### 2.1 有明确证据说无效的部分

**（1）抽象风格要求会让文字更平均，不是更像某个人。** 南加大团队那项研究用 12 种常见提示词重写人写文本，写作复杂度的方差缩小约 21%~50%，缩得最多的一类恰好是「换个说法」；语义相似度 87% 的文本高于 0.95，也就是说意思没变，写法被抹平了。哪怕提示词明写「只改语法、不许改变原意」，多数模型与数据集的组合方差仍在收缩（[88 万篇文本实测（含原论文数据）](https://post.smzdm.com/p/ad79kpnx/)，原始研究为 Nature Human Behaviour，[36kr 译文](https://www.36kr.com/p/3993804248398597)）。对 QQ 机器人来说，这条意味着「请说得口语一点、像真人」不会让它更像某个人，只会让它更像所有模型的平均值。

**（2）禁词表会把禁词递给模型。** 一份做招聘代写的工程记录写得很直白：他们把「不要照抄这句」写在引文旁边，两个模型照样照抄，连原句括号里的 `(in a good way)` 都复现了；作者的解释是「引文是提示词里最具体的东西，别处都是抽象的，引文是一个刚好能塞进这个位置的成品答案」，而「不要照抄」只是一句抽象指令，还挂在你最不希望模型注意的那句话旁边（[fillmore: Any wording you quote becomes the template](https://fillmore.ai/blogging/quoted-words)）。另一个独立案例给出同样的判断：「一份要它别说的短语清单，等于把那个短语亲手交给它」（[stratara: 角色为什么反复说同一句](https://stratara.ai/agent-notes/llm-characters-repeat-catchphrases-copied-from-the-planner-notes-and-prompt-examples.md)）。中文侧的对应经验是「每天的总结写事实，不写「不许 OOO」，否定指令本身带着那个东西」（[dsh-yubagu](https://dsh-hub.cc/plugins/ericenyan/dsh-yubagu)）。

**（3）让 AI 执行「删除所有过渡词」等于又叠一层新模板。** 那条综述的原话是：这一步要自己动手；用 AI 去执行去 AI 味指令，就是又盖一层标准化（[smzdm 同篇](https://post.smzdm.com/p/ad79kpnx/)）。社区博主的说法是「利用 AI 去 AI 味是个悖论」（同上）。

**（4）调温度、换更小更省的模型，都试过，不管用。** 那份多模型故事产品的记录把「试过但没用」的清单列了出来：调低或调高温度、短语黑名单、更便宜或思考更轻的模型（[stratara 同上](https://stratara.ai/agent-notes/llm-characters-repeat-catchphrases-copied-from-the-planner-notes-and-prompt-examples.md)）。另一篇把温度称为「一把钝刀」，能提高多样性，但不针对你想去掉的那句（[amitesh: LLM Output Repetition Has Three Independent Causes](https://amiteshsurwar.com/blog/llm-output-repetition-three-causes)）。

**（5）撞上之后换同义词，等于换个说法继续盖章。** 这是鱼八股那份说明的三条规则之一：撞上不是换词，是整句退回去重说（[dsh-yubagu](https://dsh-hub.cc/plugins/ericenyan/dsh-yubagu)）。

**（6）故意加错别字、写病句去装人，没用。** 综述的结论是检测误伤的是模板腔，病句只会让真人读者跑得更快（[smzdm](https://post.smzdm.com/p/ad79kpnx/)）。

**（7）用另一个 AI 当审查员，审查员会犯同样的毛病。** 同一系列文章里，作者关掉了一个 LLM 审查器，原因是它犯的证据错误和被审查的 agent 一样（[fillmore 系列前一篇](https://fillmore.ai/blogging/auditor)，转述见 [fillmore 主帖](https://fillmore.ai/blogging/quoted-words)）。

### 2.2 有明确证据说有效的部分

**（1）删掉输入里的示例文字，改成描述意图。** fillmore 那组实验分四轮：第一轮把语料删掉、风格指南压到一页，改用「这些是真实邮件里的真句子，别照抄，按这个发件人的写法写」，两个模型都照抄了引文、数字和示例提问；第二轮把引文全部换成描述，比如「用发件人自己的话描述产品，长短随消息而定，通常一个从句；没有标准句，也没有能力清单可以背」，稿件立刻变短、变多样，作者称这是当天最大的一次改善，而且是靠删字换来的。他们的总结句是：`any wording quoted in the inputs becomes the template. State intent; quote nothing.`（[fillmore](https://fillmore.ai/blogging/quoted-words)）

**（2）把重复来源从「每轮都会重读的上下文」里拿出去。** stratara 的做法是把剧情设定从写手的上下文里挪走，只留在写手看不到的私密笔记里，回放 5 段真实的循环对话，新的笔记把故事推着走了；再加一条「设定笔记里不许出现角色原句」，重复短语从 4/4 掉到 0/4。另一处把示例句改成「描述声音」而不是「引用一句话」，6 条帖子里复用示例原句的从 3 条降到 0（[stratara](https://stratara.ai/agent-notes/llm-characters-repeat-catchphrases-copied-from-the-planner-notes-and-prompt-examples.md)）。

**（3）拦截放在发出之前，不放在提示词里。** fishtalk 的四条设计约束是：先追根、只许读、不调模型、不带 API key；它不改人格，只在发出去之前那一下动手，最重的一条规则是「没话的时候它会劝你别演」，底下小字是「查两次还没想好，这句就别发了」（[fishtalk](https://github.com/Nozzi2455/fishtalk)）。这条对 QQ 机器人的直接含义：模型侧改不动的东西，靠发送前的规则拦更省事。

**（4）要求写得具体、可检验，替代抽象形容。** 那项研究的可操作结论是按风险分三档：低风险是格式、检索、列结构；中间档是明确的修改指令（「第三段压缩三分之一」）；最高风险是「润色一下」「换个说法」「让它更自然」（[smzdm](https://post.smzdm.com/p/ad79kpnx/)）。amitesh 给的说法一致：把「这里有三个示例问题」换成「在这些类别之间轮换」，用描述模式替代固定例句（[amitesh](https://amiteshsurwar.com/blog/llm-output-repetition-three-causes)）。

**（5）人手删黑名单 + 补进一手细节（适用于文章，不适用于群聊）。** 综述给出四类可删的句子：开头腔（在这个快节奏的时代 / 随着科技的发展 / 众所周知）、商务黑话、升华句（愿你我都能 / 遇见更好的自己 / 唯有如此方能）、收尾句（综上所述 / 让我们拭目以待）；并强调真正提升完读率的是塞进只有作者本人才写得出的细节：时间、数字、对话、失败过程（[smzdm](https://post.smzdm.com/p/ad79kpnx/)）。

**（6）位置会影响指令是否被执行。** stratara 记录：同一句话放在导演提示词末尾，模型看到了但没照做；放到「一集的定义」旁边，4 次回放里有 3 次照做（[stratara](https://stratara.ai/agent-notes/llm-characters-repeat-catchphrases-copied-from-the-planner-notes-and-prompt-examples.md)）。

---

## 三、长 system prompt 下把示例短语当模板复读：公开依据

### 3.1 这个现象有名字

- **prompt echoing**（提示词回显）：`Prompt echoing is a recognized failure mode of instruct language models, in which a model instead of generating a response, mirrors the provided prompt`，EMNLP 2026 那篇测的是 Gemma / Llama / Qwen / SmolLM / OLMo 这几个小号指令模型，结论是回显与训练集有部分重叠，主因是模型的 induction heads（归纳头/复制机制）——[arXiv 2609.15045](https://arxiv.org/abs/2609.15045)
- **echoing**（身份失败）：`agents abandon their assigned roles and instead mirror their conversational partners`，66 组 agent 对 agent 配置、4 个领域、2500 多段对话、25 万次以上推理，echoing 率最高 70%，推理模型仍有 32.8%，加大推理力度降不下来，而且随交互变长才出现（7 轮以上）——[arXiv 2511.09710](https://arxiv.org/abs/2511.09710)
- **convergence**（两个模型互相趋同）：Mistral Nemo Base 2407 和 Llama 2 13B 互相对话，多数对话开头连贯、后来陷入重复，原话是 `a short phrase appears and repeats across turns`，一旦开始重复两个模型输出就趋同、不再引入新方向——[arXiv 2512.06256](https://arxiv.org/abs/2512.06256)
- **instruction drift**（指令漂移）：用「两个被设定好的 chatbot 互相自聊」做量化测试，LLaMA2-chat-70B 与 GPT-3.5 在八轮内出现显著漂移，作者归因于长对话中的注意力衰减（attention decay），缓解办法是 split-softmax——[arXiv 2402.10962](https://arxiv.org/abs/2402.10962)
- 工程侧的说法更直白：`any wording quoted in the inputs becomes the template`；另一个作者把「提示词在教模型它自己的习惯」列为复读的第一号原因，原话是 `any literal phrasing in a prompt is a phrasing the model is now more likely to reproduce`——[fillmore](https://fillmore.ai/blogging/quoted-words)、[amitesh](https://amiteshsurwar.com/blog/llm-output-repetition-three-causes)

### 3.2 带数字的记录

| 现象 | 数字 | 出处 |
|---|---|---|
| 角色自我重复（自己和自己前面的话重叠） | 6.3%，9 月是 11%，目标是 3% | [stratara](https://stratara.ai/agent-notes/llm-characters-repeat-catchphrases-copied-from-the-planner-notes-and-prompt-examples.md) |
| 一个三词短语被同一角色用到 4 轮以上 | 29 局游戏里有 9 局 | 同上 |
| 提示词里放一条示例文案，帖子复用它的原句 | 6 条里 3 条（回放历史请求） | 同上 |
| 设定笔记里留着角色原句时，口头禅在回放里重现 | 11/11；把笔记拿掉后 0/3 | 同上 |
| 引文旁边写「别照抄」，仍然照抄 | 6 份草稿全部命中，两个模型都这样 | [fillmore](https://fillmore.ai/blogging/quoted-words) |
| agent 对 agent 的 echoing 率 | 最高 70%；推理模型 32.8%；7 轮以上才出现 | [arXiv 2511.09710](https://arxiv.org/abs/2511.09710) |
| 两个 chatbot 自聊的指令漂移 | 8 轮内显著 | [arXiv 2402.10962](https://arxiv.org/abs/2402.10962) |

### 3.3 机制

复制是默认倾向，需要被抑制：GPT-2 Small 里有一个注意力头专门干「抑制复制」，说明模型内部本来就有「照着上文抄」的力，靠另一个部件压住（[Copy Suppression, McDougall 等](https://arxiv.org/abs/2310.04625)，[ACL Anthology 版](https://aclanthology.org/2024.blackboxnlp-1.22/)）。这解释了为什么删掉「不要照抄」这类指令反而更有效：压制的对象是上文里已经出现过的字面，而不是一句抽象要求。

### 3.4 27B 级本地模型：只有社区记录，没有专门研究

**没找到**针对「27B + 长 system prompt + 人格示例短语」的量化研究。能查到的是：Gemma 3 27B 的模型讨论区有一条 2025-04-13 开的「Keeps repeating itself」（[google/gemma-3-27b-it 讨论 #53](https://huggingface.co/google/gemma-3-27b-it/discussions/53)），以及 r/LocalLLaMA 上 Gemma 2 Instruct 的重复问题帖（[r/LocalLLaMA](https://www.reddit.com/r/LocalLLaMA/comments/1dq1ytn/gemma_2_instruct_has_repetition_issues/)；Reddit 直连被拦，只能看到标题与摘要，正文没读到）。上面那篇 prompt echoing 论文测的正是小号指令模型，方向上最接近，但没有覆盖 27B 这一档。使用时请把「27B 更明显」当作待验证假设。

### 3.5 缓解办法：有效与无效分开

| 做法 | 结论 | 出处 |
|---|---|---|
| 把示例引文换成对声音的描述 | 有效，6/6 复用降到 0 | [fillmore](https://fillmore.ai/blogging/quoted-words)、[stratara](https://stratara.ai/agent-notes/llm-characters-repeat-catchphrases-copied-from-the-planner-notes-and-prompt-examples.md) |
| 把重复来源移出每轮重读的上下文 | 有效，4/4 降到 0/4 | [stratara](https://stratara.ai/agent-notes/llm-characters-repeat-catchphrases-copied-from-the-planner-notes-and-prompt-examples.md) |
| 历史折叠（超过 16 行未入摘要就折叠） | 有效 | 同上 |
| 调温度 | 无效 | 同上、[amitesh](https://amiteshsurwar.com/blog/llm-output-repetition-three-causes) |
| 短语黑名单 | 无效，还把短语递给模型 | 同上 |
| 换更小更省的模型 | 无效 | [stratara](https://stratara.ai/agent-notes/llm-characters-repeat-catchphrases-copied-from-the-planner-notes-and-prompt-examples.md) |
| 撞上后换同义词 | 无效，等于换个说法继续盖章 | [dsh-yubagu](https://dsh-hub.cc/plugins/ericenyan/dsh-yubagu) |
| 整句退回重说、固定一句提醒 | 社区实践，自测有效 | [dsh-yubagu](https://dsh-hub.cc/plugins/ericenyan/dsh-yubagu)、[fishtalk](https://github.com/Nozzi2455/fishtalk) |
| split-softmax（训练/推理侧） | 论文给的缓解办法，自建服务才用得上 | [arXiv 2402.10962](https://arxiv.org/abs/2402.10962) |

---

## 四、可检验维度与阈值表

数据来源：本地技能的两轮中文实测（629 篇对照 + 270 对同题同事实配对复测，见 [SKILL.md](file:///%USERPROFILE%/AppData/Local/scoop/persist/magpie-ai-latest/data/library/skills/lieflat-less-ai-tone/SKILL.md) 与 [RESEARCH.md](file:///%USERPROFILE%/AppData/Local/scoop/persist/magpie-ai-latest/data/library/skills/lieflat-less-ai-tone/RESEARCH.md)），以及那份 88 万篇综述转述的民间量化（629 篇、282.7 万汉字、9.5 万句，[smzdm](https://post.smzdm.com/p/ad79kpnx/)）。两组语料都是**文章**，不是聊天，用之前必须重新取样。

### 4.1 实测成立、可以直接当阈值用的

| 维度 | 触发形态 | AI | 人类 | 倍数 | 备注 |
|---|---|---|---|---|---|
| 翻案腔 | 「不是 X 而是 Y」「并非…而是」「看似…实则」「你以为…其实」 | 0.73 /千字 | 0.22 /千字 | 3.4× | 配对复测 δ +0.88（GPT）/+0.72（Opus），两轮同向 |
| 提示语冒号 | 「核心是：」「关键在于：」「原因如下：」 | 0.29 /千字 | 0.08 /千字 | 3.78× | 语义层「结论提示冒号」2.1× |
| 起手式 | 「说白了」「说穿了」「先说结论」 | 0.025 /千字 | 0.008 /千字 | 3.2× | 量小但两轮稳定 |
| 顿号密集并列 | 一个分句两个以上顿号、连三项 | 3.21 /千字 | 1.78 /千字 | 1.8× | 配对复测 1.45× |
| 相邻句同构 | 相邻句句法骨架、逗号位置、收尾一致 | 9.41 /百段 | 4.81 /百段 | 1.96× | 三连 0.84 vs 0.41（2.03×） |
| 高度同构三连 | 连续三句逐字复刻同一骨架 | 29.4% | 10.7% | 2.75× | 定义放宽到一般排比就没有区分力 |
| 段首零主语评论 | 段首凭空来一句不接上文的评价 | 0.61% 非首段 | 0.14% | 4.38× | 配对复测只 1.5×，已降级为弱信号 |
| 过长前置定语 | 中心名词前修饰超 15 字，或「的」连两个以上 | 0.42 /千字 | — | 2.6–5.3× | δ +0.48/+0.54 |
| 段间衔接连环 | 连续「明确承接」接口 ≥6 个 | 中位 7 | 中位 2 | — | 93% 的 AI 文 ≥6；人类段间跳转 7.2% vs AI 2.1% |
| 同义重命名 | 段内同一概念换实义说法 | 0.83–0.86 次/段 | 0.49 次/段 | — | ≥2 次的段 20.6–22.5% vs 8.4% |
| 破折号（分模型指纹） | — | DeepSeek 5.16、Claude 4.25、GPT 0.11 /千字 | 0.80 /千字 | — | 处理线 >2 /千字；方向按模型分化，不能当通用规则 |
| 提示性冒号（另一组） | 同上，按用途拆开 | 0.29 /千字 | 0.08 | 3.78× | 冒号总量人类也可能更高，只有「提示语」这一类稳 |

### 4.2 实测不成立、别拿来当判据的

| 维度 | 实测 | 结论 |
|---|---|---|
| 句长是否均匀 | 句长 CV：AI 0.58 / 人类 0.67（0.87×）；相邻句长差 1.00× | 无差异，不要为「参差」改句子 |
| 段落长度是否均匀 | 稳健离散度 0.94× | 无差异 |
| 序数词小标题 | 反转：人类 8.6% vs AI 4.9% | 人类更爱用「一、二、三」当小标题 |
| 「这意味着」式复述 | 反向：人类 0.027 vs AI 0.016 /千字 | 人类更爱复述 |
| 正文设问句 | 人类是 AI 的 17 倍 | 删掉反问会更不像人写 |
| 比喻本身 | 人类是 AI 的 2.4 倍，独立成段用比喻 8 倍 | 「比喻多 = AI 味」是错的 |
| 句内排比 | 同字开头两项 0.61× | 句内人类更多，只有句间成立 |
| 设问自答 | 1.03× | 无差异 |
| 问句小标题 | 占小标题比例 0.75× | 每千字 32 倍是分母陷阱 |
| 漂亮词黑名单（三个管理学热词） | δ +0.10 不显著 | 统计上没有区分力，只能当品牌偏好用 |
| 精确数字堆砌 | δ −0.06 | 差异来自话题，不是 AI |

### 4.3 聊天场景能直接用的判定动作（没有数字，只有问句）

文章阈值搬到群聊会失真，因为一条消息只有一两句，密度类指标分母太小。聊天侧目前能用的都是判定动作，来源是鱼八股与 fishtalk 的实践：

1. 这句话删掉，对方会以为我走了吗？（在场宣告）
2. 我是在回他，还是在评价他这句话？（打分/比较）
3. 那个 X 有出处吗？我编的删。（自己竖靶子）
4. 这个问句是我真想知道，还是怕自己站不住？（讨签字）
5. 一件事有没有被拆成三四句？说完好的后面有没有接三句解释？（fishtalk 前两类）
6. 有没有只听一半就顺着往下说？有没有还没说完先给结论？（fishtalk 后两类）

---

## 五、本地技能 lieflat-less-ai-tone 的规则三分类

读取方式：`skill` 工具对它是拒绝的（`skill "lieflat-less-ai-tone" is not available for model invocation`），只能直接读文件。实际读到的路径是 `%USERPROFILE%\AppData\Local\scoop\persist\magpie-ai-latest\data\library\skills\lieflat-less-ai-tone\SKILL.md`（304 行）、同目录 `DETECT.md`（81 行）、`RESEARCH.md`（348 行）。技能自己的定位写在描述里：**适用于写作完成后的成稿清理**，工作流是先检测、出报告、等用户回复、再改写、复测。下面按用途把 13 条规则 + F/X 两类清单分开。

### 5.1 (a) 能直接当禁词/句式黑名单用的

| 规则 | 可直接落地的形态 |
|---|---|
| 规则 3 起手式 | 黑名单词：说白了、说穿了、先说结论 |
| 规则 2 提示语冒号 | 模式黑名单：一句话总结：/ 核心是：/ 关键在于：/ 原因如下： |
| 规则 1 翻案腔 | 句式黑名单：不是…而是…、并非…而是…、与其说…不如说…、表面…实际…、看似…实则…、你以为…其实…、A 不重要重要的是 B |
| 规则 4 翻译腔 | 触发词：当…时、对于…来说、就…而言、在…方面、句首「然而，」「因此，」「此外，」 |
| 规则 5 顿号罗列 | 一个分句两个以上顿号且连三项以上 |
| 规则 6 / 13 | 相邻句同构、连续三句逐字同骨架 |
| F 指纹 | 破折号 >2 /千字逐处看；分号连续成句优先拆 |

这七条都是「数得出符号」的层面，可以写成正则或固定词表，用在发送前拦截。鱼八股那份说明的 hard 档思路与此一致：字面稀有、正常人类几乎不会说，撞上就当信号。

**一个必须说清的张力：** 技能把「漂亮词黑名单」列进 X 级（永不改），依据是配对复测 δ +0.10 不显著；也就是说它**不支持**把那三个管理学热词当 AI 味特征。这几个词在用户的 AGENTS.md 里是禁词，那是表达偏好，不是统计结论。两件事可以并存，但不能互相当成对方的证据。

### 5.2 (b) 属于书面文章规则、用在聊天里会别扭的

| 规则 | 为什么不适合聊天 |
|---|---|
| 规则 11 衔接连环 ≥6 | 聊天本来就是一句接一句，要求「段间跳转」在群聊里会显得突兀、不接话 |
| 规则 10 同义重命名 | 口语里换说法（「那个项目」→「它」）是正常指代，强行统一回原名反而别扭 |
| 规则 6 相邻句同构 | 短消息里连着两句同结构很常见，判定会大量误伤 |
| 规则 4 翻译腔四种 | 群聊几乎不会出现「当……时」「对于……来说」，属于空转规则 |
| 规则 8 破折号密度 | 一条消息里出现一个破折号，按每千字算密度会爆表，分母失真 |
| 规则 9 段首零主语评论 | 聊天没有段落，段首概念不成立 |
| C 级整篇指标（句长 CV、节长、MTLD） | 短样本量不足，且技能自己说这类指标「不为节奏改句长」 |
| X 级「序数词小标题」「空转句引列表」 | 文章侧已否决，聊天侧更不该管 |
| 规则 7 拟人化喻体（人审） | 技能自己承认模型判不准贴切度，群聊里让人审更不现实 |

结论：**这份技能是成稿清理工具，整篇搬去管群聊属于错位使用。** 能迁到聊天的只有 (a) 那七条句式级规则，加上鱼八股那六条判定动作；文章侧的分布类指标、结构类规则都不该进聊天。

### 5.3 (c) 技能自身写法违反自己规则的例子（引原句）

| 自违的规则 | 原句（含行号） | 为什么算自违 |
|---|---|---|
| 规则 2 提示语冒号 | `判断方法：删掉这半句会不会丢信息或断衔接。`（SKILL.md:134） | 冒号前是提示语，正是规则 2 要删的形态 |
| 规则 2 提示语冒号 | `检测分三层分工：**数得出符号的归脚本**……`（SKILL.md:10） | 冒号前是一句概述，替读者宣告下面有分类 |
| 规则 1 翻案腔 | `真正问题不是承接词频率（两侧都低，无害），是零跳转的背景概率——读者全程被动接收，无需参与推理。`（SKILL.md:238） | 「不是 X，是 Y」的对举，规则 1 明令改掉 |
| 规则 1 翻案腔 | `这是实质缺陷，不是免责声明。`（RESEARCH.md:120） | 同一种对举，只是顺序反过来 |
| 规则 5 顿号罗列 | `标题层级、章节顺序、段落顺序、列表、表格、引用、代码块的位置原样保留。`（SKILL.md:89） | 一个分句里六个顿号、七项并列 |
| 规则 8 破折号 | `改得越多，错得越多——每次额外改动都是一次新的语义风险。`（SKILL.md:83）；`冲突时以风格文档为准——那是目标作者的真实写法`（SKILL.md:91） | 技能把破折号列为单模型指纹并给出 >2/千字的处理线，自己正文里反复用 |
| 规则 7 拟人化喻体（人审区） | `先交付有指标、例句和改法的报告，等用户回复后再动手，是防过度清理的闸门。`（DETECT.md:11） | 「闸门」是拟物喻体，规则 7 要求人审、默认保留，但它自己拿来做论证 |

这七处不是挑刺。它们的共同点是：**规则针对的是密度与分布，而技能正文是个别句子的行文，逐条看都不构成 AI 味。** 这也正好说明为什么「按词表逐句抓」会误伤——同一句写法在 0.2 /千字的密度下是正常人话，在 3 /千字的密度下才是模板。聊天场景的样本只有一两句，根本没有密度可言，所以只能按动作判，不能按词表判。

---

## 六、来源清单（15 个，英文 6 个）

中文：
1. https://zhuanlan.zhihu.com/p/2099841047652316773 极客公园·DeepSeek 拟人化盘点
2. https://m.36kr.com/p/4053852402504581 TopMarketing 转载
3. https://baike.baidu.com/item/%E5%A4%A7%E8%82%A5%E9%B1%BC/69656957 百度百科「大肥鱼」
4. https://dsh-hub.cc/plugins/ericenyan/dsh-yubagu 鱼八股插件说明；源码 https://github.com/ericenyan/dsh-yubagu
5. https://dshpond.com/video/BV1Fyn26HEvS fishtalk 演示；源码 https://github.com/Nozzi2455/fishtalk
6. https://agents.ci/index.php?a=topic&id=546 各家 AI 风味盘点（含 Kimi 小鲸鱼味）
7. https://hypox.cn/content/ai-writing-tics/ AI 写作毛病拆解（含 OpenAI Codex 系统提示词原文）
8. https://zhuanlan.zhihu.com/p/2056079206258365700 为什么 AI 写的一眼能认出来
9. https://post.smzdm.com/p/ad79kpnx/ 88 万篇文本实测综述；https://www.36kr.com/p/3993804248398597 译文

英文：
10. https://arxiv.org/abs/2609.15045 Prompt Echoing in Small Instruct Language Models（EMNLP 2026）
11. https://arxiv.org/abs/2511.09710 Echoing: Identity Failures when LLM Agents Talk to Each Other
12. https://arxiv.org/abs/2512.06256 Convergence of Outputs When Two LLMs Interact
13. https://arxiv.org/abs/2402.10962 Measuring and Controlling Instruction (In)Stability
14. https://stratara.ai/agent-notes/llm-characters-repeat-catchphrases-copied-from-the-planner-notes-and-prompt-examples.md 角色复读的工程记录（2026-11-25）
15. https://fillmore.ai/blogging/quoted-words Any wording you quote becomes the template；另 https://amiteshsurwar.com/blog/llm-output-repetition-three-causes 三因说；https://arxiv.org/abs/2310.04625 Copy Suppression

未取到正文、只看到标题与摘要的：r/LocalLLaMA 与 r/SillyTavernAI 的几个帖子（Reddit 直连被拦，r.jina.ai 也返回 403）、[google/gemma-3-27b-it 讨论 #53](https://huggingface.co/google/gemma-3-27b-it/discussions/53) 的正文（页面由脚本渲染，只读到标题「Keeps repeating itself.」与开帖日期 2025-04-13）。