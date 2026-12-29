# 专用服 + 普通客户端

启动器开局是专用服进程加普通客户端，Tools 是单进程。验「玩家会不会看到缺特效」这类两边行为不同的事，按这里的方式跑，不用 Tools 下结论。

游廊开局由玩家的普通客户端当主机，属于第三种环境，这里的结果不能直接代表它。

## 特效预载

- 没预载的原版特效：Tools 里显示红色 X，重复施放也不恢复。专用服 + 普通客户端会在首次施放时现场加载，显示正常
- 所以 `src/vscripts/utils/precache-data.ts` 里注释掉的英雄，其技能进抽奖池不用补预载
- 被测技能的原英雄不能在场，在场会带着特效一起加载，结果作废

## 启动

1. 专用服用 Node `spawn` 传参数数组，参数照 `src/scripts/perf.js` 的 `launchDedicated`，另加 `-insecure`、`+rcon_password <密码>`，`+hostname` 换成别的名字（用 perf 的名字会进自动对局）。PowerShell `Start-Process` 会拆坏 `+map ...`，报 `Encountered malformed map options`
2. 日志出现 `Host activate: Loading` 后起客户端，不带 `-tools`：

```text
dota2.exe -novid -insecure -condebug -conclearlog -concommandpipe \\.\pipe\fx_cmd \\.\pipe\fx_out +engine_no_focus_sleep 0 +connect 127.0.0.1:27015
```

- 两边都要带 `-insecure`，只有客户端带会被踢（`NETWORK_DISCONNECT_KICKED_INSECURECLIENT`）
- 两个命名管道由测试脚本先用 Node `net.createServer()` 建好，再起客户端

## 发命令

| 发给 | 方式 |
|---|---|
| 专用服 | 标准 Source RCON，TCP 连专用服端口。跑临时脚本发 `script_reload_code checks/<名字>.lua`，`print` 直接回传。`say -run` 只在 Tools 可用 |
| 客户端 | 往第一个管道写 `jpeg_screenshot\n`。普通客户端没有 `-netconport` 远程控制台，`npm run dota:cmd` 连不上 |
