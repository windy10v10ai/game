import { ActionMove } from '../../ai/action/action-move';
import { Game } from '../../api/game';
import { Player } from '../../api/player';
import { modifier_debug_manual_control } from '../../modifiers/debug/modifier_debug_manual_control';
import { modifier_intelect_magic_resist } from '../../modifiers/global/intelect_magic_resist';
import { BotAbility } from '../helper/bot-ability';
import { HeroPlayerData } from '../helper/hero-player-data';
import { ModifierHelper } from '../helper/modifier-helper';
import { PlayerHelper } from '../helper/player-helper';

function IsHeroDemoDebugHero(hero: CDOTA_BaseNPC_Hero): boolean {
  // 调试面板生成的英雄由玩家手动控制：停在指定位置，不挂 bot AI 与随机被动。
  return hero.HasModifier(modifier_debug_manual_control.name);
}

const MELEE_PRESSURE_ABILITY = 'ability_melee_pressure';

/** 近战威压：隐藏技能自带魔抗 modifier，并作为原版泰坦强化的来源提供状态抗性 */
export function applyMeleePressure(hero: CDOTA_BaseNPC_Hero): void {
  const ability =
    hero.FindAbilityByName(MELEE_PRESSURE_ABILITY) ?? hero.AddAbility(MELEE_PRESSURE_ABILITY);
  ability.SetLevel(1);
  hero.AddNewModifier(hero, ability, 'modifier_item_enhancement_titanic', {});
}

/**
 * 按英雄 KV 的技能列表记下自带技能名，供客户端区分自带技能与后加的技能（原生悬停提示只认自带技能的神杖、魔晶说明）。
 * 不读出生时的实际技能：永久觉醒可能在这之前就替换了技能。
 */
function publishNativeAbilities(hero: CDOTA_BaseNPC_Hero): void {
  const kv = GetUnitKeyValuesByName(hero.GetUnitName()) as Record<string, unknown>;
  const abilities: Record<string, 1> = {};
  for (const [key, value] of Object.entries(kv)) {
    if (string.match(key, '^Ability%d+$')[0] !== undefined && typeof value === 'string') {
      abilities[value] = 1;
    }
  }
  CustomNetTables.SetTableValue(
    'hero_native_abilities',
    hero.GetEntityIndex().toString(),
    abilities,
  );
}

export class EventNpcSpawned {
  private static readonly debugResettingPlayers = new Set<PlayerID>();

  /** Marks a player as undergoing debug hero reset so spawn hooks keep position and level 1. */
  public static BeginDebugHeroReset(playerId: PlayerID): void {
    EventNpcSpawned.debugResettingPlayers.add(playerId);
  }

  public static EndDebugHeroReset(playerId: PlayerID): void {
    EventNpcSpawned.debugResettingPlayers.delete(playerId);
  }

  // 小兵出生到己方一塔的预设旅行时间(秒)，在 Dota Tools 中校准（仅一塔存活时生效）
  // 地图对角对称：Radiant 下路 ↔ Dire 上路为长线(一塔离基地远)，另一对较短，中路最短
  private static readonly CREEP_T1_TRAVEL_TIMES: Record<string, Record<string, number>> = {
    goodguys: { top: 17, mid: 12, bot: 22 },
    badguys: { top: 22, mid: 12, bot: 17 },
  };

  // 小兵激活判定的移动阈值(单位)，超过即认为已离开出生点开始行走
  private static readonly ACTIVATION_MOVE_THRESHOLD = 100;
  // 游戏进行到该时刻(秒)后停止补无敌：中后期小兵被断线已无关紧要
  private static readonly INVULN_CUTOFF_TIME = 20 * 60;
  // bot出生后在家待机的时间，防止出门在符点送人头
  private rootTime = 20;
  // 已出生但仍在预加载休眠期、等待激活后补无敌的小兵
  private pendingInvuln = new Map<
    EntityIndex,
    { creep: CDOTA_BaseNPC; travelTime: number; spawnPos: Vector }
  >();

  private roshanLevelBase = 2;
  private isFirstRoshan = true;
  private tormentorSpawnCount = 0;
  private heroSpawnRetryCount = 0;
  private readonly MAX_SPAWN_RETRY = 100;
  // abiliti name list of roshan
  private roshanLevelupBaseAbilities = [
    'tidehunter_kraken_shell',
    'jack_surgery',
    'ursa_fury_swipes',
  ];

  private roshanLevelupExtraAbilities = [
    'roshan_buff',
    'generic_gold_bag_fountain',
    // "generic_season_point_bag_fountain",
  ];

  constructor() {
    ListenToGameEvent('npc_spawned', (keys) => this.OnNpcSpawned(keys), this);
    Game.OnPlayerDataLoaded(() => HeroPlayerData.ApplyToExistingHeroes());
    this.rootTime = RandomInt(20, 30);

    // 预加载休眠期长度不可预测，无法在出生时算准 duration；改为检测小兵真正开始移动后再补无敌
    // 暂时关闭
    // Timers.CreateTimer(0.5, () => this.checkPendingInvuln());
  }

  // 单个全局 timer 轮询：等待预加载小兵离开出生点（激活），此刻才加 travelTime 时长的无敌
  private checkPendingInvuln(): number | undefined {
    // 中后期不再需要，停止轮询并清空待激活表
    if (GameRules.GetDOTATime(false, false) >= EventNpcSpawned.INVULN_CUTOFF_TIME) {
      this.pendingInvuln.clear();
      return undefined;
    }

    const activated: EntityIndex[] = [];
    this.pendingInvuln.forEach((info, entindex) => {
      if (info.creep.IsNull() || !info.creep.IsAlive()) {
        activated.push(entindex);
        return;
      }
      const moved = info.creep.GetAbsOrigin().__sub(info.spawnPos).Length2D();
      if (moved > EventNpcSpawned.ACTIVATION_MOVE_THRESHOLD) {
        info.creep.AddNewModifier(info.creep, undefined, 'modifier_fountain_glyph', {
          duration: info.travelTime,
        });
        activated.push(entindex);
      }
    });
    for (const entindex of activated) {
      this.pendingInvuln.delete(entindex);
    }
    return 0.5;
  }

  // 单位出生
  public OnNpcSpawned(keys: GameEventProvidedProperties & NpcSpawnedEvent): void {
    if (GameRules.State_Get() < GameState.PRE_GAME) {
      Timers.CreateTimer(0.3, () => {
        this.OnNpcSpawned(keys);
      });
      return;
    }

    const npc = EntIndexToHScript(keys.entindex) as CDOTA_BaseNPC | undefined;
    if (!npc) {
      return;
    }

    // 英雄出生
    if (
      npc.IsRealHero() &&
      keys.is_respawn === 0 &&
      npc.GetUnitName() !== 'npc_dota_hero_target_dummy'
    ) {
      const hero = npc as CDOTA_BaseNPC_Hero;
      this.OnRealHeroSpawned(hero);
    }
    if (npc.IsCreep()) {
      // 小兵出生
      this.OnCreepSpawned(npc);
    }
    if (npc.IsCourier() && keys.is_respawn === 0) {
      // 信使出生
      ModifierHelper.applyGlobalModifier(npc, 'modifier_global_courier_speed');
    }
  }

  // 设置英雄出生点，DebugCreateHeroWithVariant创造的 bot出生点在地图中央，需要移动到泉水
  private SetHeroSpawnPoint(hero: CDOTA_BaseNPC_Hero): void {
    // 调试面板生成的英雄应停留在用户指定位置，不能被自动拉回基地。
    if (
      IsHeroDemoDebugHero(hero) ||
      EventNpcSpawned.debugResettingPlayers.has(hero.GetPlayerID())
    ) {
      return;
    }

    // 小熊由德鲁伊技能召唤在身边，不能当电脑英雄传回基地
    if (PlayerHelper.IsSpiritBear(hero)) {
      return;
    }

    if (PlayerHelper.IsHumanPlayer(hero)) {
      //print(`[EventNpcSpawned] SetHeroSpawnPoint human player ${hero.GetName()}`);
      return;
    }

    const team = hero.GetTeam();
    if (team !== DotaTeam.GOODGUYS && team !== DotaTeam.BADGUYS) {
      return;
    }

    // 检查重试次数
    if (this.heroSpawnRetryCount >= this.MAX_SPAWN_RETRY) {
      //print(`[EventNpcSpawned] SetHeroSpawnPoint reached max retry count for ${hero.GetName()}`);
      return;
    }

    this.heroSpawnRetryCount++;

    const posBase =
      hero.GetTeam() === DotaTeam.GOODGUYS ? ActionMove.posRadiantBase : ActionMove.posDireBase;

    // 随机附近
    const pos = posBase.__add(RandomVector(250));
    hero.SetAbsOrigin(pos);

    Timers.CreateTimer(0.1, () => {
      // DebugCreateUnit 回调可能晚于 npc_spawned，因此重试基地落点前需要再次检查调试标记。
      if (hero.IsNull() || IsMarkedForDeletion(hero) || IsHeroDemoDebugHero(hero)) {
        return;
      }

      // 检验英雄是否在基地，否则重新设置
      const posBase =
        hero.GetTeam() === DotaTeam.GOODGUYS ? ActionMove.posRadiantBase : ActionMove.posDireBase;
      const isInBase = hero.IsPositionInRange(posBase, 1500);
      if (!isInBase) {
        this.SetHeroSpawnPoint(hero);
        return;
      }
      // 如果与其他英雄碰撞，则重新设置
      const units = FindUnitsInRadius(
        hero.GetTeam(),
        hero.GetAbsOrigin(),
        undefined,
        32,
        UnitTargetTeam.BOTH,
        UnitTargetType.HERO,
        UnitTargetFlags.NONE,
        FindOrder.ANY,
        false,
      );
      // 排除当前英雄，有其他英雄则重新设置
      if (units.length > 1) {
        this.SetHeroSpawnPoint(hero);
        return;
      }
    });
  }

  // 英雄出生
  private OnRealHeroSpawned(hero: CDOTA_BaseNPC_Hero): void {
    const isDebugReset = EventNpcSpawned.debugResettingPlayers.has(hero.GetPlayerID());
    // Bot allies can be inspected too, so record every hero
    publishNativeAbilities(hero);
    this.SetHeroSpawnPoint(hero);
    // 近战buff，仅对玩家生效
    if (
      PlayerHelper.IsHumanPlayer(hero) &&
      (hero.GetAttackCapability() === UnitAttackCapability.MELEE_ATTACK ||
        hero.GetName() === 'npc_dota_hero_troll_warlord')
    ) {
      applyMeleePressure(hero);
    }
    // 魔抗修正
    hero.AddNewModifier(hero, undefined, modifier_intelect_magic_resist.name, {});

    if (PlayerHelper.IsHumanPlayer(hero)) {
      // 中路乱斗模式：玩家出门 3 级，节奏更快
      if (GameRules.Option.midOnlyMode && !isDebugReset) {
        while (hero.GetLevel() < 3) {
          hero.HeroLevelUp(false);
        }
      }
      HeroPlayerData.ApplyToHero(hero);
    }
    if (PlayerHelper.IsBotPlayer(hero)) {
      // 机器人
      // delay 1s 后启用AI
      Timers.CreateTimer(1, () => {
        // Manual control may be established after the spawn event.
        if (hero.IsNull() || IsMarkedForDeletion(hero) || IsHeroDemoDebugHero(hero)) {
          return;
        }
        // 设置bot难度 0~4
        hero.SetBotDifficulty(4);
        GameRules.AI.EnableAI(hero);
        BotAbility.AddBotAbility(hero);
      });

      if (!isDebugReset) {
        // bot在家待机一会在出门，防止出门在符点送人头
        hero.AddNewModifier(hero, undefined, 'modifier_rooted', {
          duration: this.rootTime,
        });
      }
    }
  }

  // 出生时小兵挤在己方基地附近，按 |x| 与 |y| 谁更大判别更靠近哪条边线
  // 对角对称：Radiant |x|>|y| 为上路（左边线），Dire 相反
  private static getCreepLane(creep: CDOTA_BaseNPC, team: DotaTeam): 'top' | 'mid' | 'bot' | null {
    const pos = creep.GetAbsOrigin();
    const ax = Math.abs(pos.x);
    const ay = Math.abs(pos.y);
    if (Math.abs(ax - ay) < 1500) {
      return 'mid';
    }
    if (team === DotaTeam.GOODGUYS) {
      return ax > ay ? 'top' : 'bot';
    }
    return ax > ay ? 'bot' : 'top';
  }

  // 该路一塔是否存活（一塔被推后小兵已逼近前线，不再需要无敌）
  private static isTower1Alive(team: DotaTeam, lane: string): boolean {
    const prefix =
      team === DotaTeam.GOODGUYS ? 'npc_dota_goodguys_tower' : 'npc_dota_badguys_tower';
    const targetName = `${prefix}1_${lane}`;
    const towers = Entities.FindAllByClassname('npc_dota_tower') as CDOTA_BaseNPC[];
    for (const tower of towers) {
      if (tower.GetUnitName() === targetName && !tower.IsNull() && tower.GetHealth() > 0) {
        return true;
      }
    }
    return false;
  }

  private OnCreepSpawned(creep: CDOTA_BaseNPC): void {
    const creepName = creep.GetName();

    if (creepName === 'npc_dota_roshan') {
      // kill
      if (this.isFirstRoshan) {
        creep.Kill(undefined, creep);
        this.isFirstRoshan = false;
        return;
      }
      const baseLevel = this.roshanLevelBase;
      const extraLevel = this.getExtraRoshanLevel();
      // 引擎在 npc_spawned 之后才给技能升初始等级，当场设置会被多升一级
      Timers.CreateTimer(0.1, () => {
        if (creep.IsNull() || !creep.IsAlive()) {
          return;
        }
        for (const abilityName of this.roshanLevelupBaseAbilities) {
          creep.FindAbilityByName(abilityName)?.SetLevel(baseLevel);
        }
        for (const abilityName of this.roshanLevelupExtraAbilities) {
          creep.FindAbilityByName(abilityName)?.SetLevel(extraLevel);
        }
      });

      if (this.roshanLevelBase < 5) {
        this.roshanLevelBase++;
      }
      return;
    }

    if (creepName === 'npc_dota_miniboss') {
      const spawnCount = ++this.tormentorSpawnCount;
      // 引擎在 npc_spawned 之后才给技能升初始等级，当场设置会被多升一级
      Timers.CreateTimer(0.1, () => {
        if (creep.IsNull()) {
          return;
        }
        const shield = creep.FindAbilityByName('miniboss_unyielding_shield');
        shield?.SetLevel(Math.min(spawnCount, shield.GetMaxLevel()));
      });
      return;
    }

    // 兵线小兵：出生到己方一塔前无敌，防止中途被拉断线
    // 暂时关闭
    // this.applyCreepLaneInvulnerable(creep, creepName);
  }

  private applyCreepLaneInvulnerable(creep: CDOTA_BaseNPC, creepName: string): void {
    // 仅处理兵线小兵与攻城车（entity name 为 lane/siege，不含野怪、召唤物等）
    if (creepName !== 'npc_dota_creep_lane' && creepName !== 'npc_dota_creep_siege') {
      return;
    }

    // 中后期已停止轮询，不再登记，避免待激活表只进不出
    if (GameRules.GetDOTATime(false, false) >= EventNpcSpawned.INVULN_CUTOFF_TIME) {
      return;
    }

    const team = creep.GetTeam();
    const lane = EventNpcSpawned.getCreepLane(creep, team);
    if (!lane) {
      return;
    }

    // 仅一塔存活时才加无敌，一塔被推后小兵已逼近前线无需保护
    if (!EventNpcSpawned.isTower1Alive(team, lane)) {
      return;
    }

    const teamStr = team === DotaTeam.GOODGUYS ? 'goodguys' : 'badguys';
    const travelTime = EventNpcSpawned.CREEP_T1_TRAVEL_TIMES[teamStr][lane];

    // 登记待激活，由 checkPendingInvuln 在小兵开始移动后补无敌
    this.pendingInvuln.set(creep.GetEntityIndex(), {
      creep,
      travelTime,
      spawnPos: creep.GetAbsOrigin(),
    });
  }

  private getExtraRoshanLevel(): number {
    let extra = 0;

    if (Player.GetPlayerCount() >= 2) {
      extra++;
    }
    if (Player.GetPlayerCount() >= 4) {
      extra++;
    }
    if (Player.GetPlayerCount() >= 6) {
      extra++;
    }
    if (Player.GetPlayerCount() >= 8) {
      extra++;
    }
    return this.roshanLevelBase + extra;
  }
}
