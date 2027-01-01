--[[ 苍蓝幻想：燃魔与属性交给原版散魂剑，减益是 npc_items_modifier.txt 里的 DataDriven modifier，脚本只留一次性动作。 ]]

local DISPERSER_MODIFIER = "modifier_item_disperser"
local DEBUFF_MODIFIER = "modifier_item_blue_fantasy_debuff"
-- 减益读的数值住在 item_apply_modifiers 的 AbilityValues，键带物品名前缀
local DEBUFF_VALUE_PREFIX = "item_blue_fantasy_"
-- KV 的治疗降低属性不生效，借原版炼魂瓶的减益提供，它的数值同样读 item_apply_modifiers
local HEAL_REDUCTION_MODIFIER = "modifier_item_spirit_vessel_damage"

function BlueFantasyOnCreated(keys)
    if not IsServer() then return end

    local caster = keys.caster
    local ability = keys.ability
    if not caster or not ability or ability.disperserModifier then return end

    -- 永久型原版 modifier 只能脚本挂，存句柄供 OnDestroy 精确摘除
    ability.disperserModifier = caster:AddNewModifier(caster, ability, DISPERSER_MODIFIER, {})
end

function BlueFantasyOnDestroy(keys)
    if not IsServer() then return end

    local ability = keys.ability
    if not ability then return end

    local modifier = ability.disperserModifier
    if modifier and not modifier:IsNull() then
        modifier:Destroy()
    end
    ability.disperserModifier = nil
end

function BlueFantasyOnSpellStart(keys)
    keys.caster:EmitSound("DOTA_Item.Nullifier.Cast")
end

-- 命中时由 KV 的 OnProjectileHitUnit 调用
function BlueFantasyOnProjectileHit(keys)
    local caster = keys.caster
    local target = keys.target
    local ability = keys.ability
    if not target or target:IsNull() then return end

    if target:TriggerSpellAbsorb(ability) or target:IsMagicImmune() then
        return
    end

    target:EmitSound("DOTA_Item.Nullifier.Target")
    target:Purge(true, false, false, false, false)
    local duration = ability:GetSpecialValueFor("mute_duration") * (1 - target:GetStatusResistance())
    ApplyItemDataDrivenModifier(nil, caster, target, DEBUFF_MODIFIER, { duration = duration })
end

-- 减益刚挂上时：音效与第二层头顶特效，特效挂在 modifier 上随它消失
-- 止战之殇有同效果的另一份减益，用 KV 的 ModifierName 传名字进来
function BlueFantasyDebuffOnCreated(keys)
    if not IsServer() then return end

    local target = keys.target
    if not target or target:IsNull() then return end

    target:EmitSound("DOTA_Item.Nullifier.Slow")
    local fx = ParticleManager:CreateParticle("particles/items4_fx/nullifier_mute_debuff.vpcf",
        PATTACH_ROOTBONE_FOLLOW, target)
    local modifier = target:FindModifierByName(keys.ModifierName or DEBUFF_MODIFIER)
    if modifier then
        modifier:AddParticle(fx, false, false, -1, false, false)
        target:AddNewModifier(keys.caster, keys.ability, HEAL_REDUCTION_MODIFIER, { duration = modifier:GetDuration() })
    else
        ParticleManager:DestroyParticle(fx, false)
        ParticleManager:ReleaseParticleIndex(fx)
    end
end

-- 减益每秒一次：驱散增益并造成最大生命百分比的纯粹伤害
function BlueFantasyDebuffOnThink(keys)
    if not IsServer() then return end

    local target = keys.target
    local attacker = keys.caster
    local ability = keys.ability
    if not target or target:IsNull() or not target:IsAlive() then return end

    target:Purge(true, false, false, false, false)
    -- 炼魂瓶减益可被驱散，本减益还在就按剩余时间补挂
    local modifier = target:FindModifierByName(keys.ModifierName or DEBUFF_MODIFIER)
    if modifier and not target:HasModifier(HEAL_REDUCTION_MODIFIER) then
        target:AddNewModifier(attacker, ability, HEAL_REDUCTION_MODIFIER, { duration = modifier:GetRemainingTime() })
    end
    local pct = ability:GetSpecialValueFor(DEBUFF_VALUE_PREFIX .. "max_hp_dmg_pct") * 0.01
    ApplyDamage({
        attacker = (attacker and not attacker:IsNull()) and attacker or target,
        victim = target,
        damage = target:GetMaxHealth() * pct,
        damage_type = DAMAGE_TYPE_PURE,
        damage_flags = DOTA_DAMAGE_FLAG_NO_SPELL_AMPLIFICATION,
        ability = ability,
    })
end
