# DataDriven 可表达范围与 `item_apply_modifiers` 用法

供 `custom-item` 第二步「选模式」查表使用。官方文档：https://developer.valvesoftware.com/wiki/Dota_2_Workshop_Tools/Scripting/Abilities_Data_Driven

## 可写进 `Properties` 的属性

哪些 `MODIFIER_PROPERTY_*` 能写进 KV `Properties`、哪些已确认不行，统一记在 [`../../../references/datadriven-properties.md`](../../../references/datadriven-properties.md)（玩家属性也查同一份）。模式 1 写物品自己的 `Modifiers`，模式 2 写 `item_apply_modifiers` 的 `_stats`。

## 可写进 `States` 的状态

```kv
"States"
{
    "MODIFIER_STATE_ROOTED"     "MODIFIER_STATE_VALUE_ENABLED"
    "MODIFIER_STATE_DISARMED"   "MODIFIER_STATE_VALUE_ENABLED"
}
```

常用：`ROOTED`（禁锢）、`DISARMED`（缴械）、`SILENCED`、`MUTED`、`STUNNED`、`HEXED`、`INVISIBLE`、`INVULNERABLE`、`MAGIC_IMMUNE`、`FLYING`、`FORCED_FLYING_VISION`、`NO_HEALTH_BAR`、`NO_UNIT_COLLISION`、`ATTACK_IMMUNE`、`UNSELECTABLE`、`CANNOT_MISS`、`BLIND`、`PASSIVES_DISABLED`（被动失效）、`EVADE_DISABLED`（闪避失效）。值：`MODIFIER_STATE_VALUE_ENABLED` / `_DISABLED`。

## 声明式触发（不写脚本也能做的逻辑）

`Modifiers` 内的事件块（`OnAttackStart` / `OnAttackLanded` / `OnSpellStart` / `OnIntervalThink` …）配合 Actions 可以表达一整条概率触发链，无需任何脚本。范例 `item_wasp_despotic`：`OnAttackStart` 里 `RemoveModifier` 清上次结果 → `Random` 掷 `%crit_chance` → `OnSuccess` `ApplyModifier` 挂暴击 modifier → 命中后 `OnAttackLanded` 再 `RemoveModifier` 清掉。

判断「这条逻辑能不能纯 KV」时，先看它是不是能拆成「掷骰 → 挂/摘 modifier → 播音效/特效 → 造成伤害」这几步的组合。

## 必须留在脚本侧的部分

表外的部分按形态决定去哪个模式：

**「动作」型 → 模式 1 的 `RunScript` 全局函数**

- 一次性结算：造伤害、生成单位、发金币经验、播特效音效、整理场上实体
- 挂/摘一个原版 modifier（挂点用 DataDriven modifier 自身的 `OnCreated` / `OnDestroy` 事件块）
- 登记 / 注销全局事件监听（同一对 `OnCreated` / `OnDestroy` 里调 `ModifierEventRegister*` / `ModifierEventUnregister*`，owner 传本物品实例的状态表）
- 逐帧/定时的单步动作（`ThinkInterval` + `OnIntervalThink` 里 `RunScript` 结算一次伤害）

**「常驻 modifier」型 → 模式 2 的 TS**

- `MODIFIER_PROPERTY_ABSORB_SPELL`（法术格挡，如清莲宝珠）
- `MODIFIER_PROPERTY_PROCATTACK_FEEDBACK`（攻击触发反馈）
- 需要**动态计算**的值（按生命百分比 / 层数 / 目标护甲 / 条件判断，静态 `%value` 表达不了）
- 带记账的事件回调：内置冷却计时、attack record 跟踪
- 需要跨物品实例同步的状态（多件充能对齐等）

判据不是代码长度，是**要不要写一个 modifier 类**。模式 1 的 Lua 里一旦出现 `LinkLuaModifier` + `class({})`，就说明选错了模式。

## 复用原版 modifier：字段冲突排查

三条机制规则见 SKILL.md 第一步，这里是冲突的处理与查证手段。

**冲突时默认让原版提供**：保持原版字段名，自己不写 `Properties`，行数最少、字段名自解释（`item_beast_armor` 的 `bonus_armor` 交给刃甲）。命中下面任一条才**改名规避**，换个原版读不到的字段名由自己 `Properties` 提供：

- 多个原版共有同名字段，必须拆开（`item_magic_sword` 复用狂战斧 + 黯灭，两者都有 `bonus_damage`，改用 `bonus_damage_passive`）
- 原版该字段值为 `0` 或明显是遗留字段，版本同步时可能被删，属性会静默消失
- 该数值属于本物品自己的一组属性，不想被原版行为左右（`item_beast_armor` 的 `bonus_intellect_passive` 与 `bonus_strength` / `bonus_agility` 同属全属性三件套）

改名连带本地化：stat tooltip 的 key 是 `DOTA_Tooltip_ability_<物品名>_<字段名>`。

**排查一个物品有没有踩中「同名字段双倍」**，两步对照：

1. 从 `docs/reference/<version>/items.txt` 取被复用原版物品的 `AbilityValues` 字段名（键在 4 层 tab 缩进下，按 3 层匹配会漏）
2. 取本物品 `Modifiers` → `Properties` 里 `%xxx` 引用的字段名

两者交集非空 = 该属性被原版 modifier 加一次、自己的 `Properties` 再加一次。复用两个以上原版时，还要取那几个原版彼此的字段交集，落在里面的字段会被各读一次。

已核对的先例：`item_beast_shield` / `item_hawkeye_turret` / `item_magic_crit_blade` / `item_forbidden_staff` / `item_shadow_impact` 交集为空；`item_magic_sword` 用 `bonus_damage_passive` 规避了狂战斧与黯灭共有的 `bonus_damage`；`item_beast_armor` 曾在 `bonus_damage` / `bonus_intellect` 上双倍，已改名修正。

**永久型原版 modifier 的挂/摘**：

新物品用模式 1（原因见 SKILL.md「选模式」）：在 DataDriven modifier 的 `OnCreated` / `OnDestroy` 事件块里 `RunScript`，**存句柄再 `Destroy()`**。KV `ApplyModifier` 挂不了永久型原版物品 modifier：`modifier_item_aeon_disk` 静默挂不上，`modifier_item_enhancement_restorative` 会多挂且不随物品摘除。存量模式 2 物品由 `BaseItemModifier.vanillaModifierNames` 挂摘。

```lua
-- OnCreated
local modifier = caster:AddNewModifier(caster, ability, "modifier_item_eternal_shroud", {})
-- OnDestroy
if modifier and not modifier:IsNull() then modifier:Destroy() end
```

**不要用 `RemoveModifierByName`**——它按名字删，会连同其他物品实例挂的同名 modifier 一起删掉，多件叠加时表现为静默丢属性。句柄的存放位置见下面的多 modifier 写法。

不要在自己 KV 的 `Modifiers` 块里重复定义这个原版 modifier。

**同时合并多个原版 modifier 时**，`RemoveModifierByName` 得逐个手写名字，不够通用；改用 `ability` 上挂一个数组记录句柄，`OnDestroy` 统一遍历 `Destroy()`：

```lua
-- OnCreated
local m1 = caster:AddNewModifier(caster, ability, "modifier_item_devastator", {})
local m2 = caster:AddNewModifier(caster, ability, "modifier_item_xxx", {})
ability.added_modifiers = ability.added_modifiers or {}
if m1 then table.insert(ability.added_modifiers, m1) end
if m2 then table.insert(ability.added_modifiers, m2) end

-- OnDestroy
for _, modifier in pairs(ability.added_modifiers or {}) do
    if modifier and not modifier:IsNull() then
        modifier:Destroy()
    end
end
ability.added_modifiers = nil
```

范例：`item_magic_crit_blade.lua`（合并 `modifier_item_devastator`）、`item_beast_armor.lua`（合并 `modifier_item_blade_mail`）。

## `item_apply_modifiers` 的三类场景

`game/scripts/npc/npc_items_modifier.txt` 里的 `item_apply_modifiers`（`BaseClass item_datadriven`）是全局单例物品，存放 `item_lua` 物品「纯数值常量加成」部分的 DataDriven 定义 —— 因为 `item_lua` 的 KV 不支持自己的 `Modifiers` 块。

### A. 永久物品基础属性（绑定物品实例，最常见）

- 命名 `modifier_item_<name>_stats`，写进 `item_apply_modifiers` 的 `Modifiers` 块
- 数值真值写进 `item_apply_modifiers` 自己的 `AbilityValues`，键须加 `<物品名>_` 前缀（如 `item_saint_orb_bonus_all_stats`），`Properties` 用 `%<前缀键>` 引用；物品自己的 `AbilityValues` 再补一条 `xxx_tooltip` **镜像值**供 tooltip 显示
- TS：继承 `src/vscripts/items/ts_items/base_item_modifier.ts` 的 `BaseItemModifier`，只声明 `statsModifierName`，三个生命周期回调已实现
- 存量原生 Lua：`OnCreated`（必须先调 `OnRefresh`）/ `OnRefresh` / `OnDestroy` 三处都调
  ```lua
  RefreshItemDataDrivenModifier(_, self:GetAbility(), self.stats_modifier_name)
  ```
  首参 `_` 是 TSTL 编译产物的隐式 context 参数，Lua 侧必须占位；TS 侧调用不写这一参
- 该函数按持有者背包里这个物品的**实例数**自动对齐 `_stats` 的叠加层数（多件叠加需 `MODIFIER_ATTRIBUTE_MULTIPLE`）
- `OnCreated` 里只读脚本**真正要用**的值；仅供 tooltip 显示的值不要读，也不要在 `DeclareFunctions()` / `GetModifier*()` 里保留已下沉属性的重复实现

### B. 永久 BUFF（不绑定物品实例，例如消耗品永久赋予）

- 直接在 `npc_items_modifier.txt` 写完整 DataDriven modifier（不需要 `_stats` 后缀，也不需要脚本侧 modifier 类）
- 消耗物品的脚本里调用：
  ```lua
  ApplyItemDataDrivenModifier(_, caster, target, "modifier_xxx", {})
  ```
- 参考：`item_tome_of_luoshu`、`item_ultimate_scepter_2`

### C. 临时 Buff / Debuff（有持续时间）

- 同样写完整 DataDriven modifier（`Properties` 放静态部分；需要逐帧效果时加 `ThinkInterval` + `OnIntervalThink` 的 `RunScript`）
- 用 `ApplyItemDataDrivenModifier` 附加到目标并传入 `duration`
- 可见 buff（要出现在状态栏）加 `"IsHidden" "0"` + `"IsBuff" "1"` + `"TextureName"`，值填该物品的 `AbilityTextureName`，且**必须带 `item_` 前缀**
- 参考：`modifier_item_withered_spring_active`（物品主动 buff）、`modifier_global_member_normal`（无时限的可见全局 buff）
