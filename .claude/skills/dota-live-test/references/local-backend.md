# 本地后端

要验 API 链路时才起。后端在 `C:/Users/windy/Documents/GitHub/firebase`（需要 java）：

```bash
firebase emulators:start --only firestore,auth --import ./firestore-backup --project windy10v10ai
```

```bash
cd api && npm run start
```

两条都用 Bash 的 `run_in_background` 起，输出写进任务文件，不要前台轮询。模拟器占 8080 / 9099，API 占 3001，**等 3001 进入 LISTENING 再开局**，否则开局请求会打空。

同时确认 `src/vscripts/api/api-client.local.ts` 的 `GetApiTarget()` 返回 `'local'`。

完成：`netstat -ano | grep -E ":(8080|9099|3001)\b.*LISTENING"` 三个端口都在。

## 游戏连本地后端

Tools 里服务端发不出 HTTP，网页控件又连不上本机任何地址（见 `SKILL.md`），`GetApiTarget()` 返回 `'local'` 时游戏请求全部失败，开局进离线模式。要让游戏界面读到本地后端的数据，只能换掉传输层：

1. 临时 Lua（`game/scripts/vscripts/checks/`，不提交）替换 `require("api.api-html-proxy").ApiHtmlProxy.Send`：生成 `p_<序号>_7` 作请求号，把 `path` 与 `querys` 拼成 `<path>?requestId=..&k=v`，`print("[ci] REQ <请求号> <路径与查询>")`，把 `onSuccess` 与 `onFailure` 存进全局表。业务代理类（`GameStartProxy`、`CheckInBoardProxy` 等）与错误码分流照常运行
2. Node 桥轮询 `console.log` 里的 `[ci] REQ`，请求 `http://localhost:3001/api<路径与查询>&apiKey=local-apikey-a`，取回包 `<title>` 去掉 `<请求号>|`，`ERR:` 开头的走失败（去掉前缀当原因）、其余当成功数据，写成临时 Lua 返回表 `{id, ok, data}`，再 `say -run` 一个临时 Lua 取出存着的回调调用：回调的第一个参数是 `self`，要写 `p.s(nil, data)`、`p.f(nil, reason)`
3. 开局请求在选队阶段就发出，此时 `say -run` 不生效，桥要对没收到 `[ci] resolved <请求号>` 的请求重复触发。让补丁在开局前生效：临时往生成的 `game/scripts/vscripts/addon_game_mode.lua` 的 `require("modules.index")` 后加一行 `pcall(require, "checks.ci_patch")`（该文件已 gitignore，重新 `build:vscripts` 会覆盖）
4. 桥里放一个标记文件就返回失败、一个延时文件就拖长回包，可以拍「正在签到」「失败」这类中间状态
5. 桥启动时只读新增的日志，游标从当前行数起算：重放旧的 `[ci] REQ` 会把写入类请求再发一遍，新一局的请求号又与旧的撞上被当成已处理，页面一直停在加载中
6. 远程控制台同一时间只收一个连接：桥常驻连着时 `npm run dota:cmd` 会挂住，要发的命令交给桥代发（如桥轮询一个命令文件）
7. 要让后端处在别的日期（跨月、连签到第 N 天）时不改系统时间：给 API 进程加 `NODE_OPTIONS=--require <fake-date.js>` 平移全局 `Date`，假时间从文件读就能不重启换日期。签到板在模拟器的 `CheckInBoards/<steamId>_<YYYY-MM>`，预置 `flips` 的日期要早于假的今天。要登录官网一起测时，Auth 模拟器也要加载同一份假时间，否则令牌过期、请求全部 401
8. 停掉模拟器任务后 Firestore 的 java 进程会残留，按占用 8080 端口的 PID 补杀
9. 后台的 `app_click` 点不到 Dota 画面，要点击就用全屏控制
