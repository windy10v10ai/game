--[[ Wasp crit: the data-driven passives and actives mount a shared Lua modifier that rolls crits live. ]]

LinkLuaModifier("modifier_wasp_crit", "modifiers/global/modifier_wasp_crit", LUA_MODIFIER_MOTION_NONE)

-- Handles are stored per item instance so several copies remove their own modifier.
local PASSIVE_KEY = "waspCritPassive"

-- The data-driven active buff of each item; the crit must not outlive it.
local ACTIVE_SOURCE = {
    item_wasp_despotic = "modifier_item_despotic_active",
    item_wasp_golden = "modifier_item_soul_active",
}

local function AddCritModifier(keys, key, params)
    if not IsServer() then return end

    local caster = keys.caster
    local ability = keys.ability
    if not caster or not ability then return end

    local existing = ability[key]
    if existing and not existing:IsNull() then return end
    ability[key] = caster:AddNewModifier(caster, ability, "modifier_wasp_crit", params or {})
end

local function RemoveCritModifier(keys, key)
    if not IsServer() then return end

    local ability = keys.ability
    if not ability then return end

    local modifier = ability[key]
    ability[key] = nil
    if modifier and not modifier:IsNull() then
        modifier:Destroy()
    end
end

function WaspCritPassiveOnCreated(keys)
    AddCritModifier(keys, PASSIVE_KEY, {})
end

function WaspCritPassiveOnDestroy(keys)
    RemoveCritModifier(keys, PASSIVE_KEY)
end

-- One data-driven active buff can be refreshed by another copy of the item, so the active crit is
-- tracked by buff name rather than by item.
local function RemoveActiveCrit(caster, source)
    for _, modifier in pairs(caster:FindAllModifiersByName("modifier_wasp_crit")) do
        if modifier.sourceModifier == source then
            modifier:Destroy()
        end
    end
end

function WaspCritActiveOnCreated(keys)
    if not IsServer() or not keys.caster or not keys.ability then return end

    local source = ACTIVE_SOURCE[keys.ability:GetAbilityName()]
    RemoveActiveCrit(keys.caster, source)
    keys.caster:AddNewModifier(keys.caster, keys.ability, "modifier_wasp_crit", {
        source_modifier = source,
        crit_chance_key = "active_crit_chance",
        crit_multiplier_key = "active_crit_multiplier",
    })
end

function WaspCritActiveOnDestroy(keys)
    -- A sold or combined item has no ability here; the modifier then removes itself.
    if not IsServer() or not keys.caster or not keys.ability then return end

    RemoveActiveCrit(keys.caster, ACTIVE_SOURCE[keys.ability:GetAbilityName()])
end
