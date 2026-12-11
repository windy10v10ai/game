import { TargetSide } from '../../ability/ability-spec';
import { ItemPriority, ItemSpec } from '../item-spec';

/** 天堂之戟 / 破天之矛（升级链）：单体缴械，范围内有敌人就交。 */
export const SPECS: ItemSpec[] = [
  {
    itemName: 'item_skypiercer',
    priority: ItemPriority.Control,
    targetSide: TargetSide.EnemyHero,
  },
  {
    itemName: 'item_heavens_halberd',
    priority: ItemPriority.Control,
    targetSide: TargetSide.EnemyHero,
  },
];
