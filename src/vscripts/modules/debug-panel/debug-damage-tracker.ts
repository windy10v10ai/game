/** Sliding 5-second damage window per unit for the debug panel stats view. */

export type DebugDamageType = 'physical' | 'magical' | 'pure';

export interface DamageWindowSummary {
  dealtPhysical: number;
  dealtMagical: number;
  dealtPure: number;
  takenTotal: number;
}

interface DealtEntry {
  time: number;
  damage: number;
  damageType: DebugDamageType;
}

interface TakenEntry {
  time: number;
  damage: number;
}

const PRUNE_THRESHOLD = 32;

export class DebugDamageTracker {
  static readonly WINDOW_SECONDS = 5;
  static readonly MIN_DAMAGE = 20;

  private readonly dealtByUnit = new Map<number, DealtEntry[]>();
  private readonly takenByUnit = new Map<number, TakenEntry[]>();

  /** Records a damage instance if it meets the minimum damage threshold. */
  record(
    now: number,
    attackerId: number | undefined,
    victimId: number | undefined,
    damage: number,
    damageType: DebugDamageType,
  ): void {
    if (!Number.isFinite(damage) || damage < DebugDamageTracker.MIN_DAMAGE) {
      return;
    }

    if (attackerId !== undefined) {
      let list = this.dealtByUnit.get(attackerId);
      if (list === undefined) {
        list = [];
        this.dealtByUnit.set(attackerId, list);
      }
      list.push({ time: now, damage, damageType });
      if (list.length >= PRUNE_THRESHOLD) {
        this.pruneList(list, now);
      }
    }

    if (victimId !== undefined) {
      let list = this.takenByUnit.get(victimId);
      if (list === undefined) {
        list = [];
        this.takenByUnit.set(victimId, list);
      }
      list.push({ time: now, damage });
      if (list.length >= PRUNE_THRESHOLD) {
        this.pruneList(list, now);
      }
    }
  }

  /** Sums dealt (split by type) and taken damage within the last 5 seconds for one unit. */
  getSummary(unitId: number, now: number): DamageWindowSummary {
    let dealtPhysical = 0;
    let dealtMagical = 0;
    let dealtPure = 0;
    let takenTotal = 0;

    const dealt = this.dealtByUnit.get(unitId);
    if (dealt !== undefined) {
      this.pruneList(dealt, now);
      if (dealt.length === 0) {
        this.dealtByUnit.delete(unitId);
      } else {
        for (const entry of dealt) {
          if (entry.damageType === 'physical') dealtPhysical += entry.damage;
          else if (entry.damageType === 'magical') dealtMagical += entry.damage;
          else dealtPure += entry.damage;
        }
      }
    }

    const taken = this.takenByUnit.get(unitId);
    if (taken !== undefined) {
      this.pruneList(taken, now);
      if (taken.length === 0) {
        this.takenByUnit.delete(unitId);
      } else {
        for (const entry of taken) {
          takenTotal += entry.damage;
        }
      }
    }

    return {
      dealtPhysical: Math.round(dealtPhysical),
      dealtMagical: Math.round(dealtMagical),
      dealtPure: Math.round(dealtPure),
      takenTotal: Math.round(takenTotal),
    };
  }

  /** Evicts expired entries across all tracked units to bound memory in long debug sessions. */
  pruneAll(now: number): void {
    const emptyDealt: number[] = [];
    for (const [unitId, list] of this.dealtByUnit) {
      this.pruneList(list, now);
      if (list.length === 0) emptyDealt.push(unitId);
    }
    for (const unitId of emptyDealt) {
      this.dealtByUnit.delete(unitId);
    }

    const emptyTaken: number[] = [];
    for (const [unitId, list] of this.takenByUnit) {
      this.pruneList(list, now);
      if (list.length === 0) emptyTaken.push(unitId);
    }
    for (const unitId of emptyTaken) {
      this.takenByUnit.delete(unitId);
    }
  }

  private pruneList<T extends { time: number }>(list: T[], now: number): void {
    const cutoff = now - DebugDamageTracker.WINDOW_SECONDS;
    let keepFrom = 0;
    while (keepFrom < list.length && list[keepFrom].time < cutoff) {
      keepFrom++;
    }
    if (keepFrom > 0) {
      list.splice(0, keepFrom);
    }
  }
}
