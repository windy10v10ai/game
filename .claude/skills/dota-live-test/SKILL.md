---
name: dota-live-test
description: 在 Dota 2 Tools 实机跑一局，用落盘日志验证 jest 覆盖不到的运行时行为（含电脑 AI）。
---

# Dota Live Test

实机验证的关键是**日志落盘**：让 Dota 把控制台输出写进文件，用 `grep` 读，而不是截图读 VConsole 窗口。

`con_logfile` 在 Source 2 不是有效命令，运行时开不了文件日志，只能在**启动参数**里加。

## 验 bot AI 行为：用自动对局

验电脑的交战、回防、推进、物品施放时，不手动开局，用 `npm run perf` 跑无人值守的一局（第 3～5 步由脚本代劳），第 1、6 步照常：

```bash
npm run perf -- --server tools --mode soak --soakMinutes 30 --soakTimescale 2 --games 1
```

按要验的场景加参数（全部选项见 `src/scripts/perf.js` 的 `parseArgs`）：

| 场景 | 参数 |
|---|---|
| 1v10 按难度（N5 / N6 / N8） | `--boost false --radiantPlayers 2 --radiantMultiplier 15 --direMultiplier 7 --towerPower 300`；N6 改 `9`、`350`，N8 改 `14`、`500`。天辉 bot 扮演玩家，倍率远高于玩家实际的 1.5，补上真人比 bot 会杀会发育；5、10 倍时天辉 bot 18–21 分钟就被推平，测不到对抗 |
| 1v10 玩家强势 | 上面任一难度把 `--radiantMultiplier` 提到 `20` |
| 1v10 玩家碾压 | 上面任一难度加 `--radiantBoost true`：天辉开局满级满钱。天辉 bot 再高倍率也打不过 10 个 bot，要测碾压只能直接给钱给等级；看 bot 有没有犯蠢，不看阵亡数 |
| 天辉强推电脑高地与基地 | `--boost false --radiantPlayers 5 --radiantMultiplier 10 --direMultiplier 1` |
| 物品施放 | `--testItems item_a,item_b`：开局发物品并停掉买卖装备 |
| 指定英雄出场 | `--botHeroes axe,lion` |

- 加速不超过 2 倍，更高会拖垮服务器
- 每局结束在运行目录写 `anomaly-<N>.md`（卡住、远路不传送、挤在一起、打撤来回切、没任务、建筑挨打没人到场），先读它再 grep 细节。手动局用 `npm run bot-anomaly [日志路径]` 出同样的报告
- 下一局启动会删掉 `console.log`，要留的日志先拷到 scratchpad
- 天辉满编时玩家英雄也交给 AI；天辉人少时玩家英雄留在泉水，由天辉 bot 扮演玩家，买装备与对线都走现有 bot 逻辑。报告只统计人数多的一方，天辉那侧的行为不代表真实玩家

比某个物品、modifier 或机制的每帧开销时，场景选择与结果可信度核对 → `references/perf-bench.md`。

## 验物品与技能：远程发命令

验被动属性、主动效果、状态何时上何时掉、对单位和建筑的伤害时，不点界面：启动时带远程控制台端口（第 3 步），之后用 `npm run dota:cmd` 发 `-give` 发物品、`-cast` 代码施法、`-watch` 监视变化，直接读命令返回的日志。备用施法（Ctrl）代码触发不了，要用 computer-use 真实按键。命令清单与标准流程 → `references/remote-commands.md`。

验玩家看不看得到特效时用专用服 + 普通客户端，Tools 的结果不算数 → `references/dedicated-server.md`。

只有说明文字排版、真实键鼠手感这类必须看画面的，才截图。只要画面、不需要点击时，用引擎截图命令截图，不用 computer-use，也不要用 PowerShell 截屏：切前台、截图、裁剪、清理原图、收起技能抽选面板、同一局反复截结算面板 → `references/screenshots.md`。要点击、按键、悬停时用 computer-use 操作，图仍用引擎命令截，窗口先最大化。

加载或选队画面需要截图时，要同时临时改 `GameConfig` 的三处才留得住选队界面：`SetCustomGameSetupRemainingTime(3)` 改 600（它才是实际时限，只改 `SetCustomGameSetupAutoLaunchDelay` 留不住），`EnableCustomGameSetupAutoLaunch(...)` 改 `false`，`IS_DEBUG_RUN` 分支里的 `SetCustomGameSetupAutoLaunchDelay(3)` 改 600，编译并重新载入后取图。没起后端时「离线」状态条要等 `/game/start` 超时重试用完才出现，一到四分钟不等，日志出现 `[PlayerSnapshot] matched` 后再截，更早截到的是「加载中」。截图结束后恢复源码与本地编译产物，临时改动不提交。

## 脚本判定：一条命令跑完一次检查

数值、状态这类能用代码判对错的验证，写成检查脚本交给 `npm run dota:check`，由退出码给结论，不靠人读日志或看图：

```bash
npm run dota:check -- axe_ms --hero axe
```

命令依次做：以 `--script-test` 启动 Dota Tools 并自动载入地图 → 等日志出现 `S:Gamerules: entering state 'DOTA_GAMERULES_STATE_GAME_IN_PROGRESS'` → 发 `say -run checks.<名字>` → 收集 `[check]` 行 → 关掉 Dota。技能抽选的开局显示规则见 `references/screenshots.md`「收起技能抽选面板」。

| 退出码 | 含义 |
|---|---|
| `0` | 看到 `[check] DONE`，至少一项 PASS，没有 FAIL |
| `1` | 有 FAIL、脚本加载报错（`run checks.<名字> failed`）、超时、没看到 DONE，或一项检查都没跑 |
| `2` | 没能开跑：Dota 已在运行、脚本不存在、不在 Dota 加载的 checkout 里跑、启动或发命令出错 |

最后一行固定是 `[check] RESULT PASS|FAIL pass=<n> fail=<n> (原因)`。

检查脚本写在 `game/scripts/vscripts/checks/<名字>.lua`（整个目录已 gitignore，临时脚本不提交），用 `modules/debug/check.ts` 编译出的辅助判定：

```lua
local check = require("modules.debug.check")
local hero = PlayerResource:GetSelectedHeroEntity(0)
local ms0 = hero:GetIdealSpeed()
hero:SetBaseMoveSpeed(hero:GetBaseMoveSpeed() + 50)
-- 属性与移速要下一帧才重算，读数前等一下
Timers:CreateTimer(0.5, function()
  check.expect("move_speed_delta", hero:GetIdealSpeed() - ms0, 50, 1)
  check.done()
end)
```

- `check.expect(名字, 实际值, 预期值, 容差)` 打印 `[check] PASS|FAIL <名字> actual=<值> expected=<值>`，容差只对数值生效，默认 0；`check.done()` 打印 `[check] DONE`，必须在所有检查之后调用，异步检查放在最后一个回调里
- 参数：`--hero <英雄名>` 开局选定英雄（同 `npm run launch -- --hero`）；`--timeout <秒>` 默认 300，本机从启动到开局约 70 秒；`--keep-open` 结束后不关 Dota，便于接着用 `dota:cmd` 排查
- **只在主目录跑**：Dota 只加载主目录的 `game/`，命令发现自己不在那份 checkout 里就拒绝运行。worktree 里的改动先把分支搬回主目录（见 `.claude/references/git-workflow.md`「worktree 与 node_modules」），跑前 `npm run build:vscripts`
- **Dota 已开着就拒绝运行**，不会关掉用户正在用的 Dota；收尾时只按进程号关自己起的那个，别人开着的专用服不受影响
- 检查脚本运行时报错（定时器回调里出错）时，命令可能等到超时判失败，也可能提前结束且不关 Dota。重跑前用 `tasklist` 核对，按进程号关掉自己起的 Dota，否则会按「Dota 已开着」拒绝运行
- `npm run dota:check` 在前台跑超过约 2 分钟会被转到后台，输出可能为空，加 `timeout 118` 也可能照样被转，check 进程被杀后 Dota 成了孤儿。稳妥做法是 `--keep-open` 开局，之后用 `npm run dota:cmd -- "say -run checks.<脚本名>"` 在已开的局里跑脚本，读 `console.log` 的 `[VScript]` 行
- 别用 `Script_GetMagicalArmorValue` 读魔抗：Lua 里参数个数与类型都对不上。测魔法伤害时用 `npc_dota_neutral_kobold`，直接按扣血读数
- 命令输出只有 `check.expect` 与 `DONE` 行，脚本自己 `print` 的诊断行要读 `console.log`，下一次启动会清空，连跑多个英雄时每跑完拷一份
- 施法用 `ExecuteOrderFromTable`（如 `DOTA_UNIT_ORDER_CAST_POSITION`）即可。验护盾、减伤时 `ApplyDamage` 的来源用敌方单位，英雄打自己不代表外部伤害；原版 modifier 的 `GetModifierIncomingDamageConstant` 等在 Lua 里是 nil，护盾剩余值只能靠打伤害看血量
- 判断某个 KV 键是否生效要量实际效果，不看 `GetSpecialValueFor`：技能已不使用的旧键照样读得到值。百分比伤害用最大生命差几倍的两个目标对比，装备的生命、魔法增量先用纯属性装标定每点力量、智力换多少再扣除
- 测试点避开地图中心 `Vector(0, 0, 128)`，中路小兵会打到测试单位，用 `Vector(-2600, 1800, 128)` 这类离线位置
- 天赋要用真正的该英雄测，一局里用 `DebugCreateUnit(player, 英雄名, team, false, 回调)` 刷出即可，不用重启。5v5 局天辉满 5 人后返回 `0`，改刷到夜魇，选目标前按双方实际队伍判断敌我。刚刷出的英雄先移除 `modifier_fountain_aura_buff` 再测回血，升级会重新挂上账号属性，升完再清一次
- 测击杀叠层时用中立野怪当击杀者（`enemy:Kill(nil, kobold)`），避免测试英雄吃经验升级
- 测伤害与闪避的目标用 `CreateUnitByName` 造在 `DOTA_TEAM_NEUTRALS` 的野怪（如 `npc_dota_neutral_kobold`）：造在天辉或夜魇的单位全图带泉水光环，护甲被加到约 102；造在中立队的英雄会被传到夜魇泉水并杀死，所以别用英雄做目标。例外是只追英雄的技能（如原版目标带 `NOT_CREEP_HERO` 的）：拿野怪测必然 0 伤害、结论无效，要把夜魇电脑英雄 `SetAbsOrigin` 拉到身边、`AddFOWViewer` 给视野，先关电脑思考，并给玩家英雄 `SetAttackCapability(DOTA_UNIT_CAP_NO_ATTACK)`，否则自动普攻会混进掉血读数
- 玩家英雄身上有账号属性和防御塔光环给的加成，会混进读数：施法距离（`GetEffectiveCastRange` 含、`GetCastRange` 不含）、冷却缩减（先看 `GetCooldownReduction()`，塔光环会不断补上，读数期间每帧移除）、承伤百分比。读数与 KV 对不上时先列出英雄身上的 modifier 找来源
- 读英雄的实际魔抗系数：用敌方单位打一次已知数值的魔法伤害，看实际掉血比例
- 带减益免疫的位移中 `modifier_stunned` 挂得上但不生效，测位移中断用 `InterruptMotionControllers(true)`
- 英雄自带随机暴击等效果，伤害读数至少打 10 次取中位数
- `CreateUnitByName` 带 owner 造的英雄会带上玩家饰品；owner 传 `nil` 只能得到默认模型，技能粒子仍可能按玩家饰品替换，不能当作无饰品玩家的依据
- 验技能等级上限用 `DOTA_UNIT_ORDER_TRAIN_ABILITY` 下令，`UpgradeAbility` 无视上限
- 设成 `DOTA_UNIT_CAP_MOVE_NONE` 的单位不会被投掷扔起来
- `Purge(true, ...)` 会清掉 `IsPurgable 0` 的 DataDriven 增益
- 检查脚本有语法错误时 `-run` 报的是 module not found，不是语法错误
- 电脑会主动攻击野怪目标，脚本里先 `GameRules.AI.BotTeam:SetNativeThinking(false)` 并置 `require("modules.debug.perf-sampler").PerfSampler.aiThinkDisabled = true`
- 对看不见的野怪施法要先 `AddFOWViewer`，测燃魔要给野怪 `SetMaxMana`
- 装备带属性时，「攻击力 +N」的增量会多出属性换算的部分（一闪 +20 力量在 Axe 上多 20），预期值按改动前的实测定
- 测属性增量用 Juggernaut，不用 Axe：Axe 的力量读数会随装备给的护甲、敏捷一起涨（止战之殇 +100 力量读成 +156.25，苍蓝幻想不加力量也多出 24 攻击力），Juggernaut 读数与 KV 一致
- Juggernaut 的先天技能 `juggernaut_bladeform` 未受伤时会叠移速，拿它当固定移速的单位要先移除该技能和它的 modifier
- 泉水光环有两层：自定义 `fountain_aura` 和引擎 `modifier_fountain_aura`，只清 buff 约 0.1 秒就会重新挂上。大血量下每秒回复会盖过伤害读数，测伤害前两层都移除
- 主目录要测某个 PR 分支，而该分支被 worktree 占用时，`git checkout <分支>` 会失败但后续命令照跑，会误测成 develop。自己的 worktree 先删掉再切分支，测前 `git status` 核对分支名。只有该 worktree 属于别的会话、正在使用时，才用 `gh pr checkout <号> --detach` 只测不改
- Lua 脚本里调编译产物模块的方法用冒号，如 `require("modules.awaken.awaken-replacer"):applyAwakenByHero(h)`
- 对英雄 `SetBaseMaxHealth` 会被后续的 `CalculateStatBonus` 冲掉，改最大生命后要重新读数核对
- `npm run dota:check` 被转到后台时 Dota 可能成为孤儿进程，结束后用 `tasklist` 核对，按进程号关掉自己起的那个
- timer 回调 `return 0` 每帧会执行两次，逐帧移动单位要用 `GameRules:GetGameTime()` 的差值算位移，不用 `FrameTime()`，否则实际速度翻倍
- 要不可见的目标用隐身符并核对施法时 `CanEntityBeSeenByMyTeam` 为 false，`modifier_invisible` 仍对对方可见
- 测死亡：`ForceKill` 不触发 `entity_killed`，正常伤害击杀会触发，两种都要测。死亡点先 `AddFOWViewer`，否则看不到尸体与特效
- `SetTimeUntilRespawn` 设过的值会留在该英雄身上，之后再死仍生效，测复活时间要用没设过的英雄
- 拍尸体前先拍一张全员活着的图，并打印尸体坐标：英雄会倒到画面外，不能当成已消失
- 对已死亡的自造英雄调 `UTIL_Remove` 会让 Dota 直接退出，复用时用 `RespawnHero`
- timer 回调里不要 `return Timers:CreateTimer(...)`：返回值被当成下次间隔，报 `timers.lua` 的 `nextCall` 错误，之后整条 Timers 链停掉
- 检查脚本里 `LinkLuaModifier` 不要指向检查脚本自己，引擎创建 modifier 时会重新执行这个文件。临时 modifier 放单独文件
- `AddAbility` 英雄 KV 里不存在的天赋再 `SetLevel`，Dota 客户端直接崩溃
- `RespawnHero` 后先 `RemoveModifierByName("modifier_fountain_invulnerability")` 才会受伤。不要移除被动技能自带的 modifier（如 `modifier_tidehunter_kraken_shell`），被动会整个失效
- 要状态抗性来源时给目标 `AddItemByName("item_sange_and_yasha")`（`GetStatusResistance()` 为 0.16）。自写 Lua modifier 声明的状态抗性不计入 `GetStatusResistance()`
- `ExecuteOrderFromTable` 紧接在另一次施法后下令会被吞，中间先 `Stop`、等 0.5 秒以上
- `npm run dota:cmd` 加 `--all --settle <毫秒>` 才能看到脚本自己的 `print`
- 跑完 Dota Tools 可能重新编译 `game/` 下的资源（如 `.vsndevts_c`），`git status` 出现无关改动时用 `git checkout -- <文件>` 还原

- 验商店购买扣了多少钱：会员账号的虚拟金币库会持续把金币补回，测前用临时 Lua 把 `VirtualGoldBank.prototype.balanceVirtualGold` 置空并清掉 `player_virtual_gold` 网表；买了哪些件读 `dota_item_purchased` 事件，电脑购买也在里面，按 `PlayerID == 0` 过滤

`npm run launch` / `npm run perf` 不认 `--help`，带上也会直接启动游戏，查参数读 `src/scripts/`。测技能自带 think 的开销时，`--itemModifiers modifier_autocast_think` 不可用（以物品为来源，拿不到技能的 think 间隔会报错）：在 `checks/` 写临时 modifier，`OnCreated` 里给英雄加技能并开自动施放，用 `--itemModifiers item_branches:<名>:checks/<文件>` 挂上，同时加空壳对照。

出售物品用 `hero:SellItem(item)`，下 `DOTA_UNIT_ORDER_SELL_ITEM` 指令不生效。引擎会复用幻象单位，挂在单位上的脚本状态会带到下一个幻象。

## 派子代理跑

下面的步骤是照本宣科的固定流程，判断日志算不算通过则要改动的上下文。分工：子代理跑流程并回报观察，主会话做判断。

**实机测试默认派子代理**：等加载、发命令、读日志、截图在主会话里来回几轮，消耗远高于写一份交接。例外是测试启动的 Dota 已开着、几条 `npm run dota:cmd` 就能读出结果的回归，主会话直接做。按 `dispatch` skill 选执行者（只截图的和要实测的分开派），主会话再对着截图抽查核对，不要只信转述。用户设了 `CLAUDE_CODE_SUBAGENT_MODEL` 时会盖过指定的模型，要比较型号先让子代理在回报开头自报型号。**一轮验证派一个**，跑完即结束；要再验一轮就再派一个。子代理是冷启动，交接里写全：改了什么、要不要本地后端、要发的命令、期待哪几行日志和要带回的数字。

- **Tools 里服务端发不出 HTTP**：`CreateHTTPRequestScriptVM` 在 Tools 里返回 `nil`（实测，`IsInToolsMode()` 为真也一样），所有 `ApiClient` 请求都走客户端网页控件代发，开局日志里是 `routing /game/start through client proxy`。`api-client.local.ts` 的 `GetForceProxy()` 因此不用改，保持 `false`
- **客户端代发链路在 Tools 里连不上本地 API**：网页控件请求 `http://localhost`、`http://127.0.0.1`、本机局域网 IP 与主机名，http 与 https 都一样，请求根本到不了本机（本机监听端口收不到任何连接），开局请求因此转成离线模式。验代发链路用真实域名：`api-client.local.ts` 的 `GetApiTarget()` 改返回 `'direct'`，网页控件就能请求到 `api.windy10v10ai.com`。用户已授权往开发者自己的账户写数据，结算类写入也可以验，账户冷却内回包是 `{"recorded":false}`，仍算代发成功。测完还原（文件带 skip-worktree，按内容确认）。结算流程用 `npm run dota:check -- <空检查脚本> --keep-open` 开局后，`npm run dota:cmd -- "say -end"` 触发。要验的接口只在本地后端有、或不能往线上写时，按 `references/local-backend.md`「游戏连本地后端」用临时 Lua 与 Node 桥换掉传输层，业务代码照常跑
- 远程控制台发带引号或方括号的 `script ...` Lua 会解析出错，写成 `checks/` 脚本用 `say -run` 执行；看计分板发 `+showscores` / `-showscores`
- **验结算后上报的统计（出装、抽奖轮次）**：按上一条连真实域名开局，用临时 Lua 脚本（`game/scripts/vscripts/checks/` 下，`say -run checks.<名字>` 执行，测完删掉）造出要统计的行为，再 `say -end`，统计约 1 秒内发完，直接到 BigQuery 对应表查。`recorded_at` 是 UTC。物品抽奖可在脚本里调 `GameRules.Lottery.Item:onTriggered(hero)`、`:pickItem(0, {roundId=, name=, level=})`、`:refreshItem(0, roundId)`：每次展示、刷新、关窗都让 `roundId` 加 1，选和刷新前先从 `CustomNetTables.GetTableValue('lottery_item', '0')` 取当前 `roundId`
- **computer-use 授权一次要齐**：`request_access` 同时申请「Dota 2」「Steam」和 `dota2.exe`。只写开始菜单里的「Dota 2」只授权到 Steam 启动链接，实际窗口仍被遮成色块。`dota2.exe` 必须进程已在运行才能申请，否则请求不会弹给用户，所以先把 Dota 起起来再申请。授权弹窗只有用户本人能点，所以在开工第一步就起 Dota 申请，不等用户说要离开，也不等到实测那一步。授权在本会话内一直有效，拿到后可以关掉 Dota，改完再重启加载改动（`npm run dota:check` 要求 Dota 没在运行）。被拒或没得到答复时，主会话按用户的派活约定改交能无人值守操作界面的执行者，不等用户
- Dota 刚启动时申请 `dota2.exe` 可能返回 `notInstalled`、授权卡不弹给用户，等半分钟重发
- **后台操作与全屏操作分开授权**：桌面应用的 computer-use 默认后台操作，`app_*` 工具（`app_list_windows`、`app_screenshot` 等）不抢前台。`dota2.exe` 有「Asset Browser」和「Dota 2」两个窗口，`app_screenshot` 要传「Dota 2」那个的 `window_id`，被别的窗口挡住也截得到。整屏工具（`screenshot`、`left_click`、`key`）另要 `request_full_control` 批准，同样只有用户本人能点。验证里有要点游戏画面或按键的步骤时，`request_access` 之后接着把 `request_full_control` 也问掉，全屏步骤全做完再 `release_full_control`，中途释放会让用户重新批准
- **窗口焦点**：系统常驻的「Windows 输入体验」（`TextInputHost.exe`，承载表情面板、剪贴板历史、输入法候选框）偶尔挂着不可见窗口抢走前台，computer-use 因前台不是已授权应用而拒绝操作。不是用户开了什么，也关不掉（系统常驻，结束后自动重启）。被挡时 computer-use 在点击前就拒绝，点 Dota 窗口、`WScript.Shell.AppActivate` 都抢不回来。`textinputhost.exe` 被策略永久拒绝，无法授权，不要申请。被挡时点击走不通，改走 `references/screenshots.md`「不点击出界面」，或请用户本人点一下 Dota 窗口
- **computer-use 一条消息只发一个动作**：同一条消息里的连续点击、按键或整批 `computer_batch` 常被以「user interrupt」拒绝，单个动作能过。快捷键（如 F4）按不出来时改用点界面或控制台命令
- **同一时间只能有一个 Dota 客户端**：客户端运行中再触发任何启动（`Start-Process`、`open_application "Dota 2"`、Steam 链接）都会弹 `Source2 - Warning: Only one instance of the game can be running at one time`，弹框抢走前台、后续操作全被拒。`-dedicated` 专用服可以和一个客户端同时跑。切语言或重启时按自己起的进程号关（`Stop-Process -Id <PID>`），不按进程名关，别的会话可能开着专用服；拉回窗口只用点击，不调用 `open_application`。交接里照抄这一条
- **游廊建房要从 Steam 或启动器启动 Dota**：直接运行 `dota2.exe`（带 `-netconport` 等参数）后在游廊创建自定义房间，会弹「VAC 无法验证机器是否处于安全状态」，无法线上开局。Tools 与本地开局不受影响
- **只回报观察**：哪几行出现了、时间戳是多少、断在哪一步。诊断和改代码留给主会话
- **开工先查端口**，没起的自己起——上一轮的后台进程不一定还活着
- **不收尾**：测完关不关由主会话决定，见第 6 步（测试中卡死重启不算收尾，直接做）
- **PR 截图按 `dispatch` 派执行者**，交接写明要审排版，规则见 `create-pr` 的 `references/screenshots.md`
- **测试用的 Dota 归测试方完全控制**：为测试启动的 Dota（主会话或任一子代理起的，含上一轮验证留下的）在测试中可以随时关掉、重启、重载，卡死直接按进程号关掉重开，不用问用户。交接里写明这个 Dota 的进程号，并写「这是测试启动的 Dota，可直接关掉重启」，否则下一个子代理按「已开着就拒绝」停下回报，白费一轮。用户自己开的 Dota（不是测试启动的）仍然不碰

拿到这份 skill 的子代理从第 1 步开始，不再往下派。

## 步骤

### 1. 编译改动

改了 `src/vscripts/` 跑一次 `npm run build:vscripts`。`content/panorama/` 下的 `.js` 由 tools 自动编译并热重载，不用手动处理。

完成判据：编译无报错。

### 2. 决定要不要本地后端

只验游戏内逻辑（技能、modifier、AI、UI）跳过。要验 API 链路时按 `references/local-backend.md` 起后端。

完成判据：不需要后端，或三个端口都在 LISTENING。

### 3. 启动 Dota

Dota 已在运行时直接 `Start-Process` 会开出第二个实例，只弹一个 `Source2 - Warning` 窗口。先确认它是不是测试启动的：是就按交接里的进程号 `Stop-Process -Id <PID>` 关掉再启动；用户自己开的不碰，停下回报。

```powershell
$dota = "C:\Program Files (x86)\Steam\steamapps\common\dota 2 beta\game\bin\win64"; Start-Process -FilePath "$dota\dota2.exe" -WorkingDirectory $dota -ArgumentList '-novid','-tools','-addon','windy10v10ai','-condebug','-conclearlog','-netconport','29000','+dota_launch_custom_game','windy10v10ai','dota'
```

`-condebug` 把输出写到 `<dota>/game/dota/console.log`，`-conclearlog` 每次启动清空该文件，避免跨会话累积。`-netconport` 打开远程控制台，供 `npm run dota:cmd` 发命令（`npm run launch` 已带上）。`+dota_launch_custom_game` 让地图自动加载，不需要点任何按钮。

要以指定英雄测试时改用 `npm run launch -- --hero <英雄名>`（不带 `npc_dota_hero_` 前缀），开局直接为玩家选定该英雄；不带 `--hero` 启动会清掉上次的指定。没有中途换英雄的命令。检查脚本里要换时，先 `PrecacheUnitByNameAsync` 再在回调里 `PlayerResource:ReplaceHeroWith`，只适合测技能、物品本身：各模块记录的英雄状态不会重建。

普通 Tools 局默认 5v5、电脑随机选英雄；需要固定电脑阵容和默认 10v10 时用 `npm run perf`。左侧英雄测试面板每局收起，从侧边箭头展开。

完成判据：`console.log` 出现且体积在涨。`-conclearlog` 要等引擎启动到一定阶段才清空，刚启动时文件里还是上一局的内容（含旧的 `GAME_IN_PROGRESS`），判断开局要核对行首时间戳晚于这次启动时间。

### 4. 触发要验的流程

开局流程（`/game/start`、队伍选择、抽奖初始化）在地图加载时自动跑完，第 3 步就已经触发。

需要再跑一遍时有两种重开方式：

- **重启进程**，参数同上。慢一两分钟，任何环境都能用。
- **VConsole 命令框**输入 `dota_launch_custom_game windy10v10ai dota`，几秒钟重新加载。需要能操作窗口，即桌面应用的 computer-use MCP；Claude Code CLI 里没有这套工具。经远程控制台（`dota:cmd`）发这条命令可能让 Dota 直接崩溃退出（`game/bin/win64/` 下多出 `accessviolation.mdmp`），用户自己开的 Dota 不发，先问能不能重启。也曾让开了一个多小时的 Tools 进程挂死：日志停在 `[VConComm] Connection in progress...`，`Get-Process dota2` 的 `Responding` 持续为 False，`dota:cmd` 只是超时、不报错。发之前先确认进程有响应，发完 30 秒仍无新日志且不响应就按挂死处理，按进程号关掉重启（见「测试用的 Dota 归测试方完全控制」）

重开前记下当前行数（`wc -l < console.log`），之后用 `awk 'NR>N'` 只看新增部分。

完成判据：日志里出现目标流程的第一条输出。

### 5. 读日志

```bash
grep -n "ApiHtmlProxy\|GameStartProxy" "C:/Program Files (x86)/Steam/steamapps/common/dota 2 beta/game/dota/console.log"
```

两路输出都在同一个文件里，按前缀区分：

| 前缀 | 来源 |
|---|---|
| `[VScript]` | 服务端 `print()` |
| `[PanoramaScript]` | 客户端 `$.Msg()` |

每行带 `MM/DD HH:MM:SS` 时间戳，跨端时序（谁先谁后、间隔多久）直接读得出来，是定位握手和时机类问题的主要依据。

等日志出现用 Bash 的 `run_in_background` 跑 `until grep -q ...; do sleep 5; done`。

完成判据：目标流程的每一步都在日志里找到对应行，或明确指出断在哪一步。

### 6. 收尾

**测完关不关由主会话决定，子代理测完不关**——中途关掉，下一轮还要重起一遍。三种情况：

- 全部验证结束 → 关
- 还要再验一轮 → 留着
- 用户说开着没事 → 留着

留着的时候要把留了哪些进程告诉用户，别让它们在后台无声占着端口。

**回顾文档缺口**：本次验证里踩到、本 skill 与 `references/` 没写的做法或限制，以及与文档矛盾的地方，按 `doc-update` 写回本 skill。派子代理时在回报要求里加一节「文档没写到的坑」，收到后同样写回。

要关的时候，`TaskStop` 只杀后台任务的外层 shell，模拟器的 java 和 API 的 node 会活下来，要按 PID 补杀，再确认三个端口都已释放。Dota 退出后按需删 `console.log`。

派出去的子代理与子会话本身也要收尾：它回报完成后就停掉并归档，没提交过东西的 worktree 与分支一并删干净。这是一次派活的最后一步，不要等用户问「怎么又没关」。

完成判据：关掉时三个端口全部释放；留着时已经把留了什么告诉用户；派出去的会话没有一个还挂着，验证中发现的文档缺口已写回。

## 临时调试日志

为定位问题临时加的 `print` / `$.Msg` 在问题定位完后要删干净，只留下调用与结果两类。判据：一次请求的日志量不随数据量增长（不整条打印响应体）。
