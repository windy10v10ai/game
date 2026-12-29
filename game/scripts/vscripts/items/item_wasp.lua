--[[ Wasp crit: the item passives and actives mount the native critical strike modifier.
The hidden source items carry only crit values with zero bonus damage, so they do not double
the bonus damage granted by the items' own passive modifiers. ]]

local GREATER_CRIT = "modifier_item_greater_crit"

local ITEMS = {
    item_wasp_callous = {
        passiveSource = "item_wasp_crit_src_30x200",
    },
    item_wasp_despotic = {
        passiveSource = "item_wasp_crit_src_30x260",
        activeType = "despotic",
        activeSource = "item_wasp_crit_src_75x200",
    },
    item_wasp_golden = {
        passiveSource = "item_wasp_crit_src_30x300",
        activeType = "golden",
        activeSource = "item_wasp_crit_src_70x300",
        replacesPassive = true,
    },
}

local function GetState(caster)
    local state = caster.waspCritState
    if not state then
        state = { sources = {}, active = {} }
        caster.waspCritState = state
    end
    return state
end

-- Layers from the same source item do not stack on one unit, so each layer takes its own
-- hidden item. Real heroes keep released sources cached for reuse; other units destroy them
-- so illusions and temporary units do not leak entities.
local function AcquireSource(caster, name)
    local keep = caster:IsRealHero() and not caster:IsTempestDouble()
    if not keep then
        local item = CreateItem(name, caster, caster)
        if not item then return nil end
        return item, { item = item, busy = true, removeOnRelease = true }
    end

    local state = GetState(caster)
    local pool = state.sources[name]
    if not pool then
        pool = {}
        state.sources[name] = pool
    end

    for _, entry in ipairs(pool) do
        if not entry.busy and entry.item ~= nil and not entry.item:IsNull() then
            entry.busy = true
            return entry.item, entry
        end
    end

    local item = CreateItem(name, caster, caster)
    if not item then return nil end

    local entry = { item = item, busy = true }
    table.insert(pool, entry)
    return item, entry
end

local function ReleaseSource(entry)
    if not entry then return end
    if entry.removeOnRelease then
        local item = entry.item
        entry.item = nil
        if item and not item:IsNull() then
            UTIL_Remove(item)
        end
    end
    entry.busy = false
end

local function RemovePassive(ability)
    local modifier = ability.waspCritPassiveModifier
    ability.waspCritPassiveModifier = nil
    if modifier and not modifier:IsNull() then
        modifier:Destroy()
    end

    local entry = ability.waspCritPassiveSourceEntry
    ability.waspCritPassiveSourceEntry = nil
    ReleaseSource(entry)
end

local MountPassive

-- AddNewModifier fails while the hero is dead, and the permanent item passive does not rerun
-- OnCreated on respawn, so retry until the hero is alive again.
local function SchedulePassiveRetry(caster, ability)
    if ability.waspCritRetryPending then return end
    ability.waspCritRetryPending = true
    Timers:CreateTimer(0.2, function()
        ability.waspCritRetryPending = false
        if not ability or ability:IsNull() or not ability.waspCritEquipped then return end
        if not caster or caster:IsNull() then return end
        local config = ITEMS[ability:GetAbilityName()]
        if config then
            MountPassive(caster, ability, config)
        end
    end)
end

MountPassive = function(caster, ability, config)
    if not ability.waspCritEquipped then return end
    if ability.waspCritPassiveModifier and not ability.waspCritPassiveModifier:IsNull() then return end
    if not caster:IsAlive() then
        if caster:IsRealHero() then
            SchedulePassiveRetry(caster, ability)
        end
        return
    end

    local source, entry = AcquireSource(caster, config.passiveSource)
    if not source then return end

    ability.waspCritPassiveSourceEntry = entry
    local modifier = caster:AddNewModifier(caster, source, GREATER_CRIT, {})
    if modifier then
        ability.waspCritPassiveModifier = modifier
    else
        ability.waspCritPassiveSourceEntry = nil
        ReleaseSource(entry)
    end
end

local function RemoveActiveLayer(caster, activeType)
    local state = GetState(caster)
    local active = state.active[activeType]
    if not active then return nil end
    state.active[activeType] = nil

    local modifier = active.modifier
    active.modifier = nil
    if modifier and not modifier:IsNull() then
        modifier:Destroy()
    end

    ReleaseSource(active.sourceEntry)
    active.sourceEntry = nil
    return active
end

local function MountActiveLayer(caster, ability, config)
    local source, entry = AcquireSource(caster, config.activeSource)
    if not source then return end

    local duration = ability:GetSpecialValueFor("active_boost_duration")
    local modifier = caster:AddNewModifier(caster, source, GREATER_CRIT, { duration = duration })
    if not modifier then
        ReleaseSource(entry)
        return
    end

    GetState(caster).active[config.activeType] = {
        owner = ability,
        modifier = modifier,
        sourceEntry = entry,
    }
end

local function RemoveActiveOwnedBy(caster, ability)
    local state = caster.waspCritState
    if not state then return end

    local ownedTypes = {}
    for activeType, active in pairs(state.active) do
        if active.owner == ability then
            table.insert(ownedTypes, activeType)
        end
    end
    for _, activeType in ipairs(ownedTypes) do
        RemoveActiveLayer(caster, activeType)
    end
end

function WaspCritPassiveOnCreated(keys)
    if not IsServer() then return end

    local caster = keys.caster
    local ability = keys.ability
    if not caster or not ability then return end

    local config = ITEMS[ability:GetAbilityName()]
    if not config then return end

    ability.waspCritEquipped = true
    ability.waspCritCaster = caster

    local active = config.activeType and GetState(caster).active[config.activeType]
    if active and active.owner == ability then return end

    MountPassive(caster, ability, config)
end

function WaspCritPassiveOnDestroy(keys)
    if not IsServer() then return end

    local ability = keys.ability
    if not ability then return end

    local caster = keys.caster or ability.waspCritCaster
    ability.waspCritEquipped = false
    RemovePassive(ability)
    if caster and not caster:IsNull() then
        RemoveActiveOwnedBy(caster, ability)
    end
    ability.waspCritCaster = nil
end

local function RemovePreviousGoldenPassive(caster, ability)
    local active = RemoveActiveLayer(caster, "golden")
    if not active then return end

    local previous = active.owner
    if not previous or previous == ability or previous:IsNull() or not previous.waspCritEquipped then
        return
    end

    local previousConfig = ITEMS[previous:GetAbilityName()]
    if previousConfig then
        MountPassive(caster, previous, previousConfig)
    end
end

function WaspCritActiveOnCast(keys)
    if not IsServer() then return end

    local caster = keys.caster
    local ability = keys.ability
    if not caster or not ability then return end

    local config = ITEMS[ability:GetAbilityName()]
    if not config or not config.activeType then return end

    if config.replacesPassive then
        RemovePreviousGoldenPassive(caster, ability)
        RemovePassive(ability)
    else
        RemoveActiveLayer(caster, config.activeType)
    end

    MountActiveLayer(caster, ability, config)
end

function WaspCritDespoticActiveOnDestroy(keys)
    if not IsServer() then return end

    local caster = keys.caster
    if caster and not caster:IsNull() then
        RemoveActiveLayer(caster, "despotic")
    end
end

function WaspCritGoldenActiveOnDestroy(keys)
    if not IsServer() then return end

    local caster = keys.caster
    if not caster or caster:IsNull() then return end

    local active = RemoveActiveLayer(caster, "golden")
    if not active then return end

    local owner = active.owner
    if not owner or owner:IsNull() or not owner.waspCritEquipped then return end

    local config = ITEMS[owner:GetAbilityName()]
    if config then
        MountPassive(caster, owner, config)
    end
end

-- Restore layers after respawn; main-inventory slots always need one, while a backpack item
-- keeps its layer only if its passive modifier stayed active (unlocked backpack slots).
local function RestoreEquippedPassives(caster)
    for slot = 0, 8 do
        local item = caster:GetItemInSlot(slot)
        if item and not item:IsNull() then
            local config = ITEMS[item:GetAbilityName()]
            if config and (slot <= 5 or item.waspCritEquipped) then
                local active = config.activeType and GetState(caster).active[config.activeType]
                if not (active and active.owner == item) then
                    item.waspCritEquipped = true
                    item.waspCritCaster = caster
                    MountPassive(caster, item, config)
                end
            end
        end
    end
end

function WaspCritOnNpcSpawned(keys)
    if not IsServer() then return end

    local caster = EntIndexToHScript(keys.entindex)
    if not caster or caster:IsNull() or not caster:IsRealHero() or not caster:IsAlive() then return end
    RestoreEquippedPassives(caster)
end

if IsServer() and not _G.WaspCritSpawnListenerRegistered then
    _G.WaspCritSpawnListenerRegistered = true
    ListenToGameEvent("npc_spawned", WaspCritOnNpcSpawned, nil)
end
