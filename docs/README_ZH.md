# Windy10v10AI

[<img src="images/cover.jpg" width="100%" alt="Windy10v10AI，10v10 打电脑的 Dota 2 自定义地图">](https://steamcommunity.com/sharedfiles/filedetails/?id=2307479570)

[English](../README.md) | 简体中文 | [日本語](README_JA.md) | [Русский](README_RU.md)

叫上朋友，来一局 10 对 10 打电脑的 Dota 2。这里的电脑会抱团推塔，家里被打了也知道回来守，难度可以自己选，一个人开局也能玩。从 2020 年一直更新到现在。

[![在 Steam 上游玩](https://img.shields.io/badge/%E5%9C%A8_Steam_%E4%B8%8A%E6%B8%B8%E7%8E%A9-588a1b?style=for-the-badge&logo=steam&logoColor=white)](https://steamcommunity.com/sharedfiles/filedetails/?id=2307479570)

其他链接：[官网](https://windy10v10ai.com)，[反馈问题](https://windy10v10ai.com/feedback)，[Discord](https://discord.com/invite/MfawtDpxks)，[QQ 群](https://qm.qq.com/q/BPUhaLiec2)

## 📊 项目状态

[![Steam 添加人数](https://img.shields.io/steam/subscriptions/2307479570?style=for-the-badge&labelColor=1b2838&color=588a1b&label=Steam%20%E6%B7%BB%E5%8A%A0%E4%BA%BA%E6%95%B0&logo=steam&logoColor=white)](https://steamcommunity.com/sharedfiles/filedetails/?id=2307479570)
[![游戏更新: 660+ 次](https://img.shields.io/badge/%E6%B8%B8%E6%88%8F%E6%9B%B4%E6%96%B0-660%2B%20%E6%AC%A1-588a1b?style=for-the-badge&labelColor=1b2838)](https://steamcommunity.com/sharedfiles/filedetails/changelog/2307479570)
[![最近更新](https://img.shields.io/steam/update-date/2307479570?style=for-the-badge&labelColor=1b2838&color=588a1b&label=%E6%9C%80%E8%BF%91%E6%9B%B4%E6%96%B0)](https://steamcommunity.com/sharedfiles/filedetails/changelog/2307479570)

[![Test](https://github.com/windy10v10ai/game/actions/workflows/test.yml/badge.svg)](https://github.com/windy10v10ai/game/actions/workflows/test.yml)
[![Built with Claude Code](https://img.shields.io/badge/built%20with-Claude%20Code-d97757?logo=claude&logoColor=white)](ai-workflow_ZH.md)
[![Merged PRs](https://img.shields.io/github/issues-search/windy10v10ai/game?query=is%3Apr%20is%3Amerged&label=merged%20PRs&color=8250df)](https://github.com/windy10v10ai/game/pulls?q=is%3Apr+is%3Amerged)
[![Contributors](https://img.shields.io/github/contributors/windy10v10ai/game.svg)](https://github.com/windy10v10ai/game/graphs/contributors)
[![Stars](https://img.shields.io/github/stars/windy10v10ai/game.svg)](https://github.com/windy10v10ai/game/stargazers)

## 玩法

- **抽技能**：开局先抽几个别的英雄的技能，挑喜欢的带上，同一个英雄每局都能玩出新花样。
- **觉醒**：多开宝箱，运气好能拿到觉醒石，让一个技能在这局里变成更强的觉醒版。
- **成长**：每局打完都能攒积分，攒多了可以给英雄加属性，也能让喜欢的英雄永久觉醒。每天还有小任务可以做。
- **联机**：用启动器开个房间，把朋友叫进来就能开打。

## 项目组成

游戏用 TypeScript 写成，逻辑编译成 Lua 在 Dota 2 里运行，界面用 React。玩家档案、积分和对局数据存在 Firebase 上，官网和启动器也接在同一套后端。

<img src="images/architecture-zh.svg" width="100%" alt="Windy10v10AI 整体架构图">

| 仓库 | 负责什么 |
|---|---|
| [game](https://github.com/windy10v10ai/game) | 游戏本体：技能、物品、电脑 AI、游戏内界面和文案 |
| [firebase](https://github.com/windy10v10ai/firebase) | 官网（`web/`）、后端接口（`api/`）和启动器（`launcher/`） |
| [anime](https://github.com/windy10v10ai/anime) | 二次元版，独立工坊地图 |

更完整的目录分工、跨仓库改动和游戏内数据流见[架构与仓库说明](architecture_ZH.md)。

## AI 驱动开发

人决定做什么、拍板设计、进游戏试玩。AI 写代码、在 Dota 2 里实机测试、开 PR 并互相审查。仓库自带给 AI 用的规则和技能，用 Claude Code 打开就能开始。[完整流程](ai-workflow_ZH.md)

[<img src="images/ai-overview-zh.svg" width="100%" alt="AI 协作开发流程概览">](ai-workflow_ZH.md)

## 技术看点

- **会打团的电脑**：电脑会用 45 个英雄，自己选人、出装、放技能，并按局势决定推进还是回防。[电脑 AI](../src/vscripts/ai)
- **从游戏到官网都用 TypeScript**：游戏逻辑、界面、后端和官网用同一种语言，游戏逻辑再编译成 Lua。[游戏源码](../src)
- **用真实对局数据调平衡**：每局的战绩和出装写入 BigQuery，按胜率和使用率决定加强还是削弱。[数据表](https://github.com/windy10v10ai/firebase/tree/develop/bigquery)
- **自制启动器**：在本机开专用服减轻后期卡顿，好友联机优先直连，连不通时走中转。支持 Windows 和 Mac。[启动器](https://github.com/windy10v10ai/firebase/tree/develop/launcher)

## 贡献者

[![Contributors](https://contrib.rocks/image?repo=windy10v10ai/game)](https://github.com/windy10v10ai/game/graphs/contributors)

### 如何贡献

参与开发前，请先[搭建开发环境](#搭建开发环境)。第一个 PR 可以从小改动开始，例如调整技能数值、修正翻译或补充测试。不熟悉编程也可以参与，仓库内置了 AI 工具的使用规则，可以借助 AI 完成修改。

对项目有一定贡献的朋友，维护者可能会送上 10v10 会员表示感谢，详见[贡献指南](../.github/CONTRIBUTING_ZH.md)。

## 搭建开发环境

**系统要求**：`Windows 10/11`。推荐工具：[GitHub Desktop](https://desktop.github.com/)、[VS Code](https://code.visualstudio.com/)、[Source 2 Viewer](https://valveresourceformat.github.io/)。

### 1. 安装 Dota 2 和开发工具

在 Steam 安装 Dota 2，再安装 [Dota 2 Workshop Tools](https://developer.valvesoftware.com/wiki/Dota_2_Workshop_Tools/Installing_and_Launching_Tools)。

**成功的样子**：Steam 里能用工具模式启动 Dota 2。

### 2. Fork、克隆仓库并安装 Node.js

先在 GitHub 上 Fork 本仓库，再 clone 到本地。**仓库必须和 Dota2 在同一块硬盘分区上。**

安装 [Node.js](https://nodejs.org/)，所需版本固定在 [`.nvmrc`](../.nvmrc)（`v24`）中。推荐使用 [nvm-windows](https://github.com/coreybutler/nvm-windows/releases) 安装。在仓库根目录的 PowerShell 中运行（`nvm-windows` 不会直接读取 `.nvmrc`，需要通过 `$(Get-Content .nvmrc)` 传入内容）：

```powershell
# 安装/更新 node 版本
nvm install $(Get-Content .nvmrc)
nvm use $(Get-Content .nvmrc)
```

**成功的样子**：运行 `node -v` 显示 `v24`（具体版本见 `.nvmrc`）。

> [!WARNING]
> `npm install` 会把仓库里的 `game` 和 `content` 移到 Dota 2 的 `dota_addons` 目录，原位置换成链接。遇到同名目录时会问要不要删除，选 `y` 会删掉那里原有的文件，选 `n` 会中止安装。以前装过的，先备份 Dota 2 目录里的两个同名文件夹。

### 3. 安装依赖

在仓库根目录运行：

```bash
npm install
```

**成功的样子**：出现两条 `Linked`（之前已经链接好时会显示 `Skipping`）。

### 4. 启动开发工具并编译

在 Windows PowerShell 或 cmd 中运行：

```bash
npm run start
```

**成功的样子**：两路编译（Panorama 和 Lua）都没有报错，Dota 2 自动进到选人画面。如果 Dota 2 已经开着，脚本不会再启动它，可以在 VConsole 里运行 `dota_launch_custom_game windy10v10ai dota` 进入地图。

VConsole 命令、图片编译方法和常见问题排查见[开发参考与常见问题](development_ZH.md)。

### 本地正常现象

Fork 出来的仓库没有后端密钥，也能正常开局。因为读不到玩家档案，大家都按新玩家开局，没有会员、属性加点和永久觉醒，对局结果也不会保存。这是本地开发的正常现象，不是环境装坏了。

### AI 编程工具（可选）

仓库自带给 AI 编程工具用的规则与 skill：

| 工具 | 配置 |
|---|---|
| Claude Code | 直接读 `.claude/`（规则与 skill），开箱即用 |
| Codex 等其他工具 | 读 `AGENTS.md`，克隆后跑一次 `npm run skills:link`，在 `.agents/skills` 下建立 skill 链接 |

建议安装 [GitHub CLI](https://cli.github.com/) 并运行 `gh auth login`，以便 AI 帮你创建 PR、管理 issue。

### Dota2 原版参考文件（可选）

部分开发任务（编辑技能/物品 KV、本地化、AI 调参）需要参考 `docs/reference/<版本>/` 下的原版 Dota2 文件。该目录已被 git 忽略，需用 [Source 2 Viewer](https://valveresourceformat.github.io/) 自行解压：打开 `dota 2 beta/game/dota/pak01_dir.vpk`，将 `scripts/npc/` 目录以及 `abilities_english.txt`、`abilities_schinese.txt` 两个本地化文件解压到 `docs/reference/<版本>/` 下。

## 目录说明

| 目录 | 内容 |
|---|---|
| `src/vscripts/` | 用 TypeScript 编写的游戏逻辑，编译为 Lua。包含技能、物品、modifier、模块、AI 和 API 调用 |
| `src/panorama/` | 用 React + TypeScript 编写的 UI |
| `src/common/` | VScripts 与 Panorama 共用的类型声明（net tables、自定义事件、DTO） |
| `src/scripts/` | `npm run` 命令背后的 node 辅助脚本（启动、安装、检查、bot 分析等） |
| `game/` | 与 `dota 2 beta/game/dota_addons/<addon>` 同步：NPC KV 文件（`game/scripts/npc/`）、本地化文案（`game/resource/`）和编译后的 Lua |
| `content/` | 与 `dota 2 beta/content/dota_addons/<addon>` 同步：脚本以外的 Panorama 源文件（xml、less、图片）、地图、特效和音效 |
| `assets/` | 可编辑的美术源文件（psd、sai2），仅作留存 |
| `docs/` | 文档：各语言 README、架构与数据流、AI 开发流程、开发参考，以及需要自行解压的 Dota 2 原版参考文件（`reference/`，已被 git 忽略） |
| `.claude/` | Claude Code 配置与项目 skill（见 [AI 编程工具](#ai-编程工具可选)） |

`src/vscripts/`、`src/panorama/`、`game/scripts/npc/`、`game/resource/` 下各有一个 `CLAUDE.md`，写明该层的规则。

## 参考资料

本项目基于 ModDota 模板和 x-template。

- [ModDota TypeScriptAddonTemplate](https://github.com/ModDota/TypeScriptAddonTemplate)（示例 modifier 和技能：[src/vscripts](https://github.com/ModDota/TypeScriptAddonTemplate/tree/master/src/vscripts)）
- [X-Template](https://github.com/XavierCHN/x-template)
- [TypeScript for VScripts](https://typescripttolua.github.io/) 和 [TypeScript 入门](https://moddota.com/scripting/Typescript/typescript-introduction/)
- [TypeScript for Panorama](https://moddota.com/panorama/introduction-to-panorama-ui-with-typescript)
- [React in Panorama 教程](https://moddota.com/panorama/react)

## 项目活动

![Alt](https://repobeats.axiom.co/api/embed/9528af5cb8e8d8b5f560ac532a775439dcf11b57.svg "Repobeats analytics image")

[![Star History Chart](https://api.star-history.com/svg?repos=windy10v10ai/game&type=Date)](https://star-history.com/#windy10v10ai/game&Date)

![](https://api.moedog.org/count/@windybirth.readme)

## 许可证

本项目采用 **GNU GPL v3** 协议（见 [`LICENSE`](../LICENSE)），并附带 Steam/创意工坊
分发例外，相关说明及此前 MIT 版本的处理见 [`LICENSE.EXCEPTIONS.md`](../LICENSE.EXCEPTIONS.md)。
