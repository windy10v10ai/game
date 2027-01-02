import { TargetSide } from '../../ability/ability-spec';
import { ItemSpec } from '../item-spec';

/** 臂章及其升级链（sabatons / light / dark / artifact）：始终 toggle on。 */
export const SPECS: ItemSpec[] = [
  // {
  //   itemName: 'item_armlet',
  //   targetSide: TargetSide.Self,
  //   condition: { action: { toggleOn: true } },
  // },
  {
    itemName: 'item_berserkers_sabatons',
    targetSide: TargetSide.Self,
    condition: { action: { toggleOn: true } },
  },
  // {
  //   itemName: 'item_armlet_light',
  //   targetSide: TargetSide.Self,
  //   condition: { action: { toggleOn: true } },
  // },
  // {
  //   itemName: 'item_armlet_dark',
  //   targetSide: TargetSide.Self,
  //   condition: { action: { toggleOn: true } },
  // },
  // {
  //   itemName: 'item_armlet_artifact',
  //   targetSide: TargetSide.Self,
  //   condition: { action: { toggleOn: true } },
  // },
];
