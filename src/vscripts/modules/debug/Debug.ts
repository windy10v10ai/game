import { registerAbilitySpecs } from '../../ai/ability/specs';
import { ApiClient, HttpMethod } from '../../api/api-client';
import { reloadable } from '../../utils/tstl-utils';
import { EventPlayerDisconnect } from '../event/event-player-disconnect';
import { GameEnd } from '../event/game-end/game-end';
import { ModifierHelper } from '../helper/modifier-helper';
import { PlayerHelper } from '../helper/player-helper';
import { CMD } from './debug-cmd';
import { formatDebugHelp, matchModifierCommand } from './debug-cmd-help';
import {
  applyDebugControl,
  applyDebugPureDamage,
  killDebugUnit,
  setUnitHealthFraction,
  setUnitManaFraction,
} from './debug-hero-actions';
import { handleGlobalItemDebugCommand } from './debug-item-helper';
import { handleTestDebugCommand } from './debug-test-cmd';
import { handlePerfDebugCommand } from './perf-cmd';

@reloadable
export class Debug {
  DebugEnabled = false;
  // 在线测试白名单
  OnlineDebugWhiteList = [
    136407523, // windy
    916506173, // windy
    385130282, // mimihua
    353885092, // 76
  ];

  constructor() {
    // 工具模式下默认开启调试
    this.DebugEnabled = IsInToolsMode();
    ListenToGameEvent(`player_chat`, (keys) => this.OnPlayerChat(keys), this);
  }

  OnPlayerChat(keys: GameEventProvidedProperties & PlayerChatEvent): void {
    const steamid = PlayerResource.GetSteamAccountID(keys.playerid);

    if (!this.OnlineDebugWhiteList.includes(steamid)) {
      return;
    }

    const strs = keys.text.split(' ');
    const cmd = strs[0];
    const args = strs.slice(1);

    if (cmd === '-debug') {
      this.DebugEnabled = !this.DebugEnabled;
    }

    // 只在允许调试的时候才执行以下指令
    // commands that only work in debug mode below:
    if (!this.DebugEnabled) return;

    // ---- 常用命令 ----

    if (cmd === CMD.HELP) {
      for (const line of formatDebugHelp(args[0])) {
        print(`[Debug] ${line}`);
      }
      if (args[0] === undefined || args[0] === '') {
        Say(
          HeroList.GetHero(0),
          'Use -help <group> (general/hero/item/modifier/game/ai/perf/test/all); see console',
          false,
        );
      }
      return;
    }

    if (cmd === CMD.S) {
      const playerId = keys.playerid;
      const stuns = PlayerResource.GetStuns(playerId);
      const healing = PlayerResource.GetHealing(playerId);
      const damageTaken = PlayerHelper.GetDamageTaken(playerId);
      this.log(`控制：${stuns} 治疗：${healing} 承受伤害：${damageTaken}`);
    }
    if (cmd === CMD.D) {
      const playerId = keys.playerid;
      const damage = PlayerResource.GetRawPlayerDamage(playerId);
      this.log(`Player ${playerId} damage: ${damage}`);
    }

    if (cmd === CMD.V) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;
      const pos = hero.GetAbsOrigin();
      const vectorString = `Vector(${Math.floor(pos.x)}, ${Math.floor(pos.y)}, ${Math.floor(
        pos.z,
      )})`;
      this.log(`当前位置: ${vectorString}`);
    }
    if (cmd === CMD.M) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;
      const modifiers = hero.FindAllModifiers();
      for (const modifier of modifiers) {
        this.log(modifier.GetName());
      }
    }
    if (cmd === CMD.A) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;
      const abilities = hero.GetAbilityCount();
      this.log(`abilities: ${abilities}`);
      for (let i = 0; i < abilities; i++) {
        const ability = hero.GetAbilityByIndex(i);
        if (!ability) continue;
        this.log(ability.GetName());
      }
    }

    if (cmd === CMD.REFRESH_AI) {
      this.log(`REFRESH_AI`);
      registerAbilitySpecs();
      PlayerHelper.ForEachPlayer((playerId) => {
        const hero = PlayerResource.GetSelectedHeroEntity(playerId);
        if (!hero) return;
        this.removeModifierList(hero);
        GameRules.AI.EnableAI(hero);
      });
    }

    if (cmd === CMD.TIME) {
      this.log(`Time: ${Time()}`);
      this.log(`GameTime: ${GameRules.GetGameTime()}`);
      this.log(`GetDOTATime: ${GameRules.GetDOTATime(false, true)}`);
    }

    if (cmd === CMD.G) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;
      // 获得金钱经验技能升满
      hero.ModifyGold(99999, false, ModifyGoldReason.UNSPECIFIED);
      hero.AddExperience(99999, ModifyXpReason.UNSPECIFIED, false, true, 0);
      // refresh teleport
      hero.GetItemInSlot(15)?.EndCooldown();
    }

    if (cmd === CMD.G_ALL) {
      PlayerHelper.ForEachPlayer((playerId) => {
        const hero = PlayerResource.GetSelectedHeroEntity(playerId);
        if (!hero) return;
        // 获得金钱经验技能升满
        hero.ModifyGold(50000, false, ModifyGoldReason.UNSPECIFIED);
        hero.AddExperience(50000, ModifyXpReason.UNSPECIFIED, false, true, 0);
      });
    }

    if (cmd === CMD.L) {
      PlayerHelper.ForEachPlayer((playerId) => {
        const hero = PlayerResource.GetSelectedHeroEntity(playerId);
        if (!hero) return;
        // 升级 加钱
        hero.ModifyGold(5000, false, ModifyGoldReason.UNSPECIFIED);
        hero.AddExperience(5000, ModifyXpReason.UNSPECIFIED, false, true, 0);
      });
    }

    if (cmd === CMD.L_ALL) {
      for (let i = 0; i < 30; i++) {
        Timers.CreateTimer(i * 3, () => {
          PlayerHelper.ForEachPlayer((playerId) => {
            const hero = PlayerResource.GetSelectedHeroEntity(playerId);
            if (!hero) return;
            // 升级 加钱
            hero.HeroLevelUp(true);
            hero.ModifyGold(5000, false, ModifyGoldReason.UNSPECIFIED);
          });
        });
      }
    }

    if (cmd === CMD.BOT_THINKING_ENABLE) {
      GameRules.AI.BotTeam?.SetNativeThinking(true);
    }
    if (cmd === CMD.BOT_THINKING_DISABLE) {
      GameRules.AI.BotTeam?.SetNativeThinking(false);
    }

    handlePerfDebugCommand(cmd, args);
    handleTestDebugCommand(cmd, args, PlayerResource.GetSelectedHeroEntity(keys.playerid));

    // ---- item 替换装备命令 ----
    handleGlobalItemDebugCommand(cmd);
    if (cmd === CMD.ADD_ITEM_ALL) {
      const itemName = args[0];
      PlayerHelper.ForEachPlayer((playerId) => {
        const hero = PlayerResource.GetSelectedHeroEntity(playerId);
        if (!hero) return;
        hero.AddItemByName(itemName);
      });
    }
    if (cmd === CMD.RM_ITEM) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;
      const itemName = args[0];
      const item = hero.FindItemInInventory(itemName);
      UTIL_RemoveImmediate(item);
    }
    if (cmd === CMD.REPLACE_NEUTRAL_ITEM) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;
      const item = hero.GetItemInSlot(InventorySlot.NEUTRAL_ACTIVE_SLOT);
      if (item) {
        UTIL_RemoveImmediate(item);
      }
      const itemName = args[0];
      hero.AddItemByName(itemName);
    }
    if (cmd === CMD.REPLACE_ENHANCE_ITEM) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;
      const item = hero.GetItemInSlot(InventorySlot.NEUTRAL_PASSIVE_SLOT);
      if (item) {
        UTIL_RemoveImmediate(item);
      }
      const itemName = args[0];
      hero.AddItemByName(itemName);
    }

    if (cmd === CMD.REPLACE_ITEM_ALL) {
      const itemName = args[0];
      PlayerHelper.ForEachPlayer((playerId) => {
        const hero = PlayerResource.GetSelectedHeroEntity(playerId);
        if (!hero) return;
        for (let i = 0; i < 6; i++) {
          const item = hero.GetItemInSlot(i);
          if (item) {
            UTIL_RemoveImmediate(item);
          }
          hero.AddItemByName(itemName);
        }
      });
    }
    if (cmd === CMD.REPLACE_ITEM_LIST) {
      const itemNameList = [
        'item_beast_shield',
        'item_beast_shield',
        'item_beast_shield',
        'item_magic_crit_blade',
        'item_magic_crit_blade',
        'item_magic_crit_blade',
      ];
      PlayerHelper.ForEachPlayer((playerId) => {
        const hero = PlayerResource.GetSelectedHeroEntity(playerId);
        if (!hero) return;
        for (let i = 0; i < 6; i++) {
          const item = hero.GetItemInSlot(i);
          if (item) {
            UTIL_RemoveImmediate(item);
          }
          hero.AddItemByName(itemNameList[i]);
        }
      });
    }

    if (cmd === CMD.REMOVE_ITEM_ALL) {
      PlayerHelper.ForEachPlayer((playerId) => {
        const hero = PlayerResource.GetSelectedHeroEntity(playerId);
        if (!hero) return;
        for (let i = 0; i < 6; i++) {
          const item = hero.GetItemInSlot(i);
          if (item) {
            UTIL_RemoveImmediate(item);
          }
        }
      });
    }

    if (cmd === CMD.LOTTERY) {
      GameRules.Lottery.Ability.initLotteryAll();
    }

    if (cmd === CMD.END) {
      GameEnd.gameEndTriggered = false;
      GameEnd.settled = false;
      GameEnd.OnGameEnd(args[0] === '3' ? DotaTeam.BADGUYS : DotaTeam.GOODGUYS);
    }

    if (cmd === CMD.RELAY_SETTLE) {
      GameEnd.debugSettleCopies(Number(args[0] ?? 10));
    }

    if (cmd === CMD.UI_STATE) {
      CustomNetTables.SetTableValue('loading_status', 'loading_status', {
        status: Number(args[0] ?? 2),
        snapshotDate: '2026-11-20',
        dedicated: Number(args[1] ?? 0),
      });
      CustomNetTables.SetTableValue('ending_status', 'ending_status', {
        status: Number(args[2] ?? 2),
      });
    }

    if (cmd === CMD.RELAY_READ) {
      const count = Number(args[0] ?? 10);
      let done = 0;
      for (let i = 0; i < count; i++) {
        ApiClient.send(
          { method: HttpMethod.GET, path: ApiClient.PROBE_PATH, successFunc: () => undefined },
          (result) => {
            done++;
            print(`[RelayRead] ${done}/${count} status=${result.StatusCode}`);
          },
        );
      }
    }

    if (cmd === CMD.DISCONNECT) {
      EventPlayerDisconnect.Simulate(keys.playerid, Number(args[0] ?? 0));
    }

    if (cmd === CMD.TREASURE) {
      GameRules.Treasure.debugSpawnInitial();
    }

    if (cmd === CMD.PICK_ITEM) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;
      GameRules.Lottery.Item.onTriggered(hero);
    }

    if (cmd === CMD.KILL) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;

      killDebugUnit(hero);
    }

    if (cmd === CMD.KILL_ALL) {
      PlayerHelper.ForEachPlayer((playerId) => {
        const hero = PlayerResource.GetSelectedHeroEntity(playerId);
        if (!hero) return;
        killDebugUnit(hero);
      });
    }

    if (cmd === CMD.GET_KEY_V3) {
      const version = args[0];
      const key = GetDedicatedServerKeyV3(version);
      this.log(`${version}: ${key}`);
    }

    const modifierAction = matchModifierCommand(cmd);
    if (modifierAction !== undefined) {
      const modifierName = args[0];
      const modiferCount = 50;
      if (modifierAction === 'add') {
        const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
        if (hero) {
          hero.AddNewModifier(hero, undefined, modifierName, {});
        }
      } else if (modifierAction === 'remove') {
        const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
        if (hero) {
          hero.RemoveModifierByName(modifierName);
        }
      } else if (modifierAction === 'add_all') {
        PlayerHelper.ForEachPlayer((playerId) => {
          const hero = PlayerResource.GetSelectedHeroEntity(playerId);
          if (hero) {
            for (let i = 0; i < modiferCount; i++) {
              hero.AddNewModifier(hero, undefined, modifierName, {});
            }
          }
        });
      } else if (modifierAction === 'add_datadriven_all') {
        PlayerHelper.ForEachPlayer((playerId) => {
          const hero = PlayerResource.GetSelectedHeroEntity(playerId);
          if (hero) {
            for (let i = 0; i < modiferCount; i++) {
              ModifierHelper.applyItemDataDrivenModifier(hero, hero, modifierName);
            }
          }
        });
      } else if (modifierAction === 'remove_all') {
        PlayerHelper.ForEachPlayer((playerId) => {
          const hero = PlayerResource.GetSelectedHeroEntity(playerId);
          if (hero) {
            for (let i = 0; i < modiferCount; i++) {
              hero.RemoveModifierByName(modifierName);
            }
          }
        });
      }
    }

    // ---- 当前英雄相关 ----
    if (cmd === CMD.RESET_ABILITY) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;
      for (let i = 0; i < 16; i++) {
        const ability = hero.GetAbilityByIndex(i);
        if (ability) {
          ability.SetLevel(0);
        }
      }
    }
    if (cmd === CMD.REFRESH_BUYBACK) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;
      hero.SetBuybackCooldownTime(0);
    }
    if (cmd === CMD.DAMAGE_PURE) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;
      const damage = Number(args[0]);
      applyDebugPureDamage(hero, damage, false);
    }
    if (cmd === CMD.HP_LOSS) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;
      setUnitHealthFraction(hero, 0.1, false);
    }
    if (cmd === CMD.MP_LOSS) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;
      setUnitManaFraction(hero, 0.1, false);
    }
    if (cmd === CMD.STUN) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;
      const duration = Number(args[0] || 5);
      applyDebugControl(hero, 'stun', duration);
    }
    if (cmd === CMD.SILENCE) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;
      const duration = Number(args[0] || 5);
      applyDebugControl(hero, 'silence', duration);
    }
    if (cmd === CMD.ROOT) {
      const hero = PlayerResource.GetSelectedHeroEntity(keys.playerid);
      if (!hero) return;
      const duration = Number(args[0] || 5);
      applyDebugControl(hero, 'root', duration);
    }
  }

  log(message: string) {
    print(`[Debug] ${message}`);
    Say(HeroList.GetHero(0), message, false);
  }

  removeModifierList(hero: CDOTA_BaseNPC_Hero) {
    const modifierNames = [
      'modifier_item_aghanims_shard',
      'modifier_item_wings_of_haste_consumed',
      'modifier_item_ultimate_scepter_2_consumed',
    ];

    for (const modifierName of modifierNames) {
      if (hero.HasModifier(modifierName)) {
        hero.RemoveModifierByName(modifierName);
      }
    }
  }
}
