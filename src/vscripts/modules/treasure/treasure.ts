import { GA4TreasureTracker, TreasureTier } from '../../api/analytics/ga4/ga4-treasure-tracker';
import { modifier_treasure_chest } from '../../modifiers/global/modifier_treasure_chest';
import { reloadable } from '../../utils/tstl-utils';
import { PlayerHelper } from '../helper/player-helper';
import { ItemLotteryPool } from '../lottery/item/item-lottery-helper';

@reloadable
export class Treasure {
  static readonly UNIT_NAME = 'npc_treasure_chest';

  static readonly RESPAWN_INTERVAL_SINGLE = 180; // 单人局
  static readonly RESPAWN_INTERVAL_MULTI = 180; // 多人局（全队发奖励，避免刷太多）
  static readonly MAX_ACTIVE_CHESTS = 2;
  static readonly Z_SINK = 64;
  static readonly OPEN_PARTICLE = 'particles/items2_fx/hand_of_midas.vpcf';
  static readonly OPEN_SOUND = 'ui.treasure_01';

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

  // value 是 spawn 时使用的原始 Vector 引用，open 时回查 tier 用
  private activeChests: Map<EntityIndex, Vector> = new Map();
  private revealedChests: Set<EntityIndex> = new Set();
  private chestTokens: Map<EntityIndex, number> = new Map();
  private nextChestToken = 1;
  private spawnCount = 0;
  private openCount = 0;

  constructor() {
    ListenToGameEvent(
      'game_rules_state_change',
      () => {
        const state = GameRules.State_Get();
        if (state === GameState.PRE_GAME) {
          this.spawnOne();
        } else if (state === GameState.GAME_IN_PROGRESS) {
          this.syncMinimapNetTable();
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

  // From game/resource/overviews/custom.txt (pos_x -9472, pos_y 9472, scale 18.500)
  static readonly MINIMAP_WORLD_BOUNDS = {
    minX: -9472,
    minY: -9472,
    maxX: 9472,
    maxY: 9472,
  };

  static readonly MINIMAP_REVEAL_DELAY_SECONDS = 180;

  private getWorldBounds(): { minX: number; minY: number; maxX: number; maxY: number } {
    return Treasure.MINIMAP_WORLD_BOUNDS;
  }

  private syncMinimapNetTable(): void {
    const chests: { [entIndex: string]: { x: number; y: number } } = {};
    for (const [entIndex, point] of this.activeChests) {
      if (!this.revealedChests.has(entIndex)) continue;
      chests[String(entIndex)] = { x: point.x, y: point.y };
    }
    CustomNetTables.SetTableValue('treasure_chests', 'state', {
      bounds: this.getWorldBounds(),
      chests,
    });
  }

  onChestRemoved(entIndex: EntityIndex, expectedEntity?: CDOTA_BaseNPC): void {
    if (expectedEntity !== undefined) {
      const current = EntIndexToHScript(entIndex);
      if (current && !current.IsNull() && current !== expectedEntity) {
        return;
      }
    }
    const wasRevealed = this.revealedChests.delete(entIndex);
    this.activeChests.delete(entIndex);
    this.chestTokens.delete(entIndex);
    if (wasRevealed) {
      this.syncMinimapNetTable();
    }
  }

  // <= 1 而非 === 1，兜底纯 bot 调试局
  private static getRespawnInterval(): number {
    return PlayerHelper.GetHumamPlayerCount() <= 1
      ? Treasure.RESPAWN_INTERVAL_SINGLE
      : Treasure.RESPAWN_INTERVAL_MULTI;
  }

  spawnOne(): void {
    this.cleanupInvalidChests();

    // 增加场上同时存在的最大个数兜底，避免玩家完全找不到第一只
    if (this.activeChests.size >= Treasure.MAX_ACTIVE_CHESTS) {
      return;
    }
    this.spawnAt(this.getRandomSpawnPoint());
  }

  debugSpawnAt(point: Vector): void {
    this.spawnAt(point);
  }

  private cleanupInvalidChests(): void {
    let removedRevealed = false;
    for (const entIndex of this.activeChests.keys()) {
      const entity = EntIndexToHScript(entIndex);

      if (
        !entity ||
        entity.IsNull() ||
        !entity.IsBaseNPC() ||
        entity.GetUnitName() !== Treasure.UNIT_NAME ||
        !entity.IsAlive()
      ) {
        if (this.revealedChests.delete(entIndex)) {
          removedRevealed = true;
        }
        this.activeChests.delete(entIndex);
        this.chestTokens.delete(entIndex);
      }
    }
    if (removedRevealed) {
      this.syncMinimapNetTable();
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
    const entIndex = chest.GetEntityIndex();
    const token = this.nextChestToken++;
    this.activeChests.set(entIndex, point);
    this.chestTokens.set(entIndex, token);
    this.spawnCount++;
    print(`[Treasure] #${this.spawnCount} spawned at (${point.x}, ${point.y}, ${point.z})`);

    if (Treasure.MINIMAP_REVEAL_DELAY_SECONDS <= 0) {
      this.revealedChests.add(entIndex);
      this.syncMinimapNetTable();
      return;
    }

    const spawnedNumber = this.spawnCount;
    Timers.CreateTimer(Treasure.MINIMAP_REVEAL_DELAY_SECONDS, () => {
      if (this.chestTokens.get(entIndex) !== token || !this.activeChests.has(entIndex)) {
        return undefined;
      }
      const entity = EntIndexToHScript(entIndex);
      if (
        !entity ||
        entity.IsNull() ||
        entity !== chest ||
        !entity.IsBaseNPC() ||
        entity.GetUnitName() !== Treasure.UNIT_NAME ||
        !entity.IsAlive()
      ) {
        this.onChestRemoved(entIndex, chest);
        return undefined;
      }
      this.revealedChests.add(entIndex);
      this.syncMinimapNetTable();
      print(
        `[Treasure] #${spawnedNumber} revealed on minimap after ${Treasure.MINIMAP_REVEAL_DELAY_SECONDS}s`,
      );
      return undefined;
    });
  }

  openChest(chest: CDOTA_BaseNPC, opener: CDOTA_BaseNPC): void {
    const entIndex = chest.GetEntityIndex();
    const point = this.activeChests.get(entIndex);
    if (point === undefined) return;
    const wasRevealed = this.revealedChests.delete(entIndex);
    this.activeChests.delete(entIndex);
    this.chestTokens.delete(entIndex);
    if (wasRevealed) {
      this.syncMinimapNetTable();
    }

    const fx = ParticleManager.CreateParticle(
      Treasure.OPEN_PARTICLE,
      ParticleAttachment.ABSORIGIN,
      chest,
    );
    ParticleManager.ReleaseParticleIndex(fx);
    EmitSoundOn(Treasure.OPEN_SOUND, chest);
    UTIL_Remove(chest);
    print(`[Treasure] opened by ${opener.GetUnitName()}`);

    this.openCount++;
    const pointTier = Treasure.getPointTier(point);
    GA4TreasureTracker.SendOpen(opener, this.spawnCount, point, pointTier);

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
    const occupied = new Set(this.activeChests.values());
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
