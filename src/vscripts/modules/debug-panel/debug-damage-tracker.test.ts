import { DebugDamageTracker } from './debug-damage-tracker';

describe('DebugDamageTracker', () => {
  it('ignores damage below 20 and non-finite values', () => {
    const tracker = new DebugDamageTracker();
    tracker.record(10, 1, 2, 19.9, 'physical');
    tracker.record(10, 1, 2, 0, 'magical');
    tracker.record(10, 1, 2, Number.NaN, 'pure');
    tracker.record(10, 1, 2, 20, 'pure');

    expect(tracker.getSummary(1, 10)).toEqual({
      dealtPhysical: 0,
      dealtMagical: 0,
      dealtPure: 20,
      takenTotal: 0,
    });
    expect(tracker.getSummary(2, 10)).toEqual({
      dealtPhysical: 0,
      dealtMagical: 0,
      dealtPure: 0,
      takenTotal: 20,
    });
  });

  it('splits dealt damage by type and totals taken damage within the 5-second window', () => {
    const tracker = new DebugDamageTracker();
    tracker.record(10.0, 1, 2, 100, 'physical');
    tracker.record(12.0, 1, 2, 250, 'magical');
    tracker.record(14.5, 1, 2, 80, 'pure');
    tracker.record(13.0, 2, 1, 300, 'physical');

    expect(tracker.getSummary(1, 15.0)).toEqual({
      dealtPhysical: 100,
      dealtMagical: 250,
      dealtPure: 80,
      takenTotal: 300,
    });

    // At t=15.1, the entry at t=10.0 is strictly older than 5 seconds and expires.
    expect(tracker.getSummary(1, 15.1)).toEqual({
      dealtPhysical: 0,
      dealtMagical: 250,
      dealtPure: 80,
      takenTotal: 300,
    });
  });

  it('counts self-damage in both dealt and taken summaries', () => {
    const tracker = new DebugDamageTracker();
    tracker.record(20, 7, 7, 500, 'pure');

    expect(tracker.getSummary(7, 21)).toEqual({
      dealtPhysical: 0,
      dealtMagical: 0,
      dealtPure: 500,
      takenTotal: 500,
    });
  });

  it('evicts expired entries across all units when pruneAll runs', () => {
    const tracker = new DebugDamageTracker();
    tracker.record(1, 10, 20, 100, 'physical');
    tracker.record(8, 10, 20, 150, 'magical');

    tracker.pruneAll(10);

    expect(tracker.getSummary(10, 10)).toEqual({
      dealtPhysical: 0,
      dealtMagical: 150,
      dealtPure: 0,
      takenTotal: 0,
    });
    expect(tracker.getSummary(20, 10)).toEqual({
      dealtPhysical: 0,
      dealtMagical: 0,
      dealtPure: 0,
      takenTotal: 150,
    });
  });
});
