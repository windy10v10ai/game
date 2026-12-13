import { HeroUtil } from '../../ai/hero/hero-util';
import { ModifierEventHub } from '../../modules/modifier-event/modifier-event-hub';
import { calculateStatusResistedDuration } from '../../utils/damage-calculation';
import {
  BaseAbility,
  BaseModifier,
  registerAbility,
  registerModifier,
} from '../../utils/dota_ts_adapter';

const NATIVE = 'tidehunter_anchor_smash';
const WRAPPER = 'tidehunter_anchor_smash_awaken';
const FISH = 'item_tidehunter_fish';
const ROSHAN = 'npc_dota_roshan';

@registerAbility(WRAPPER)
export class TidehunterAnchorSmashAwaken extends BaseAbility {
  private castFrame?: number;
  private smashHits?: Map<EntityIndex, CDOTA_BaseNPC>;

  Spawn(): void {
    if (!IsServer()) return;
    // The intrinsic modifier would wait for the first skill point.
    this.SetContextThink(
      'attach_awaken_modifier',
      () => {
        const hero = this.GetCaster();
        if (hero && !hero.HasModifier(modifier_tidehunter_awaken.name)) {
          modifier_tidehunter_awaken.apply(hero, hero, this);
        }
        return undefined;
      },
      0,
    );
  }

  OnUpgrade(): void {
    if (!IsServer()) return;
    const native = this.GetCaster().FindAbilityByName(NATIVE);
    if (native && native.GetLevel() !== this.GetLevel()) native.SetLevel(this.GetLevel());
  }

  OnSpellStart(): void {
    const hero = this.GetCaster();
    const native = hero.FindAbilityByName(NATIVE);
    if (!native) return;

    this.castFrame = GetFrameCount();
    const hits = new Map<EntityIndex, CDOTA_BaseNPC>();
    this.smashHits = hits;
    try {
      native.OnSpellStart();
    } finally {
      this.smashHits = undefined;
    }
    // Gush damage can trigger reactive effects, so resolve it outside the smash.
    for (const target of hits.values()) applyGush(hero, target);
  }

  onAttackLanded(event: ModifierAttackEvent): void {
    if (!event.attacker.HasModifier('modifier_tidehunter_anchor_smash_caster')) {
      this.tryAutoCast();
      return;
    }

    if (this.smashHits && ((event.damage_flags ?? 0) & DamageFlag.REFLECTION) === 0) {
      this.smashHits.set(event.target.entindex(), event.target);
    }
  }

  private tryAutoCast(): void {
    const hero = this.GetCaster();
    if (
      this.castFrame === GetFrameCount() ||
      !this.GetAutoCastState() ||
      this.GetLevel() === 0 ||
      !this.IsActivated() ||
      this.IsInAbilityPhase() ||
      !this.IsFullyCastable() ||
      HeroUtil.NotActionable(hero) ||
      hero.IsSilenced() ||
      hero.IsCommandRestricted() ||
      hero.IsChanneling() ||
      hero.IsOutOfGame()
    )
      return;

    const native = hero.FindAbilityByName(NATIVE);
    if (!native) return;
    const radius = hero.Script_GetAttackRange() + native.GetSpecialValueFor('additional_range');
    const targetTypes = UnitTargetType.HERO + UnitTargetType.BASIC;
    const targets = FindUnitsInRadius(
      hero.GetTeamNumber(),
      hero.GetAbsOrigin(),
      undefined,
      radius,
      UnitTargetTeam.ENEMY,
      native.GetSpecialValueFor('targets_buildings') > 0
        ? targetTypes + UnitTargetType.BUILDING
        : targetTypes,
      UnitTargetFlags.MAGIC_IMMUNE_ENEMIES,
      FindOrder.ANY,
      false,
    );
    if (!targets.some((target) => target.GetUnitName() !== ROSHAN && !target.IsAttackImmune()))
      return;

    this.UseResources(true, false, false, true);
    this.OnSpellStart();
  }
}

function applyGush(hero: CDOTA_BaseNPC, target: CDOTA_BaseNPC): void {
  const gush = hero.FindAbilityByName('tidehunter_gush');
  if (
    !gush ||
    gush.GetLevel() === 0 ||
    target.IsNull() ||
    !target.IsAlive() ||
    target.IsBuilding() ||
    target.IsOther()
  )
    return;

  if (!target.IsDebuffImmune() && !target.IsMagicImmune()) {
    const armor = modifier_tidehunter_anchor_gush.apply(target, hero, gush, {
      duration: calculateStatusResistedDuration(gush.GetDuration(), target),
    });
    armor?.SetStackCount(gush.GetSpecialValueFor('negative_armor'));
  }
  ApplyDamage({
    victim: target,
    attacker: hero,
    ability: gush,
    damage: gush.GetSpecialValueFor('gush_damage'),
    damage_type: gush.GetAbilityDamageType(),
  });
}

function catchChanceKey(target: CDOTA_BaseNPC): string | undefined {
  if (target.GetUnitName() === ROSHAN) return 'epic_chance';
  if (!target.IsCreep() || target.IsSummoned() || target.IsDominated() || target.IsCreepHero())
    return undefined;
  if (target.IsNeutralUnitType()) return target.IsAncient() ? 'epic_chance' : 'neutral_chance';
  const kind = target.GetClassname();
  if (kind === 'npc_dota_creep_lane' || kind === 'npc_dota_creep_siege') return 'creep_chance';
  return undefined;
}

function consumeFish(hero: CDOTA_BaseNPC, fish: CDOTA_Item): void {
  // The native item consumes itself and its container without needing an inventory slot.
  fish.SetOwner(hero);
  fish.OnSpellStart();
}

@registerModifier('abilities/ts_abilities/tidehunter_anchor_smash_awaken')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_tidehunter_awaken extends BaseModifier {
  private spawned?: EventListenerID;
  private killed?: EventListenerID;

  IsHidden(): boolean {
    return true;
  }

  IsPurgable(): boolean {
    return false;
  }

  RemoveOnDeath(): boolean {
    return false;
  }

  OnCreated(): void {
    if (!IsServer()) return;
    const hero = this.GetParent();
    if (hero.IsClone() || hero.IsTempestDouble() || !hero.IsRealHero()) return;

    const smash = this.GetAbility() as TidehunterAnchorSmashAwaken | undefined;
    if (!smash) return;
    ModifierEventHub.RegisterAttackLandedByAttacker(hero, this, (event) => {
      smash.onAttackLanded(event);
    });

    // Drops made before awakening have already sent their spawn event.
    for (const drop of Entities.FindAllByClassname('dota_item_drop') as CDOTA_Item_Physical[]) {
      const item = drop.GetContainedItem();
      if (item && item.GetName() === FISH && item.GetPurchaser() === hero) consumeFish(hero, item);
    }

    this.spawned = ListenToGameEvent(
      'dota_item_spawned',
      (event) => {
        if (event.player_id !== hero.GetPlayerOwnerID()) return;
        const fish = EntIndexToHScript(event.item_ent_index) as CDOTA_Item | undefined;
        if (!fish || fish.GetName() !== FISH || fish.GetPurchaser() !== hero) return;
        // The spawn event precedes creation of the physical drop.
        Timers.CreateTimer(FrameTime(), () => {
          if (
            !this.IsNull() &&
            !fish.IsNull() &&
            fish.GetContainer() &&
            fish.GetPurchaser() === hero
          ) {
            consumeFish(hero, fish);
          }
        });
      },
      undefined,
    );

    this.killed = ListenToGameEvent(
      'entity_killed',
      (event) => {
        if (event.entindex_attacker !== hero.entindex()) return;
        const victim = EntIndexToHScript(event.entindex_killed) as CDOTA_BaseNPC | undefined;
        if (!victim || victim.GetTeamNumber() === hero.GetTeamNumber()) return;
        const key = catchChanceKey(victim);
        if (!key || !RollPercentage(smash.GetLevelSpecialValueFor(key, 0))) return;
        // Fish binds to the hero at creation. A controller or nil silently prevents consumption.
        const fish = CreateItem(FISH, hero as unknown as CDOTAPlayerController, hero);
        if (fish) consumeFish(hero, fish);
      },
      undefined,
    );
  }

  OnDestroy(): void {
    if (!IsServer()) return;
    ModifierEventHub.UnregisterAttackLandedByAttacker(this.GetParent(), this);
    if (this.spawned !== undefined) StopListeningToGameEvent(this.spawned);
    if (this.killed !== undefined) StopListeningToGameEvent(this.killed);
  }
}

@registerModifier('abilities/ts_abilities/tidehunter_anchor_smash_awaken')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_tidehunter_anchor_gush extends BaseModifier {
  IsDebuff(): boolean {
    return true;
  }

  IsPurgable(): boolean {
    return true;
  }

  GetTexture(): string {
    return 'tidehunter_gush';
  }

  DeclareFunctions(): ModifierFunction[] {
    return [ModifierFunction.PHYSICAL_ARMOR_BONUS];
  }

  GetModifierPhysicalArmorBonus(): number {
    // Direct Gush keeps its slow and takes precedence until it expires.
    return this.GetParent().HasModifier('modifier_tidehunter_gush') ? 0 : -this.GetStackCount();
  }
}
