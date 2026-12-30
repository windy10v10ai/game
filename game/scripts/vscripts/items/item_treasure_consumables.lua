-- 加成要活过消耗品本身，所以两个 modifier 都由公用物品挂载
local function AddTreasureNourish(target, itemName)
    if not target:IsRealHero() or target:IsIllusion() then return end

    local displayName = "modifier_" .. itemName .. "_nourish"
    ApplyItemDataDrivenModifier(nil, target, target, displayName .. "_stats", {})

    local display = target:FindModifierByName(displayName)
    if not display then
        ApplyItemDataDrivenModifier(nil, target, target, displayName, {})
        display = target:FindModifierByName(displayName)
    end
    if display then display:IncrementStackCount() end
end

-- 扣完最后一次物品即被删除，加成必须先挂
local function NourishAndSpendCharge(ability, target)
    AddTreasureNourish(target, ability:GetAbilityName())
    ability:SpendCharge(1)
end

function TreasureConsumableSpendCharge(keys)
    NourishAndSpendCharge(keys.ability, keys.ability:GetCursorTarget() or keys.caster)
end

function TreasureMangoOnSpell(keys)
    local ability = keys.ability
    local target = ability:GetCursorTarget() or keys.caster
    target:GiveMana(ability:GetSpecialValueFor("replenish_amount"))
    target:EmitSound("DOTA_Item.Mango.Activate")
    local particle = ParticleManager:CreateParticle("particles/items3_fx/mango_active.vpcf",
        PATTACH_ABSORIGIN_FOLLOW, target)
    ParticleManager:ReleaseParticleIndex(particle)
    NourishAndSpendCharge(ability, target)
end

function TreasureCheeseOnSpell(keys)
    local caster = keys.caster
    local ability = keys.ability
    caster:Heal(ability:GetSpecialValueFor("health_restore"), ability)
    caster:GiveMana(ability:GetSpecialValueFor("mana_restore"))
    NourishAndSpendCharge(ability, caster)
end
