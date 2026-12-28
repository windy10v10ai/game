---
name: awaken-ability
description: 新增或修改英雄觉醒技能（觉醒石替换技能槽）。
---

# Awaken Ability

觉醒 = 玩家用觉醒石对指定英雄做一次技能槽改造。配置表 + 替换算法是纯 TSTL 模块，加一个觉醒通常只改配置 + 补技能资产。

## 架构（三个文件）

| 文件 | 职责 |
| ---- | ---- |
| `src/vscripts/modules/awaken/awaken-config.ts` | `ABILITY_REPLACEMENTS` 配置表 + `AbilityReplacement` 接口。**加觉醒主要改这里** |
| `src/vscripts/modules/awaken/awaken-replacer.ts` | 替换算法 `executeReplacement`（新增/替换/插入三分支，入口有幂等守卫）；对外 `applyAwakenByHero`/`canAwaken`/`isAwakened` |
| `src/vscripts/items/ts_items/item_awaken_stone.ts` | 觉醒石。`OnSpellStart` 调 `applyAwakenByHero`，成功才 `UTIL_Remove`；用 `CastFilterResult`+`GetCustomCastError` 给「不支持/已觉醒」飘字 |

## 三种替换操作

配置表每条记录一个英雄的觉醒。三种操作由字段组合决定：

| 操作 | 含义 | 字段 |
| ---- | ---- | ---- |
| **新增** | 直接加新技能，不动原有技能 | 只填 `newAbility` |
| **替换** | 移除某旧技能，加新技能（同步已学等级，不退点数） | `targetAbility` + `newAbility` |
| **插入** | 在指定槽位插入新技能，原技能保留等级重新加回 | `targetSlot` + `newAbility` |

`AbilityReplacement` 字段：
- `heroName`：适用英雄（`npc_dota_hero_xxx`）
- `targetAbility?` / `targetSlot?`：替换目标技能名 或 插入槽位（二选一；都不填 = 纯新增）
- `keepOriginal?`：替换时把原技能隐藏保留在英雄身上，由它继续提供原版效果
- `newAbility`：觉醒后的新技能名
- `newLevel`：新技能初始等级。替换分支里 `newLevel > 0` 用它，否则套用原技能已学等级
- `inheritLevelFrom?`：见「进阶 1」

> `targetSlot` 命中 `generic_hidden`（占位空槽）时走替换而非插入。

## 选型：先决定用哪种实现

动手前先判断这次觉醒**只改数值**还是**要新行为**。选错会带来大量无谓的 KV 复制和 hardcode 失效风险。

| 觉醒内容 | 做法 | 参考 |
| ---- | ---- | ---- |
| 只改数值（伤害 / 范围 / 持续 / 冷却…） | **原技能不动**，在 `npc_abilities_override.txt` 的原技能数值块里加 `special_bonus_unique_<hero>_awaken` 加成行；觉醒发一个隐藏被动当触发器（纯新增，`newLevel: 1`） | `special_bonus_unique_bristleback_upgrade`、`special_bonus_unique_monkey_king_upgrade` |
| 原版没有的新机制 | `ability_lua` 新技能 + TS 实现，纯新增不占原槽位 | `special_bonus_unique_underlord_demons_reach_awaken` |
| 改普攻或分裂箭这类攻击的伤害类型，或加命中效果 | 原版技能隐藏保留并照常生效，原槽位放开关或被动，只在自己身上转换伤害，不重写原技能 | 进阶 13，`medusa_split_shot_awaken` |
| 给原技能加自动施法 | `ability_lua` 壳技能 + `AUTOCAST`，用 `targetAbility` 替换原技能占**原槽位**；原生技能隐藏保留，壳技能调它的 `OnSpellStart()` | `elder_titan_ancestral_spirit_awaken`、`beastmaster_wild_axes_awaken` |

**禁止为了改数值去克隆原版技能**（`BaseClass` 填原版技能名）。`BaseClass` 只继承代码类，**不继承 KV**：克隆块必须把原版 + override 的字段整份抄一遍，漏一个字段引擎就当 0 用；技能还换了名字，引擎按原名查找的 hardcode 联动（A 杖授予、碎晶升级、其他技能给它加层数）会静默失效。数值加成用 special bonus 一行就够，这些代价全部不存在。

### special bonus 加成行

在 `npc_abilities_override.txt` 原技能的数值块里加一行，`+N` 为增量、`=N` 为覆盖：

```
"damage_amp"
{
	"value"										"5 6 7 8 9"
	"special_bonus_unique_beastmaster_awaken"	"+10"
}
```

原版是**扁平值**（`"heal_pct" "20"`）时，改写成块必须把 `value` 一起写上，否则原值会丢；原版**已经是块**时只加 bonus 行，不要重复 `value`。

写之前先查 `docs/reference/<version>/heroes/` 里原版该块有没有天赋键（`special_bonus_unique_*` 等）。**有就不要往这个块里加觉醒键**：天赋键和觉醒键一个块里只认排第一的那个，不管英雄有没有这个技能，排在后面的对所有玩家都静默失效。神杖、魔晶、命石键（`special_bonus_scepter` / `_shard` / `_facet_*`）不受影响，可以和觉醒键同挂。觉醒键排后面，觉醒加成不生效；排前面，原版天赋对所有该英雄玩家失效，没觉醒的也一样（实测：白牛巨力重击 `damage` 的 +20 天赋，觉醒键在前时没觉醒的白牛学了天赋仍是 40）。换一个没有其它键的字段，或去掉这项数值加强。细节见进阶 4。改完进游戏核对技能数值，不要只看 KV 文件。

只改数值的觉醒，触发器就是觉醒本身：隐藏被动（`ability_datadriven` + `PASSIVE | HIDDEN` + `MaxLevel 1`）。已经有壳技能的觉醒不另加触发器，让壳技能兼任，名字改成 `special_bonus_unique_*`。壳技能等级跟随玩家加点，没学时是 0 级，`special_bonus` 不生效，要在说明里注明「学习 X 后生效」（见步骤 2「本地化」）。

### 壳技能

壳技能自己承担冷却与法力消耗，KV 里必须写全（含 `AbilityCooldown` 的天赋引用行）。**不要**在 TS 里覆写 `GetCooldown` / `GetManaCost` 转发给原生技能：那是服务端钩子，客户端技能面板直接读 KV、不跑这段 Lua，面板会显示成 0。

壳技能调原生 `OnSpellStart()` 是**绕过引擎施法管线**，引擎负责的事全要自己补，漏了不报错、只会静默穿透：

| 引擎原本负责 | 绕过时要手动做 |
| ---- | ---- |
| 扣蓝、进 CD | `UseResources(true, false, false, true)`，冷却写在壳技能 KV |
| 施法距离 / 目标合法性 | 自己 `FindUnitsInRadius` 过滤 |
| 林肯格挡 | `target.TriggerSpellAbsorb(ability)` 先破林肯 |
| 莲花 / 神镜盾反弹 | 跳过会反弹的目标，否则效果会反弹到自己 |
| 施法事件（`OnAbilityExecuted` 等） | 需要时手动触发，或改用 `CastAbilityImmediately` |

手动施放路径走引擎，林肯由引擎处理。莲花只反弹壳技能本身，壳技能的效果由隐藏的原生技能承载时，引擎不会替原生技能反弹：`OnSpellStart` 里对会反弹的目标要调 `target.TriggerSpellReflect(原生技能)` 后返回（参考 PA），直接调原生技能的 `OnSpellStart()` 会命中莲花目标本身，直接 return 则一份都不反弹（均已实机验证）。

同一个主动技要有「点单位」和「点地面」两种用法时，壳技能行为写 `UNIT_TARGET | POINT`，按 `GetCursorTarget()` 有无区分，不另做自动施法开关来切换模式：玩家点哪里就是哪种，没有看不见的模式状态。

**优先走引擎**：能 `CastAbilityImmediately` 施放原生技能就别直接调 `OnSpellStart()`。走引擎规则一致、不会漏检查；绕过引擎只在「壳技能管资源/CD、原生技能只提供效果」这种必须拆分时用。

自动施法选目标时，林肯只在长 CD 大招上值得先破，短 CD 技能被格挡影响小、直接放即可；莲花除决斗外默认跳过，避免自动施法把效果反弹到自己。共享实现见 `src/vscripts/abilities/ts_abilities/shared/auto-cast-ability.ts` 的 `willReflect` / `breakSpellAbsorb`。

## 添加一个新觉醒的步骤

### 1) 配置

在 `awaken-config.ts` 的 `ABILITY_REPLACEMENTS` 表头加一条（按加入时间新到旧，重做已有觉醒不挪位置。表的顺序不影响游戏和随机抽选，玩家看到的顺序只由觉醒预览页决定）。最小形态（纯新增被动）：

```ts
{
  heroName: 'npc_dota_hero_xxx',
  newAbility: 'special_bonus_unique_xxx_upgrade',
  newLevel: 1,
},
```

> 注释只写英雄名（如 `// 齐天大圣 觉醒`），需要点明机制时用字段名/系统名（如「与大招 LinkedAbility 同步升级」）。「移除 A，替换为 B」这类效果叙述也属于本地化文案（注释规约）。

### 2) 觉醒技能本体

若 `newAbility` 复用已有技能则跳过本步。新技能需补齐：

- **KV 定义** → 写进 `game/scripts/npc/npc_abilities_custom_awaken.txt`（已 `#base` 引入，无需再加）。关键字段 `BaseClass`、`ScriptFile`（指向实现）、`AbilityTextureName`（图标名）：

  ```
  "special_bonus_unique_xxx_upgrade"
  {
      "BaseClass"             "ability_lua"
      "ScriptFile"            "abilities/ts_abilities/special_bonus_unique_xxx_upgrade"
      "AbilityTextureName"    "xxx_some_icon"
      "MaxLevel"              "5"
      "AbilityValues" { ... }
  }
  ```

- **`ScriptFile` 实现选型** → 见 `custom-ability` skill，觉醒不另立规则。被动觉醒标准写法：`GetIntrinsicModifierName()` 返回一个内置 modifier，无需学习即生效，所有可调值从 KV `AbilityValues` 读取。源码放 `src/vscripts/abilities/`，KV `ScriptFile` 指向编译产物 `abilities/ts_abilities/<name>`（参考斧王 `axe_auto_culling_blade`、宙斯 `special_bonus_unique_zuus_upgrade`）。

- **觉醒状态必须在游戏内可见** → 觉醒是玩家花积分换来的永久改造，进游戏后必须能确认自己已觉醒。**技能栏可见**与**常驻 buff 图标**二选一，两者都隐藏 = 玩家零感知，视为未完成：
  - 技能栏可见：`AbilityBehavior` 不加 `DOTA_ABILITY_BEHAVIOR_HIDDEN`。主动技觉醒天然满足（参考 PA `special_bonus_unique_phantom_assassin_upgrade`、军团 `legion_commander_auto_duel`）。
  - 常驻 buff 图标：技能加 `HIDDEN` 不占技能栏，另挂一个**非隐藏**的常驻 modifier —— TS 里 `IsHidden()` 返回 `false`，DataDriven 写 `"IsHidden" "0"`（参考发条 `special_bonus_unique_rattletrap_upgrade`、斯温 `special_bonus_unique_sven_upgrade`）。细节见进阶 6。
  - **觉醒那一刻就要可见，不能等学了技能才出现**：常驻 buff 是技能栏没有觉醒技能时唯一的说明入口。等级跟随原技能（`inheritLevelFrom` + 双向 `LinkedAbility`）的觉醒技能在原技能未学时是 0 级，0 级技能的被动 modifier 不会挂上（实机：水人觉醒在 6 级前看不到 buff）。**不能把觉醒技能直接设成 1 级**：双向 `LinkedAbility` 会把原技能一起带到 1 级，等于白送一级技能（实机：水人开局白得 1 级变形）。做法：觉醒技能保持 0 级，在技能的 `Spawn()` 里用 `SetContextThink` 下一帧 `AddNewModifier` 挂常驻 buff（不再用 `GetIntrinsicModifierName`），效果回调里按技能等级判断是否生效，buff 说明末尾用灰色 `#7D7D7D` 写「学习 X 后生效」（参考水人 `special_bonus_unique_morphling_upgrade`）。还是同一个 modifier，只是提前挂上，没有额外开销。

  走 buff 图标这条时 `GetTexture()` 和 `DOTA_Tooltip_modifier_<modifier_name>` / `_Description` 都要补齐，否则图标是紫块、悬停无说明。**只写了 tooltip 文案却把 modifier 设成隐藏**是最容易漏的组合——文案在文件里躺着，游戏里永远看不到。

- **图标** → 选图标前按 `add-image` 第 0 步给用户看参考对比图。引用 Dota2 原版技能名则不放 png；自定义图标才复制同名 png 到 `game/resource/flash3/images/spellicons/<name>.png`。`AbilityTextureName` 也可直接填**至宝/变体 texture 路径**（如 `necrolyte/apostle_of_decay_icons/necrolyte_heartstopper_aura`、`drow_ranger/immortal/drow_ranger_wave_of_silence`、`zuus_static_field_alt1`），引擎直接引用，同样无需放 png。

- **本地化** → 写文案前先 Read `game/resource/CLAUDE.md` 与 `.claude/references/localization-format.md`（用脚本批量改文件不会自动加载目录 `CLAUDE.md`，文案规约如「不用分号」会漏掉）。新觉醒条目固定排在旧觉醒之上：
  - `addon_schinese.txt` / `addon_english.txt`：放在 `Awaken Abilities 觉醒技能` 模块的**顶部**，中英同步。
  - `addon_russian.txt`：放在 `Creep / Tower` 区块末尾的 `Awaken Abilities 觉醒技能` 模块，位于 `// Сундук с сокровищами`（藏宝箱）之前。
  - 觉醒条目的开头注释统一使用中文 `// 英雄 xxx觉醒`。标题格式见下。
  - **对玩家只有一个觉醒技能**：全部觉醒效果写进技能栏里那个技能的 `_Description`：先写原技能行为（原技能没改的照抄官方三语原文，不自己改写），再写 `<font color='#d000ff'>觉醒强化：</font>`，每项效果一行。觉醒预览页（步骤 4）指向同一个技能，技能栏和个人中心显示同一段文字。实现上也只做一个技能：壳技能还要当 special bonus key 时，直接把壳技能命名为 `special_bonus_unique_*`（参考 PA），不另加隐藏触发器。代价是壳技能没学时是 0 级，加成要等学了才生效，在说明里用灰色 `#7D7D7D` 注明「学习 X 后生效」。壳技能的被动效果按上文「觉醒那一刻就要可见」在 `Spawn()` 里提前挂 modifier。存量的兽王、天怒等多条配置是历史写法
  - `_SummaryDescription`：一句话概括全部觉醒效果，必填、不能删。key 挂在觉醒预览页展示的那个技能上
  - 神杖/魔晶升级效果写进 `_scepter_description` / `_shard_description`，KV 同步加 `HasScepterUpgrade` / `HasShardUpgrade`。原版神杖效果仍有效时同样先抄官方那句，再写「觉醒强化：」。提示里的「阿哈利姆神杖/魔晶」栏由客户端补丁按这两个 key 渲染，写死在 `_Description` 正文会和它重复（细节见进阶 9）。

### 3) 标题本地化格式（统一）

技能名称行用紫色 `#d000ff` 并闭合 `</font>`：
- 中文：`<font color='#d000ff'>名称 觉醒</font>`（**空格**分隔，不要 `-觉醒` 连字符）
- 英文：`<font color='#d000ff'>Name Awakened</font>`

新增觉醒后核对该英雄标题与池内其它觉醒一致（同一色值、闭合 `</font>`）。

**正文关键词颜色（统一）**：
- 魔法免疫 / 减益免疫等保护类关键词 → 金色 `#FFCC66`（参考 PA、影魔）
- 自动施法、伤害类型等其他术语 → 按 `.claude/references/localization-format.md`「术语着色」
- **写死的数值** → 引擎只对 `%key%` 变量自动套白色粗体，正文里手写的具体数字不会变色，须**手动**包成 `<font color='#FFFFFF'><b>数字</b></font>`（白色粗体，模拟引擎数值样式；参考钢背兽、影魔觉醒）。技能说明和 buff 说明都要包，buff 说明更容易漏。百分数写成 `<font color='#FFFFFF'><b>30%%</b></font>`：buff 说明里单个 `%` 会被吞掉（剑圣觉醒的「30%」只显示 30），多写成 `%%%` 时多余的 `%` 同样被吞（巫医觉醒）。每个技能的强化各占一行（`<br>` 分隔）。

### 4) 觉醒预览页

在 `src/panorama/react/hud_main/pages/profile/tabs/AwakenTab.tsx` 的 `AWAKEN_ABILITIES` 加一条 `{ heroName, abilityName }`。`abilityName` 写玩家在技能栏里看到的觉醒技能（有壳技能时写壳技能，不写隐藏触发器）。该列表是配置表的展示副本，需手动同步，否则新觉醒不会出现在个人中心「觉醒」页。觉醒石 `_Description` 不再列英雄名（指向此页面），无需改动物品描述。

`AWAKEN_ABILITIES` 的顺序就是页面卡片顺序，玩家靠位置找卡，只在卡片进出限免或新增觉醒时移动，数值调整、修 bug 不动顺序：

- 限免卡（`freeTrial: true`）全部排最前，按进入限免的时间新到旧：进入限免时放到最前，移出时拿走
- 其余卡按觉醒首次加入的时间新到旧，位置固定：新觉醒插在非限免段最前，移出限免的卡回到按首次加入时间应在的位置（`git log --reverse -S "heroName: 'npc_dota_hero_<name>'" -- src/vscripts/modules/awaken/` 的第一条）
- `FREE_TRIAL_HEROES` 与限免段同序

### 5) 限时免费体验清单

新觉醒默认加入限免清单，让玩家不花积分也能试。清单是手工维护的，两处都要改：

- `src/vscripts/modules/awaken/awaken-config.ts` 的 `FREE_TRIAL_HEROES` 加英雄名（决定实际生效）
- `AwakenTab.tsx` 对应条目加 `freeTrial: true`（决定卡片是否显示限免角标），并按步骤 4 的排序规则挪位置

加完后**必须**用 `AskUserQuestion` 把清单里已有的旧英雄列出来，问用户哪些移出——清单没有到期机制，不问就会一直免费下去。

重做已有觉醒（玩法有明显变化）同样加入限免。问移出时给推荐：清单保持原有人数一进一出，优先移出觉醒最近一次改动最久的（按英雄名搜 `git log`，看觉醒技能、KV、本地化的最近提交），不看进入限免的时间：轮换时随机补进来的英雄可能很久没改过。

官网觉醒页从游戏生成：改动合并进 `develop` 后，到 `../firebase` 读它的 `game-sync` skill 全文照做（全量 `npm run game:sync`、校验、PR 截图），不要只跑单步脚本。

### 6) 验证

`npm run build:vscripts` 不报错 + `npx jest awaken-replacer` 过。槽位顺序 / 点数退还 / 飘字 / 运行时行为须 Dota tools 实跑确认。改完 vscripts 只看编译是否通过，不读编译产物 `.lua`。


## 进阶技法

13 条技法集中在 `references/advanced-techniques.md`，主流程不需要读。**命中下面任一条才去读对应项**：

| 需求 | 进阶 |
| ---- | ---- |
| 觉醒技能要与某个原技能**同步升级** | 1 |
| 要**自动施放**（开 autocast 后自动检测触发） | 2 |
| 要在**施放某个技能之后**附带效果 | 3 |
| 某个原技能数值**仅觉醒后改变** | 4 |
| 要**加魔免**（不能顶替玩家真 BKB） | 5 |
| 纯被动标记技能想**省掉技能栏槽位** | 6 |
| 要借用引擎**原生 hardcoded modifier**（隐身等） | 7，另见 `../../references/vanilla-modifiers.md` |
| 要读取施法者**当前 AoE / 属性加成** | 8 |
| 神杖/魔晶说明**写在哪、为什么原生栏不显示** | 9 |
| 觉醒专属参数该**放哪个 KV** | 10 |
| 需求本质是**简化原版操作**而非改效果 | 11 |
| 原版位移技能要**跟着鼠标转向** | 12 |
| **普攻转换伤害类型**，或命中时附带效果、内置冷却 | 13 |


## 不明确时询问

遇到这些决策点用 `AskUserQuestion` 菜单询问：
- 操作类型不明（新增 vs 替换 vs 插入）
- 数值/效果「仅觉醒后生效」还是「全局对该英雄生效」
- 等级是否需要与某技能关联
- 主动技是否要做成自动触发
- 限免清单中已有的哪些旧英雄该移出（见步骤 5，每次新增觉醒都要问）
