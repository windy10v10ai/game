---
name: create-pr
description: 创建分支、commit、push 并发起 PR。
---

# 创建 Pull Request

分支命名、commit 格式、stage 范围见根 `.claude/CLAUDE.md`「Git」。

## 1. 切分支

从最新 `develop` 切出，不从当前所在分支派生（会带进上一个分支未合并的改动）：

```bash
git checkout develop
git pull
git checkout -b <prefix>/<issue-id>-<summary>
```

本地有要带进新分支的未提交改动时直接切，改动会跟过去；搬运改动不用 `git stash`（stash 没存上时 `pop` 会弹出更早的旧存档）。

## 2. 提交

只 stage 相关文件，commit 单行标题 + `Co-Authored-By`，说明留给 PR 正文。

## 3. Push

先 `gh pr list --head <branch>` 查是否已有 PR，再 `git rev-parse --abbrev-ref --symbolic-full-name @{u}` 确认上游，推到该上游。自己新切的分支上游是 `origin`（首次带 `-u`）；跟着别人 fork 的 cross-repo PR 上游是那个 fork（需 `maintainerCanModify` 为 true）。推到 `origin` 的表现是主仓库多出同名分支、PR 的 head commit 没变。

完成：已有 PR 时报告原 PR 链接，不再新建。

## 4. 创建 PR

用模板 `.github/pull_request_template.md`，`gh pr create --base develop --title "<英文标题>" --body-file <文件>`：

- **标题**英文，≤70 字符
- **Issue 段**：分支名匹配 `^(feature|fix|chore|docs)/(\d+)` 时填 `- Fixes #<id>` 或 `- #<id>`（行首带 `- `，GitHub 才会在列表里显示 issue 标题）：PR 解决了 issue 描述的问题就写 `Fixes`，issue 里「方向」「建议」没全做、或另开了后续 issue 的，照样写 `Fixes`；只有 issue 本身拆成多步、本 PR 只做其中一步时才写 `#<id>`。分支名不带 issue 号时，先用改动涉及的技能、物品、系统名搜一次 open issue（`gh issue list --state open --search "<关键词>"`，中英文各试），命中同一问题就按上面规则填，用户不一定记得有这条 issue；没命中再删掉该行。issue 挂有「设计」artifact 时下面加一行 `设计：<artifact 链接>`，实现与设计不一致的地方在正文写明
- **背景、目标段**：含义同 `.claude/references/agent-issue.md`「issue 正文结构」。关联的 issue 已写这两节时删掉，不重复抄
- **Checklist 段**：待确认、待验证事项各一个 checkbox（如 `- [ ] 在 Dota Tools 中验证 bot 是否正确开启臂章`），和模板原有的那条放在一起，方便 review 逐项勾选
- **草稿还是正式**：PR 做完（验收与验证都完成）就直接开正式，没做完的才开草稿，正文写明没做完什么；草稿一做完就转正式。审出要大改时 `gh pr ready <编号> --undo` 退回草稿，改完再转正式
- **Release Note 段**：按下节判定
- **正文写法**：示意图（SVG）说明改了什么，图下一句话对照关键系统的代码名（`issue-impl` 的 PR 把它放在 Checklist 之后的「实现思路」一节）；「验收结果」一节放在正文最下方（Release Note 之后、署名行之前），用 ✅ 加图，少写文字；节末先写一句「结论」（改好了 / 没改好 / 部分改好），再把「等你处理」放在它后面，用 checkbox 每条一句话写需要用户确认的事，没有写「无」。性能报告格式见 `dota-live-test` 的 `references/perf-bench.md`「报告格式」
- **界面截图**：改了界面，或改动结果在界面上看得到时，按 `references/screenshots.md` 拍图并放进正文

## Release Note 写不写

**纯内部改动**同时满足：

1. 改动对象是代码结构、构建、CI、文档、注释、测试或开发调试工具
2. 玩家在游戏内读不出一条「更新内容」：没有新增或移除玩家可见内容，没有数值与平衡变化，没有 UI 与本地化文案变化，bot 会不会用某个技能或物品没有改变

重构与代码迁移带来细微差异（阈值口径变化、去掉重复逻辑），只要玩家不会当成一条更新来读，仍算纯内部改动。

「删掉 Release Note 段」只指本功能 PR 正文里模板自带的占位段，聚合 release PR 里已有的 Release Note 一律不动。

- **是**：删掉本 PR 正文的 `## Release Note` 占位段，在描述里说明本次无玩法影响。不提问、不查版本号
- **issue 的 Release Note 一节已定要点与写回方式**（`issue-impl` / `issue-autorun`）：照该节调用 `release-note`，不提问
- **不是或无法确定**：先出草稿再问一次，不先问写回方式。
  1. 按 `.claude/references/release-version.md` 算出目标版本，并记下聚合 release PR 是否已存在
  2. PR 创建后调用 `release-note`，写回方式为「仅出草稿」
  3. 把中英文草稿贴给用户（草稿须标明每条新增在哪条之后、并入了哪条已有日志、调整了哪几条的顺序），只用一次 `AskUserQuestion`。问题开头写明目标版本属于哪种：**当前待发布大版本**（Steam 还在上一版，进聚合 release PR #N 的大版本块）还是**已发布大版本的补丁**（进 `---` 之下的补丁块），并附 Steam 最新版本与 release PR 版本作依据。选项按情况出，都含「不写」：

| 情况 | 选项 |
|---|---|
| 大版本，release PR 已存在 | 写入功能 PR 并合并进聚合 release PR / 不写 |
| 大版本，release PR 未创建 | 先写入功能 PR，功能 PR 合并后再写入聚合 release PR / 不写 |
| 补丁版本（仅用户明确要求时） | 仅写入功能 PR / 不写 |

  4. 用户对草稿提了修改意见：改完草稿再问一次。选了写入：带着写回方式重新调用 `release-note`。选了「不写」：删掉本 PR 正文的占位段，聚合 release PR 已有内容不动

`release-note` 在 SubAgent 里运行、不能提问，参数写 PR 号、目标版本、写回方式。它回报待选项时问用户，带着答案重新调用。

选了「合并后再写入聚合 release PR」时，写回按「仅写入功能 PR」调用 `release-note`；合并后聚合 release PR 才会出现，确认合并完成后再调用 `release-note`，来源仍写该功能 PR 号，写回方式为「仅写入聚合 release PR」。
