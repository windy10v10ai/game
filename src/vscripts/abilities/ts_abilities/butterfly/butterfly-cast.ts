import { GetAbilityBehaviorBits, HasAbilityBehavior } from '../../../ai/action/cast-condition';
import { getFullCastRange } from '../shared/auto-cast-ability';
import {
  AbilityDescriptor,
  ATTACK_BURST_MODIFIERS,
  ButterflyTier,
  CastKind,
  CastPointStore,
  ChainGuard,
  executeFreeCast,
  isCastableByButterfly,
  isOffensiveItemForButterfly,
  isValidEnemyTarget,
  ItemDescriptor,
  orderEnemyCandidates,
  PendingRestoreStore,
  planTarget,
  remainingCooldown,
  TargetPlan,
} from './butterfly-logic';

/** 蝴蝶效应共用施放：挑技能与物品、选目标、免费施放并还原，以及所有蝴蝶共用的防连锁标记。 */

export const butterflyChainGuard = new ChainGuard();
const pendingRestores = new PendingRestoreStore();
const castPoints = new CastPointStore();

// 施法距离为 0 的点目标技能找敌人与朝前方施放的距离，也是紫啸判断身边有没有敌人的范围
const FALLBACK_SEARCH_RADIUS = 1200;
const FALLBACK_FORWARD_DISTANCE = 600;

// 免费施放结束后防连锁标记与冷却还原多等一小会儿，让同一帧里排队的回调也被拦住
const LINGER_SECONDS = 0.1;

export interface ButterflyTrigger {
  /** 日志里的触发来源。 */
  label: string;
  /** 敌方技能优先瞄准的单位（攻击者、被攻击者、施法目标）。 */
  unit?: CDOTA_BaseNPC;
  /** 找不到敌人时点目标技能的落点。 */
  point?: Vector;
}

export interface FreeCastResult {
  ability: CDOTABaseAbility;
  targetName: string;
  /** 施放时英雄身上叠了几层蝴蝶施放，防连锁生效时恒为 1。 */
  chainDepth: number;
}

function getCastKind(behavior: number): CastKind | undefined {
  if (HasAbilityBehavior(behavior, AbilityBehavior.UNIT_TARGET)) return 'unit';
  if (
    HasAbilityBehavior(behavior, AbilityBehavior.POINT) ||
    HasAbilityBehavior(behavior, AbilityBehavior.AOE)
  ) {
    return 'point';
  }
  if (HasAbilityBehavior(behavior, AbilityBehavior.NO_TARGET)) return 'no_target';
  return undefined;
}

function describe(ability: CDOTABaseAbility, self: CDOTABaseAbility): AbilityDescriptor {
  const behavior = GetAbilityBehaviorBits(ability);
  return {
    name: ability.GetAbilityName(),
    level: ability.GetLevel(),
    isSelf: ability === self,
    isItem: ability.IsItem(),
    isHidden: ability.IsHidden(),
    isActivated: ability.IsActivated(),
    isPassive: ability.IsPassive(),
    isToggle: ability.IsToggle(),
    isChannelled: HasAbilityBehavior(behavior, AbilityBehavior.CHANNELLED),
    castKind: getCastKind(behavior),
  };
}

export function collectCastableAbilities(
  hero: CDOTA_BaseNPC,
  butterfly: CDOTABaseAbility,
): Record<ButterflyTier, CDOTABaseAbility[]> {
  const result: Record<ButterflyTier, CDOTABaseAbility[]> = { ultimate: [], basic: [] };
  for (let i = 0; i < hero.GetAbilityCount(); i++) {
    const ability = hero.GetAbilityByIndex(i);
    if (ability === undefined || !isCastableByButterfly(describe(ability, butterfly))) continue;
    const tier = ability.GetAbilityType() === AbilityTypes.ULTIMATE ? 'ultimate' : 'basic';
    result[tier].push(ability);
  }
  return result;
}

function describeItem(item: CDOTA_Item): ItemDescriptor {
  const behavior = GetAbilityBehaviorBits(item);
  return {
    name: item.GetAbilityName(),
    isPassive: item.IsPassive(),
    isToggle: item.IsToggle(),
    isChannelled: HasAbilityBehavior(behavior, AbilityBehavior.CHANNELLED),
    castKind: getCastKind(behavior),
    targetsEnemy: (item.GetAbilityTargetTeam() & UnitTargetTeam.ENEMY) !== 0,
    targetsHero: (item.GetAbilityTargetType() & UnitTargetType.HERO) !== 0,
    requiresCharges: item.RequiresCharges(),
  };
}

/** 六格物品栏与中立物品栏里能对敌方英雄使用的主动物品，背包里的不算。 */
export function collectOffensiveItems(hero: CDOTA_BaseNPC): CDOTA_Item[] {
  const slots: number[] = [];
  for (let slot = InventorySlot.SLOT_1; slot <= InventorySlot.SLOT_6; slot++) slots.push(slot);
  slots.push(InventorySlot.NEUTRAL_ACTIVE_SLOT);

  const result: CDOTA_Item[] = [];
  for (const slot of slots) {
    const item = hero.GetItemInSlot(slot);
    if (item !== undefined && isOffensiveItemForButterfly(describeItem(item))) result.push(item);
  }
  return result;
}

/** 英雄正在用技能连续普攻（无敌斩、无影拳、旋风），这些攻击不触发靠普攻触发的蝴蝶。 */
export function isInAttackBurst(hero: CDOTA_BaseNPC): boolean {
  return ATTACK_BURST_MODIFIERS.some((name) => hero.HasModifier(name));
}

/** 身边最近的、能被技能选中的敌方单位。 */
export function findNearestEnemy(hero: CDOTA_BaseNPC): CDOTA_BaseNPC | undefined {
  const enemies = FindUnitsInRadius(
    hero.GetTeamNumber(),
    hero.GetAbsOrigin(),
    undefined,
    FALLBACK_SEARCH_RADIUS,
    UnitTargetTeam.ENEMY,
    UnitTargetType.HERO + UnitTargetType.BASIC,
    UnitTargetFlags.FOW_VISIBLE + UnitTargetFlags.NO_INVIS + UnitTargetFlags.MAGIC_IMMUNE_ENEMIES,
    FindOrder.CLOSEST,
    false,
  );
  return enemies.find((unit) => unit.IsAlive() && !unit.IsInvulnerable());
}

function piercesImmunity(ability: CDOTABaseAbility): boolean {
  return (ability.GetAbilityTargetFlags() & UnitTargetFlags.MAGIC_IMMUNE_ENEMIES) !== 0;
}

// 单位目标技能的目标类型不含小兵时，引擎只接受英雄，选了小兵会被拒绝
function allowsCreeps(ability: CDOTABaseAbility): boolean {
  return (ability.GetAbilityTargetType() & (UnitTargetType.BASIC + UnitTargetType.CREEP)) !== 0;
}

function searchRange(hero: CDOTA_BaseNPC, ability: CDOTABaseAbility): number {
  const range = getFullCastRange(hero, ability);
  return range > 0 ? range : FALLBACK_SEARCH_RADIUS;
}

function resolveTarget(
  hero: CDOTA_BaseNPC,
  ability: CDOTABaseAbility,
  trigger: ButterflyTrigger,
): TargetPlan<CDOTA_BaseNPC> | undefined {
  const behavior = GetAbilityBehaviorBits(ability);
  const castKind = getCastKind(behavior);
  if (castKind === undefined) return undefined;
  const team = ability.GetAbilityTargetTeam();
  const rules = {
    castKind,
    targetsEnemy: (team & UnitTargetTeam.ENEMY) !== 0,
    targetsFriendly: (team & UnitTargetTeam.FRIENDLY) !== 0,
    // 单位目标技能带 AOE 只表示有作用范围，不能对地面放。没有目标也放出去时，
    // 碎裂冲击会让游戏崩溃，风暴之拳的锤子会飞往地图中央
    allowsPoint: HasAbilityBehavior(behavior, AbilityBehavior.POINT),
  };
  if (castKind === 'no_target' || (rules.targetsFriendly && !rules.targetsEnemy)) {
    return planTarget(rules, hero, []);
  }

  const pierces = piercesImmunity(ability);
  const heroTeam = hero.GetTeamNumber();
  const heroOnly = castKind === 'unit' && (ability.IsItem() || !allowsCreeps(ability));
  const isHero = (unit: CDOTA_BaseNPC) => unit.IsHero();
  const isValid = (unit: CDOTA_BaseNPC) =>
    !unit.IsNull() &&
    (!heroOnly || isHero(unit)) &&
    isValidEnemyTarget(
      {
        isAlive: unit.IsAlive(),
        isEnemy: unit.GetTeamNumber() !== heroTeam,
        isInvulnerable: unit.IsInvulnerable(),
        isDebuffImmune: unit.IsDebuffImmune(),
      },
      pierces,
    );
  const extraFlags = pierces ? UnitTargetFlags.MAGIC_IMMUNE_ENEMIES : UnitTargetFlags.NONE;
  const nearby = FindUnitsInRadius(
    heroTeam,
    hero.GetAbsOrigin(),
    undefined,
    searchRange(hero, ability),
    UnitTargetTeam.ENEMY,
    UnitTargetType.HERO + UnitTargetType.BASIC,
    UnitTargetFlags.FOW_VISIBLE + UnitTargetFlags.NO_INVIS + extraFlags,
    FindOrder.CLOSEST,
    false,
  );
  return planTarget(rules, hero, orderEnemyCandidates(trigger.unit, nearby, isValid, isHero));
}

function fallbackPoint(
  hero: CDOTA_BaseNPC,
  ability: CDOTABaseAbility,
  trigger: ButterflyTrigger,
): Vector {
  if (trigger.point !== undefined) return trigger.point;
  const range = getFullCastRange(hero, ability);
  const distance = range > 0 ? range : FALLBACK_FORWARD_DISTANCE;
  return hero.GetAbsOrigin().__add(hero.GetForwardVector().__mul(distance));
}

function castWithPlan(
  hero: CDOTA_BaseNPC,
  ability: CDOTABaseAbility,
  plan: TargetPlan<CDOTA_BaseNPC>,
  trigger: ButterflyTrigger,
): void {
  if (plan.type === 'unit') {
    hero.SetCursorCastTarget(plan.unit);
  } else if (plan.type === 'point') {
    hero.SetCursorPosition(plan.unit.GetAbsOrigin());
  } else if (plan.type === 'fallback_point') {
    hero.SetCursorPosition(fallbackPoint(hero, ability, trigger));
  }
  hero.CastAbilityImmediately(ability, hero.GetPlayerOwnerID());
  if (plan.type === 'unit') hero.SetCursorCastTarget(undefined);
}

function restoreCooldownAndCharges(
  ability: CDOTABaseAbility,
  abilityId: number,
  token: number,
): void {
  const snapshot = pendingRestores.finish(abilityId, token);
  if (snapshot === undefined || ability.IsNull()) return;
  setButterflyMarker(ability, undefined);
  const remaining = remainingCooldown(snapshot.cooldownExpiry, GameRules.GetGameTime());
  ability.EndCooldown();
  if (remaining > 0) ability.StartCooldown(remaining);
  if (snapshot.charges !== undefined) ability.SetCurrentAbilityCharges(snapshot.charges);
}

// 多重施法（ogre_magi_multicast_lua.lua）读技能上的这个字段，免费施放期间不能被它复制
function setButterflyMarker(ability: CDOTABaseAbility, value: true | undefined): void {
  (ability as unknown as { butterfly_triggered?: true }).butterfly_triggered = value;
}

function targetName(plan: TargetPlan<CDOTA_BaseNPC>): string {
  if (plan.type === 'unit' || plan.type === 'point') return plan.unit.GetUnitName();
  return plan.type === 'fallback_point' ? 'ground' : 'none';
}

/** 技能或物品此刻冷却好了、魔法够用，有充能的至少还剩一层。 */
export function isReadyToCast(ability: CDOTABaseAbility): boolean {
  if (!ability.IsCooldownReady() || !ability.IsOwnersManaEnough()) return false;
  const hasCharges = ability.GetMaxAbilityCharges(ability.GetLevel()) > 0;
  return !hasCharges || ability.GetCurrentAbilityCharges() > 0;
}

export interface FreeCastOptions {
  /** 施放后保留引擎结算的魔法、冷却与充能消耗，不还原。 */
  payCosts?: boolean;
}

/**
 * 免费施放：英雄无法施法时不放，不耗魔法，前摇归零；找不到目标就不放，什么都不改。
 * 默认连冷却与充能也不耗，payCosts 时魔法、冷却、充能都照常扣。
 */
export function freeCast(
  hero: CDOTA_BaseNPC,
  ability: CDOTABaseAbility,
  trigger: ButterflyTrigger,
  options: FreeCastOptions = {},
): FreeCastResult | undefined {
  const payCosts = options.payCosts === true;
  // 被控时什么都放不了，沉默只禁技能，禁用物品（缴械类 mute）只禁物品，引擎手动施法同理
  if (hero.IsStunned() || hero.IsHexed()) return undefined;
  if (ability.IsItem() ? hero.IsMuted() : hero.IsSilenced()) return undefined;
  const abilityId = ability.GetEntityIndex();
  const heroId = hero.GetEntityIndex();
  const now = GameRules.GetGameTime();
  const linger = LINGER_SECONDS;
  let mana = 0;
  let restoreToken = 0;
  let chainDepth = 0;

  const plan = executeFreeCast<TargetPlan<CDOTA_BaseNPC>>({
    plan: () => resolveTarget(hero, ability, trigger),
    override: () => {
      mana = hero.GetMana();
      const hasCharges = ability.GetMaxAbilityCharges(ability.GetLevel()) > 0;
      if (!payCosts) {
        restoreToken = pendingRestores.begin(abilityId, {
          cooldownExpiry: now + ability.GetCooldownTimeRemaining(),
          charges: hasCharges ? ability.GetCurrentAbilityCharges() : undefined,
        }).token;
      }
      setButterflyMarker(ability, true);
      castPoints.capture(abilityId, ability.GetCastPoint());
      ability.SetOverrideCastPoint(0);
      if (!payCosts) ability.EndCooldown();
      if (payCosts) return;
      const manaCost = ability.GetManaCost(-1);
      if (mana < manaCost) hero.GiveMana(manaCost - mana);
    },
    cast: (target) => {
      butterflyChainGuard.run(heroId, now, linger, () => {
        chainDepth = butterflyChainGuard.depth(heroId);
        castWithPlan(hero, ability, target, trigger);
      });
    },
    restoreNow: () => {
      ability.SetOverrideCastPoint(castPoints.release(abilityId));
      if (!payCosts) hero.SetMana(mana);
    },
    scheduleRestore: () => {
      if (payCosts) {
        Timers.CreateTimer(linger, () => {
          if (!ability.IsNull()) setButterflyMarker(ability, undefined);
        });
        return;
      }
      const token = restoreToken;
      Timers.CreateTimer(linger, () => restoreCooldownAndCharges(ability, abilityId, token));
    },
  });
  if (plan === undefined) return undefined;
  return { ability, targetName: targetName(plan), chainDepth };
}
