---
name: deploy
description: 发布地图到 Steam 创意工坊（默认测试服），可定时发布。
disable-model-invocation: true
---

# 发布到创意工坊

发布靠 Workshop Tools 打包上传，正式服再到网页上补中文更新日志。Workshop Tools 会把地图打成一个 `<编号>.vpk`；SteamCMD 只传散文件，Dota 读不了，地图显示 error，命令行上传已评估过、弃用。

| 目标 | 编号 | Workshop Manager 里的行 |
|---|---|---|
| 测试服（默认） | `2636824668` | 10v10 AI windy beta version (test) |
| 正式服 | `2307479570` | 10v10 AI by windy (Arcade Launch Supported) |

更新日志：

- 测试服：只填 `test`，不写正式日志，不补中文，跳过第 5 步
- 正式服：取当前 PR 的 Release Note 段，上传时填英文块，网页上补中文块

## 步骤

1. **定目标**：用户没点名正式服就发测试服。发正式服前向用户复述中英文日志全文，并逐条列出 release PR `## Checklist` 里没勾的项，等用户确认。
   完成：目标编号已确定，正式服的中英文日志也已确定。

2. **拿权限**：一次 `request_access` 申请 `["Dota 2", "dota2.exe"]` 两项，Workshop Tools 的窗口属于后者，只申请前者会再弹一次。
   被拒或没得到答复时，第 4 步按用户的派活约定改交能无人值守操作界面的执行者，交接里照抄第 4 步与「computer use 的坑」。
   完成：两项都在已授权列表里，或第 4 步已交给别的执行者。

3. **编译**：在 `develop` 最新提交上跑 `npm run build`（`git checkout develop && git pull`）。release PR（`develop → main`）不先合并，等第 6 步做完、发布成功后，提醒用户合并 release PR。换机器 clone 后先用 Dota tools 完整编译一次，否则包里缺 Panorama 图片（见 `add-image` skill）。
   完成：编译无报错。

4. **上传**：Dota tools 没开就运行 `game/bin/win64/dota2.exe -novid -tools -addon windy10v10ai`，再用 computer use：
   - Asset Browser 工具栏点 Steam 图标，打开 Workshop Manager
   - 选中目标那一行，点工具栏第二个按钮（向上箭头）
   - 顶部「更新日志」框填日志（测试服填 `test`，正式服填英文块），其他字段保持原样
   - 点「提交」，等弹窗后点「好的」

   完成：弹窗显示「物品已成功更新至 Steam 创意工坊」。

5. **补中文日志**（仅正式服）：用 Claude in Chrome 自动做完，不停下来让用户登录或手动补：
   - 打开 `https://steamcommunity.com/sharedfiles/filedetails//changelog/<编号>/`（路径里是双斜杠），这个地址带着 Chrome 里的 Steam 登录态。用 `javascript_tool` 读最新一条正文 `<p>` 的 `id`（即这条更新的时间戳），页内的 `editchangelogentry` 链接也能直接取到
   - 从这个页面进入 `https://steamcommunity.com/sharedfiles/editchangelogentry/<编号>/<时间戳>/`。不要点「登录」：只会跳到社区首页，不会自动登录
   - 语言下拉框用 `form_input` 选简体中文（值 `6`），页面刷新后重新 `read_page` 拿文本框 ref
   - 文本框整段换成中文日志，`javascript_tool` 执行 `SaveChanges()`

   完成：改动说明页加 `?l=schinese` 显示中文日志，加 `?l=english` 显示英文日志。

6. **核对包**：看 `C:\Program Files (x86)\Steam\steamapps\workshop\content\570\<编号>\`。Dota 开着时 Steam 可能还没重新下载，这一项留给用户在重启 Steam 或进游戏前看，并在汇报里说明。
   完成：目录里只有 `<编号>.vpk` 和 `publish_data.txt`。

## 定时发布

到点时没人能点授权弹窗，所以**设置定时任务的当下**就先做第 2 步拿到 Dota 两项权限，发正式服还要确认 Chrome 已登录 Steam，再创建任务。任务内容是第 3～6 步（release PR 仍在发布后才合并），目标和日志在设置时就向用户确认好。

## computer use 的坑

Dota 主窗口常压在 Workshop Manager 上，点到主窗口会弹商城广告。在 Asset Browser 里再点一次 Steam 图标，就能把 Workshop Manager 叫回前面。

## 别人的电脑还是旧版

发布成功后，有的电脑上 Steam 的条目信息会过期：`appworkshop_570.acf` 里该编号的 `latest_manifest` 仍是旧值，删图、重新订阅都只会重下旧版，启动器照样提示不是最新版。让对方关掉 Dota，在浏览器打开 `steam://open/console`，输入 `workshop_download_item 570 <编号>` 回车，Steam 会直接拉最新版；下完重开启动器。
