import { BaseModifier, registerModifier } from '../../utils/dota_ts_adapter';

/** Keeps the treasure hint courier untargetable while preserving its minimap icon. */
@registerModifier('modifiers/global/modifier_treasure_courier')
export class modifier_treasure_courier extends BaseModifier {
  IsHidden(): boolean {
    return true;
  }

  IsPurgable(): boolean {
    return false;
  }

  IsPurgeException(): boolean {
    return false;
  }

  RemoveOnDeath(): boolean {
    return false;
  }

  CheckState(): Partial<Record<ModifierState, boolean>> {
    return {
      [ModifierState.INVULNERABLE]: true,
      [ModifierState.UNSELECTABLE]: true,
      [ModifierState.NO_HEALTH_BAR]: true,
      [ModifierState.NO_UNIT_COLLISION]: true,
      [ModifierState.MAGIC_IMMUNE]: true,
      [ModifierState.ATTACK_IMMUNE]: true,
      [ModifierState.FLYING]: true,
      // Hooks and similar line searches include invulnerable units
      [ModifierState.OUT_OF_GAME]: true,
      [ModifierState.COMMAND_RESTRICTED]: true,
    };
  }
}
