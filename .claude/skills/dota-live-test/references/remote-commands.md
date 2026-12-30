# 远程命令：验物品与技能

`npm run dota:cmd` 经远程控制台往运行中的 Dota 发命令，发完把这批命令触发的新日志打印出来（默认只留 `[test]` / `[Debug]` / 报错行，`--all` 看全部，`--settle <毫秒>` 调等待时长）。Dota 必须由 `npm run launch` 或带 `-netconport 29000` 的命令启动。

```bash
npm run dota:cmd -- "say -give item_blink" "say -stat"
```

聊天命令要包成 `say <命令>`；控制台命令（`script_reload`、`dota_launch_custom_game`）直接写。

## 命令

| 命令                                                                | 用途                                                                      |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `-stat` / `-watch` / `-cast` / `-give` / `-tp` / `-hurt` / `-dummy` | 本仓调试命令，参数以 `src/vscripts/modules/debug/debug-cmd.ts` 的注释为准 |
| `-help [分组\|all]`                                                 | 按分组打印全部调试命令清单到控制台                                         |
| `-m`                                                                | 打印英雄当前全部 modifier                                                 |
| `-aioff` / `-aion`                                                  | 停掉 / 恢复自定义 AI                                                      |
| `-g`                                                                | 加钱升满级                                                                |
| `-clearunits` / `-spawnunits <数量>`                                | 清掉小兵野怪召唤物 / 在中路两侧刷近战兵                                   |
| `-run <模块路径>`                                                   | 执行 `game/scripts/vscripts/` 下的临时 Lua 核对脚本，可改完重跑。控制台没有 `script` 命令，跑 Lua 只能走这条；TS 静态方法在 Lua 里用 `:` 调用 |

本仓调试命令只在工具模式生效，输出带 `[test] t=<游戏时间>` 前缀。

## 标准流程

1. **准备**：`say -aioff`，英雄留在自家基地（泉水附近之外）
2. **发物品并看被动**：先 `say -stat` 记下无物品数值，再 `say -give <物品名>` 和 `say -stat`，逐项核对差值与 KV 一致（复用原版 modifier 时数值翻倍是静默的，这一步必须做）
3. **找目标**：`say -watch <半径>` 的 start 行带坐标，用它找塔与小兵；没有合适目标时 `say -spawnunits 10`，再 `say -tp <x> <y>` 移到附近
4. **打开监视**：`say -watch <半径>`，以开启那一刻英雄周围的敌人为准
5. **施法**：`say -cast <物品名> <x偏移> <y偏移>`，偏移相对英雄当前位置
6. **读结果**：`+modifier dur=` / `-modifier` 看状态何时上、何时掉，`hp a->b (差值)` 看伤害与回复
7. **收尾**：`say -watch` 关监视，`say -aion` 恢复 AI

完成判据：每个要验的效果都在 `[test]` 日志里找到对应行，或明确指出缺哪一行。

## 代码做不到、要真实按键的

**备用施法**（按住 Ctrl 激活）：物品读到的本次施法状态只认玩家真实按键，代码下命令或直接设状态都触发不了。用 computer-use 操作：先点一下游戏窗口取得焦点，`F1` 两次选中英雄并把镜头对准，按 `Ctrl` + 物品快捷键，再点地面，之后照常读 `[test]` 日志。

## 陷阱

- **命令静默不生效先查残留 `vconsole2.exe`**：上一次 Dota 留下的 `vconsole2.exe`（命令行里的 `-pid` 指向已不存在的进程）会一直占着 29000 端口，之后 `dota:cmd` 发出的命令没有任何日志、自己挂到超时，`dota:check` 只报 `timeout before [check] DONE`，不提示通道问题。开局前用 `Get-CimInstance Win32_Process -Filter "Name='vconsole2.exe'"` 看一眼，有残留请用户关掉（不是本次启动的进程，执行者关不了）
- **模拟队友给予物品**：天辉没有真人队友时，把一名电脑英雄 `SetTeam` 到天辉，先 `mate:SetControllableByPlayer(0, true)`，再 `ExecuteOrderFromTable` 下 `DOTA_UNIT_ORDER_GIVE_ITEM`（`AbilityIndex` 填物品实体号），队友会自己走过去给。不授予控制权时命令静默不生效
- **发物品用 `-give`**：原版作弊命令 `-item` 依赖客户端处理，窗口在后台时可能不生效或延迟很久
- **不用假人**：训练假人是英雄类型单位，会被本模式的电脑 AI 接管跑走，还会被泉水和电脑英雄持续攻击、回满，伤害数据全乱，对它施法也不稳定。验伤害一律用 `-spawnunits` 的小兵和真实的塔
- **防御符文**：电脑团队看到塔挨打会开防御符文，塔无敌约 7 秒，燃烧跳字会被吞掉。符文冷却 5 分钟，第二次再打
- **截图是旧画面**：窗口失去焦点后不重绘，截图里的血量、时钟可能停在几分钟前，状态以日志为准，要看画面先点一下窗口
- **看画面前确认技能抽选面板已收起**：若挡住英雄或落点，按 `references/screenshots.md`「收起技能抽选面板」处理
- **模块加载失败后要重启 Dota**：`script_reload` 清不掉 `require` 失败留下的状态，修好后仍报 `loop or previous error`
- **夜魇测试英雄当施法者**：会被拉回泉水并带 `modifier_fountain_invulnerability`，每回合移回原位、移除这个 modifier，先 `SetControllableByPlayer(0, true)` 再下令。用 `CreateUnitByName` 新建夜魇英雄可能崩溃，优先用开局已有的英雄
- **测控制状态前先排除魔免**：施法者带着剑刃风暴这类减益免疫时，沉默、眩晕、变羊都加不上。禁用物品用 `modifier_muted`，`modifier_item_nullifier_mute` 离开自己的物品加不上
- **技能等级不超过上限**：脚本统一升级技能时按 `GetMaxLevel()` 封顶，超过上限的等级冷却、耗蓝读出乱值
- **读魔法、生命恢复前先等几秒**：刚从泉水传出来时泉水光环还在，读数会偏高很多
- **连续测同名物品的主动先 `EndCooldown()`**：新给的一件会继承上一件的剩余冷却，看起来像没生效
- **Lua 里调 TS 导出函数要传 self**：没标 `this: void` 的导出函数第一个参数是模块自身，写 `mod.fn(mod, ...)`
- `script_reload` 会清空假人列表，但停不掉重载前开着的监视计时器，旧单位会继续刷日志、同一行打印多次。要干净数据就重启 Dota
- 只有 `-watch` 时选中的单位才会被盯；之后新刷的假人自动加入，其余单位要关掉重开
- 生命、魔法的增长只输出超出自然回复的部分，减少一律输出
