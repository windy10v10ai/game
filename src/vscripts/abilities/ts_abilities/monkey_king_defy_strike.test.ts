import { advanceAttackCount } from './monkey_king_defy_strike';

jest.mock('../../utils/dota_ts_adapter', () => ({
  BaseModifier: class {},
  registerModifier: () => () => undefined,
}));
jest.mock('../../modules/modifier-event/modifier-event-hub', () => ({
  ModifierEventHub: {},
}));

describe('advanceAttackCount', () => {
  it('triggers on every Nth attack and restarts the count', () => {
    let count = 0;
    const triggers: boolean[] = [];
    for (let i = 0; i < 8; i++) {
      const result = advanceAttackCount(count, 4);
      count = result.count;
      triggers.push(result.trigger);
    }

    expect(triggers).toEqual([false, false, false, true, false, false, false, true]);
    expect(count).toBe(0);
  });

  it('triggers every attack when the threshold is 1', () => {
    expect(advanceAttackCount(0, 1)).toEqual({ count: 0, trigger: true });
  });
});
