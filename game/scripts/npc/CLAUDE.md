# game/scripts/npc/ KV 文件说明

本目录是所有 NPC 相关 KV（技能 / 物品 / 单位 / 英雄）的存放处。改动本目录任何 `.txt` 前先读本文件。

## 文件结构

引擎直接加载 4 个入口文件，其余文件通过 `#base` 被引入。**新建 `.txt` 后必须在对应入口文件顶部加 `#base "<filename>.txt"`，否则引擎不加载。**

| 入口文件 | `#base` 引入 | 用途 |
|---|---|---|
| `npc_abilities_custom.txt` | `npc_abilities_custom_lottery.txt`<br>`npc_abilities_custom_awaken.txt` | 全新自定义技能。入口本体放单位/英雄专属技能，lottery 放抽奖池技能，awaken 放觉醒技能 |
| `npc_abilities_override.txt` | `npc_items_override.txt`<br>`npc_items_override_neutral.txt`<br>`npc_items_override_neutral_passive.txt`<br>`npc_abilities_creep.txt` | 对原版技能/物品写**差分**覆盖（缺失键由引擎合并原版值）。creep 放小兵野怪技能 |
| `npc_items_custom.txt` | `npc_items_modifier.txt`<br>`npc_items_artifact.txt`<br>`npc_items_clone.txt`<br>`npc_items_treasure.txt` | 自制物品。modifier 放物品间共享的 DataDriven modifier（`item_apply_modifiers` 引用），artifact 放神器，clone 放原版物品的倍率克隆，treasure 放宝箱专属的强化消耗品、碎片与老虎机 |
| `npc_units_custom.txt` | `npc_units_building.txt`<br>`npc_units_creep.txt`<br>`npc_units_neutral.txt` | 自定义单位 |

其余独立文件：`npc_heroes_custom.txt`（英雄覆盖与 `Bot.Build` 加点，改加点前先调用 `update-bot-hero-build` skill，哪些等级没有技能点、每级最多几点都在那里）、`herolist.txt`（可选英雄开关）、`neutral_items.txt`（中立物品掉落表，改动需同步 `src/vscripts/ai/item/neutral-item.ts` 的 `GetDefaultConfig`）、`portraits_custom.txt`（自定义模型头像）。

`npc_items_clone.txt` 由 `clone-item` skill 生成，勿手改。

## ID 分配

### 背景

自定义游戏写的 `"ID"` 字段落在**官方单位技能的 ID 空间**里，官方占用表是 `docs/reference/<version>/npc_ability_ids.txt`。撞号时引擎报 `FATAL ERROR: Encountered duplicate assigned ability id: <id> for ability <name>`，且**只在该官方技能实际被加载时才触发**——冲突可以潜伏多个版本，直到 Valve 启用某个技能才爆。

官方 `UnitAbilities` 最大占用 **9999**，`ItemAbilities` 最大 4302。**10000 以上完全空闲**，是本项目唯一安全区。

### 号段

| 号段 | 归属文件 | 已用 |
|---|---|---|
| 10000–10099 | `npc_items_modifier.txt` | 10000–10003 |
| 10100–10299 | `npc_items_artifact.txt` | 10100–10121 |
| 10300–10999 | `npc_items_custom.txt`、`npc_items_treasure.txt` | 10300–10506 |

新增条目取所属号段**已用区间的下一个数**，段内连续，不要跳号也不要复用被删条目的号。段尾留有空位，用尽再向后扩段。

### 何时可以不写 ID

`"ID"` 字段是可选的，不写引擎自动分配（`npc_items_clone.txt` 全部如此）。自定义技能（lottery / awaken / custom）一律不写 ID。自制物品沿用所在文件的手写 ID。宝箱原版物品克隆由引擎自动分配 ID。

### 冲突自检

改完 ID 或同步新版本 Dota 后，比对官方占用表：

```bash
# 本目录所有有效 ID（排除注释行）
for f in game/scripts/npc/*.txt; do perl -ne 'if(/^(.*?)"ID"\s+"(\d+)"/ && $1 !~ m{//}){print "$2\n"}' "$f"; done | sort -u > /tmp/ours.txt
# 官方占用 ID
grep -oE '"[^"]+"[[:space:]]+"[0-9]+"' docs/reference/<version>/npc_ability_ids.txt | grep -oE '[0-9]+"$' | tr -d '"' | sort -u > /tmp/valve.txt
comm -12 /tmp/ours.txt /tmp/valve.txt   # 有输出即冲突
```

## 格式

所有 `.txt` 全程使用 **tab**，包括行首缩进与 key/value 之间的对齐间距，不得用空格。

## 数值配置

- **override 只写与原版不同的键**：要恢复原版值时删掉该键，不写一个等于原版的值。某个原版值不能被调整时，在该技能块内、该键原本的位置写一行注释说明原因

技能射程、伤害值及其他可调参数一律从 KV 文件**动态读取**，不要在 TS/Lua 里硬编码已存在于 KV 中的数值。

- **让 tooltip 计入技能增强**：某条 `AbilityValues` 数值想在游戏中按住 ALT 时显示「被技能增强放大后」的值，在该数值块内加 `"CalculateSpellDamageTooltip" "1"`（**不是** `affected_by_spell_amplify`，没有这个字段）。原版默认多为 `"0"`（不计入）。配套字段：`"DamageTypeTooltip"`（伤害类型）、`"display_type"`（如 `kMagicalDamagePercentage` 百分比显示）

## 珍藏装备和馈赠

做珍藏装备时优先将 `BaseClass` 指向对应的原版物品。宝箱直接抽取馈赠，馈赠里的物品通过馈赠发放。调整馈赠的 `loot_*` 时同步检查首箱和常规宝箱的物品池。

有上位配方的珍藏材料用 `ItemPurchasable "1"` 启用原生右键「在商店中显示」，通过 `DragonWishFilter` 拒绝购买指令。验收时分别检查右键入口、上位配方和购买拦截。

## BaseClass 继承范围

`"BaseClass" "<原版物品名>"` 能继承原版物品的**引擎侧行为**：`item_ultimate_scepter_copy` 设 `BaseClass "item_ultimate_scepter"`，放进背包就有 A杖效果，不需要脚本再挂 `modifier_item_ultimate_scepter`（实测）。

**不继承的是数值**：`AbilityValues` 要写进自己的物品块，否则 `GetSpecialValueFor` 一律返回 0，属性与 tooltip 都是空的（实测）。

原版主动效果还需要在珍藏物品块中声明 `AbilityBehavior` 和适用的目标字段。

`DOTA_ABILITY_BEHAVIOR_OPTIONAL_UNIT_TARGET`（按住 Ctrl 给队友）只有原版物品类认：`item_datadriven` / `item_lua` 物品收到带目标的指令会被引擎以 `invalid order (102)` 拒绝（实测）。改用 `item_lua`，只在服务端的 `GetBehavior` 加上 `UNIT_TARGET`，范例 `item_treasure_mango`。

祈求者的原生神杖选择框按物品名识别神杖。馈赠给祈求者发放 `item_ultimate_scepter`，并关闭这件赠品的出售。

自制物品（`BaseClass` 是 `item_datadriven` / `item_lua`）的 `Modifiers` 块和 `OnSpellStart` 脚本属于它自己的块，做它的复制品时按自己的块重写，不靠 `BaseClass` 继承。只想要它的永久吞噬加成时不必复制，参考 `item_haste_moon_bundle`：用对应物品当 ability 直接施加吞噬 modifier，不走施放指令（移动或控制会打断施放）。原版银月在本图已移除，只作真·银月的合成材料，它吃完的 `modifier_item_moon_shard_consumed` 没有状态栏图标，要图标的永久加成吃真·银月。

## 预载入资源

通用预载入（`src/vscripts/utils/precache.ts`）在开局扫 `npc_items_custom.txt`、`npc_abilities_custom_lottery.txt`、`npc_abilities_custom_awaken.txt` 里的字符串**值**，Lua/TS 里临时给路径或按等级拼名字的粒子、模型扫不到，首次出现时引擎会断言并卡一帧。

- **不扫 `npc_abilities_custom.txt`**：开局同时加载的资源数有引擎上限（32767，超出即 `CUtlBlockVector<...CLoadingResource...>::GrowCount` 崩溃），抽奖池按英雄目录整包预载后已贴近上限。该文件里挂在英雄技能栏（`npc_heroes_custom.txt` 的 `AbilityN`）上的技能由引擎在选定英雄时按其 `"precache"` 块加载；会在对局中加给任意英雄的技能（抽奖池、觉醒）要放 lottery / awaken 文件才会被预载
- **就近登记到使用它的技能或物品块**：在该块加 `"precache"`，路径写值，同键 `"particle"` / `"model"` 可重复，删技能时一并删掉。`npc_abilities_override.txt` 不在扫描范围，写在它里面不生效
- **共用工具库创建的资源**（飘字、吸血等没有单一所属技能）才放 `src/vscripts/utils/precache-data.ts` 的 `luaParticleNameList`
- **登记前确认文件存在**：路径写错或文件缺失，启动时只会多一条 `Failed loading resource`，不会补上缺的资源

## 原版 KV 参考

`<version>` 取 `docs/reference/` 下最新版本目录（含字母后缀，如 `7.41f` 新于 `7.41`）。

| 用途 | 路径 |
|------|------|
| 原版技能（非英雄技能） | `docs/reference/<version>/npc_abilities.txt` |
| 英雄基础属性、技能槽位、技能 KV | `docs/reference/<version>/heroes/npc_dota_hero_<hero>.txt` |
| 英雄列表 | `docs/reference/<version>/npc_heroes.txt` |
| 原版物品 | `docs/reference/<version>/items.txt` |
| 官方 ability/item ID 占用表 | `docs/reference/<version>/npc_ability_ids.txt` |
| 官方说明文本 | `docs/reference/<version>/abilities_schinese.txt` / `abilities_english.txt` |

7.41f 起英雄数据全部并入 `heroes/npc_dota_hero_<hero>.txt`，`npc_heroes.txt` 只剩 `#base` 列表，`npc_abilities.txt` 里查不到英雄技能；更早版本英雄属性与槽位在 `npc_heroes.txt`，`heroes/` 下只有技能。

### 查原版技能

- **系统名**（如 `dragon_knight_dragon_blood`）：直接使用
- **中文名**（如「龙血」）或**英雄名-技能名**（如「幻影刺客-幻影之矛」）：在 `abilities_schinese.txt` 搜中文名，从匹配行的 key `DOTA_Tooltip_ability_<系统名>` 取系统名；多个候选用 `AskUserQuestion` 让用户确认
- **英雄名**：从 `heroes/` 文件名或 `abilities_schinese.txt` 定位英雄 ID，再从 `heroes/npc_dota_hero_<hero>.txt` 读技能槽位
- 显示名可能与系统名不同（显示名 "Sproink" 的系统名是 `enchantress_bunny_hop`），以 `DOTA_Tooltip_ability_<系统名>` 的对应关系为准

编写自定义技能/物品说明时 grep 两份官方说明文本里的 `DOTA_Tooltip_ability_<系统名>`，对齐术语。

## 图标

`AbilityTextureName` 引用 Dota2 已有的原版 texture 时直接写名字，无需放 png。自定义图标要放 png 并登记，走 `add-image` skill（漏步骤就是紫块）。
