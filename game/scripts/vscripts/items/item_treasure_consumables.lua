-- The bonus must outlive the consumable, so a shared item applies it
local function AddTreasureNourish(target, itemName)
    if not target:IsRealHero() or target:IsIllusion() then return end
    -- Tempest Doubles expire and clones share one player, so the main hero keeps the bonus
    if target:IsClone() or target:IsTempestDouble() then
        target = PlayerResource:GetSelectedHeroEntity(target:GetPlayerOwnerID())
    end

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
    -- Changing only the stack count does not refresh max health and mana immediately
    target:CalculateStatBonus(true)
end

-- Spending the last charge deletes the item, so grant the bonus first
local function NourishAndSpendCharge(ability, target)
    AddTreasureNourish(target, ability:GetAbilityName())
    ability:SpendCharge(1)
end

function TreasureConsumableSpendCharge(keys)
    NourishAndSpendCharge(keys.ability, keys.ability:GetCursorTarget() or keys.caster)
end

item_treasure_mango = class({})

-- The engine rejects targeted orders on custom items that only declare an optional target.
-- The client keeps the KV behavior so a normal key press shows no targeting cursor
if IsServer() then
    function item_treasure_mango:GetBehavior()
        return GetBehaviorBits(self.BaseClass.GetBehavior(self)) + DOTA_ABILITY_BEHAVIOR_UNIT_TARGET
    end
end

-- Carry regen scales with remaining charges, which the built-in mango modifier already handles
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
