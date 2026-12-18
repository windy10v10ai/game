/** 吸血与法术吸血：各来源登记百分比，每个单位汇总后只在共享伤害监听上挂一条处理，按 Dota 2 规则回血 */
import type { modifier_medusa_split_shot_awaken } from '../../abilities/ts_abilities/medusa_split_shot_awaken';
import { ModifierEventHub } from '../modifier-event/modifier-event-hub';

// 打非英雄单位时的折算（DOTA_ATTACK_LIFESTEAL_CREEP_FACTOR 与法术吸血的小兵折算）
const ATTACK_CREEP_FACTOR = 0.6;
const SPELL_CREEP_FACTOR = 0.2;
// 高频伤害下每次回血都播特效开销大且看不出区别，同一单位限频播放
const PARTICLE_INTERVAL = 0.3;

type Rates = { attack: number; spell: number };

type UnitLifesteal = {
  unit: CDOTA_BaseNPC;
  sources: Map<CDOTA_Buff, Rates>;
  attack: number;
  spell: number;
  particleAt: number;
};

const byUnit = new Map<EntityIndex, UnitLifesteal>();

function canLifestealFrom(target: CDOTA_BaseNPC): boolean {
  return !target.IsBuilding() && !target.IsOther() && !target.IsWard() && !target.IsCourier();
}

// The engine reports modified lifesteal in OnHealReceived even when the unit is at full health.
type ArrowHealing = { owner: CDOTA_BaseNPC; ability: CDOTABaseAbility; amount: number };
type HealSource = { attacker?: CDOTA_BaseNPC; inflictor?: CDOTABaseAbility };
let activeArrow: ArrowHealing | undefined;

function heal(
  entry: UnitLifesteal,
  amount: number,
  event: ModifierInstanceEvent,
  isSpell: boolean,
) {
  if (amount <= 0) return;
  const owner = entry.unit;
  owner.HealWithParams(amount, event.inflictor ?? {}, true, true, owner, isSpell);
  const now = GameRules.GetGameTime();
  if (now - entry.particleAt < PARTICLE_INTERVAL) return;
  entry.particleAt = now;
  const particle = ParticleManager.CreateParticle(
    isSpell
      ? 'particles/items3_fx/octarine_core_lifesteal.vpcf'
      : 'particles/generic_gameplay/generic_lifesteal.vpcf',
    ParticleAttachment.ABSORIGIN_FOLLOW,
    owner,
  );
  ParticleManager.ReleaseParticleIndex(particle);
}

function onDamage(entry: UnitLifesteal, event: ModifierInstanceEvent): void {
  const owner = entry.unit;
  const target = event.unit;
  if (target.GetTeam() === owner.GetTeam()) return;
  const flags = event.damage_flags;
  if ((flags & (DamageFlag.REFLECTION | DamageFlag.HPLOSS)) !== 0) return;

  // 普攻的物理伤害吃吸血；技能伤害与普攻的魔法伤害吃法术吸血；纯粹伤害都不吃
  if (event.inflictor === undefined && event.damage_type === DamageTypes.PHYSICAL) {
    if (entry.attack <= 0) return;
    // 分裂、月刃等次级攻击不触发
    if ((flags & DamageFlag.SECONDARY_PROJECTILE_ATTACK) !== 0) return;
    // PerformAttack omits the native secondary-projectile flag.
    const arrows = owner.FindModifierByName('modifier_medusa_split_shot_awaken') as
      | modifier_medusa_split_shot_awaken
      | undefined;
    if (arrows?.IsUnenhancedSplit(event.record)) return;
    if (!canLifestealFrom(target)) return;
    const factor = target.IsHero() ? 1 : ATTACK_CREEP_FACTOR;
    heal(entry, (event.damage * entry.attack * factor) / 100, event, false);
    return;
  }

  if (entry.spell <= 0 || event.damage_type === DamageTypes.PURE) return;
  if ((flags & DamageFlag.NO_SPELL_LIFESTEAL) !== 0) return;
  if (target.IsIllusion() || !canLifestealFrom(target)) return;
  const factor = target.IsHero() ? 1 : SPELL_CREEP_FACTOR;
  heal(entry, (event.damage * entry.spell * factor) / 100, event, true);
}

// 每次都按登记表整体重算，并丢掉已失效的来源，漏注销也不会一直多吸
function recompute(entry: UnitLifesteal): void {
  let attack = 0;
  let spell = 0;
  const stale: CDOTA_Buff[] = [];
  for (const [source, rates] of entry.sources) {
    if (source.IsNull()) {
      stale.push(source);
      continue;
    }
    attack += rates.attack;
    spell += rates.spell;
  }
  stale.forEach((source) => entry.sources.delete(source));
  entry.attack = attack;
  entry.spell = spell;
}

function release(unitIndex: EntityIndex, entry: UnitLifesteal): void {
  byUnit.delete(unitIndex);
  if (!entry.unit.IsNull()) {
    ModifierEventHub.UnregisterDamageByAttacker(entry.unit, entry);
  }
}

export class Lifesteal {
  /** Count only self-healing caused by the arrow that is currently dealing damage. */
  static OnMedusaHeal(owner: CDOTA_BaseNPC, event: ModifierHealEvent & HealSource): void {
    const arrow = activeArrow;
    if (!arrow || arrow.owner !== owner || event.unit !== owner || event.attacker !== owner) return;
    const source = event.inflictor;
    if (!source || source.IsNull() || event.gain <= 0) return;

    // Registered sources credit the spell, while item lifesteal credits the item.
    if (
      source === arrow.ability ||
      (source.IsItem?.() &&
        (source.GetSpecialValueFor('spell_lifesteal') > 0 ||
          source.GetSpecialValueFor('bonus_spell_lifesteal') > 0))
    ) {
      arrow.amount += event.gain;
    }
  }

  /** Restore mana from the arrow's spell lifesteal before excess healing is discarded. */
  static ApplyMedusaArrow(damage: ApplyDamageOptions): number {
    const { attacker, victim, ability } = damage;
    if (
      !ability ||
      attacker.IsIllusion() ||
      attacker.GetTeam() === victim.GetTeam() ||
      !canLifestealFrom(victim)
    ) {
      return ApplyDamage(damage);
    }

    const healing = { owner: attacker, ability, amount: 0 };
    // Bound the observation to this damage call so other hits in the same frame stay separate.
    const previous = activeArrow;
    activeArrow = healing;
    const [ok, dealt] = pcall(ApplyDamage, damage);
    activeArrow = previous;
    if (!ok) error(dealt);
    if (dealt > 0 && healing.amount > 0 && !attacker.IsNull() && !ability.IsNull()) {
      attacker.GiveMana((healing.amount * ability.GetSpecialValueFor('mana_restore_pct')) / 100);
    }
    return dealt;
  }

  /** 登记或覆盖某个来源给单位的吸血与法术吸血百分比，来源一般传 modifier 自身 */
  static Set(unit: CDOTA_BaseNPC, source: CDOTA_Buff, attack: number, spell: number): void {
    const unitIndex = unit.entindex();
    let entry = byUnit.get(unitIndex);
    if (entry === undefined) {
      const created: UnitLifesteal = {
        unit,
        sources: new Map(),
        attack: 0,
        spell: 0,
        particleAt: -PARTICLE_INTERVAL,
      };
      ModifierEventHub.RegisterDamageByAttacker(unit, created, (event) => onDamage(created, event));
      byUnit.set(unitIndex, created);
      entry = created;
    }
    entry.sources.set(source, { attack, spell });
    recompute(entry);
  }

  /** 注销某个来源，重复注销无副作用 */
  static Remove(unit: CDOTA_BaseNPC, source: CDOTA_Buff): void {
    const unitIndex = unit.entindex();
    const entry = byUnit.get(unitIndex);
    if (entry === undefined) return;
    entry.sources.delete(source);
    recompute(entry);
    if (entry.sources.size === 0) {
      release(unitIndex, entry);
    }
  }

  /** 单位当前汇总的吸血与法术吸血百分比 */
  static Get(unit: CDOTA_BaseNPC): Rates {
    const entry = byUnit.get(unit.entindex());
    return { attack: entry?.attack ?? 0, spell: entry?.spell ?? 0 };
  }
}
