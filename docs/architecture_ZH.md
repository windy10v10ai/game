# 架构与仓库说明

[English](architecture.md) | 简体中文

## 整体架构

游戏用 TypeScript 写成，逻辑编译成 Lua 在 Dota 2 里运行，界面用 React。玩家档案、积分和对局数据存在 Firebase 上，官网和启动器也接在同一套后端。

<img src="images/architecture-zh.svg" width="100%" alt="Windy10v10AI 整体架构图">

## 想改什么去哪个仓库

| 想改什么 | 仓库 | 技术 |
|---|---|---|
| 技能、物品、电脑 AI、游戏内界面、游戏文案 | [game](https://github.com/windy10v10ai/game) | TypeScript、React、KV |
| 官网页面、官网翻译 | [firebase](https://github.com/windy10v10ai/firebase) 的 `web/` | Next.js |
| 积分、会员、每日任务、排行榜的接口 | firebase 的 `api/` | NestJS、Firestore |
| 启动器、联机房间 | firebase 的 `launcher/` | C#，Mac 版另有原生界面 |
| 二次元版 | [anime](https://github.com/windy10v10ai/anime) | 同 game，独立工坊地图 |

## 这几类改动要两个仓库一起改

- 对局结算上报的字段：两边各有一份定义，靠人工对齐，后端先上线。
- 游戏内新增的后端接口：除了接口本身，还要加一条代发路由。
- 新增或改动技能、物品、觉醒：官网百科要在 `web/` 里跑 `npm run game:sync` 同步，两个仓库要放在同一个文件夹下，game 仓库里还要有解压好的 Dota 2 原版文件，所以通常由维护者在 game 的改动合并后运行。
- 启动器读取的游戏日志和房间状态：两边约定了格式。

## 游戏内数据流

游戏内界面（Panorama）和逻辑（VScripts）之间通过自定义事件和 Net Table 通信。玩家在界面操作时发自定义事件给服务端逻辑，逻辑处理完后把结果写进 Net Table，界面自动刷新。访问后端接口则由界面里的隐藏网页控件代发。

两边共用的类型定义在 [`src/common/events.d.ts`](../src/common/events.d.ts) 和 [`src/common/net_tables.d.ts`](../src/common/net_tables.d.ts)。

<img src="images/data-flow-zh.svg" width="100%" alt="游戏内界面、逻辑与后端之间的数据流图">
