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

@registerAbility(WRAPPER)
export class TidehunterAnchorSmashAwaken extends BaseAbility {
  private castFrame?: number;

  OnUpgrade(): void {
    if (!IsServer()) return;
    const native = this.GetCaster().FindAbilityByName(NATIVE);
    if (native && native.GetLevel() !== this.GetLevel()) native.SetLevel(this.GetLevel());
  }

  OnSpellStart(): void {
    this.castFrame = GetFrameCount();
    this.GetCaster().FindAbilityByName(NATIVE)?.OnSpellStart();
  }

  tryAutoCast(): void {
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

    this.castFrame = GetFrameCount();
    this.UseResources(true, false, false, true);
    this.OnSpellStart();
  }
}

@registerAbility('special_bonus_unique_tidehunter_upgrade')
export class TidehunterUpgrade extends BaseAbility {
  GetIntrinsicModifierName(): string {
    return modifier_tidehunter_awaken.name;
  }
}

function applyGush(hero: CDOTA_BaseNPC, target: CDOTA_BaseNPC): void {
  const gush = hero.FindAbilityByName('tidehunter_gush');
  if (
    !gush ||
    gush.GetLevel() === 0 ||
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
  if (target.GetUnitName() === 'npc_dota_roshan') return 'epic_chance';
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

    ModifierEventHub.RegisterAttackLandedByAttacker(hero, this, (event) => {
      // Both Smash and Stifling Dagger bypass the attack cooldown. Only Smash has this marker.
      const swing = hero.FindModifierByName('modifier_tidehunter_anchor_smash_caster') as
        | (CDOTA_Buff & { gushHits?: Record<number, boolean> })
        | undefined;
      if (swing) {
        const hits = (swing.gushHits ??= {});
        const index = event.target.entindex();
        if (hits[index]) return;
        hits[index] = true;
        applyGush(hero, event.target);
      } else {
        const smash = hero.FindAbilityByName(WRAPPER) as TidehunterAnchorSmashAwaken | undefined;
        smash?.tryAutoCast();
      }
    });

    // Drops made before awakening have already sent their spawn event.
    for (const fish of Entities.FindAllByClassname(FISH) as CDOTA_Item[]) {
      if (fish.GetPurchaser() === hero && fish.GetContainer()) consumeFish(hero, fish);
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
        const ability = this.GetAbility();
        if (!key || !ability || !RollPercentage(ability.GetSpecialValueFor(key))) return;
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
