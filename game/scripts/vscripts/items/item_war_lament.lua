--[[ 止战之殇：属性与三条被动交给原版破天之矛、散魂剑、深渊之刃，脚本只留主动的动作与永久 modifier 的挂载。 ]]

require("items/item_abyssal_blade_v2")

local VANILLA_MODIFIERS = {
    "modifier_item_skypiercer",
    "modifier_item_disperser",
    "modifier_item_abyssal_blade",
}
local DEBUFF_MODIFIER = "modifier_item_blue_fantasy_debuff"
local DISARM_MODIFIER = "modifier_heavens_halberd_debuff"
local SPLASH_SLOW_MODIFIER = "modifier_item_war_lament_slow"
-- KV 的治疗降低属性不生效，借原版炼魂瓶的减益提供，它的数值读施放物品的 AbilityValues
local HEAL_REDUCTION_MODIFIER = "modifier_item_spirit_vessel_damage"

function WarLamentOnCreated(keys)
    if not IsServer() then return end

    local caster = keys.caster
    local ability = keys.ability
    if not caster or not ability or ability.vanillaModifiers then return end

    -- 永久型原版 modifier 只能脚本挂，存句柄供 OnDestroy 精确摘除
    ability.vanillaModifiers = {}
    for _, name in ipairs(VANILLA_MODIFIERS) do
        table.insert(ability.vanillaModifiers, caster:AddNewModifier(caster, ability, name, {}))
    end
end

function WarLamentOnDestroy(keys)
    if not IsServer() then return end

    local ability = keys.ability
    if not ability or not ability.vanillaModifiers then return end

    for _, modifier in ipairs(ability.vanillaModifiers) do
        if modifier and not modifier:IsNull() then
            modifier:Destroy()
        end
    end
    ability.vanillaModifiers = nil
end

local function GetPrimaryStat(caster)
    local attr = caster:GetPrimaryAttribute()
    if attr == DOTA_ATTRIBUTE_STRENGTH then
        return caster:GetStrength()
    elseif attr == DOTA_ATTRIBUTE_AGILITY then
        return caster:GetAgility()
    elseif attr == DOTA_ATTRIBUTE_INTELLECT then
        return caster:GetIntellect(false)
    end
    return math.max(caster:GetStrength(), caster:GetAgility(), caster:GetIntellect(false))
end

-- BKB 在本图只给减益免疫，IsMagicImmune 读不到，两种都要排除
local function IsImmune(unit)
    return unit:IsMagicImmune() or unit:IsDebuffImmune()
end

local function ResistedDuration(duration, unit)
    return duration * (1 - unit:GetStatusResistance())
end

-- 主目标周围的其他敌人在施放时结算一次：驱散增益、伤害、缴械、减速、治疗降低
local function ApplySplash(caster, ability, target, center, damage)
    local enemies = FindUnitsInRadius(
        caster:GetTeamNumber(), center, nil, ability:GetSpecialValueFor("radius"),
        DOTA_UNIT_TARGET_TEAM_ENEMY, DOTA_UNIT_TARGET_HERO + DOTA_UNIT_TARGET_BASIC,
        DOTA_UNIT_TARGET_FLAG_NONE, FIND_ANY_ORDER, false)
    local duration = ability:GetSpecialValueFor("splash_duration")
    local splashDamage = damage * ability:GetSpecialValueFor("splash_damage_pct") * 0.01
    for _, unit in ipairs(enemies) do
        if unit ~= target and not IsImmune(unit) then
            unit:Purge(true, false, false, false, false)
            ApplyDamage({
                victim = unit,
                attacker = caster,
                damage = splashDamage,
                damage_type = DAMAGE_TYPE_PURE,
                ability = ability,
            })
            if unit:IsAlive() then
                local resisted = ResistedDuration(duration, unit)
                unit:AddNewModifier(caster, ability, DISARM_MODIFIER, { duration = resisted })
                ability:ApplyDataDrivenModifier(caster, unit, SPLASH_SLOW_MODIFIER, { duration = resisted })
                unit:AddNewModifier(caster, ability, HEAL_REDUCTION_MODIFIER, { duration = resisted })
            end
        end
    end
end

function WarLamentOnSpellStart(keys)
    if not IsServer() then return end

    local caster = keys.caster
    local target = keys.target
    local ability = keys.ability
    if not caster or not target or not ability then return end

    local center = target:GetAbsOrigin()
    local stun = ability:GetSpecialValueFor("stun_duration")
    local damage = ability:GetSpecialValueFor("active_damage_base") +
        GetPrimaryStat(caster) * ability:GetSpecialValueFor("active_damage_multi")

    local struck = AbyssalBladeV2BlinkStrike(caster, target, ability, ResistedDuration(stun, target), damage, function()
        if IsImmune(target) then return end

        target:Purge(true, false, false, false, false)
        ApplyItemDataDrivenModifier(nil, caster, target, DEBUFF_MODIFIER,
            { duration = ResistedDuration(ability:GetSpecialValueFor("mute_duration"), target) })
        -- 缴械和眩晕同时挂上，眩晕结束后继续缴械
        local disarm = stun + ability:GetSpecialValueFor("disarm_after_stun")
        target:AddNewModifier(caster, ability, DISARM_MODIFIER, { duration = ResistedDuration(disarm, target) })
    end)
    if not struck then return end

    ApplySplash(caster, ability, target, center, damage)
end
