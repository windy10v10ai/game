--[[ 一闪：概率眩晕与属性交给原版深渊之刃，脚本只留主动的瞬移与伤害。 ]]

local ABYSSAL_MODIFIER = "modifier_item_abyssal_blade"

function AbyssalBladeV2OnCreated(keys)
    if not IsServer() then return end

    local caster = keys.caster
    local ability = keys.ability
    if not caster or not ability or ability.abyssalModifier then return end

    -- 永久型原版 modifier 只能脚本挂，存句柄供 OnDestroy 精确摘除
    ability.abyssalModifier = caster:AddNewModifier(caster, ability, ABYSSAL_MODIFIER, {})
end

function AbyssalBladeV2OnDestroy(keys)
    if not IsServer() then return end

    local ability = keys.ability
    if not ability then return end

    local modifier = ability.abyssalModifier
    if modifier and not modifier:IsNull() then
        modifier:Destroy()
    end
    ability.abyssalModifier = nil
end

-- 一闪与止战之殇共用：瞬移到目标面前、眩晕、造成纯粹伤害。beforeDamage 在伤害结算前执行，
-- 目标被伤害打死后就没法再挂减益，所以主目标的其余减益都放在这里。被技能吸收时返回 false
function AbyssalBladeV2BlinkStrike(caster, target, ability, stunDuration, damage, beforeDamage)
    if not IsServer() then return false end

    if target:TriggerSpellAbsorb(ability) then
        return false
    end

    EmitSoundOn("DOTA_Item.AbyssalBlade.Activate", target)

    target:AddNewModifier(caster, ability, "modifier_stunned", { duration = stunDuration })

    local tpos = target:GetAbsOrigin()
    ExecuteOrderFromTable({
        UnitIndex = caster:entindex(),
        OrderType = DOTA_UNIT_ORDER_ATTACK_MOVE,
        Position = tpos,
        Queue = false
    })

    local blink_start_particle = ParticleManager:CreateParticle(
        "particles/econ/events/ti9/blink_dagger_ti9_start_lvl2.vpcf", PATTACH_ABSORIGIN, caster)
    ParticleManager:ReleaseParticleIndex(blink_start_particle)

    FindClearSpaceForUnit(caster, tpos - caster:GetForwardVector() * 56, false)

    local blink_end_particle = ParticleManager:CreateParticle(
        "particles/econ/events/ti9/blink_dagger_ti9_lvl2_end.vpcf", PATTACH_ABSORIGIN, caster)
    ParticleManager:ReleaseParticleIndex(blink_end_particle)

    local hit_particle = ParticleManager:CreateParticle(
        "particles/econ/items/juggernaut/jugg_arcana/juggernaut_arcana_v2_omni_slash_tgt.vpcf",
        PATTACH_ABSORIGIN_FOLLOW, target)
    ParticleManager:SetParticleControl(hit_particle, 0, target:GetAbsOrigin())
    ParticleManager:ReleaseParticleIndex(hit_particle)

    if beforeDamage then
        beforeDamage()
    end

    ApplyDamage({
        victim = target,
        attacker = caster,
        damage = damage,
        damage_type = DAMAGE_TYPE_PURE,
        ability = ability,
    })
    return true
end

function AbyssalBladeV2OnSpellStart(keys)
    if not IsServer() then return end

    local caster = keys.caster
    local target = keys.target
    local ability = keys.ability
    if not caster or not target or not ability then return end

    local duration = ability:GetSpecialValueFor("stun_m") * (1 - target:GetStatusResistance())
    local damage = caster:GetStrength() * ability:GetSpecialValueFor("active_damage_multi") +
        ability:GetSpecialValueFor("active_damage_base")
    AbyssalBladeV2BlinkStrike(caster, target, ability, duration, damage)
end
