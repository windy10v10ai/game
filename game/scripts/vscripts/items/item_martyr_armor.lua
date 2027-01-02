--[[ 殉道圣铠：主动时把原版殉道光环挂在自己身上，让附近友方英雄的魔法伤害按比例转给自己。全队同一时间只允许一个殉道。 ]]

-- 施法者身上发转嫁的光环源，范围内友方英雄（含自己）身上是 modifier_item_martyrs_plate_effect
local REDIRECT_AURA = "modifier_item_martyrs_plate_aura"
local BUFF_CASTER = "modifier_martyr_armor_buff_caster"

-- 持有者 entindex -> 本物品挂出的转嫁光环句柄，加强结束或物品离开装备栏时据此摘掉，避免伤害凭空消失
local redirectModifiers = {}

local function ClearRedirect(caster)
    local id = caster:entindex()
    local modifier = redirectModifiers[id]
    redirectModifiers[id] = nil
    if modifier and not modifier:IsNull() then
        modifier:Destroy()
    end
end

-- 多挂一份会让同一队友被转走的比例叠高、开销线性增长，所以全队只留一份
local function HasTeamRedirect(team)
    for _, hero in ipairs(HeroList:GetAllHeroes()) do
        if hero:GetTeamNumber() == team and hero:HasModifier(REDIRECT_AURA) then
            return true
        end
    end
    return false
end

local function ShowError(caster, message)
    local player = PlayerResource:GetPlayer(caster:GetPlayerOwnerID())
    if player then
        CustomGameEventManager:Send_ServerToPlayer(player, "dota_hud_error_message", {
            reason = 0,
            message = message,
        })
    end
end

function MartyrArmorOnSpellStart(keys)
    if not IsServer() then return end

    local caster = keys.caster
    local ability = keys.ability

    if HasTeamRedirect(caster:GetTeamNumber()) then
        ability:RefundManaCost()
        ability:EndCooldown()
        ShowError(caster, "#dota_hud_error_martyr_armor_active")
        return
    end

    local duration = ability:GetSpecialValueFor("duration")
    ability:ApplyDataDrivenModifier(caster, caster, BUFF_CASTER, { duration = duration })
    caster:EmitSound("DOTA_Item.Armlet.Activate")
    ClearRedirect(caster)
    redirectModifiers[caster:entindex()] = caster:AddNewModifier(caster, ability, REDIRECT_AURA, { duration = duration })
end

function MartyrArmorOnBuffDestroy(keys)
    if not IsServer() then return end
    ClearRedirect(keys.caster)
end

-- 被动 modifier 随物品离开装备栏（卖出、丢弃、移入背包、合成）销毁
function MartyrArmorOnItemLost(keys)
    if not IsServer() then return end
    local caster = keys.caster
    ClearRedirect(caster)
    caster:RemoveModifierByName(BUFF_CASTER)
end
