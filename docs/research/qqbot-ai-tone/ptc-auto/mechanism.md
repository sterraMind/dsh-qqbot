# QQ 机器人默认 PTC 模式与自动审查：机制核实（2026-11-29）

## 结论先行

两个需求都能落地，代价不同：

1. 默认 PTC 模式：可行。把 PTC 预设的执行器与工具组加进 preset-gpt / preset-whale 的插件表（约 6 行），或把实例配置的 preset 直接改成内置 ptc（会丢龙娘人格，不推荐）。
2. 自动审查模式：可行。auto-review 包已随 desktop profile 装好，QQ 里发 /permission auto 即切；被审查拒绝的调用走 QQ 审批卡（enableApprovals: true 已开）。

## 机制链条（源码核实）

### PTC 是什么

PTC 预设（dsh-web-app/presets/ptc.patch.yml，142 行，随 bundle 装载）与 standard 的差别只有三处：
- 挂 tool-executor-ptc（@deepseek-ai/dsh-tool-executor-ptc）：模型用 run_code 程序调工具，声明式 SDK；同作用域只允许一个执行器（dsh-base/cordis.patch.yml L530-535：native 开、ptc 默认 disabled: true，preset 挂上即覆盖）。
- planning 组（dsh-plan-mode）：先计划后执行，exit_plan_mode 审批后才动手。
- delegation 组（tool-subagent / tool-subagent-fork / tool-workflow）。

### 为什么不能直接把 preset 改成 ptc

im-qqbot-N.json 的 preset 字段与 ptc 同属 agent-preset id 体系（registry.resolve 一视同仁），但 ptc 的 persona prefix 是一句英文 coding agent 开场（ptc.patch.yml L15），龙娘人格、禁词表、语言规范全在 preset-gpt / preset-whale 的 persona prefix 里。切内置 ptc = 人格全丢。

### 推荐做法：往 gpt/whale 预设里加 PTC 组件

在 plugins 列表加：
- tool-executor-ptc（name: '@deepseek-ai/dsh-tool-executor-ptc'）→ 获得 run_code 通道
- planning 组（cordis:group, isolate.planMode）→ 计划模式
- delegation 组 → 子智能体（可选，QQ 场景用处不大）

base 层已有 ptc-runtime（L418）、workflow-ptc（L421）、tool-workflow（L426）、tool-subagent（L397）声明，preset 只需引用，无需新增依赖。

## 自动审查（Auto review）

- 包：@deepseek-ai/dsh-experimental-auto-review，已在 desktop profile 的 dsh.profile.bundles 里（package.json 第 3 项）。
- 工作方式（src/index.ts L741-781）：tools/pre-execute 钩子，当前会话权限档为 auto 时，用当前 agent 的模型先审每个原生/PTC 内层工具调用；allow → Full access 执行；deny → 走审批（ctx.approval）。
- auto 档定义（dsh-permission-presets/src/index.ts L91-93）：AUTO_PRESET_SPEC = { sandbox: 'danger-full-access', approval: 'ask' }。integration 存活时 names 追加 'auto'（L292），fork 的 listPermissionPresets 桥接会把它列出来。
- QQ 侧操作：/permission auto（fork permissionCommand 原样传档名，switchPermissionPreset → svc.set(session,'auto')，apply 里 autoAdmit 准入检查通过即生效）。
- 被拒调用的审批走 QQ 卡片（features/qq-approval.ts，enableApprovals: true + approvalTimeoutMs 120000 已在 im-qqbot-2/3.json）。
- 注意：auto 档是会话级，重启 / /new 新会话回到宿主默认档（permissionPresets defaultPreset）；要每次默认 auto，需把宿主 defaultPreset 设为 auto 不行（reserved，auto 不能进配置表，L220-222），只能每个会话 /permission auto，或改 fork 在 create 时默认 set auto。

## 已知限制

- Auto review 是实验功能：可能误放行、误拒绝，每次工具调用多一次模型审查，token 消耗增加。
- run_code 根调用的直接 Node 效果不在审查范围（README：PTC 的直接 Node 效果仍不在审查范围内）。
- QQ bot 的 27B 本地模型当审查者，审查质量受模型能力限制。
