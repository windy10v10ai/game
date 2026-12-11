import { BaseModifier, registerModifier } from '../../utils/dota_ts_adapter';

// Tether copies the ally's movespeed onto Io, which the engine then clamps to the default cap,
// so Io falls behind allies that already ignore the cap.
@registerModifier('modifiers/global/modifier_wisp_ignore_movespeed_limit')
export class modifier_wisp_ignore_movespeed_limit extends BaseModifier {
  IsHidden(): boolean {
    return true;
  }

  IsPurgable(): boolean {
    return false;
  }

  RemoveOnDeath(): boolean {
    return false;
  }

  DeclareFunctions(): ModifierFunction[] {
    return [ModifierFunction.IGNORE_MOVESPEED_LIMIT];
  }

  GetModifierIgnoreMovespeedLimit(): 0 | 1 {
    return 1;
  }
}
