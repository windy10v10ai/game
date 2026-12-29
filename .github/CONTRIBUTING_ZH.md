[English](CONTRIBUTING.md) | 简体中文

# 参与开发 Windy10v10AI

感谢你参与 Windy10v10AI 的开发！

官网、后端和启动器在 [windy10v10ai/firebase](https://github.com/windy10v10ai/firebase)，参与那边请看 [firebase 贡献指南](https://github.com/windy10v10ai/firebase/blob/develop/.github/CONTRIBUTING_ZH.md)。

## 玩家：请使用反馈页面

如果你是玩家，想报告问题或提出建议，请到反馈页面：<https://windy10v10ai.com/feedback>。选择「报告问题」或「提出建议」，选好相关分类，用自己的话描述就行。从启动器上报还可以附带游戏日志，能更快找到原因。

不需要懂代码，也不需要 GitHub 账号。

## 贡献者：打算自己实现时才用 GitHub

GitHub 的 Issue 和 PR 用于你打算自己动手的改动，代码、文档和翻译都可以：

- **BUG 修复和新功能**：可以直接提交 PR，不用先开 Issue。请在 PR 里写明背景和目标：想解决什么问题，做完后玩家会看到什么变化，涉及数值的写出具体数字和理由。
- **小修复**：错别字、文档、翻译这类改动，在 PR 里用一句话说明就行。
- **改动较大，或者不确定方向合不合适**：建议先开 [Issue](https://github.com/windy10v10ai/game/issues/new/choose) 讨论，避免白做。
- **只是想法，或者不打算自己写**：请用[反馈页面](https://windy10v10ai.com/feedback)，维护者会看并决定。
- **打算自己做，但怎么实现还很模糊**：在 Claude Code 里用 `/issue-spec` 把想法谈清楚，用法见 [AI 开发流程](../docs/ai-workflow_ZH.md)。

维护者会以你的 PR 为基础，直接调整或精简后合并，让它和项目里其他内容保持一致，你的署名会保留。不适合这个项目的改动可能不会合并。

## 第一个 PR 可以做什么

| 改动 | 从哪开始 | 检查 |
|---|---|---|
| 调数值 | `game/scripts/npc/` 里技能、物品的数值，写明理由 | 进游戏试一局 |
| 修翻译 | `game/resource/` 里的英文、俄文文案 | `npm run lint:localization` |
| 补说明 | 两个仓库的 README 和 `docs/` | 预览并点一遍链接 |
| 加游戏测试 | 给 `src/panorama/react/shared/utils/format-stat-number.test.ts` 补边界用例 | `npm test` |
| 加后端测试 | 给 firebase 的 `api/src/util/date.spec.ts` 补跨年用例 | `api/` 里 `npm test` |
| 改官网文案 | firebase 的 `web/messages/` | `web/` 里 `npm test` |

## 提交 PR

1. 先搜索已有的 [Issue](https://github.com/windy10v10ai/game/issues) 和 [PR](https://github.com/windy10v10ai/game/pulls)，看看有没有人在做。
2. [Fork 这个项目](https://docs.github.com/zh/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request-from-a-fork)，从最新的 `develop` 创建分支。项目成员也可以直接在本仓库创建分支。
3. 完成改动。推送前运行 `npm run skills:check`、`npm run prettier-check`、`npm run lint`、`npm run test` 和 `npm run build`。
4. 向 `develop` 分支创建 PR，并按模板填写。

### 分支命名

- 为某个 Issue 开发：`feature/{issue 编号}-{简短英文描述}`
- 没有 Issue：`feature/{简短英文描述}`、`fix/{简短英文描述}`、`docs/{简短英文描述}`、`chore/{简短英文描述}`

### PR 里写什么

- 改动的背景和目标。
- 完整解决某个 Issue 时写 `Fixes #{issue 编号}`，只完成一部分时写 `Part of #{issue 编号}`。
- 改了界面，请附截图。
- 测试了什么、没测什么。没勾选的项没关系，但不要把没验证的写成已通过。

### 不要提交密钥

不要提交 API Key、Token、密码或个人信息，也不要贴在 Issue 或 PR 里。发现安全问题请在 Discord 或 QQ 群私下联系维护者，不要公开提 Issue。

## 沟通

- 加入 [QQ 群](https://qm.qq.com/q/BPUhaLiec2)或 [Discord](https://discord.com/invite/MfawtDpxks)
- 关于项目开发的问题：[GitHub Discussions](https://github.com/windy10v10ai/game/discussions)

## 感谢你的贡献

对项目有一定贡献的朋友，维护者可能会送上 10v10 会员表示感谢。不是每个 PR 都有，送不送、送多少由维护者决定。

愿意的话，可以在 PR 里留下你的 Dota 2 好友 ID（也就是 32 位 Steam ID），在游戏内个人资料的会员订阅页可以复制。

不想公开的话，也可以在 QQ 群或 Discord 私下告诉维护者。

## 关于贡献的授权

本项目采用 **GNU GPL version 3** 协议（附带 Steam/创意工坊分发例外，详见
[`LICENSE.EXCEPTIONS.md`](../LICENSE.EXCEPTIONS.md)）。

当你提交贡献（pull request、补丁或任何代码）时，即表示你同意：

- 你的贡献以 GPLv3 协议授权给本项目及其用户；并且
- 你授予项目维护者（windy）**永久、不可撤销、非独占的、以任意协议重新授权你这份贡献的权利**，
  包括改用 MIT 等更宽松的协议。

你确认自己有权作出上述授权（贡献为你本人原创，或你已获得提交授权）。这样未来若要更换协议，
无需再逐一征求每位贡献者同意。
