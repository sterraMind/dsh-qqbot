# Git 分支与提交规范（2026-12-01 起执行）

> 这份文件规定本仓库（`sterraMind/dsh-qqbot`，上游是 `zaofan-make/dsh-qqbot`）的分支模型、同步方式与提交规范。
> 设立原因见 MEMORY.md 第 7 组第 9 条：一次提交塞六个逻辑的新增改动难以逐个送上游，也难以评审。
> 页面行号按 2026-12-01 核对；上游后续会变，以命令实际输出为准。

## 1. 三种分支，各有分工

| 分支 | 内容 | 能不能直接提交 |
|---|---|---|
| `main` | **只做上游镜像**，与 `upstream/main` 逐提交一致，不接受本仓库自有改动 | 不能。改它只有一种情况：执行同步（见第 2 节） |
| `local/work` | 本仓库自用改动与自有项目文档（新增配置、研究归档、MAINTAINER 类笔记、本机使用相关） | 能。这一支是「自己用与项目规范、文档的专用分支」 |
| `feat/<主题>`、`fix/<主题>`、`docs/<主题>` | 功能点，从 `upstream/main` 切出，一个分支只放一个功能点 | 能，但每个提交必须原子化（见第 3 节） |

选哪条支：改动能不能干净送上游（只引用公开接口、不含本机路径与隐私数据、不依赖本地配置）→ 用功能分支发 PR；本机专用或一时不适合送上游 → 放 `local/work`。

## 2. 同步上游（main 变镜像的唯一合法操作）

先确认 remote 已配置（`git remote -v`）：

```bash
git fetch upstream
git status                 # 工作区必须干净
git checkout main
git merge upstream/main     # 本地 main 是镜像时通常 fast-forward
git push origin main
```

没有 unique 提交时 fast-forward；有 unique 提交说明往 main 直接提交过，先 `git reset --hard upstream/main` 再推，并确认 unique 提交已保存在 `local/work` 或功能分支上。

定期同步频率：每次开始新功能分支前，或上游发布新版本（看上游 [CHANGELOG.md](../CHANGELOG.md) 或 release 列表）时。

## 3. 提交规范

1. **约定式提交**：`类型(范围): 说明`。类型取 `feat` / `fix` / `docs` / `refactor` / `test` / `chore` / `perf` / `build`；范围写模块名（`transport`、`session`、`settings`、`gate`、`commands`、`docs` 等）。
2. **原子化**：一个提交做完一件事。提交信息说明「做了什么、为什么、依据文件与行号」。不要把不相关的修复、调研、文档打包进同一个提交。
3. 提交前必须（仓库 gitnexus 规则）：`node .gitnexus/run.cjs impact <符号> --direction upstream --repo .` 与 `node .gitnexus/run.cjs detect-changes --scope all --repo .`。
4. 源码与构建产物一起提交（本仓库 dist 入库，事实见 AGENTS.md 6.2 节）：顺序是「先改 src，再 build，再提交」，不要让构建覆盖线上行为。

## 4. 送上游 PR 的规则

1. **一次一个功能点**。一个分支对应一个 PR。PR 标题与提交保持同一约定式格式。
2. **只送能安全合并的增量**：不含隐私（见第 5 节）、不依赖本机配置、不夹带无关重构。拿不准的先问，不要先发。
3. 功能分支要从最新的 `upstream/main` 切出，避免把已合并的旧改动再送一次。
4. **提交前过一遍 AI 腔润色**：技能索引用 `skill` 工具加载 `magpie-skills`（按名字直接调单个技能名加载不到），再按索引给的路径读 `polishing-ai-wording\SKILL.md`，按它的三条底线与六类判断改写 PR 标题、正文与 commit message。禁止原样使用 AGENTS.md 禁词表里的词。
5. **要及时看回复**：PR 的 review 评论、issue 回复、上游 CodeRabbit 自动审查意见，每天检查一次（`gh pr list`、`gh pr view <号> --comments`、`gh issue list`）。被 review 打回的先本地改好再回评论，不要空等。

## 5. 隐私与红线（写文档、发 PR 前必查）

- 不得出现：真实人格昵称、QQ 号、群号、真实用户名路径、凭据、`.rar`/`.bak`/`.log` 文件。
- 用「该实例」「群 A」「群 B」替代；路径写 `%USERPROFILE%` 或 `{DSH_HOME}`。
- 检查方法（仓库根执行，排除 node_modules 与 dist）：

```powershell
node -e "const fs=require('fs'),p=require('path');const bad=[/鲸鱼|白毛|梁神/,/\b\d{6,12}\b/];let n=0;const walk=d=>fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{if(['node_modules','dist','.git'].includes(e.name))return;const f=p.join(d,e.name);e.isDirectory()?walk(f):/.(md|ts|js|tsx|json|yml)$/.test(e.name)&&fs.readFileSync(f,'utf8').split('\n').forEach((l,i)=>{bad.forEach(r=>{if(r.test(l)){n++;console.log(f+':'+(i+1)+' '+l.trim().slice(0,120))}})})});walk('.');console.log('命中',n)"
```

命中为 0 才可提交或开 PR。

## 6. 2026-12-01 分支整改记录

执行内容与回退路径：

| 步骤 | 命令 | 结果 |
|---|---|---|
| 保存自有 9 条提交 | `git branch local/work main` → `git push -u origin local/work` | 远端有 `local/work`，与当时 main（cf64fb2）一致 |
| 远端 main 留档 | `git push origin main:refs/heads/backup-main-before-mirror-20261201` | 可以按这个 ref 找回原 main |
| main 对齐上游 | `git fetch upstream` → `git reset --hard upstream/main` → `git push --force-with-lease origin main` | main 与 upstream/main 均为 `d952401`，`rev-list --left-right --count main...upstream/main` 输出 `0 0` |

影响核对（2026-12-01 执行后）：

- 已合并的 PR 不受影响：上游 `zaofan-make/dsh-qqbot` PR#96 的合并提交 `731ec69` 在上游历史里；本仓库 `sterraMind/dsh-qqbot` 的 PR#1 与 PR#2（merged_at 2026-11-28T17:36:33Z）只引用各自 head 分支，head 分支未删。
- force 改的是 fork 自己 `main` 这一条 ref，没动任何 head 分支与上游仓库。

回退方法（需要恢复原 main 时执行）：

```bash
git fetch origin
git checkout main
git reset --hard origin/backup-main-before-mirror-20261201
git push --force-with-lease origin main
```

或从 `local/work` 取回当时全部提交。

## 7. 参考

- GitHub 官方同步 fork：https://docs.github.com/en/pull-requests/how-tos/work-with-forks/syncing-a-fork（fetch upstream + merge upstream/main；网页端 Sync fork → Update branch；`gh repo sync`）
- conda-forge fork 同步规范：https://conda-forge.org/docs/how-to/basics/fork-sync（原文「Never push directly to your fork's main branch. This branch should always be identical to upstream.」）
- Forking workflow（开源协作标准模型，各贡献者在自己 fork 的独立分支提 PR）：https://w3docs.com/learn-git/forking-workflow
- 约定式提交：https://www.conventionalcommits.org/
