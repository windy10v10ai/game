import { Player } from '../../api/player';
import { PlayerHelper } from '../helper/player-helper';
import { GameEnd } from './game-end/game-end';
import { ItemLotteryPool } from '../lottery/item/item-lottery-helper';
import { GoldXPFilter } from '../filter/gold-xp-filter';
import { teamKillGold } from '../filter/team-kill-gold';

// 全局游戏状态 - 记录塔摧毁情况
export class TowerPushStatus {
  // Good是天辉摧毁的，Bad是夜魇摧毁的
  static tower1PushedBad = 0;
  static tower1PushedGood = 0;
  static tower2PushedBad = 0;
  static tower2PushedGood = 0;
  static tower3PushedBad = 0;
  static tower3PushedGood = 0;
  static tower4PushedBad = 0;
  static tower4PushedGood = 0;
  static barrackPushedBad = 0;
  static barrackPushedGood = 0;
}

export class EventEntityKilled {
  constructor() {
    ListenToGameEvent('entity_killed', (keys) => this.OnEntityKilled(keys), this);
  }

  OnEntityKilled(keys: GameEventProvidedProperties & EntityKilledEvent): void {
    if (!keys.entindex_killed) {
      return;
    }
    const killedUnit = EntIndexToHScript(keys.entindex_killed) as CDOTA_BaseNPC | undefined;
    if (!killedUnit) {
      return;
    }
    if (PlayerHelper.IsPlayerHero(killedUnit)) {
      this.onHeroKilled(killedUnit as CDOTA_BaseNPC_Hero, keys.entindex_attacker);
      return;
    }
    if (killedUnit.GetClassname() === 'npc_dota_fort') {
      GameEnd.OnFortKilled(killedUnit);
      return;
    }
    if (!keys.entindex_attacker) {
      return;
    }
    const attacker = EntIndexToHScript(keys.entindex_attacker) as CDOTA_BaseNPC | undefined;
    //print(`[EventEntityKilled] Unit killed: ${killedUnit.GetUnitName()}`);
    // 检查是否为防御塔
    if (killedUnit.IsTower()) {
      this.onTowerKilled(killedUnit);
    }
    // 检查是否为兵营
    else if (this.isBarrack(killedUnit)) {
      this.onBarrackKilled(killedUnit);
    }
    // 检查是否为小兵
    else if (killedUnit.IsCreep()) {
      this.onCreepKilled(killedUnit, attacker);
    }
  }

  //--------------------------------------------------------------------------------------------------------
  // 防御塔击杀
  //--------------------------------------------------------------------------------------------------------

  private onTowerKilled(tower: CDOTA_BaseNPC): void {
    const team = tower.GetTeamNumber();
    const unitName = tower.GetUnitName();

    if (unitName.indexOf('tower1') !== -1) {
      if (team === DotaTeam.GOODGUYS) {
        TowerPushStatus.tower1PushedBad++;
        print(`tower1PushedBad ${TowerPushStatus.tower1PushedBad}`);
      } else if (team === DotaTeam.BADGUYS) {
        TowerPushStatus.tower1PushedGood++;
        print(`tower1PushedGood ${TowerPushStatus.tower1PushedGood}`);
      }
    } else if (unitName.indexOf('tower2') !== -1) {
      if (team === DotaTeam.GOODGUYS) {
        TowerPushStatus.tower2PushedBad++;
        print(`tower2PushedBad ${TowerPushStatus.tower2PushedBad}`);
      } else if (team === DotaTeam.BADGUYS) {
        TowerPushStatus.tower2PushedGood++;
        print(`tower2PushedGood ${TowerPushStatus.tower2PushedGood}`);
      }
    } else if (unitName.indexOf('tower3') !== -1) {
      if (team === DotaTeam.GOODGUYS) {
        TowerPushStatus.tower3PushedBad++;
        print(`tower3PushedBad ${TowerPushStatus.tower3PushedBad}`);
        // 破高地后 给4塔和基地添加分裂箭
        if (TowerPushStatus.tower3PushedBad === 1) {
          this.addSplitShotToTowersAndFort(
            'npc_dota_goodguys_tower4',
            'npc_dota_goodguys_fort',
            1,
            3,
          );
        }
      } else if (team === DotaTeam.BADGUYS) {
        TowerPushStatus.tower3PushedGood++;
        print(`tower3PushedGood ${TowerPushStatus.tower3PushedGood}`);
        // 破高地后 给4塔和基地添加分裂箭
        if (TowerPushStatus.tower3PushedGood === 1) {
          this.addSplitShotToTowersAndFort(
            'npc_dota_badguys_tower4',
            'npc_dota_badguys_fort',
            1,
            2,
          );
        }
      }
    } else if (unitName.indexOf('tower4') !== -1) {
      if (team === DotaTeam.GOODGUYS) {
        TowerPushStatus.tower4PushedBad++;
        print(`tower4PushedBad ${TowerPushStatus.tower4PushedBad}`);
      } else if (team === DotaTeam.BADGUYS) {
        TowerPushStatus.tower4PushedGood++;
        print(`tower4PushedGood ${TowerPushStatus.tower4PushedGood}`);
      }
    }
  }

  private addSplitShotToTowersAndFort(
    towerName: string,
    fortName: string,
    towerLevel: number,
    fortLevel: number,
  ): void {
    // 给4塔添加分裂箭
    const towers = Entities.FindAllByClassname('npc_dota_tower') as CDOTA_BaseNPC[];
    for (const tower of towers) {
      if (tower.GetUnitName().indexOf(towerName) !== -1) {
        const splitShot = tower.AddAbility('tower_split_shot');
        if (splitShot !== undefined) {
          splitShot.SetLevel(towerLevel);
          splitShot.ToggleAbility();
        }
      }
    }

    // 给基地添加分裂箭
    const forts = Entities.FindAllByClassname('npc_dota_fort') as CDOTA_BaseNPC[];
    for (const fort of forts) {
      if (fort.GetUnitName().indexOf(fortName) !== -1) {
        const splitShot = fort.AddAbility('tower_split_shot');
        if (splitShot !== undefined) {
          splitShot.SetLevel(fortLevel);
          splitShot.ToggleAbility();
        }
      }
    }
  }

  //--------------------------------------------------------------------------------------------------------
  // 兵营击杀
  //--------------------------------------------------------------------------------------------------------

  private isBarrack(unit: CDOTA_BaseNPC): boolean {
    return unit.GetClassname() === 'npc_dota_barracks';
  }

  private onBarrackKilled(barrack: CDOTA_BaseNPC): void {
    const team = barrack.GetTeamNumber();
    if (team === DotaTeam.GOODGUYS) {
      TowerPushStatus.barrackPushedBad++;
      print(`barrackPushedBad ${TowerPushStatus.barrackPushedBad}`);
    } else if (team === DotaTeam.BADGUYS) {
      TowerPushStatus.barrackPushedGood++;
      print(`barrackPushedGood ${TowerPushStatus.barrackPushedGood}`);
    }
  }

  //--------------------------------------------------------------------------------------------------------
  // 英雄击杀
  //--------------------------------------------------------------------------------------------------------

  private readonly respawnCheckDelay = 1;

  private onHeroKilled(hero: CDOTA_BaseNPC_Hero, attackerIndex?: EntityIndex): void {
    const reincarnating = hero.IsReincarnating();
    if (!reincarnating) {
      this.setRespawnTime(hero);
      this.rewardTeamKillGold(hero, attackerIndex);
    }

    // 线上偶发复活时间异常巨大且来源未明，死后复查兜底并留日志追查
    Timers.CreateTimer(this.respawnCheckDelay, () => {
      if (hero.IsNull() || hero.IsAlive()) {
        return;
      }
      const remaining = hero.GetTimeUntilRespawn();
      // 写成取反比较以同时拦住 NaN
      if (!(remaining <= this.respawnTimeMax)) {
        this.setRespawnTime(hero);
        print(
          `[EventEntityKilled] respawn time fallback: ${hero.GetUnitName()} reincarnating=${reincarnating} ${remaining} -> ${hero.GetTimeUntilRespawn()}`,
        );
      }
    });
  }

  // Deduplicate simultaneous kills by the same killer on the same tick so
  // teammates receive 70% of the aggregated tick payout once instead of N times.
  private fallbackAssistHandled = new Map<number, Set<PlayerID>>();

  /** 天辉玩家击杀夜魇英雄时，给未拿到原生击杀/助攻金币的其余天辉玩家发放70%助攻补偿（或保底金币）。 */
  private rewardTeamKillGold(hero: CDOTA_BaseNPC_Hero, attackerIndex?: EntityIndex): void {
    if (!attackerIndex) {
      return;
    }
    const attacker = EntIndexToHScript(attackerIndex) as CDOTA_BaseNPC | undefined;
    const killer = attacker?.GetPlayerOwner();
    if (!killer) {
      return;
    }
    const killerId = killer.GetPlayerID();
    if (
      !PlayerHelper.IsGoodTeamPlayer(killerId) ||
      PlayerResource.GetTeam(hero.GetPlayerID()) !== DotaTeam.BADGUYS
    ) {
      return;
    }

    const killTickTime = GameRules.GetGameTime();
    const fallbackBaseGold = teamKillGold(hero.GetLevel(), PlayerHelper.IsMultiplayerGame());
    Timers.CreateTimer(FrameTime(), () => {
      for (const [tick] of this.fallbackAssistHandled) {
        if (killTickTime - tick > 1.0) {
          this.fallbackAssistHandled.delete(tick);
        }
      }
      let handledKillers = this.fallbackAssistHandled.get(killTickTime);
      if (handledKillers?.has(killerId)) {
        return;
      }
      if (!handledKillers) {
        handledKillers = new Set<PlayerID>();
        this.fallbackAssistHandled.set(killTickTime, handledKillers);
      }
      handledKillers.add(killerId);

      const killMap = GameRules.GoldXPFilter.getHeroKillGoldMap(killTickTime);
      const killerGold = killMap?.get(killerId) ?? 0;

      PlayerHelper.ForEachPlayer((playerId) => {
        if (playerId === killerId || !PlayerHelper.IsGoodTeamPlayer(playerId)) {
          return;
        }
        if ((killMap?.get(playerId) ?? 0) > 0) {
          return;
        }
        const teammate = PlayerResource.GetSelectedHeroEntity(playerId);
        if (!teammate) {
          return;
        }
        // 到账值已算完所有倍率，飘字用同一个数；UNSPECIFIED 不再经过金币过滤器
        const gold =
          killerGold > 0
            ? GoldXPFilter.computeFallbackAssistGold(killerGold, GoldXPFilter.ASSIST_FALLBACK_RATE)
            : GameRules.GoldXPFilter.getHeroKillGold(playerId, fallbackBaseGold);
        if (gold <= 0) {
          return;
        }
        teammate.ModifyGold(gold, true, ModifyGoldReason.UNSPECIFIED);
        SendOverheadEventMessage(undefined, OverheadAlert.GOLD, teammate, gold, undefined);
      });
    });
  }

  private readonly dotaRespawnTime = [
    4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 23, 25, 26, 27, 28, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39,
    40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63,
    64,
  ];

  private readonly respawnTimeDefault = 60;
  private readonly respawnTimeMin = 2;
  private readonly respawnTimeMax = 100;

  private setRespawnTime(hero: CDOTA_BaseNPC_Hero): void {
    hero.SetTimeUntilRespawn(this.respawnTimeDefault);

    const level = hero.GetLevel();
    const respawnTimeRate = GameRules.Option.respawnTimePercentage / 100;

    let respawnTime = 0;
    const levelIndex = level - 1;
    if (levelIndex < this.dotaRespawnTime.length) {
      respawnTime = Math.ceil(this.dotaRespawnTime[levelIndex] * respawnTimeRate);
    } else {
      respawnTime = Math.ceil((level / 4 + 52) * respawnTimeRate);
    }

    // 会员减少5s复活时间
    if (Player.IsMemberStatic(PlayerResource.GetSteamAccountID(hero.GetPlayerOwnerID()))) {
      respawnTime -= 5;
    }

    // 复活时间范围限制
    respawnTime = Math.max(this.respawnTimeMin, Math.min(this.respawnTimeMax, respawnTime));

    hero.SetTimeUntilRespawn(respawnTime);
  }

  //--------------------------------------------------------------------------------------------------------
  // 单位击杀
  //--------------------------------------------------------------------------------------------------------
  private readonly removeGoldBagDelay = 20;

  // 神器碎片
  private itemLightPartName = 'item_light_part';
  private itemDarkPartName = 'item_dark_part';

  // 龙珠
  private dropItemListDragonBall: string[] = [
    'item_dragon_ball_1',
    'item_dragon_ball_2',
    'item_dragon_ball_3',
    'item_dragon_ball_4',
    'item_dragon_ball_5',
    'item_dragon_ball_6',
    'item_dragon_ball_7',
  ];

  private dropItemChanceRoshan = 100;
  private dropItemChanceAncient = 1.0;
  private dropItemChanceNeutral = 0.2;
  //符文
  private dropItemListFusionMaterial: string[] = [
    'item_fusion_hawkeye',
    'item_fusion_forbidden',
    'item_fusion_brutal',
    'item_fusion_beast',
    'item_fusion_life',
    'item_fusion_shadow',
    'item_fusion_magic',
    'item_fusion_agile',
  ];

  private dropItemChanceFusionAncient = 1.0;
  private dropItemChanceFusionNeutral = 0.2;
  private calculateDropChance(baseChance: number): number {
    // 获取游戏难度

    const difficulty = GameRules.Option.direGoldXpMultiplier || 1;
    // 获取玩家人数
    const playerCount = Player.GetPlayerCount();

    // 难度系数: 难度越高,掉落概率越高
    let difficultyMultiplier = 1;
    if (difficulty >= 20) {
      difficultyMultiplier = 1.5;
    } else if (difficulty >= 10) {
      difficultyMultiplier = 1.2;
    }

    // 人数系数: 人数过多野怪分不过来时才调高概率
    let playerMultiplier = 1;
    if (playerCount >= 6) {
      playerMultiplier = 1.5;
    } else if (playerCount >= 3) {
      playerMultiplier = 1.2;
    }

    // 最终概率 = 基础概率 × 难度系数 × 人数系数
    const finalChance = baseChance * difficultyMultiplier * playerMultiplier;

    // 设置上限,避免概率过高
    return Math.min(finalChance, 100);
  }

  private onCreepKilled(creep: CDOTA_BaseNPC, attacker: CDOTA_BaseNPC | undefined): void {
    const creepName = creep.GetName();

    if (creepName === 'npc_dota_roshan') {
      // 延迟移除无人捡取的金币袋
      Timers.CreateTimer(this.removeGoldBagDelay, () => {
        const goldBags = Entities.FindAllByClassname('dota_item_drop') as CDOTA_Item_Physical[];
        for (const goldBag of goldBags) {
          const itemName = goldBag.GetContainedItem().GetName();
          if (itemName === 'item_bag_of_gold') {
            goldBag.RemoveSelf();
          }
        }
      });

      // 击杀肉山奖励，用队伍判断 确保召唤物/幻象召击杀也触发
      if (PlayerHelper.IsGoodTeamUnit(attacker)) {
        // 龙珠掉落，不重复掉落
        this.dropItemListDragonBall = this.dropItem(
          creep,
          this.dropItemListDragonBall,
          this.dropItemChanceRoshan,
          true,
        );

        // 击杀肉山：全体人类玩家各获得一次 ULTRA 物品抽奖
        PlayerHelper.ForEachPlayer((playerId) => {
          if (!PlayerHelper.IsHumanPlayerByPlayerId(playerId)) return;
          const hero = PlayerResource.GetSelectedHeroEntity(playerId);
          if (!hero) return;
          GameRules.Lottery.Item.onTriggered(hero, ItemLotteryPool.ULTRA);
        });
      }
    } else if (creep.IsAncient()) {
      // 击杀远古
      if (PlayerHelper.IsHumanPlayer(attacker)) {
        // 龙珠掉落，不重复掉落
        this.dropItemListDragonBall = this.dropItem(
          creep,
          this.dropItemListDragonBall,
          this.dropItemChanceAncient,
          true,
        );
        // 符文掉落 - 单次随机
        this.dropItem(
          creep,
          this.dropItemListFusionMaterial,
          this.calculateDropChance(this.dropItemChanceFusionAncient),
        );
      }
    } else if (creep.IsNeutralUnitType()) {
      // 击杀中立单位
      if (PlayerHelper.IsHumanPlayer(attacker)) {
        // 龙珠掉落，不重复掉落
        this.dropItemListDragonBall = this.dropItem(
          creep,
          this.dropItemListDragonBall,
          this.dropItemChanceNeutral,
          true,
        );
        // 符文掉落 - 单次随机
        this.dropItem(
          creep,
          this.dropItemListFusionMaterial,
          this.calculateDropChance(this.dropItemChanceFusionNeutral),
        );
      }
    }
  }

  /**
   * 从指定list中随机掉落一件物品
   */
  private dropItem(
    creep: CDOTA_BaseNPC,
    dropItemList: string[],
    dropChance = 100,
    dropOnce = false,
  ): string[] {
    if (dropItemList.length === 0) {
      //print(`[EventEntityKilled] OnCreepKilled dropItemList is empty`);
      return dropItemList;
    }
    if (RandomFloat(0, 100) <= dropChance) {
      const itemIndex = RandomInt(0, dropItemList.length - 1);
      const itemName = dropItemList[itemIndex];
      const item = CreateItem(itemName, undefined, undefined);
      if (item) {
        CreateItemOnPositionSync(creep.GetAbsOrigin(), item);
        item.LaunchLoot(
          false,
          300,
          0.75,
          creep.GetAbsOrigin().__add(Vector(RandomInt(-100, 100), RandomInt(-100, 100), 0)),
          undefined,
        );
      }

      //print(`[EventEntityKilled] OnCreepKilled drop item ${itemName}`);
      if (dropOnce) {
        // 从物品列表中移除，不再掉落
        return dropItemList.filter((v, i) => i !== itemIndex);
      } else {
        return dropItemList;
      }
    }
    return dropItemList;
  }
}
