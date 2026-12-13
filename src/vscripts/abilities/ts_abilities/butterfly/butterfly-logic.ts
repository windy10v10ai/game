import { isButterflyExcludedName } from './butterfly-blacklist';

/** 蝴蝶效应不依赖引擎的判定：掷骰档位、橙影倍率、内置冷却、防连锁、选技能与物品、选目标与施放前后的快照还原。 */

export type ButterflyTier = 'ultimate' | 'basic';

/** 终极与普通各掷一次，都中时优先终极；中了的档位没有可放技能时退到另一档。 */
export function pickTier(
  rolledUltimate: boolean,
  rolledBasic: boolean,
  ultimateCount: number,
  basicCount: number,
): ButterflyTier | undefined {
  if (rolledUltimate && ultimateCount > 0) return 'ultimate';
  if (rolledBasic && basicCount > 0) return 'basic';
  return undefined;
}

export function scaleChance(chance: number, multiplier: number): number {
  return Math.min(chance * multiplier, 100);
}

// 闪烁、冲刺一次位移按两倍基准距离封顶，否则瞬移类英雄几乎每次位移都必定触发
export const MOVE_MULTIPLIER_CAP = 2;
const MIN_MOVE_DISTANCE = 10;

export function moveMultiplier(distance: number, baseDistance: number): number {
  if (distance < MIN_MOVE_DISTANCE || baseDistance <= 0) return 0;
  return Math.min(distance / baseDistance, MOVE_MULTIPLIER_CAP);
}

export interface PlanePosition {
  x: number;
  y: number;
}

/** 记录两次检查之间跑过的距离。不能触发的期间只更新位置，复活、解除被动禁用后的第一次检查只当基准。 */
export class MoveTracker {
  private last: PlanePosition | undefined;
  private wasEligible = false;

  step(position: PlanePosition, eligible: boolean): number {
    const last = this.last;
    const counted = eligible && this.wasEligible && last !== undefined;
    this.last = { x: position.x, y: position.y };
    this.wasEligible = eligible;
    if (!counted) return 0;
    const dx = position.x - last.x;
    const dy = position.y - last.y;
    return Math.sqrt(dx * dx + dy * dy);
  }
}

export class InternalCooldown {
  private readyAt = 0;

  isReady(now: number): boolean {
    return now >= this.readyAt;
  }

  start(now: number, seconds: number): void {
    if (seconds <= 0) return;
    this.readyAt = now + seconds;
  }
}

/** 蝴蝶免费施放期间及其效果持续期间给英雄打标记，所有蝴蝶入口见到标记就不触发，断掉连锁。 */
export class ChainGuard {
  private readonly depths = new Map<number, number>();
  private readonly guardedUntil = new Map<number, number>();

  isGuarded(unitId: number, now: number): boolean {
    if (this.depth(unitId) > 0) return true;
    const until = this.guardedUntil.get(unitId);
    return until !== undefined && now < until;
  }

  depth(unitId: number): number {
    return this.depths.get(unitId) ?? 0;
  }

  run<T>(unitId: number, now: number, lingerSeconds: number, action: () => T): T {
    this.depths.set(unitId, this.depth(unitId) + 1);
    const until = Math.max(this.guardedUntil.get(unitId) ?? 0, now + lingerSeconds);
    this.guardedUntil.set(unitId, until);
    try {
      return action();
    } finally {
      const depth = this.depth(unitId) - 1;
      if (depth > 0) {
        this.depths.set(unitId, depth);
      } else {
        this.depths.delete(unitId);
      }
    }
  }
}

// 放出后还会持续一段时间自动攻击或生效的技能：期间英雄仍受防连锁保护，这些攻击不再触发蝴蝶，冷却等效果结束再还原
const LINGERING_ABILITY_SECONDS: Record<string, number> = {
  juggernaut_omni_slash: 4,
  ember_spirit_sleight_of_fist: 3,
  windrunner_whirlwind_custom: 11,
};
const DEFAULT_LINGER_SECONDS = 0.1;

/** 免费施放后防连锁标记与冷却还原要等的秒数。 */
export function lingerSeconds(abilityName: string): number {
  return LINGERING_ABILITY_SECONDS[abilityName] ?? DEFAULT_LINGER_SECONDS;
}

/** 绿莲掷中后按技能开一段反弹窗口，只反弹那次施法的技能在窗口内打来的伤害。 */
export class ReflectWindows<T> {
  private readonly windows = new Map<number, { source: T; until: number; reflected: boolean }>();
  private lastRoll: { abilityId: number; time: number } | undefined;

  /** 同一技能在同一时刻重复通知时只算一次施法，只掷一次。 */
  beginRoll(abilityId: number, now: number): boolean {
    const last = this.lastRoll;
    if (last !== undefined && last.abilityId === abilityId && last.time === now) return false;
    this.lastRoll = { abilityId, time: now };
    return true;
  }

  open(abilityId: number, source: T, now: number, seconds: number): void {
    this.windows.set(abilityId, { source, until: now + seconds, reflected: false });
  }

  /** 每个窗口只在第一次真正反弹时返回 true，用来只掷一次免费施放。 */
  markReflected(abilityId: number): boolean {
    const window = this.windows.get(abilityId);
    if (window === undefined || window.reflected) return false;
    window.reflected = true;
    return true;
  }

  /** 伤害来自窗口内的技能时返回该向谁反弹，过期的窗口顺手清掉。 */
  sourceFor(abilityId: number, now: number): T | undefined {
    const window = this.windows.get(abilityId);
    if (window === undefined) return undefined;
    if (now > window.until) {
      this.windows.delete(abilityId);
      return undefined;
    }
    return window.source;
  }
}

export interface CooldownSnapshot {
  /** 施放前冷却的到期时刻（游戏时间），没在冷却时等于施放时刻。 */
  cooldownExpiry: number;
  /** 有充能的技能记录施放前的层数。 */
  charges?: number;
}

export function remainingCooldown(cooldownExpiry: number, now: number): number {
  return Math.max(cooldownExpiry - now, 0);
}

interface PendingRestore {
  snapshot: CooldownSnapshot;
  token: number;
}

/**
 * 冷却与充能延后到施放结算完再还原。还原前同一技能又被免费施放时，保留第一次的快照，
 * 否则第二次会把第一次免费放出的冷却当成原有冷却记下来。
 */
export class PendingRestoreStore {
  private readonly pending = new Map<number, PendingRestore>();
  private nextToken = 1;

  begin(abilityId: number, live: CooldownSnapshot): { snapshot: CooldownSnapshot; token: number } {
    const existing = this.pending.get(abilityId);
    const snapshot = existing?.snapshot ?? live;
    const token = this.nextToken++;
    this.pending.set(abilityId, { snapshot, token });
    return { snapshot, token };
  }

  /** 只有最后一次免费施放的还原生效，返回要还原到的快照。 */
  finish(abilityId: number, token: number): CooldownSnapshot | undefined {
    const entry = this.pending.get(abilityId);
    if (entry === undefined || entry.token !== token) return undefined;
    this.pending.delete(abilityId);
    return entry.snapshot;
  }
}

/** 施法前摇的真实原值：嵌套施放时技能已被改成 0，取外层记下的值，不把 0 当原值。 */
export class CastPointStore {
  private readonly originals = new Map<number, number>();
  private readonly depths = new Map<number, number>();

  capture(abilityId: number, current: number): number {
    const depth = this.depths.get(abilityId) ?? 0;
    if (depth === 0) this.originals.set(abilityId, current);
    this.depths.set(abilityId, depth + 1);
    return this.originals.get(abilityId) ?? current;
  }

  release(abilityId: number): number {
    const original = this.originals.get(abilityId) ?? 0;
    const depth = (this.depths.get(abilityId) ?? 1) - 1;
    if (depth > 0) {
      this.depths.set(abilityId, depth);
    } else {
      this.depths.delete(abilityId);
      this.originals.delete(abilityId);
    }
    return original;
  }
}

export type CastKind = 'no_target' | 'unit' | 'point';

export interface AbilityDescriptor {
  name: string;
  level: number;
  isSelf: boolean;
  isItem: boolean;
  isHidden: boolean;
  isPassive: boolean;
  /** 被引擎或地图停用的技能放不出来。 */
  isActivated: boolean;
  isToggle: boolean;
  isChannelled: boolean;
  castKind: CastKind | undefined;
}

export function isCastableByButterfly(ability: AbilityDescriptor): boolean {
  if (ability.isSelf || ability.isItem || ability.level <= 0) return false;
  if (
    !ability.isActivated ||
    ability.isHidden ||
    ability.isPassive ||
    ability.isToggle ||
    ability.isChannelled
  ) {
    return false;
  }
  if (ability.castKind === undefined) return false;
  return !isButterflyExcludedName(ability.name, ability.isItem);
}

export interface ItemDescriptor {
  name: string;
  isPassive: boolean;
  isToggle: boolean;
  isChannelled: boolean;
  castKind: CastKind | undefined;
  targetsEnemy: boolean;
  targetsHero: boolean;
  requiresCharges: boolean;
}

/**
 * 紫啸只代用能指向敌方英雄的单体物品。只能指向小兵的物品会替玩家刷钱、抢单位，
 * 耗物品充能的免费施放还原不了充能，都不用。
 */
export function isOffensiveItemForButterfly(item: ItemDescriptor): boolean {
  if (item.isPassive || item.isToggle || item.isChannelled || item.requiresCharges) return false;
  if (item.castKind !== 'unit' || !item.targetsEnemy || !item.targetsHero) return false;
  return !isButterflyExcludedName(item.name, true);
}

/** 紫啸轮流施放：从上次放出的那个之后接着排，上次的已不在候选里时从头开始。 */
export function rotateAfter<T, K>(candidates: T[], keyOf: (candidate: T) => K, lastKey?: K): T[] {
  const lastIndex = lastKey === undefined ? -1 : candidates.findIndex((c) => keyOf(c) === lastKey);
  const start = lastIndex + 1;
  return [...candidates.slice(start), ...candidates.slice(0, start)];
}

export interface TargetCandidateState {
  isAlive: boolean;
  isEnemy: boolean;
  isInvulnerable: boolean;
  isDebuffImmune: boolean;
}

export function isValidEnemyTarget(unit: TargetCandidateState, piercesImmunity: boolean): boolean {
  if (!unit.isAlive || !unit.isEnemy || unit.isInvulnerable) return false;
  return piercesImmunity || !unit.isDebuffImmune;
}

/** 触发来源排最前，其后是按距离排好的附近敌人（英雄先于其他单位），只留有效目标。 */
export function orderEnemyCandidates<T>(
  source: T | undefined,
  nearby: T[],
  isValid: (unit: T) => boolean,
  isHero: (unit: T) => boolean = () => false,
): T[] {
  const ordered: T[] = [];
  if (source !== undefined && isValid(source)) ordered.push(source);
  const others: T[] = [];
  for (const unit of nearby) {
    if (unit === source || !isValid(unit)) continue;
    if (isHero(unit)) ordered.push(unit);
    else others.push(unit);
  }
  for (const unit of others) ordered.push(unit);
  return ordered;
}

export interface TargetRules {
  castKind: CastKind;
  targetsEnemy: boolean;
  targetsFriendly: boolean;
  /** 单位目标技能也能对地面施放时，找不到敌人还能朝地面放。 */
  allowsPoint: boolean;
}

export type TargetPlan<T> =
  | { type: 'no_target' }
  | { type: 'unit'; unit: T }
  | { type: 'point'; unit: T }
  | { type: 'fallback_point' };

/**
 * 能对敌就对敌（可敌可友的技能也对敌人放），只能对友方的对自己放。
 * 没设目标阵营的点目标技能也瞄敌人：对自己脚下施放时方向为零，技能放不出效果。
 */
export function planTarget<T>(
  rules: TargetRules,
  self: T,
  enemyCandidates: T[],
): TargetPlan<T> | undefined {
  if (rules.castKind === 'no_target') return { type: 'no_target' };

  const aimsEnemy =
    rules.targetsEnemy ||
    (!rules.targetsFriendly && (rules.castKind === 'point' || rules.allowsPoint));
  if (aimsEnemy) {
    const enemy = enemyCandidates[0];
    if (enemy !== undefined) {
      return rules.castKind === 'unit'
        ? { type: 'unit', unit: enemy }
        : { type: 'point', unit: enemy };
    }
    return rules.castKind === 'point' || rules.allowsPoint ? { type: 'fallback_point' } : undefined;
  }

  if (rules.targetsFriendly) {
    return rules.castKind === 'unit' ? { type: 'unit', unit: self } : { type: 'point', unit: self };
  }
  return undefined;
}

export interface FreeCastSteps<P> {
  plan(): P | undefined;
  /** 前摇归零、结束冷却、补足魔法。 */
  override(): void;
  cast(plan: P): void;
  /** 前摇与魔法立即还原。 */
  restoreNow(): void;
  /** 冷却与充能等施放结算完再还原。 */
  scheduleRestore(): void;
}

/** 先定好目标再改技能状态，找不到目标的出口什么都没改；一旦改过，无论施放是否出错都还原。 */
export function executeFreeCast<P>(steps: FreeCastSteps<P>): P | undefined {
  const plan = steps.plan();
  if (plan === undefined) return undefined;
  steps.override();
  try {
    steps.cast(plan);
  } finally {
    steps.restoreNow();
    steps.scheduleRestore();
  }
  return plan;
}
