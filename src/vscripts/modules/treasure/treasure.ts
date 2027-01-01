import { GA4TreasureTracker, TreasureTier } from '../../api/analytics/ga4/ga4-treasure-tracker';
import { modifier_treasure_chest } from '../../modifiers/global/modifier_treasure_chest';
import { modifier_treasure_courier } from '../../modifiers/global/modifier_treasure_courier';
import { reloadable } from '../../utils/tstl-utils';
import { PlayerHelper } from '../helper/player-helper';
import { ItemLotteryPool } from '../lottery/item/item-lottery-helper';

interface ActiveChest {
  point: Vector;
  lastOriginIndex: number;
  lastFlightSeq: number;
}

@reloadable
export class Treasure {
  static readonly UNIT_NAME = 'npc_treasure_chest';
  static readonly COURIER_UNIT_NAME = 'npc_treasure_courier';

  static readonly RESPAWN_INTERVAL_SINGLE = 180; // 单人局
  static readonly RESPAWN_INTERVAL_MULTI = 180; // 多人局（全队发奖励，避免刷太多）
  static readonly MAX_ACTIVE_CHESTS = 2;
  static readonly Z_SINK = 64;
  static readonly OPEN_PARTICLE = 'particles/items2_fx/hand_of_midas.vpcf';
  static readonly OPEN_SOUND = 'ui.treasure_01';
  static readonly FLIGHT_SOUND = 'Treasure.Flight';
  static readonly FLIGHT_DURATION = 3;
  static readonly FLIGHT_HEIGHT = 250;
  static readonly FLIGHT_RETREAT = 2400;
  static readonly FLIGHT_RETREAT_MAX_RATIO = 0.6;
  static readonly FLIGHT_OFFSET_MAX = 1200;
  static readonly FLIGHT_OFFSET_MIN_RATIO = 0.4;
  // Below this the retreat gets shortened, which would make a repeat flight more precise than the first
  static readonly FLIGHT_ALT_ORIGIN_MIN_DIST =
    Treasure.FLIGHT_RETREAT / Treasure.FLIGHT_RETREAT_MAX_RATIO;

  static readonly FLIGHT_ORIGINS: Vector[] = [Vector(0, 0, 0), Vector(-6900, -6400, 0)];

  // 开局点位：仅天辉高地附近，开局走两步就能看到
  static readonly SPAWN_POINTS_INITIAL: Vector[] = [
    Vector(-7314, -5346, 256), // 高低左近
    Vector(-7548, -3274, 256), // 高地左远
    Vector(-4255, -7043, 256), // 高地右远
  ];

  // 中期点位：天辉野区
  // 这些点位都在空旷位置，很容易找到
  static readonly SPAWN_POINTS_RADIANT_EASY: Vector[] = [
    // 天辉远古野区
    Vector(-5235, -726, 256),
    Vector(-5491, 167, 128),
    Vector(-5301, 1588, 128),
    Vector(-3159, 434, 256),
    Vector(-4449, -1329, 256),

    // 天辉下路主野区
    Vector(-89, -3109, 136),
    Vector(-1829, -2422, 128),
    Vector(-2488, -4818, 128),
    Vector(-2208, -4192, 128),
    Vector(4761, -4554, 128),
    Vector(3073, -5553, 128),
  ];

  // 中期点位：天辉野区
  // 这些点位都在树丛里，视觉上更隐蔽一些
  static readonly SPAWN_POINTS_RADIANT_JUNGLE: Vector[] = [
    // 天辉上路外野区
    Vector(-8590, 1771, 0),
    Vector(-7887, 753, 0),

    Vector(-8345, -2464, 256),
    Vector(-7424, -421, 256),
    Vector(-7157, 1058, 128),
    Vector(-6837, 2328, 128),

    // 天辉远古野区
    Vector(-5285, -207, 256),
    Vector(-2137, -319, 128),
    Vector(-2061, -847, 128),

    // 天辉下路主野区
    Vector(747, -2375, 256),
    Vector(-3597, -4776, 128),
    Vector(1866, -3496, 256),
    Vector(3033, -4200, 256),
    Vector(2573, -5352, 256),

    // 天辉下路外野区
    Vector(-110, -7129, 128),
    Vector(2039, -7366, 8),
    Vector(-360, -8686, 128),
    Vector(-1927, -8665, 128),
    Vector(6368, -8416, 0),
    Vector(-3, -8447, 128),
    Vector(4640, -7205, 128),

    // 夜魇上路外野区
    Vector(-7497, 3299, 128),
  ];

  // 后期点位：天辉野区
  // 这些点位都在阴间位置，很难找到
  static readonly SPAWN_POINTS_RADIANT_HARD: Vector[] = [
    Vector(-5527, -6858, 256), // 高地右近

    // 天辉左侧外野区
    Vector(-8672, -2592, 256),
    Vector(-8416, 96, 256),

    // 天辉下路主野区
    Vector(4332, -3348, 128),
    Vector(-224, -2464, 256),

    // 天辉下路外野区
    Vector(7442, -7772, 256),

    // 夜魇上路外野区
    Vector(-7456, 3552, 128),
    Vector(1041, 8227, 128),

    // 夜魇上路主野区
    Vector(-3470, 5430, 128),

    // 夜魇下路外野区
    Vector(7200, 1312, 128),

    // 夜魇高地
    Vector(7320, 2627, 256),
    Vector(3765, 7214, 262),
  ];

  // Keep the original spawn point reference so openChest can resolve its tier
  private activeChests: Map<EntityIndex, ActiveChest> = new Map();
  private spawnCount = 0;
  private openCount = 0;
  private flightSeq = 0;

  constructor() {
    ListenToGameEvent(
      'game_rules_state_change',
      () => {
        const state = GameRules.State_Get();
        if (state === GameState.PRE_GAME) {
          this.spawnOne();
        } else if (state === GameState.GAME_IN_PROGRESS) {
          const interval = Treasure.getRespawnInterval();
          Timers.CreateTimer(0, () => {
            this.spawnOne();
            return interval;
          });
        }
      },
      undefined,
    );
  }

  // <= 1 而非 === 1，兜底纯 bot 调试局
  private static getRespawnInterval(): number {
    return PlayerHelper.GetHumamPlayerCount() <= 1
      ? Treasure.RESPAWN_INTERVAL_SINGLE
      : Treasure.RESPAWN_INTERVAL_MULTI;
  }

  spawnOne(): void {
    this.cleanupInvalidChests();

    // Repeat the hint flight when chest slots are full so players still receive periodic guidance
    if (this.activeChests.size >= Treasure.MAX_ACTIVE_CHESTS) {
      this.repeatFlightForOldest();
      return;
    }
    this.spawnAt(this.getRandomSpawnPoint());
  }

  debugSpawnAt(point: Vector): void {
    this.spawnAt(point);
  }

  private cleanupInvalidChests(): void {
    for (const entIndex of this.activeChests.keys()) {
      const entity = EntIndexToHScript(entIndex);

      if (
        !entity ||
        entity.IsNull() ||
        !entity.IsBaseNPC() ||
        entity.GetUnitName() !== Treasure.UNIT_NAME ||
        !entity.IsAlive()
      ) {
        this.activeChests.delete(entIndex);
      }
    }
  }

  /** 调试用 */
  debugSpawnInitial(): void {
    // 按照正常逻辑刷新下一个
    this.spawnOne();
  }

  private spawnAt(point: Vector): void {
    const chest = CreateUnitByName(
      Treasure.UNIT_NAME,
      point,
      true,
      undefined,
      undefined,
      DotaTeam.NEUTRALS,
    );
    if (!chest) {
      return;
    }
    chest.SetIdleAcquire(false);
    chest.SetAcquisitionRange(0);
    chest.AddNewModifier(chest, undefined, modifier_treasure_chest.name, {});
    // 绕过 CreateUnitByName 的地面 snap，让模型整体下降避免悬空
    const origin = chest.GetAbsOrigin();
    chest.SetAbsOrigin(Vector(origin.x, origin.y, origin.z - Treasure.Z_SINK));
    const originIndex = Treasure.pickInitialOriginIndex(point);
    this.activeChests.set(chest.GetEntityIndex(), {
      point,
      lastOriginIndex: originIndex,
      lastFlightSeq: ++this.flightSeq,
    });
    this.spawnCount++;
    if (!Treasure.SPAWN_POINTS_INITIAL.includes(point)) {
      this.launchFlight(Treasure.FLIGHT_ORIGINS[originIndex], point);
    }
    print(`[Treasure] #${this.spawnCount} spawned at (${point.x}, ${point.y}, ${point.z})`);
  }

  private repeatFlightForOldest(): void {
    let oldest: ActiveChest | undefined;
    for (const chest of this.activeChests.values()) {
      // The base high ground is always in vision, so its minimap icon is already enough of a hint
      if (Treasure.SPAWN_POINTS_INITIAL.includes(chest.point)) continue;
      if (!oldest || chest.lastFlightSeq < oldest.lastFlightSeq) {
        oldest = chest;
      }
    }
    if (!oldest) return;

    const nextOriginIndex = Treasure.pickRepeatOriginIndex(oldest.point, oldest.lastOriginIndex);
    oldest.lastOriginIndex = nextOriginIndex;
    oldest.lastFlightSeq = ++this.flightSeq;
    this.launchFlight(Treasure.FLIGHT_ORIGINS[nextOriginIndex], oldest.point);
  }

  private launchFlight(start: Vector, target: Vector): void {
    const end = Treasure.computeFlightEndpoint(start, target);
    const courier = CreateUnitByName(
      Treasure.COURIER_UNIT_NAME,
      start,
      false,
      undefined,
      undefined,
      DotaTeam.GOODGUYS,
    );
    if (!courier) return;

    courier.SetIdleAcquire(false);
    courier.SetAcquisitionRange(0);
    courier.AddNewModifier(courier, undefined, modifier_treasure_courier.name, {});

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const forward = dist > 0 ? Vector(dx / dist, dy / dist, 0) : undefined;
    const startZ = GetGroundHeight(start, courier) + Treasure.FLIGHT_HEIGHT;
    courier.SetAbsOrigin(Vector(start.x, start.y, startZ));
    if (forward) {
      courier.SetForwardVector(forward);
    }

    EmitGlobalSound(Treasure.FLIGHT_SOUND);

    let elapsed = 0;
    Timers.CreateTimer(FrameTime(), (): number | undefined => {
      if (courier.IsNull()) {
        return undefined;
      }
      elapsed += FrameTime();
      const progress = Math.min(elapsed / Treasure.FLIGHT_DURATION, 1);
      const x = start.x + dx * progress;
      const y = start.y + dy * progress;
      const z = GetGroundHeight(Vector(x, y, 0), courier) + Treasure.FLIGHT_HEIGHT;
      courier.SetAbsOrigin(Vector(x, y, z));
      if (forward) {
        courier.SetForwardVector(forward);
      }
      if (progress >= 1) {
        UTIL_Remove(courier);
        return undefined;
      }
      return FrameTime();
    });
  }

  static distance2D(a: Vector, b: Vector): number {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /** Picks the farther flight origin so the minimap hint crosses more of the map. */
  static pickInitialOriginIndex(target: Vector): number {
    const dist0 = Treasure.distance2D(Treasure.FLIGHT_ORIGINS[0], target);
    const dist1 = Treasure.distance2D(Treasure.FLIGHT_ORIGINS[1], target);
    return dist1 > dist0 ? 1 : 0;
  }

  /** Alternates flight origin for repeat hints unless the other origin is too close. */
  static pickRepeatOriginIndex(target: Vector, lastOriginIndex: number): number {
    const otherIndex = lastOriginIndex === 0 ? 1 : 0;
    if (
      Treasure.distance2D(Treasure.FLIGHT_ORIGINS[otherIndex], target) >=
      Treasure.FLIGHT_ALT_ORIGIN_MIN_DIST
    ) {
      return otherIndex;
    }
    return lastOriginIndex;
  }

  /** Computes an approximate flight endpoint pulled back and laterally offset from the chest. */
  static computeFlightEndpoint(start: Vector, target: Vector): Vector {
    const dx = target.x - start.x;
    const dy = target.y - start.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist === 0) {
      return Vector(target.x, target.y, target.z);
    }

    const ux = dx / dist;
    const uy = dy / dist;
    const retreat = Math.min(Treasure.FLIGHT_RETREAT, dist * Treasure.FLIGHT_RETREAT_MAX_RATIO);
    const offset = Treasure.FLIGHT_OFFSET_MAX * RandomFloat(Treasure.FLIGHT_OFFSET_MIN_RATIO, 1);
    const side = RandomInt(0, 1) === 0 ? -1 : 1;

    const endX = target.x - ux * retreat - uy * offset * side;
    const endY = target.y - uy * retreat + ux * offset * side;
    return Vector(endX, endY, target.z);
  }

  openChest(chest: CDOTA_BaseNPC, opener: CDOTA_BaseNPC): void {
    const entIndex = chest.GetEntityIndex();
    const chestRecord = this.activeChests.get(entIndex);
    if (chestRecord === undefined) return;
    this.activeChests.delete(entIndex);

    const fx = ParticleManager.CreateParticle(
      Treasure.OPEN_PARTICLE,
      ParticleAttachment.ABSORIGIN,
      chest,
    );
    ParticleManager.ReleaseParticleIndex(fx);
    EmitGlobalSound(Treasure.OPEN_SOUND);
    UTIL_Remove(chest);
    print(`[Treasure] opened by ${opener.GetUnitName()}`);

    this.openCount++;
    const pointTier = Treasure.getPointTier(chestRecord.point);
    GA4TreasureTracker.SendOpen(opener, this.spawnCount, chestRecord.point, pointTier);

    // 全队人类玩家各获得一次抽奖，非开箱者降低一档 pool
    const pool = Treasure.mapToLotteryPool(this.openCount);
    const otherPool = Treasure.lowerPoolByOne(pool);
    const openerPlayerId = opener.GetPlayerOwnerID();
    PlayerHelper.ForEachPlayer((playerId) => {
      if (!PlayerHelper.IsHumanPlayerByPlayerId(playerId)) return;
      const hero = PlayerResource.GetSelectedHeroEntity(playerId);
      if (!hero) return;
      GameRules.Lottery.Item.onTriggered(hero, playerId === openerPlayerId ? pool : otherPool);
    });
  }

  getRandomSpawnPoint(): Vector {
    const pool = this.pickPool();
    // 避开场上已有 treasure 占用的点位；过滤后为空时回退到原池
    const occupied = new Set<Vector>();
    for (const chest of this.activeChests.values()) {
      occupied.add(chest.point);
    }
    const candidates = pool.filter((p) => !occupied.has(p));
    const finalPool = candidates.length > 0 ? candidates : pool;
    const index = RandomInt(0, finalPool.length - 1);
    return finalPool[index];
  }

  // 后期玩家很少进野区找宝箱，EASY 全程保留、HARD 推迟并只占少数，避免两个找不到的宝箱占满名额
  private pickPool(): Vector[] {
    if (this.spawnCount === 0) return Treasure.SPAWN_POINTS_INITIAL;
    if (this.spawnCount <= 3) return Treasure.SPAWN_POINTS_RADIANT_EASY;
    if (this.spawnCount <= 11)
      return [...Treasure.SPAWN_POINTS_RADIANT_EASY, ...Treasure.SPAWN_POINTS_RADIANT_JUNGLE];
    return [
      ...Treasure.SPAWN_POINTS_RADIANT_EASY,
      ...Treasure.SPAWN_POINTS_RADIANT_JUNGLE,
      ...Treasure.SPAWN_POINTS_RADIANT_HARD,
    ];
  }

  /** 反查点位属于哪个 tier，用于 GA 统计 */
  static getPointTier(point: Vector): TreasureTier {
    if (Treasure.SPAWN_POINTS_INITIAL.includes(point)) return TreasureTier.INITIAL;
    if (Treasure.SPAWN_POINTS_RADIANT_EASY.includes(point)) return TreasureTier.EASY;
    if (Treasure.SPAWN_POINTS_RADIANT_JUNGLE.includes(point)) return TreasureTier.JUNGLE;
    if (Treasure.SPAWN_POINTS_RADIANT_HARD.includes(point)) return TreasureTier.HARD;
    return TreasureTier.UNKNOWN;
  }

  static mapToLotteryPool(openCount: number): ItemLotteryPool {
    if (openCount <= 1) return ItemLotteryPool.INITIAL;
    if (openCount >= 10) return ItemLotteryPool.ULTRA;
    if (openCount >= 5) return ItemLotteryPool.PREMIUM;
    return ItemLotteryPool.DEFAULT;
  }

  // 非开箱者奖励降一档，INITIAL 已是最低档保持不变
  static lowerPoolByOne(pool: ItemLotteryPool): ItemLotteryPool {
    switch (pool) {
      case ItemLotteryPool.ULTRA:
        return ItemLotteryPool.PREMIUM;
      case ItemLotteryPool.PREMIUM:
        return ItemLotteryPool.DEFAULT;
      case ItemLotteryPool.DEFAULT:
        return ItemLotteryPool.INITIAL;
      case ItemLotteryPool.INITIAL:
      default:
        return ItemLotteryPool.INITIAL;
    }
  }

  getActiveChestCount(): number {
    return this.activeChests.size;
  }

  getSpawnCount(): number {
    return this.spawnCount;
  }
}
