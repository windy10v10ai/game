import { TargetSide } from '../../ability/ability-spec';
import { ItemPriority, ItemSpec } from '../item-spec';

/** 止战之殇：瞬移加控制，直接对敌方英雄放。 */
export const SPECS: ItemSpec[] = [
  {
    itemName: 'item_war_lament',
    priority: ItemPriority.Control,
    targetSide: TargetSide.EnemyHero,
  },
];
