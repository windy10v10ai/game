# 用引擎截图

所有要交出去的图（PR、issue、给用户看）都用引擎自带的截图命令（`jpeg_screenshot`，见「流程」）出原图再裁剪，要悬停或点击的也一样：computer-use 只负责移鼠标、点击，图仍用引擎命令截。computer-use 的 `screenshot` / `zoom` 是整屏缩小后压成 JPG 的低清图，只用来找坐标，不交出去。

Dota 窗口先最大化：引擎截图的分辨率等于窗口分辨率，小窗口截出来的 tooltip 字太小。

截图只走远程控制台：Lua 里 `SendToConsole("screenshot")` 不出图。要卡准时间点（如倒计时第 N 秒）时直接 `node src/scripts/dota-cmd.js --settle 300 "jpeg_screenshot"`，`npm run dota:cmd` 每次多等约 6 秒启动开销。

只要画面、不需要点击时，引擎命令连 computer-use 都不用。它只截游戏画面，桌面上的其他窗口（Claude、聊天软件）不会进图；也不需要 computer-use 授权，权限模式自动拒绝授权弹窗时照样能用。

不要用 PowerShell `CopyFromScreen` 截 Dota 窗口区域：Dota 被别的窗口盖住时，截到的是盖在上面的窗口，会把用户别的会话内容带进图里。

## 流程

1. **切前台**：`powershell -NoProfile -ExecutionPolicy Bypass -File .claude/skills/dota-live-test/scripts/dota-front.ps1`，输出 `foreground is dota: True` 才算成功。Dota 不在前台时引擎不重绘，截到的是窗口失焦那一刻的旧画面（时钟停住）；`engine_no_focus_sleep 0` 解决不了。会短暂挡住用户屏幕，动手前告诉用户
2. **悬停或点击**（需要时）：用 computer-use 移鼠标或点击，停住不动
3. **截图**：等 2 秒让画面刷新，再发 `npm run dota:cmd -- "jpeg_screenshot"`，直接出 JPG（一张不到 1 MB）。文件在 `<dota>/game/dota/screenshots/`，文件名以日志 `[ScreenShot] Screenshot written to:` 行为准。没写出 JPG 时改发 `screenshot`（1920×1080 的 TGA，约 8 MB），出图后立刻转 JPG 并删掉 TGA。量 1 到 2px 细线的颜色或宽度也用 `screenshot`，JPG 会把细线抹开
4. **裁剪**：`python -c "from PIL import Image; Image.open('<原图>').convert('RGB').crop((x0, y0, x1, y1)).save('<jpg>', quality=92)"`，存会话 scratchpad。鼠标停在界面上会带出 tooltip，裁掉无关区域

- 拍短特效：`sv_cheats 1` 后 `host_timescale 0.2` 慢放，分几个时间点连拍。慢放下两条 `say` 相隔不足约 1 秒游戏时间时后一条被丢掉，且不报错
- 连拍后比较相邻帧，完全相同说明窗口失焦、画面冻结，切回前台重拍。`dota-front.ps1` 返回 False 时最小化再还原 Dota 窗口
- 引擎截图不会自动清理。用户验收完成后删掉本次拍的原图，连同 `screenshots/` 里 30 天以前的旧图，不用另问，回报删了多少。交出去的图已另存，不受影响

找窗口要按标题 `Dota 2` 找：`Get-Process dota2` 的 `MainWindowHandle` 在 Tools 模式下指向一个 0×0 的隐藏窗口，对它切前台、取窗口区域都无效。脚本已经按标题找。

## 不点击出界面

computer-use 授权被拒或点不了时（`dota2.exe` 用户拒绝，`textinputhost.exe` 被策略拒绝），画面靠临时改代码或临时 Lua 触发，图仍用引擎命令截：

- **个人中心觉醒页**：临时 Lua 用 `-run` 发自定义事件 `hud_open_page`，参数 `page=profile`、`param=awaken`，要带 `playerId`
- **技能悬停提示，不移动鼠标**：在临时 HUD 脚本里对技能按钮派发 `DOTAShowAbilityTooltipForEntityIndex`，落点与真实悬停一致。改了提示框的脚本或样式后中英俄都要看，只改说明文字看中文即可：英文、俄文的提示标题是全大写，有的问题只在这两种语言出现
- **状态栏 buff 悬停提示**：临时 HUD 脚本里用 `Entities.GetBuff` 找到 buff，派发 `DOTAShowBuffTooltip(锚点, unit, buff, false)`，锚点取 HUD 里 `buffs` 面板的可见子节点
- **觉醒页卡片提示**：对 `.awaken-ability-icon` 派发 `DOTAShowAbilityTooltip`。第一个是随机觉醒卡，`hud_main` 有两个实例，先过滤掉宽度为 0 的
- **切换选中单位**：服务端 `PlayerResource:SetOverrideSelectionEntity(0, unit)`，不用点击
- **物品合成路线，不点右键**：在同一处临时 HUD 脚本里派发客户端事件 `dota_link_clicked`，`link` 填 `dota.item.<物品全名>`，商店会打开并定位到该物品。物品的悬停提示也用上一条的 `DOTAShowAbilityTooltipForEntityIndex`，事件要派发给游戏自带界面里的物品格（从根节点 `FindChildTraverse('inventory_slot_0')`），挂在自己新建的面板上不显示
- **签到页**：临时 Lua 发 `CustomGameEventManager:Send_ServerToAllClients("hud_open_page", { page = "checkin", playerId = 0 })`，先用 `dota-front.ps1` 切到前台再发。造签到假数据要等 `check_in_board` 网表变成 `load=ready` 后再写，否则被真实回包覆盖
- **个人中心属性页**：同上，参数 `page=profile`、`param=attributes`
- **常见问题**：每局随机抽一条，临时改 `content/panorama/scripts/custom_game/game_mode.js` 的抽取，强制成要拍的那条
- **只有专用服才有的界面**：Tools 里 `IsDedicatedServer()` 恒为 false，临时把判断函数改成 `return true;`（如 `launcher-settle-log.ts` 的 `UsesLauncherSettleLog()`）
- **换页会有残影**：还原代码后热重载不会收起已打开的窗口，先拍要干净的那页，或换页前重启
- 每处临时改动拍完用 `git checkout -- <文件>` 还原并重新 build
- **选队与选英雄阶段 `say -run` 都不生效**，命令不报错、日志无反应。要在选队阶段触发开局，临时在 `team_select.js` 里用 `$.Schedule` 调 `StartGame()`
- **测选英雄界面用临时探测脚本**：在 `custom_ui_manifest.xml` 临时加一个 `type="HeroSelection"` 的 `CustomUIElement`，脚本自己等到目标阶段后按顺序操作并 `$.Msg` 打日志；改 JS 后 Tools 热重载会重跑整段脚本，不用重启 Dota。调试模式的选英雄、禁用阶段时长在 `GameConfig.ts` 的 `IS_DEBUG_RUN` 分支临时加长
- **Dota 窗口失焦时 Panorama 的 `$.Schedule` 会停住**，之后堆在同一秒触发，选英雄阶段 `Game.GetGameTime()` 也基本不动。等定时序列前先用 `dota-front.ps1` 切到前台，时序以日志行首真实时间为准
- 收起技能抽选面板的脚本里，`lottery_status` 的 key 是 32 位账号 ID（如 `136407523`），不是 64 位 SteamID，用错面板不会收起

## 拍多语言

`npm run launch` 与 `npm run dota:check` 都没有语言参数。多语言要手动启动：用 SKILL.md 步骤 3 的命令加 `-language english` 或 `-language russian`，再用 `npm run dota:cmd` 发命令，不走 `dota:check`；每种语言单独起一次。

## 收起技能抽选面板

`npm run start` 与普通 `npm run launch` 默认展开技能抽选。自动化截图可用 `npm run launch -- --script-test` 默认收起，`dota:check` 和 `perf` 也默认收起，玩家手动切换优先。已开局且点不了折叠按钮时，如需完全隐藏面板而不仅仅是收起，可用临时 Lua 脚本模拟技能已选完且没有重选次数。在 `game/scripts/vscripts/` 下建一个临时文件（如 `tmp_hide_lottery.lua`，steamId 换成玩家自己的），发 `npm run dota:cmd -- "say -run tmp_hide_lottery"`，用完删掉，不提交：

```lua
local key = "<steamId>"
local s = CustomNetTables:GetTableValue("lottery_status", key) or {}
s.activeAbilityName = s.activeAbilityName or "x"
s.passiveAbilityName = s.passiveAbilityName or "x"
s.passiveAbilityName2 = s.passiveAbilityName2 or "x"
s.abilityResettableCount = 0
CustomNetTables:SetTableValue("lottery_status", key, s)
```

## 同一局反复截结算面板

`-end [3]` 可以在同一局里反复触发结算并弹出面板。面板只在 `ending_status` 表的 `ending_data` 值变化时重建，连续两次获胜方相同时，面板不会重建，显示的还是上一次的数据。每次 `-end` 前先用临时 Lua 脚本清一下：

```lua
CustomNetTables:SetTableValue("ending_status", "ending_data", { winner_team_id = 0 })
```

本地后端有 5 分钟结算冷却，同一玩家连续结算前删掉模拟器里的限额文档：`curl -X DELETE -H "Authorization: Bearer owner" "http://localhost:8080/v1/projects/windy10v10ai/databases/(default)/documents/LocalRateLimits/<steamId>"`。只清冷却、要保留当日扣分记录时，改成只删该文档的 `lastRequestAt` 字段。

## 判读

画面里技能特效位置出现红色 X，是特效资源没加载（多见于技能装到别的英雄），不是效果没触发。日志里不会有对应报错，只能看画面。Tools 里的红色 X 不代表玩家也会看到，先按 `dedicated-server.md` 在专用服复核，专用服也缺才补预载。

- 确认是缺预加载：运行时用临时 Lua 调 `PrecacheUnitByNameAsync("<原英雄单位名>", 回调)`，回调打印后再触发特效，红 X 消失即是。再把特效路径写进该技能 KV 的 `precache` 块，重开一局确认（预加载只在开局时做）
- 特效路径在原版 KV 里查不到时，到 `game/dota/pak01_dir.vpk` 的目录里按技能名找
- 截图前让镜头对准英雄、目标位置不被树木或界面遮挡；看不清目标位置的截图不能用来下结论，重拍
- 如果展开过左侧英雄测试面板，拍个人中心或属性页前用侧边箭头收起，避免按钮文字透过半透明背景
- 结算界面顶部条高度固定，离线提示超过两行会被裁掉第三行，玩家看不到。改这类文案后要拍英、俄文确认，它们比中文长
