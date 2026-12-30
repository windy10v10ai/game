-- 加成要活过消耗品本身，所以由公用物品挂载
local function AddTreasureNourish(target, itemName)
    if not target:IsRealHero() or target:IsIllusion() then return end

    local modifierName = "modifier_" .. itemName .. "_nourish"
    local modifier = target:FindModifierByName(modifierName)
    if modifier then
        modifier:IncrementStackCount()
    else
        ApplyItemDataDrivenModifier(nil, target, target, modifierName, {})
        modifier = target:FindModifierByName(modifierName)
        if not modifier then return end
        modifier:SetStackCount(1)
    end
    -- 只改层数时引擎不会立即重算生命与魔法上限
    target:CalculateStatBonus(true)
end

-- 扣完最后一次物品即被删除，加成必须先挂
local function NourishAndSpendCharge(ability, target)
    AddTreasureNourish(target, ability:GetAbilityName())
    ability:SpendCharge(1)
end

function TreasureConsumableSpendCharge(keys)
    NourishAndSpendCharge(keys.ability, keys.ability:GetCursorTarget() or keys.caster)
end

item_treasure_mango = class({})

-- 自制物品只声明可选目标时，引擎会拒绝按 Ctrl 给队友的指令；客户端仍用 KV 声明，普通按键不弹出选目标光标
if IsServer() then
    function item_treasure_mango:GetBehavior()
        return GetBehaviorBits(self.BaseClass.GetBehavior(self)) + DOTA_ABILITY_BEHAVIOR_UNIT_TARGET
    end
end

-- 携带时的生命恢复随剩余次数变化，交给原版芒果 modifier 计算
function item_treasure_mango:GetIntrinsicModifierName()
    return "modifier_item_enchanted_mango"
end

function item_treasure_mango:OnSpellStart()
    local target = self:GetCursorTarget() or self:GetCaster()
    target:GiveMana(self:GetSpecialValueFor("replenish_amount"))
    target:EmitSound("DOTA_Item.Mango.Activate")
    local particle = ParticleManager:CreateParticle("particles/items3_fx/mango_active.vpcf",
        PATTACH_ABSORIGIN_FOLLOW, target)
    ParticleManager:ReleaseParticleIndex(particle)
    NourishAndSpendCharge(self, target)
end

function TreasureCheeseOnSpell(keys)
    local caster = keys.caster
    local ability = keys.ability
    caster:Heal(ability:GetSpecialValueFor("health_restore"), ability)
    caster:GiveMana(ability:GetSpecialValueFor("mana_restore"))
    NourishAndSpendCharge(ability, caster)
end
