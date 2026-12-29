import { ActionMove } from '../../ai/action/action-move';
import { HeroUtil } from '../../ai/hero/hero-util';
import { Player } from '../../api/player';
import { modifier_debug_invulnerable } from '../../modifiers/debug/modifier_debug_invulnerable';
import { modifier_debug_manual_control } from '../../modifiers/debug/modifier_debug_manual_control';
import {
  applyDebugControl,
  applyDebugPureDamage,
  killDebugUnit,
  parsePositiveNumber,
  setUnitHealthFraction,
  setUnitManaFraction,
} from '../debug/debug-hero-actions';
import { spawnTargetDummy } from '../debug/debug-test-cmd';
import { PERF_CONFIG } from '../debug/perf-config';
import { EventNpcSpawned } from '../event/event-npc-spawned';
import { PlayerHelper } from '../helper/player-helper';
import { Lifesteal } from '../lifesteal/lifesteal';
import { ModifierEventHub } from '../modifier-event/modifier-event-hub';
import { PropertyController } from '../property/property_controller';
import { DebugDamageTracker, DebugDamageType } from './debug-damage-tracker';
import { advanceLevels, canUpgrade } from './debug-panel-levels';
import { DebugSeatTracker, SeatProbe } from './debug-panel-seats';
import {
  calculateAttackInterval,
  calculateCooldownReductionPct,
  calculateMagicalEhp,
  calculatePhysicalEhp,
  formatAccountPropertyBonus,
  resolveKvNumber,
} from './debug-stats-calc';

// Match the default hero in the engine's demo panel.
const DEFAULT_SPAWN_HERO_ID = 18;
const DEFAULT_CONTROL_DURATION = 5;
const DEFAULT_DAMAGE_AMOUNT = 500;
const DAMAGE_PRUNE_INTERVAL = 30;

interface StrEventData extends Partial<DebugPanelSpawnEventData>, Partial<DebugPanelMoveEventData> {
  PlayerID: PlayerID;
  str: string;
}

interface SpawnedHero {
  hero: CDOTA_BaseNPC_Hero;
  kind: 'manual' | 'bot';
  team: DotaTeam;
  fakePlayerId?: PlayerID;
  removing?: boolean;
}

interface SavedInventoryItem {
  slot: InventorySlot;
  name: string;
  charges: number;
  secondaryCharges: number;
  combineLocked: boolean;
  cooldownRemaining: number;
}

/**
 * 英雄调试面板服务端逻辑，仅在 Tools 模式启用。
 * 替代原 game/scripts/vscripts/eyeherodemo/demo_core.lua + demo_events.lua。
 */
export class HeroDebugPanel {
  // 每个真人玩家当前主英雄的 entindex，用于英雄替换时清理旧面板条目。
  private playerHeroEntIndex = new Map<PlayerID, EntityIndex>();
  // 已创建调试面板 HUD 的玩家，避免重复创建。
  private hudCreatedPlayers = new Set<PlayerID>();
  private readonly spawnedHeroes = new Map<EntityIndex, SpawnedHero>();
  private readonly seatTracker = new DebugSeatTracker();
  private readonly damageTracker = new DebugDamageTracker();
  // DebugCreateUnit spawns a hero at most once per fake client seat.
  private readonly debugSpawnedSeats = new Set<PlayerID>();
  private readonly seatProbe: SeatProbe = {
    isValidPlayerId: (id) => PlayerResource.IsValidPlayerID(id),
    getTeam: (id) => PlayerResource.GetTeam(id),
    hasPlayer: (id) => {
      const player = PlayerResource.GetPlayer(id);
      return player !== undefined && !player.IsNull();
    },
  };

  constructor() {
    if (!IsInToolsMode()) {
      return;
    }

    GameRules.SetUseUniversalShopMode(true);

    this.registerButtonListeners();

    CustomGameEventManager.RegisterListener<DebugPanelAddToUnitEventData>(
      'debug_panel_add_to_unit',
      (_userId, event) => this.onAddToUnit(event),
    );
    CustomGameEventManager.RegisterListener<DebugPanelHeroActionEventData>(
      'debug_panel_hero_action',
      (_userId, event) => this.onHeroAction(event),
    );
    CustomGameEventManager.RegisterListener<DebugPanelRequestStatsEventData>(
      'debug_panel_request_stats',
      (_userId, event) => this.onRequestStats(event),
    );
    CustomGameEventManager.RegisterListener<DebugPanelPrintStatsEventData>(
      'debug_panel_print_stats',
      (_userId, event) => this.onPrintStats(event),
    );

    // Mount the 5-second damage window only in interactive Tools sessions, never during perf runs or live matches.
    if (PERF_CONFIG === undefined) {
      ModifierEventHub.RegisterGlobalDamageTap(this, (event) => this.onGlobalDamage(event));
      Timers.CreateTimer(DAMAGE_PRUNE_INTERVAL, () => {
        this.damageTracker.pruneAll(GameRules.GetGameTime());
        return DAMAGE_PRUNE_INTERVAL;
      });
    }

    ListenToGameEvent('npc_spawned', (keys) => this.onNpcSpawned(keys), this);
    ListenToGameEvent('dota_on_hero_finish_spawn', (keys) => this.onHeroFinishSpawn(keys), this);
  }

  private registerButtonListeners(): void {
    // 生成英雄到指定队伍
    this.onStr('SpawnToTeamButtonPressed', (e) => this.onSpawnToTeam(e));
    this.onStr('DummyTargetButtonPressed', (e) => this.onSpawnDummyTarget(e));

    // 选择待生成英雄
    this.onStr('SelectSpawnHeroButtonPressed', (e) => this.onSelectSpawnHero(e));
    this.onStr('SelectMainHeroButtonPressed', (e) => this.onSelectMainHero(e));
    this.onStr('RequestInitialSpawnHeroID', () => this.sendSpawnHeroId(DEFAULT_SPAWN_HERO_ID));

    // 编辑所选单位（payload.str 为目标 entindex）
    this.onStr('RefreshHero', (e) => this.refreshUnit(this.getUnit(tonumber(e.str))));
    this.onStr('LevelUpHero', (e) => this.withHero(e, (h) => this.levelUpHero(h)));
    this.onStr('MaxLevelUpHero', (e) => this.withHero(e, (h) => this.maxLevelHero(h)));
    this.onStr('ScepterHero', (e) => this.withHero(e, (h) => this.grantScepter(h)));
    this.onStr('ShardHero', (e) => this.withHero(e, (h) => this.grantShard(h)));
    this.onStr('ResetHero', (e) => this.onResetHero(e));
    this.onStr('LogModifiersButtonPressed', (e) => this.onLogModifiers(e));
    this.onStr('RemoveHeroButtonPressed', (e) => this.onRemoveHero(e));
    this.onStr('InvulnOnHero', (e) => this.withHero(e, (h) => this.setInvulnerable(h, true)));
    this.onStr('InvulnOffHero', (e) => this.withHero(e, (h) => this.setInvulnerable(h, false)));
    this.onStr('ToggleInvulnerabilityHero', (e) =>
      this.withHero(e, (h) =>
        this.setInvulnerable(h, !h.HasModifier(modifier_debug_invulnerable.name)),
      ),
    );

    // 全局调试开关
    this.onStr('FreeSpellsButtonPressed', () => this.toggleFreeSpells());
    this.onStr('RefreshButtonPressed', () => SendToServerConsole('dota_dev hero_refresh'));
    this.onStr('ToggleDayNight', () => this.toggleDayNight());

    this.onStr('MoveToCoordPressed', (e) => this.onMoveToCoord(e));
    this.onStr('SpawnTreasureAtCoordPressed', (e) => this.onSpawnTreasure(e));

    // 生成符文
    this.onStr('SpawnRuneDoubleDamagePressed', (e) => this.spawnRune(e, RuneType.DOUBLEDAMAGE));
    this.onStr('SpawnRuneHastePressed', (e) => this.spawnRune(e, RuneType.HASTE));
    this.onStr('SpawnRuneIllusionPressed', (e) => this.spawnRune(e, RuneType.ILLUSION));
    this.onStr('SpawnRuneInvisibilityPressed', (e) => this.spawnRune(e, RuneType.INVISIBILITY));
    this.onStr('SpawnRuneRegenerationPressed', (e) => this.spawnRune(e, RuneType.REGENERATION));
    this.onStr('SpawnRuneArcanePressed', (e) => this.spawnRune(e, RuneType.ARCANE));
  }

  private onStr(eventName: string, handler: (event: StrEventData) => void): void {
    CustomGameEventManager.RegisterListener<StrEventData>(eventName, (_userId, event) => {
      handler(event);
      EmitGlobalSound('UI.Button.Pressed');
    });
  }

  private getUnit(entIndex: number | undefined): CDOTA_BaseNPC | undefined {
    if (entIndex === undefined || entIndex <= 0 || entIndex !== Math.floor(entIndex)) {
      return undefined;
    }
    const entity = EntIndexToHScript(entIndex as EntityIndex);
    if (entity && !entity.IsNull() && entity.IsBaseNPC() && !IsMarkedForDeletion(entity)) {
      return entity;
    }
    return undefined;
  }

  private withHero(event: StrEventData, action: (hero: CDOTA_BaseNPC_Hero) => void): void {
    const unit = this.getUnit(tonumber(event.str));
    if (unit?.IsHero()) action(unit);
  }

  private showError(playerId: PlayerID, message: string): void {
    const player = PlayerResource.GetPlayer(playerId);
    if (player) {
      CustomGameEventManager.Send_ServerToPlayer<'display_custom_error'>(
        player,
        'display_custom_error',
        {
          message,
        },
      );
    }
  }

  // 打印选中单位所有 modifier（对任意单位有效）。
  private onLogModifiers(event: StrEventData): void {
    const entIndex = tonumber(event.str);
    if (entIndex === undefined) {
      return;
    }
    const unit = EntIndexToHScript(entIndex as EntityIndex) as CDOTA_BaseNPC | undefined;
    if (!unit || unit.IsNull()) {
      return;
    }
    const unitName = unit.GetUnitName();
    print(`[DebugPanel] --- Modifiers of ${unitName} (entindex ${entIndex}) ---`);
    const modifiers = unit.FindAllModifiers();
    for (const modifier of modifiers) {
      const name = modifier.GetName();
      const stackCount = modifier.GetStackCount();
      const remainingTime = modifier.GetRemainingTime();
      const stackStr = stackCount > 0 ? ` x${stackCount}` : '';
      const timeStr = remainingTime > 0 ? ` (${remainingTime.toFixed(1)}s)` : '';
      print(`[DebugPanel]   ${name}${stackStr}${timeStr}`);
    }
    const count = modifiers.length;
    print(`[DebugPanel] --- Total: ${count} modifiers ---`);
  }

  private getSelectedHero(playerId: PlayerID): CDOTA_BaseNPC_Hero | undefined {
    const hero = PlayerResource.GetSelectedHeroEntity(playerId);
    return hero && !hero.IsNull() ? hero : undefined;
  }

  // -------------------------------------------------------------------------
  // 生成英雄
  // -------------------------------------------------------------------------

  private onSpawnToTeam(event: StrEventData): void {
    const playerId = event.PlayerID;
    const team = tonumber(event.str) ?? PlayerResource.GetTeam(playerId);
    const heroName = Convars.GetStr('dota_hero_demo_default_enemy');

    if (event.with_ai === 1) {
      if (
        (team !== DotaTeam.GOODGUYS && team !== DotaTeam.BADGUYS) ||
        heroName === undefined ||
        heroName === ''
      ) {
        this.showError(playerId, '#debug_panel_error_bot_add');
        return;
      }
      this.spawnDebugBot(playerId, heroName, team);
      return;
    }

    const player = PlayerResource.GetPlayer(playerId);
    if (!player || heroName === undefined || heroName === '') return;
    const selectedHero = this.getSelectedHero(playerId);
    const playerTeam = PlayerResource.GetTeam(playerId);
    const spawnLoc =
      team === playerTeam
        ? selectedHero?.GetAbsOrigin()
        : (this.getTeamSpawnPosition(team) ?? selectedHero?.GetAbsOrigin());
    if (!spawnLoc) return;
    this.spawnDebugHero(player, playerId, heroName, team, spawnLoc);
  }

  private getTeamSpawnPosition(team: DotaTeam): Vector | undefined {
    const spawnClass =
      team === DotaTeam.GOODGUYS
        ? 'info_player_start_goodguys'
        : team === DotaTeam.BADGUYS
          ? 'info_player_start_badguys'
          : undefined;
    if (spawnClass !== undefined) {
      const start = Entities.FindByClassname(undefined, spawnClass);
      if (start && !start.IsNull()) {
        return start.GetAbsOrigin();
      }
    }
    const fountain = HeroUtil.GetTeamFountainPosition(team);
    if (fountain) {
      return fountain;
    }
    if (team === DotaTeam.GOODGUYS) return ActionMove.posRadiantBase;
    if (team === DotaTeam.BADGUYS) return ActionMove.posDireBase;
    return undefined;
  }

  private findFakePlayerIdForHero(
    hero: CDOTA_BaseNPC_Hero,
    requesterId: PlayerID,
  ): PlayerID | undefined {
    const directId = hero.GetPlayerID();
    if (
      directId !== requesterId &&
      PlayerResource.IsValidPlayerID(directId) &&
      PlayerResource.IsFakeClient(directId)
    ) {
      return directId;
    }
    for (let id = 0 as PlayerID; id < DOTA_MAX_TEAM_PLAYERS; id++) {
      if (
        id !== requesterId &&
        PlayerResource.IsValidPlayerID(id) &&
        PlayerResource.IsFakeClient(id) &&
        PlayerResource.GetSelectedHeroEntity(id) === hero
      ) {
        return id;
      }
    }
    return undefined;
  }

  private spawnDebugBot(playerId: PlayerID, heroName: string, team: DotaTeam): void {
    if (
      !this.seatTracker.hasCapacity(
        team,
        PlayerResource.GetPlayerCountForTeam(team),
        GameRules.GetCustomGameTeamMaxPlayers(team),
        this.seatProbe,
      )
    ) {
      this.showError(playerId, '#debug_panel_error_team_full');
      return;
    }
    const [ok, hero] = pcall(function (this: void) {
      return GameRules.AddBotPlayerWithEntityScript(heroName, `Debug ${heroName}`, team, '', false);
    });
    if (!ok || !hero || hero.IsNull()) {
      print(`[DebugPanel] Could not add ${heroName} to team ${team}`);
      this.showError(playerId, '#debug_panel_error_bot_add');
      return;
    }
    const botId = hero.GetPlayerID();
    const fakePlayerId = PlayerResource.IsValidPlayerID(botId) ? botId : undefined;
    if (fakePlayerId !== undefined) {
      this.seatTracker.markOccupied(fakePlayerId);
    }
    this.spawnedHeroes.set(hero.GetEntityIndex(), {
      hero,
      kind: 'bot',
      team,
      fakePlayerId,
    });
  }

  // 在指定位置创建一个由调试玩家手动控制的英雄。
  private spawnDebugHero(
    player: CDOTAPlayerController,
    playerId: PlayerID,
    heroName: string,
    team: DotaTeam,
    spawnLoc: Vector,
    savedItems?: SavedInventoryItem[],
  ): void {
    const spawnGroup = DebugCreateUnit(player, heroName, team, false, (spawned) => {
      const hero = spawned as CDOTA_BaseNPC_Hero;
      // Capture the fake client slot before binding the hero to the operator.
      const fakePlayerId = this.findFakePlayerIdForHero(hero, playerId);
      if (fakePlayerId !== undefined) {
        this.seatTracker.markOccupied(fakePlayerId);
        this.debugSpawnedSeats.add(fakePlayerId);
      }
      this.setupManualHero(hero, player, playerId, team, spawnLoc, fakePlayerId, savedItems);
    });
    if (spawnGroup === 0) {
      this.showError(playerId, '#debug_panel_error_team_full');
      return;
    }

    const reusedSeat = this.seatTracker.takeReconnectedSeat(this.seatProbe);
    if (reusedSeat !== undefined && this.debugSpawnedSeats.has(reusedSeat)) {
      PrecacheUnitByNameAsync(heroName, () =>
        this.spawnManualHeroOnSeat(
          reusedSeat,
          player,
          playerId,
          heroName,
          team,
          spawnLoc,
          savedItems,
        ),
      );
    }
  }

  private spawnManualHeroOnSeat(
    seatId: PlayerID,
    player: CDOTAPlayerController,
    playerId: PlayerID,
    heroName: string,
    team: DotaTeam,
    spawnLoc: Vector,
    savedItems?: SavedInventoryItem[],
  ): void {
    const [ok, hero] = pcall(function (this: void) {
      const seat = PlayerResource.GetPlayer(seatId);
      if (!seat) return undefined;
      const created = CreateHeroForPlayer(heroName, seat);
      if (created && !created.IsNull()) {
        pcall(function (this: void) {
          seat.SetAssignedHeroEntity(created);
        });
      }
      return created;
    });
    if (!ok || !hero || hero.IsNull()) {
      print(`[DebugPanel] Could not add ${heroName} to seat ${seatId}`);
      this.showError(playerId, '#debug_panel_error_hero_add');
      this.releaseManualSeat(seatId, team);
      return;
    }
    this.setupManualHero(hero, player, playerId, team, spawnLoc, seatId, savedItems);
  }

  private setupManualHero(
    hero: CDOTA_BaseNPC_Hero,
    player: CDOTAPlayerController,
    playerId: PlayerID,
    team: DotaTeam,
    spawnLoc: Vector,
    fakePlayerId: PlayerID | undefined,
    savedItems?: SavedInventoryItem[],
  ): void {
    this.spawnedHeroes.set(hero.GetEntityIndex(), {
      hero,
      kind: 'manual',
      team,
      fakePlayerId,
    });
    // Keep the regular spawn setup from taking control of this unit.
    hero.AddNewModifier(hero, undefined, modifier_debug_manual_control.name, {});

    FindClearSpaceForUnit(hero, spawnLoc, false);
    hero.SetRespawnPosition(spawnLoc);
    // 绑定到操作者，使其手动控制、不被 bot AI 接管。
    hero.SetOwner(player);
    hero.SetPlayerID(playerId);
    hero.SetControllableByPlayer(playerId, false);
    hero.RemoveModifierByName('modifier_rooted');
    // 关闭自动索敌并立刻 Hold，保持静止等待玩家操作。
    hero.SetAcquisitionRange(0);
    hero.SetIdleAcquire(false);
    hero.Hold();
    if (savedItems !== undefined) {
      this.restoreInventory(hero, savedItems);
    }
  }

  private onSpawnDummyTarget(event: StrEventData): void {
    const target = this.getUnit(tonumber(event.str)) ?? this.getSelectedHero(event.PlayerID);
    if (!target) {
      return;
    }
    const spawnPos = target.GetAbsOrigin().__add(target.GetForwardVector().__mul(200));
    spawnPos.z = GetGroundHeight(spawnPos, undefined);
    spawnTargetDummy(event.PlayerID, spawnPos);
  }

  private onSelectSpawnHero(event: StrEventData): void {
    const heroId = tonumber(event.str);
    if (heroId === undefined) {
      return;
    }
    this.sendSpawnHeroId(heroId);
  }

  private onSelectMainHero(event: StrEventData): void {
    const heroId = tonumber(event.str);
    if (heroId === undefined) {
      return;
    }
    const heroName = DOTAGameManager.GetHeroUnitNameByID(heroId);
    CustomGameEventManager.Send_ServerToAllClients<{ hero_id: number; hero_name: string }>(
      'set_main_hero_id',
      { hero_id: heroId, hero_name: heroName },
    );
  }

  private sendSpawnHeroId(heroId: number): void {
    const heroName = DOTAGameManager.GetHeroUnitNameByID(heroId);
    Convars.SetStr('dota_hero_demo_default_enemy', heroName);
    CustomGameEventManager.Send_ServerToAllClients<{ hero_id: number; hero_name: string }>(
      'set_spawn_hero_id',
      { hero_id: heroId, hero_name: heroName },
    );
  }

  // -------------------------------------------------------------------------
  // 编辑所选单位
  // -------------------------------------------------------------------------

  private levelUpHero(hero: CDOTA_BaseNPC_Hero): void {
    hero.HeroLevelUp(true);
    hero.ModifyGold(5000, false, ModifyGoldReason.UNSPECIFIED);
  }

  private refreshUnit(unit: CDOTA_BaseNPC | undefined): void {
    if (!unit) return;
    if (unit.IsAlive()) {
      unit.SetHealth(unit.GetMaxHealth());
      unit.SetMana(unit.GetMaxMana());
    }
    for (let i = 0; i < unit.GetAbilityCount(); i++) {
      unit.GetAbilityByIndex(i)?.EndCooldown();
    }
    if (unit.HasInventory()) {
      for (let slot = InventorySlot.SLOT_1; slot <= InventorySlot.NEUTRAL_PASSIVE_SLOT; slot++) {
        unit.GetItemInSlot(slot)?.EndCooldown();
      }
    }
  }

  private maxLevelHero(hero: CDOTA_BaseNPC_Hero): void {
    hero.ModifyGold(99999, false, ModifyGoldReason.UNSPECIFIED);
    // Refresh the TP scroll so the tester can leave the fountain right away.
    hero.GetItemInSlot(InventorySlot.TP_SCROLL)?.EndCooldown();
    advanceLevels(
      () => hero.GetLevel(),
      GameRules.Option.maxLevel,
      () => hero.HeroLevelUp(false),
    );
    const abilityCount = hero.GetAbilityCount();
    for (let i = 0; i < abilityCount; i++) {
      const ability = hero.GetAbilityByIndex(i);
      // Leave talent choices and innate scaling to the engine.
      if (
        !ability ||
        ability.IsAttributeBonus() ||
        ability.GetAbilityType() === AbilityTypes.ATTRIBUTES
      )
        continue;
      advanceLevels(
        () => ability.GetLevel(),
        ability.GetMaxLevel(),
        () => {
          if (
            !ability.IsHidden() &&
            canUpgrade(ability.CanAbilityBeUpgraded(), AbilityLearnResult.CAN_BE_UPGRADED)
          ) {
            hero.UpgradeAbility(ability);
          }
        },
      );
    }
  }

  private grantScepter(hero: CDOTA_BaseNPC_Hero): void {
    if (!hero.HasModifier('modifier_item_ultimate_scepter_consumed')) {
      hero.AddItemByName('item_ultimate_scepter_2');
    }
  }

  private grantShard(hero: CDOTA_BaseNPC_Hero): void {
    if (!hero.HasModifier('modifier_item_aghanims_shard')) {
      hero.AddItemByName('item_aghanims_shard');
    }
  }

  private onAddToUnit(event: DebugPanelAddToUnitEventData & { PlayerID: PlayerID }): void {
    const hero = this.getUnit(event.entindex);
    if (!hero?.IsHero()) {
      this.showError(event.PlayerID, '#debug_panel_error_target_hero');
      return;
    }
    if (event.kind !== 'item' && event.kind !== 'ability') return;

    const name = event.name?.trim();
    const isItem = event.kind === 'item';
    const [ok, added] = pcall(function (this: void) {
      if (name === undefined || name === '' || name.startsWith('item_') !== isItem)
        return undefined;
      const definition = GetAbilityKeyValuesByName(name) as object | undefined;
      if (!definition || Object.keys(definition).length === 0) return undefined;
      return isItem ? hero.AddItemByName(name) : hero.AddAbility(name);
    });
    if (!ok || !added || added.IsNull()) {
      this.showError(
        event.PlayerID,
        isItem ? '#debug_panel_error_item' : '#debug_panel_error_ability',
      );
    }
  }

  private onHeroAction(event: DebugPanelHeroActionEventData & { PlayerID: PlayerID }): void {
    const unit = this.getUnit(event.entindex);
    if (!unit) {
      this.showError(event.PlayerID, '#debug_panel_error_target_unit');
      return;
    }

    const action = event.action;
    if (action === 'stun' || action === 'silence' || action === 'root') {
      const duration = parsePositiveNumber(event.value, DEFAULT_CONTROL_DURATION);
      if (duration === undefined) {
        this.showError(event.PlayerID, '#debug_panel_error_invalid_duration');
        return;
      }
      applyDebugControl(unit, action, duration);
      return;
    }

    if (action === 'hp_10') {
      setUnitHealthFraction(unit, 0.1, true);
      return;
    }

    if (action === 'mp_10') {
      setUnitManaFraction(unit, 0.1, true);
      return;
    }

    if (action === 'damage') {
      const damage = parsePositiveNumber(event.value, DEFAULT_DAMAGE_AMOUNT);
      if (damage === undefined) {
        this.showError(event.PlayerID, '#debug_panel_error_invalid_damage');
        return;
      }
      applyDebugPureDamage(unit, damage, true);
      return;
    }

    if (action === 'kill') {
      killDebugUnit(unit);
    }
  }

  private onGlobalDamage(event: ModifierInstanceEvent): void {
    const now = GameRules.GetGameTime();
    const attacker = event.attacker;
    const victim = event.unit;
    const attackerId = attacker && !attacker.IsNull() ? attacker.entindex() : undefined;
    const victimId = victim && !victim.IsNull() ? victim.entindex() : undefined;
    const damageType: DebugDamageType =
      event.damage_type === DamageTypes.PHYSICAL
        ? 'physical'
        : event.damage_type === DamageTypes.MAGICAL
          ? 'magical'
          : 'pure';
    this.damageTracker.record(now, attackerId, victimId, event.damage, damageType);
  }

  private onRequestStats(event: DebugPanelRequestStatsEventData & { PlayerID: PlayerID }): void {
    const player = PlayerResource.GetPlayer(event.PlayerID);
    if (!player) return;

    const unit = this.getUnit(event.entindex);
    if (!unit) {
      CustomGameEventManager.Send_ServerToPlayer(player, 'debug_panel_stats_update', {
        valid: 0,
      });
      return;
    }

    const maxHealth = unit.GetMaxHealth();
    const armor = unit.GetPhysicalArmorValue(false);
    const magicResist = unit.Script_GetMagicalArmorValue(undefined as unknown as object);
    const incomingDamagePct = this.readIncomingDamagePct(unit);
    const ehpPhysical = calculatePhysicalEhp(maxHealth, armor, incomingDamagePct) ?? -1;
    const ehpMagical = calculateMagicalEhp(maxHealth, magicResist, incomingDamagePct) ?? -1;
    const attackInterval = calculateAttackInterval(
      unit.GetSecondsPerAttack(false),
      unit.GetAttacksPerSecond(false),
    );
    const cooldownReductionPct = calculateCooldownReductionPct(unit.GetCooldownReduction());
    const castRangeBonus = Math.round(unit.GetCastRangeBonus());
    const lifesteal = Lifesteal.Get(unit);
    const damageSummary = this.damageTracker.getSummary(unit.entindex(), GameRules.GetGameTime());

    const properties: DebugPanelStatsProperty[] = [];
    if (
      unit.IsHero() &&
      !unit.HasModifier(modifier_debug_manual_control.name) &&
      PlayerHelper.IsHumanPlayer(unit)
    ) {
      const steamId = PlayerResource.GetSteamAccountID(unit.GetPlayerOwnerID());
      const rawProps = Player.playerInfoMap.get(steamId.toString())?.properties ?? [];
      for (const active of PropertyController.GetActiveHeroProperties(unit, rawProps)) {
        const value = formatAccountPropertyBonus(active.name, active.activeLevel);
        if (value !== undefined) {
          properties.push({ name: active.name, value });
        }
      }
    }

    const modifiers: DebugPanelStatsModifier[] = [];
    for (const modifier of unit.FindAllModifiers()) {
      if (modifier.IsNull()) continue;
      const remainingTime = modifier.GetRemainingTime();
      const remaining =
        modifier.GetDuration() <= 0 || remainingTime <= 0
          ? -1
          : Math.round(remainingTime * 10) / 10;
      modifiers.push({
        name: modifier.GetName(),
        stacks: modifier.GetStackCount(),
        remaining,
      });
    }

    CustomGameEventManager.Send_ServerToPlayer(player, 'debug_panel_stats_update', {
      valid: 1,
      entindex: unit.entindex(),
      unitName: unit.GetUnitName(),
      ehpPhysical,
      ehpMagical,
      attackInterval,
      cooldownReductionPct,
      castRangeBonus,
      attackLifesteal: Math.round(lifesteal.attack * 10) / 10,
      spellLifesteal: Math.round(lifesteal.spell * 10) / 10,
      dealtPhysical: damageSummary.dealtPhysical,
      dealtMagical: damageSummary.dealtMagical,
      dealtPure: damageSummary.dealtPure,
      takenDamage: damageSummary.takenTotal,
      properties,
      modifiers,
    });
  }

  private onPrintStats(event: DebugPanelPrintStatsEventData & { PlayerID: PlayerID }): void {
    const text = event.text ?? '';
    if (text === '') return;
    for (const line of text.split('\n')) {
      print(`[DebugPanel] ${line}`);
    }
  }

  // Sums static DataDriven MODIFIER_PROPERTY_INCOMING_DAMAGE_PERCENTAGE values readable from KV;
  // C++ vanilla modifiers and event-conditional Lua callbacks do not expose an engine getter.
  private readIncomingDamagePct(unit: CDOTA_BaseNPC): number {
    let total = 0;
    for (const modifier of unit.FindAllModifiers()) {
      if (modifier.IsNull()) continue;
      const ability = modifier.GetAbility();
      if (!ability || ability.IsNull()) continue;
      const kv = GetAbilityKeyValuesByName(ability.GetAbilityName()) as
        | { Modifiers?: Record<string, { Properties?: Record<string, unknown> }> }
        | undefined;
      const raw =
        kv?.Modifiers?.[modifier.GetName()]?.Properties
          ?.MODIFIER_PROPERTY_INCOMING_DAMAGE_PERCENTAGE;
      if (raw !== undefined) {
        total += resolveKvNumber(raw, (key) => ability.GetSpecialValueFor(key));
      }
    }
    return total;
  }

  private snapshotInventory(hero: CDOTA_BaseNPC_Hero): SavedInventoryItem[] {
    const items: SavedInventoryItem[] = [];
    for (let slot = InventorySlot.SLOT_1; slot <= InventorySlot.NEUTRAL_PASSIVE_SLOT; slot++) {
      const item = hero.GetItemInSlot(slot);
      if (!item || item.IsNull()) continue;
      items.push({
        slot,
        name: item.GetAbilityName(),
        charges: item.GetCurrentCharges(),
        secondaryCharges: item.GetSecondaryCharges(),
        combineLocked: item.IsCombineLocked(),
        cooldownRemaining: item.GetCooldownTimeRemaining(),
      });
    }
    return items;
  }

  private restoreInventory(hero: CDOTA_BaseNPC_Hero, items: SavedInventoryItem[]): void {
    // Clear starter items (such as the default TP scroll) so the snapshot restores exact charges.
    for (let slot = InventorySlot.SLOT_1; slot <= InventorySlot.NEUTRAL_PASSIVE_SLOT; slot++) {
      const existing = hero.GetItemInSlot(slot);
      if (existing && !existing.IsNull()) {
        UTIL_RemoveImmediate(existing);
      }
    }

    const created: Array<{ item: CDOTA_Item; entry: SavedInventoryItem }> = [];
    for (const entry of items) {
      const item = CreateItem(entry.name, undefined, undefined);
      if (!item || item.IsNull()) continue;
      item.SetCombineLocked(true);
      item.SetPurchaser(hero);
      const added = hero.AddItem(item);
      if (!added || added.IsNull()) {
        UTIL_RemoveImmediate(item);
        continue;
      }
      if (added.GetCurrentCharges() !== entry.charges) {
        added.SetCurrentCharges(entry.charges);
      }
      if (added.GetSecondaryCharges() !== entry.secondaryCharges) {
        added.SetSecondaryCharges(entry.secondaryCharges);
      }
      created.push({ item: added, entry });

      if (entry.slot <= InventorySlot.STASH_6) {
        const landedSlot = this.findItemSlot(hero, added);
        if (landedSlot !== undefined && landedSlot !== entry.slot) {
          hero.SwapItems(landedSlot, entry.slot);
        }
      }
    }

    for (const { item, entry } of created) {
      if (item.IsNull()) continue;
      item.SetCombineLocked(entry.combineLocked);
      if (entry.cooldownRemaining > 0) {
        item.StartCooldown(entry.cooldownRemaining);
      } else {
        item.EndCooldown();
      }
    }

    // Clear engine-applied post-spawn or slot-swap cooldowns (e.g. TP scroll) for ready items.
    Timers.CreateTimer(0, () => {
      for (const { item, entry } of created) {
        if (item.IsNull()) continue;
        if (entry.cooldownRemaining <= 0 && item.GetCooldownTimeRemaining() > 0) {
          item.EndCooldown();
        }
      }
    });
  }

  private findItemSlot(hero: CDOTA_BaseNPC_Hero, target: CDOTA_Item): InventorySlot | undefined {
    for (let slot = InventorySlot.SLOT_1; slot <= InventorySlot.NEUTRAL_PASSIVE_SLOT; slot++) {
      if (hero.GetItemInSlot(slot) === target) {
        return slot;
      }
    }
    return undefined;
  }

  private clearHeroTomeTable(heroName: string): void {
    CustomNetTables.SetTableValue('player_tome_table', `str_tome_${heroName}`, { str: 0 });
    CustomNetTables.SetTableValue('player_tome_table', `agi_tome_${heroName}`, { agi: 0 });
    CustomNetTables.SetTableValue('player_tome_table', `int_tome_${heroName}`, { int: 0 });
  }

  private hasOtherHeroWithName(excluded: CDOTA_BaseNPC_Hero, heroName: string): boolean {
    for (const other of HeroList.GetAllHeroes()) {
      if (
        other !== excluded &&
        !other.IsNull() &&
        other.IsRealHero() &&
        other.GetUnitName() === heroName
      ) {
        return true;
      }
    }
    return false;
  }

  private onResetHero(event: StrEventData): void {
    const unit = this.getUnit(tonumber(event.str));
    if (!unit?.IsHero()) {
      this.showError(event.PlayerID, '#debug_panel_error_target_hero');
      return;
    }
    this.resetHero(event.PlayerID, unit);
  }

  /** Resets a hero to level 1 with fresh abilities and cleared consumed/lottery states while keeping gold, position, items, and account attributes. */
  private resetHero(requesterId: PlayerID, hero: CDOTA_BaseNPC_Hero): void {
    const isRealHero: boolean = hero.IsRealHero();
    const isClone: boolean = hero.IsClone();
    const isTempestDouble: boolean = hero.IsTempestDouble();
    if (!isRealHero || isClone || isTempestDouble) {
      this.showError(requesterId, '#debug_panel_error_reset_denied');
      return;
    }

    // Panel-spawned manual heroes share the operator's PlayerID and must never invoke ReplaceHeroWith.
    if (hero.HasModifier(modifier_debug_manual_control.name)) {
      this.resetManualHero(requesterId, hero);
      return;
    }

    this.resetAssignedHero(requesterId, hero);
  }

  private resetManualHero(requesterId: PlayerID, hero: CDOTA_BaseNPC_Hero): void {
    const entIndex = hero.GetEntityIndex();
    const entry = this.spawnedHeroes.get(entIndex);
    const player = hero.GetPlayerOwner() ?? PlayerResource.GetPlayer(requesterId);
    if (!player) {
      this.showError(requesterId, '#debug_panel_error_reset_failed');
      return;
    }

    const playerId = hero.GetPlayerID();
    const heroName = hero.GetUnitName();
    const team = hero.GetTeamNumber();
    const spawnLoc = hero.GetAbsOrigin();
    const savedItems = this.snapshotInventory(hero);
    if (!this.hasOtherHeroWithName(hero, heroName)) {
      this.clearHeroTomeTable(heroName);
    }

    const seatId = entry?.fakePlayerId;
    if (seatId === undefined) {
      if (entry) {
        this.removeSpawnedHero(entIndex, entry);
      } else {
        this.cleanupHeroEntity(entIndex, hero);
      }
      this.spawnDebugHero(player, playerId, heroName, team, spawnLoc, savedItems);
      return;
    }

    // Replacing on the fake client seat resets its PlayerResource scoreboard level to 1.
    if (
      seatId !== playerId &&
      PlayerResource.IsValidPlayerID(seatId) &&
      PlayerResource.IsFakeClient(seatId)
    ) {
      EventNpcSpawned.BeginDebugHeroReset(seatId);
      const [ok] = pcall(function (this: void) {
        PlayerResource.ReplaceHeroWithNoTransfer(seatId, heroName, 0, 0);
      });
      const replaced = PlayerResource.GetSelectedHeroEntity(seatId);
      if (ok && replaced && !replaced.IsNull() && replaced !== hero) {
        Timers.CreateTimer(0.2, () => {
          EventNpcSpawned.EndDebugHeroReset(seatId);
        });
        this.cleanupHeroEntity(entIndex, hero);
        this.setupManualHero(replaced, player, playerId, team, spawnLoc, seatId, savedItems);
        return;
      }
      EventNpcSpawned.EndDebugHeroReset(seatId);
    }

    this.cleanupHeroEntity(entIndex, hero);
    this.spawnManualHeroOnSeat(seatId, player, playerId, heroName, team, spawnLoc, savedItems);
  }

  private resetAssignedHero(requesterId: PlayerID, hero: CDOTA_BaseNPC_Hero): void {
    const playerId = hero.GetPlayerID();
    if (
      !PlayerResource.IsValidPlayerID(playerId) ||
      PlayerResource.GetSelectedHeroEntity(playerId) !== hero
    ) {
      this.showError(requesterId, '#debug_panel_error_reset_denied');
      return;
    }

    const entIndex = hero.GetEntityIndex();
    const heroName = hero.GetUnitName();
    const pos = hero.GetAbsOrigin();
    const gold = PlayerResource.GetGold(playerId);
    const savedItems = this.snapshotInventory(hero);
    const isBot = PlayerResource.IsFakeClient(playerId);
    const steamAccountId = isBot ? 0 : PlayerResource.GetSteamAccountID(playerId);
    const spawnedEntry = this.spawnedHeroes.get(entIndex);

    const prevBonusSp =
      !isBot && steamAccountId > 0 ? PropertyController.ResetBonusSkillPoints(steamAccountId) : 0;
    if (isBot) {
      GameRules.AI.BotTeam?.cancelJungleRecoveryMovement(hero);
    }

    EventNpcSpawned.BeginDebugHeroReset(playerId);
    const [ok, err] = pcall(function (this: void) {
      PlayerResource.ReplaceHeroWithNoTransfer(playerId, heroName, gold, 0);
    });

    const newHero = PlayerResource.GetSelectedHeroEntity(playerId);
    if (!ok || !newHero || newHero.IsNull() || newHero === hero) {
      EventNpcSpawned.EndDebugHeroReset(playerId);
      if (!isBot && steamAccountId > 0) {
        PropertyController.RestoreBonusSkillPoints(steamAccountId, prevBonusSp);
      }
      print(`[DebugPanel] Failed to reset hero ${heroName} for player ${playerId}: ${err}`);
      this.showError(requesterId, '#debug_panel_error_reset_failed');
      return;
    }

    Timers.CreateTimer(0.2, () => {
      EventNpcSpawned.EndDebugHeroReset(playerId);
    });

    if (!hero.IsNull() && !IsMarkedForDeletion(hero)) {
      UTIL_Remove(hero);
    }
    if (spawnedEntry) {
      this.spawnedHeroes.delete(entIndex);
      this.spawnedHeroes.set(newHero.GetEntityIndex(), { ...spawnedEntry, hero: newHero });
    }

    FindClearSpaceForUnit(newHero, pos, false);
    this.restoreInventory(newHero, savedItems);
    this.clearHeroTomeTable(heroName);

    if (!isBot) {
      GameRules.Lottery.Ability.resetForPlayer(playerId);
      GameRules.Lottery.PassiveTome.resetForPlayer(playerId);
      GameRules.Lottery.Item.resetForPlayer(playerId);
    }
  }

  private setInvulnerable(hero: CDOTA_BaseNPC_Hero, invulnerable: boolean): void {
    const units = hero.IsRealHero() ? hero.GetAdditionalOwnedUnits() : [];
    units.push(hero);
    for (const unit of units) {
      if (invulnerable) {
        unit.AddNewModifier(hero, undefined, modifier_debug_invulnerable.name, {});
      } else {
        unit.RemoveModifierByName(modifier_debug_invulnerable.name);
      }
    }
  }

  private onRemoveHero(event: StrEventData): void {
    const unit = this.getUnit(tonumber(event.str));
    const entIndex = unit?.GetEntityIndex();
    const entry = entIndex === undefined ? undefined : this.spawnedHeroes.get(entIndex);
    if (entIndex === undefined || !entry || entry.hero !== unit) {
      this.showError(event.PlayerID, '#debug_panel_error_remove_denied');
      return;
    }
    if (entry.kind === 'manual') {
      this.removeSpawnedHero(entIndex, entry);
    } else if (!entry.removing) {
      this.removeDebugBot(event.PlayerID, entIndex, entry);
    }
  }

  private removeDebugBot(requester: PlayerID, entIndex: EntityIndex, entry: SpawnedHero): void {
    const hero = entry.hero;
    const botId = entry.fakePlayerId ?? hero.GetPlayerID();
    if (
      !PlayerResource.IsValidPlayerID(botId) ||
      !PlayerResource.IsFakeClient(botId) ||
      PlayerResource.GetSelectedHeroEntity(botId) !== hero
    ) {
      this.showError(requester, '#debug_panel_error_remove_bot');
      return;
    }

    GameRules.AI.BotTeam?.cancelJungleRecoveryMovement(hero);
    entry.removing = true;
    const disconnected = this.releaseFakeSeat(botId, entry.team, (stillPresent) => {
      entry.removing = false;
      if (stillPresent) {
        print(`[DebugPanel] Bot ${botId} failed to disconnect`);
        this.showError(requester, '#debug_panel_error_remove_bot');
      }
      if (!stillPresent || hero.IsNull() || IsMarkedForDeletion(hero)) {
        this.cleanupHeroEntity(entIndex, hero);
      }
    });
    if (!disconnected) {
      entry.removing = false;
      this.showError(requester, '#debug_panel_error_remove_bot');
    }
  }

  private removeSpawnedHero(entIndex: EntityIndex, entry: SpawnedHero): void {
    this.cleanupHeroEntity(entIndex, entry.hero);
    const fakePlayerId = entry.fakePlayerId;
    if (
      fakePlayerId === undefined ||
      !PlayerResource.IsValidPlayerID(fakePlayerId) ||
      !PlayerResource.IsFakeClient(fakePlayerId) ||
      this.isFakeSeatOwnedByActiveHero(fakePlayerId)
    ) {
      return;
    }
    this.releaseManualSeat(fakePlayerId, entry.team);
  }

  private releaseManualSeat(seatId: PlayerID, team: DotaTeam): void {
    this.releaseFakeSeat(seatId, team, (stillPresent) => {
      if (stillPresent) {
        print(`[DebugPanel] Manual hero fake client ${seatId} failed to disconnect`);
      }
    });
  }

  // RemoveFakeClient disconnects the fake client so future spawns can reuse the slot,
  // while PlayerResource retains the team slot and top-bar entry until reuse.
  private releaseFakeSeat(
    fakePlayerId: PlayerID,
    team: DotaTeam,
    onSettled: (stillPresent: boolean) => void,
  ): boolean {
    const previousController = PlayerResource.GetPlayer(fakePlayerId);
    const [ok, error] = pcall(function (this: void) {
      GameRules.RemoveFakeClient(fakePlayerId);
    });
    if (!ok) {
      print(`[DebugPanel] Could not remove fake client ${fakePlayerId}: ${error}`);
      return false;
    }
    if (!this.seatProbe.hasPlayer(fakePlayerId)) {
      this.seatTracker.markFreed(team, fakePlayerId);
    }

    // A disconnect need not finish in the same frame.
    Timers.CreateTimer(0.1, () => {
      const currentPlayer = PlayerResource.GetPlayer(fakePlayerId);
      const hasPlayer = currentPlayer !== undefined && !currentPlayer.IsNull();
      const stillPresent =
        hasPlayer && previousController !== undefined && currentPlayer === previousController;
      if (stillPresent) {
        this.seatTracker.markOccupied(fakePlayerId);
      } else if (!hasPlayer) {
        this.seatTracker.markFreed(team, fakePlayerId);
      }
      onSettled(stillPresent);
    });
    return true;
  }

  private isFakeSeatOwnedByActiveHero(fakePlayerId: PlayerID): boolean {
    for (const active of this.spawnedHeroes.values()) {
      if (active.fakePlayerId === fakePlayerId) return true;
    }
    return false;
  }

  private cleanupHeroEntity(entIndex: EntityIndex, hero: CDOTA_BaseNPC_Hero): void {
    if (this.spawnedHeroes.get(entIndex)?.hero === hero) {
      this.spawnedHeroes.delete(entIndex);
    }
    if (!hero.IsNull() && !IsMarkedForDeletion(hero)) UTIL_Remove(hero);
    CustomGameEventManager.Send_ServerToAllClients<{ entindex: number }>('remove_hero_entry', {
      entindex: entIndex,
    });
  }

  // -------------------------------------------------------------------------
  // 全局开关
  // -------------------------------------------------------------------------

  private toggleFreeSpells(): void {
    const enabled = Convars.GetInt('dota_ability_debug') === 1;
    Convars.SetInt('dota_ability_debug', enabled ? 0 : 1);
    if (!enabled) {
      SendToServerConsole('dota_dev hero_refresh');
    }
  }

  private toggleDayNight(): void {
    GameRules.SetTimeOfDay(GameRules.IsDaytime() ? 0.751 : 0.251);
  }

  // 解析 "Vector(-8345, -2464, 256)" 或 "-8345, -2464, 256" 格式的坐标字符串
  private parseVectorStr(str: string): Vector | undefined {
    const start = str.indexOf('(');
    const end = str.indexOf(')');
    const inner = start >= 0 && end > start ? str.substring(start + 1, end) : str;
    const parts = inner.split(',');
    if (parts.length < 3) return undefined;
    const x = tonumber(parts[0].trim());
    const y = tonumber(parts[1].trim());
    const z = tonumber(parts[2].trim());
    if (x === undefined || y === undefined || z === undefined) return undefined;
    return Vector(x, y, z);
  }

  private onMoveToCoord(event: StrEventData): void {
    const unit = this.getUnit(event.entindex);
    if (!unit) return;
    const target = this.parseVectorStr(event.str);
    if (!target) return;
    FindClearSpaceForUnit(unit, target, false);
  }

  private onSpawnTreasure(event: StrEventData): void {
    if (event.str.trim() === '') {
      const hero = this.getSelectedHero(event.PlayerID);
      if (!hero) return;
      const target = hero.GetAbsOrigin().__add(hero.GetForwardVector().__mul(150));
      target.z = GetGroundHeight(target, undefined);
      GameRules.Treasure.debugSpawnAt(target);
      return;
    }
    const point = this.parseVectorStr(event.str);
    if (!point) return;
    GameRules.Treasure.debugSpawnAt(point);
  }

  private spawnRune(event: StrEventData, runeType: RuneType): void {
    const hero = this.getSelectedHero(event.PlayerID);
    if (!hero) {
      return;
    }
    const target = hero.GetAbsOrigin().__add(hero.GetForwardVector().__mul(200));
    target.z = GetGroundHeight(target, undefined);
    CreateRune(target, runeType);
  }

  // -------------------------------------------------------------------------
  // 游戏事件
  // -------------------------------------------------------------------------

  private onHeroFinishSpawn(keys: GameEventProvidedProperties & DotaOnHeroFinishSpawnEvent): void {
    const hero = EntIndexToHScript(keys.heroindex as EntityIndex) as CDOTA_BaseNPC_Hero | undefined;
    if (!hero || hero.IsNull()) {
      return;
    }
    const playerId = hero.GetPlayerOwnerID();
    if (playerId < 0 || PlayerResource.IsFakeClient(playerId)) {
      return;
    }
    if (this.hudCreatedPlayers.has(playerId)) {
      return;
    }
    this.hudCreatedPlayers.add(playerId);
    // 为每个真人玩家单独创建调试面板 HUD。
    CustomUI.DynamicHud_Create(
      playerId,
      'AIB_HeroDebugPanel',
      'file://{resources}/layout/custom_game/eyeherodemo/eyeherodemo.xml',
      {},
    );
    this.sendSpawnHeroId(DEFAULT_SPAWN_HERO_ID);
  }

  private onNpcSpawned(keys: GameEventProvidedProperties & NpcSpawnedEvent): void {
    const unit = EntIndexToHScript(keys.entindex) as CDOTA_BaseNPC | undefined;
    if (!unit) {
      return;
    }
    const hero = unit as CDOTA_BaseNPC_Hero;
    if (hero.GetUnitName() === 'npc_dota_hero_target_dummy') {
      return;
    }
    const isRealHero: boolean = hero.IsRealHero();
    const isClone: boolean = hero.IsClone();
    const isTempestDouble: boolean = hero.IsTempestDouble();
    if (!isRealHero || isClone || isTempestDouble) {
      return;
    }

    // 调试面板生成的英雄虽与操作者共享 PlayerID，但不是玩家主英雄，
    // 不应进入面板顶部的“玩家英雄”栏，也不进编辑列表。
    if (hero.HasModifier(modifier_debug_manual_control.name)) {
      return;
    }

    const playerId = hero.GetPlayerOwnerID();

    if (playerId >= 0 && !PlayerResource.IsFakeClient(playerId)) {
      // 英雄替换时通知面板移除旧条目
      const prev = this.playerHeroEntIndex.get(playerId);
      if (prev !== undefined && prev !== keys.entindex) {
        CustomGameEventManager.Send_ServerToAllClients<{ entindex: number }>('remove_hero_entry', {
          entindex: prev,
        });
      }
      this.playerHeroEntIndex.set(playerId, keys.entindex);
      CustomGameEventManager.Send_ServerToAllClients<{ hero_id: number }>('set_player_hero_id', {
        hero_id: hero.GetHeroID(),
      });
    }

    if (keys.is_respawn === 0) {
      CustomGameEventManager.Send_ServerToAllClients<{ entindex: number }>('add_new_hero_entry', {
        entindex: keys.entindex,
      });
    }
  }
}
