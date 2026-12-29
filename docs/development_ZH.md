# 开发参考与常见问题

[English](development.md) | 简体中文

## VConsole 命令

> 在 Dota 2 VConsole 中运行

```bash
# 启动/重新启动自定义游戏
dota_launch_custom_game windy10v10ai dota
dota_launch_custom_game windy10v10ai custom
# 显示游戏结束面板
dota_custom_ui_debug_panel 7
# 重新加载 lua
script_reload
# 加速游戏到指定倍速
host_timescale <float>
```

## Dota 2 原版文件

修改技能、物品的 KV，或者调整文案和电脑 AI 时，需要对照 Dota 2 原版的数值和文本。这些文件不在仓库里，用 [Source 2 Viewer](https://valveresourceformat.github.io/) 从本机的 Dota 2 解压：

1. 打开 `dota 2 beta/game/dota/pak01_dir.vpk`。
2. 按 Dota 2 的版本号新建目录，例如 `docs/reference/7.42/`，把 `scripts/npc/` 里面的内容解压进去。`items.txt` 和 `heroes/` 应直接位于版本目录下。
3. 再从 `resource/localization/` 解压 `abilities_english.txt`、`abilities_schinese.txt` 和 `abilities_russian.txt`，放到同一个目录。

这个目录不会被 git 提交。Dota 2 更新后，按新版本号再解压一份。

## 如何编译图片 png 为 vtex_c

如果 png 在 xml 中被引用了，则会自动编译。对于独立的 png 文件，采用以下方式编译。

1. 将 png 文件放到 [`content/panorama/images`](../content/panorama/images) 目录。
2. 在 [`content/panorama/layout/custom_game/images.xml`](../content/panorama/layout/custom_game/images.xml) 中添加该图片。

运行 `npm run start` 时，png 会被自动编译为 vtex_c。

## 构建或启动出错

仓库必须和 Dota 2 在同一块硬盘分区上。
重新安装依赖可以解决大部分问题。在仓库根目录的 PowerShell 中运行：

```powershell
Remove-Item -Recurse -Force ./node_modules
npm install
```

## 技能特效消失

控制台出现如下报错时，技能特效会消失。删除 `game/` 下对应的文件，然后重启 Dota 2 即可。

```
Failed loading resource "particles/units/heroes/hero_skywrath_mage/skywrath_mage_mystic_flare_ambient.vpcf_c" (ERROR_BADREQUEST: Code error - bad request)
```
