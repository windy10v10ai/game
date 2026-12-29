# 操作原版 Panorama 界面

## 操作原版选英雄界面

引擎不开放接口，从顶层面板 `FindChildTraverse('HeroGrid')` 找英雄格子，卡片是带 `HeroCard` 类的面板，里面 `DOTAHeroImage` 的 `heroname` 不带 `npc_dota_hero_` 前缀；对卡片 `$.DispatchEvent('Activated', card, 'mouse')` 等于玩家点头像，只预览不锁定（`Game.GetLocalPlayerInfo().possible_hero_selection` 随之变化）。阶段与状态看 `HeroGrid` 祖先上的类：`IsInBanPhase`、`HasSelectedHero`，卡片上的 `Banned` / `Unavailable` / `AlreadyPicked`。自定义英雄沿用原版英雄名（初音未来是 `meepo`）。参考 `react/hud_main/components/native-hero-preview.ts`，原版布局解包见 `C:\App\Source2Viewer`（`panorama/layout/hero_grid_new.xml`、`hud/dota_hud_pregame.xml`）

## 原生技能悬停提示补神杖说明

**原生技能悬停提示只给英雄自己技能列表（`npc_heroes_custom.txt` 的 `AbilityN`）里的技能找神杖/魔晶说明**：抽选加的额外技能会显示「未找到阿哈利姆升级效果」，选秀列表与技能位置都无效。`content/panorama/scripts/custom_game/aghs_tooltip_fix.js` 在提示出现后按本地化 `_scepter_description` / `_shard_description` 补上两栏，自带技能（每个英雄出生时由服务端写入 net table `hero_native_abilities`）与没有记录的单位一律不碰，保持原生。觉醒页、抽选面板里单位身上没有的技能，图标用 `utils/hovered-ability.ts` 的 `abilityTooltipEvents` 代替 `showtooltip`（自定义 `onmouseover` 会顶掉引擎自带的提示），补丁按记下的技能名补说明，觉醒技能名要去掉颜色标签再匹配。原生只在弹出时定位一次，补高后超出屏幕由脚本只上移 `#Contents`（上下外边距一负一正、布局尺寸不变），整框上移会让箭头偏离图标。补丁依赖原生控件 id（`ScepterUpgradeDescription`、`AghsScepterSnippet` 等），游戏更新改结构时静默失效，排查看控制台 `[aghs_tooltip_fix]`
