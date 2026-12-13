import {
  AbilityDescriptor,
  CastPointStore,
  ChainGuard,
  executeFreeCast,
  InternalCooldown,
  isCastableByButterfly,
  isOffensiveItemForButterfly,
  isValidEnemyTarget,
  ItemDescriptor,
  lingerSeconds,
  moveMultiplier,
  MoveTracker,
  orderEnemyCandidates,
  PendingRestoreStore,
  pickTier,
  planTarget,
  ReflectWindows,
  remainingCooldown,
  rotateAfter,
  scaleChance,
  TargetRules,
} from './butterfly-logic';

describe('Orange move multiplier', () => {
  it('scales with distance and caps a blink at twice the base distance', () => {
    expect(moveMultiplier(100, 100)).toBe(1);
    expect(moveMultiplier(150, 100)).toBe(1.5);
    expect(moveMultiplier(1200, 100)).toBe(2);
  });

  it('ignores jitter below the minimum distance', () => {
    expect(moveMultiplier(5, 100)).toBe(0);
  });

  it('caps the scaled chance at 100%', () => {
    expect(scaleChance(16, 2)).toBe(32);
    expect(scaleChance(75, 2)).toBe(100);
  });
});

describe('Orange move tracker', () => {
  it('counts distance only between two eligible checks', () => {
    const tracker = new MoveTracker();
    expect(tracker.step({ x: 0, y: 0 }, true)).toBe(0);
    expect(tracker.step({ x: 30, y: 40 }, true)).toBe(50);
  });

  it('does not count the death-to-fountain jump after respawn', () => {
    const tracker = new MoveTracker();
    tracker.step({ x: 0, y: 0 }, true);
    tracker.step({ x: 0, y: 0 }, false);
    tracker.step({ x: 0, y: 0 }, false);
    // 复活瞬间位置跳到泉水
    expect(tracker.step({ x: 7000, y: 7000 }, true)).toBe(0);
    expect(tracker.step({ x: 7100, y: 7000 }, true)).toBe(100);
  });

  it('drops movement made while passives are disabled or a butterfly cast is resolving', () => {
    const tracker = new MoveTracker();
    tracker.step({ x: 0, y: 0 }, true);
    expect(tracker.step({ x: 800, y: 0 }, false)).toBe(0);
    expect(tracker.step({ x: 1600, y: 0 }, true)).toBe(0);
  });
});

describe('Butterfly roll tier', () => {
  it('prefers the ultimate when both rolls hit', () => {
    expect(pickTier(true, true, 1, 3)).toBe('ultimate');
  });

  it('falls back to a basic ability when no ultimate is castable', () => {
    expect(pickTier(true, true, 0, 3)).toBe('basic');
    expect(pickTier(true, false, 0, 3)).toBeUndefined();
  });

  it('casts nothing when neither roll hits', () => {
    expect(pickTier(false, false, 2, 2)).toBeUndefined();
  });
});

describe('Butterfly internal cooldown', () => {
  it('blocks triggers until the cooldown has elapsed', () => {
    const icd = new InternalCooldown();
    expect(icd.isReady(10)).toBe(true);
    icd.start(10, 0.4);
    expect(icd.isReady(10.39)).toBe(false);
    expect(icd.isReady(10.4)).toBe(true);
  });

  it('never blocks when the cooldown is zero', () => {
    const icd = new InternalCooldown();
    icd.start(10, 0);
    expect(icd.isReady(10)).toBe(true);
  });
});

describe('Butterfly chain guard', () => {
  it('guards the hero during the free cast and for the linger window', () => {
    const guard = new ChainGuard();
    let guardedDuringCast = false;
    let depthDuringCast = 0;
    guard.run(1, 10, 0.1, () => {
      guardedDuringCast = guard.isGuarded(1, 10);
      depthDuringCast = guard.depth(1);
    });
    expect(guardedDuringCast).toBe(true);
    expect(depthDuringCast).toBe(1);
    expect(guard.isGuarded(1, 10.05)).toBe(true);
    expect(guard.isGuarded(1, 10.1)).toBe(false);
    expect(guard.isGuarded(2, 10)).toBe(false);
  });

  it('keeps the longer window when a short cast follows a lingering one', () => {
    const guard = new ChainGuard();
    guard.run(1, 10, 4, () => undefined);
    guard.run(1, 11, 0.1, () => undefined);
    expect(guard.isGuarded(1, 13.9)).toBe(true);
  });

  it('releases the depth even when the cast throws', () => {
    const guard = new ChainGuard();
    expect(() =>
      guard.run(1, 10, 0, () => {
        throw new Error('cast failed');
      }),
    ).toThrow();
    expect(guard.depth(1)).toBe(0);
  });
});

describe('Butterfly guard over attacks from a free-cast ability', () => {
  it('keeps blocking triggers while Sleight of Fist is still landing attacks', () => {
    const guard = new ChainGuard();
    guard.run(1, 10, lingerSeconds('ember_spirit_sleight_of_fist'), () => undefined);
    expect(guard.isGuarded(1, 12.5)).toBe(true);
  });

  it('frees the hero shortly after an ordinary free cast', () => {
    const guard = new ChainGuard();
    guard.run(1, 10, lingerSeconds('lina_dragon_slave'), () => undefined);
    expect(guard.isGuarded(1, 10.5)).toBe(false);
  });
});

describe('Green reflect windows', () => {
  it('rolls once when the same cast is reported twice in one moment', () => {
    const windows = new ReflectWindows<string>();
    expect(windows.beginRoll(7, 10)).toBe(true);
    expect(windows.beginRoll(7, 10)).toBe(false);
    expect(windows.beginRoll(8, 10)).toBe(true);
    expect(windows.beginRoll(7, 12)).toBe(true);
  });

  it('reflects damage from the rolled spell back to its caster within the window', () => {
    const windows = new ReflectWindows<string>();
    windows.open(7, 'lion', 10, 1);
    expect(windows.sourceFor(7, 10.25)).toBe('lion');
    expect(windows.sourceFor(7, 11)).toBe('lion');
  });

  it('ignores damage from other abilities and after the window closes', () => {
    const windows = new ReflectWindows<string>();
    windows.open(7, 'lion', 10, 1);
    expect(windows.sourceFor(8, 10.25)).toBeUndefined();
    expect(windows.sourceFor(7, 11.5)).toBeUndefined();
  });

  it('lets only the first reflect in a window roll the free cast', () => {
    const windows = new ReflectWindows<string>();
    expect(windows.markReflected(7)).toBe(false);
    windows.open(7, 'lion', 10, 1);
    expect(windows.markReflected(7)).toBe(true);
    expect(windows.markReflected(7)).toBe(false);
    windows.open(7, 'lion', 20, 1);
    expect(windows.markReflected(7)).toBe(true);
  });

  it('starts a fresh window when the same spell is reflected again', () => {
    const windows = new ReflectWindows<string>();
    windows.open(7, 'lion', 10, 1);
    windows.open(7, 'lion_illusion', 20, 1);
    expect(windows.sourceFor(7, 20.5)).toBe('lion_illusion');
  });
});

function ability(overrides: Partial<AbilityDescriptor> = {}): AbilityDescriptor {
  return {
    name: 'lina_dragon_slave',
    level: 1,
    isSelf: false,
    isItem: false,
    isHidden: false,
    isActivated: true,
    isPassive: false,
    isToggle: false,
    isChannelled: false,
    castKind: 'point',
    ...overrides,
  };
}

describe('Butterfly castable filter', () => {
  it('accepts a learned active ability', () => {
    expect(isCastableByButterfly(ability())).toBe(true);
  });

  it.each([
    ['not learned', { level: 0 }],
    ['the butterfly itself', { isSelf: true }],
    ['an item', { isItem: true }],
    ['deactivated', { isActivated: false }],
    ['hidden', { isHidden: true }],
    ['passive', { isPassive: true }],
    ['toggle', { isToggle: true }],
    ['channelled', { isChannelled: true }],
    ['without a castable behavior', { castKind: undefined }],
  ])('rejects an ability that is %s', (_label, overrides) => {
    expect(isCastableByButterfly(ability(overrides))).toBe(false);
  });

  it.each([
    'sniper_concussive_grenade',
    'sniper_take_aim',
    'weaver_shukuchi',
    'bounty_hunter_wind_walk',
    'invoker_ghost_walk',
    'zuus_lightning_hands',
    'faceless_void_time_walk',
    'ability_trigger_on_active',
    'ability_trigger_on_move',
  ])('rejects blacklisted %s', (name) => {
    expect(isCastableByButterfly(ability({ name }))).toBe(false);
  });
});

interface FakeUnit {
  name: string;
  isAlive: boolean;
  isEnemy: boolean;
  isInvulnerable: boolean;
  isDebuffImmune: boolean;
}

function unit(name: string, overrides: Partial<FakeUnit> = {}): FakeUnit {
  return {
    name,
    isAlive: true,
    isEnemy: true,
    isInvulnerable: false,
    isDebuffImmune: false,
    ...overrides,
  };
}

describe('Butterfly target priority', () => {
  const self = unit('self', { isEnemy: false });
  const enemyRules: TargetRules = {
    castKind: 'unit',
    targetsEnemy: true,
    targetsFriendly: false,
    allowsPoint: false,
  };

  it('aims the trigger source before the nearest enemy', () => {
    const source = unit('attacker');
    const nearest = unit('creep');
    const candidates = orderEnemyCandidates(source, [nearest, source], (u) =>
      isValidEnemyTarget(u, false),
    );
    expect(candidates.map((u) => u.name)).toEqual(['attacker', 'creep']);
    expect(planTarget(enemyRules, self, candidates)).toEqual({ type: 'unit', unit: source });
  });

  it('puts heroes before other units while keeping distance order within each group', () => {
    const creepNear = unit('creep_near');
    const heroFar = unit('hero_far');
    const heroFarther = unit('hero_farther');
    const candidates = orderEnemyCandidates(
      undefined,
      [creepNear, heroFar, heroFarther],
      (u) => isValidEnemyTarget(u, false),
      (u) => u.name.startsWith('hero'),
    );
    expect(candidates.map((u) => u.name)).toEqual(['hero_far', 'hero_farther', 'creep_near']);
  });

  it('falls back to the nearest valid enemy when the source is an ally or immune', () => {
    const ally = unit('ally', { isEnemy: false });
    const immune = unit('bkb', { isDebuffImmune: true });
    const invulnerable = unit('cyclone', { isInvulnerable: true });
    const creep = unit('creep');
    const candidates = orderEnemyCandidates(ally, [immune, invulnerable, creep], (u) =>
      isValidEnemyTarget(u, false),
    );
    expect(candidates.map((u) => u.name)).toEqual(['creep']);
  });

  it('keeps immune targets for abilities that pierce immunity', () => {
    expect(isValidEnemyTarget(unit('bkb', { isDebuffImmune: true }), true)).toBe(true);
    expect(isValidEnemyTarget(unit('cyclone', { isInvulnerable: true }), true)).toBe(false);
  });

  it('casts friendly-only abilities on self', () => {
    const rules: TargetRules = { ...enemyRules, targetsEnemy: false, targetsFriendly: true };
    expect(planTarget(rules, self, [unit('enemy')])).toEqual({ type: 'unit', unit: self });
  });

  it('casts abilities that can target both teams on the enemy', () => {
    const rules: TargetRules = { ...enemyRules, targetsFriendly: true };
    const enemy = unit('enemy');
    expect(planTarget(rules, self, [enemy])).toEqual({ type: 'unit', unit: enemy });
  });

  it('casts point abilities at the enemy position or the fallback point', () => {
    const rules: TargetRules = { ...enemyRules, castKind: 'point', allowsPoint: true };
    const enemy = unit('enemy');
    expect(planTarget(rules, self, [enemy])).toEqual({ type: 'point', unit: enemy });
    expect(planTarget(rules, self, [])).toEqual({ type: 'fallback_point' });
  });

  it('aims point abilities without a target team at enemies', () => {
    const rules: TargetRules = {
      castKind: 'point',
      targetsEnemy: false,
      targetsFriendly: false,
      allowsPoint: true,
    };
    const enemy = unit('enemy');
    expect(planTarget(rules, self, [enemy])).toEqual({ type: 'point', unit: enemy });
  });

  it('skips unit-target enemy abilities with no valid target', () => {
    expect(planTarget(enemyRules, self, [])).toBeUndefined();
  });

  it('casts no-target abilities without a target', () => {
    const rules: TargetRules = { ...enemyRules, castKind: 'no_target' };
    expect(planTarget(rules, self, [])).toEqual({ type: 'no_target' });
  });
});

describe('Butterfly cooldown restore', () => {
  it('restores the remaining time from the pre-cast expiry, not a stale snapshot', () => {
    // 施放前还剩 3 秒冷却，延迟 0.5 秒还原时只该剩 2.5 秒
    expect(remainingCooldown(13, 10.5)).toBe(2.5);
    expect(remainingCooldown(13, 14)).toBe(0);
  });

  it('keeps the first snapshot when the same ability is free-cast again before restoring', () => {
    const store = new PendingRestoreStore();
    const first = store.begin(7, { cooldownExpiry: 10 });
    // 第一次免费施放把技能放进了完整冷却
    const second = store.begin(7, { cooldownExpiry: 30 });
    expect(second.snapshot).toEqual({ cooldownExpiry: 10 });
    expect(store.finish(7, first.token)).toBeUndefined();
    expect(store.finish(7, second.token)).toEqual({ cooldownExpiry: 10 });
  });

  it('restores charges from the snapshot', () => {
    const store = new PendingRestoreStore();
    const { token } = store.begin(8, { cooldownExpiry: 5, charges: 2 });
    expect(store.finish(8, token)).toEqual({ cooldownExpiry: 5, charges: 2 });
  });
});

describe('Butterfly cast point restore', () => {
  it('restores the true original even when a nested cast sees the overridden zero', () => {
    const store = new CastPointStore();
    expect(store.capture(3, 0.4)).toBe(0.4);
    expect(store.capture(3, 0)).toBe(0.4);
    expect(store.release(3)).toBe(0.4);
    expect(store.release(3)).toBe(0.4);
  });

  it('takes a fresh value once all casts on the ability have restored', () => {
    const store = new CastPointStore();
    store.capture(3, 0.4);
    store.release(3);
    expect(store.capture(3, 0.3)).toBe(0.3);
  });
});

describe('Butterfly free cast flow', () => {
  function steps(planResult: string | undefined, castError?: Error) {
    const calls: string[] = [];
    return {
      calls,
      steps: {
        plan: () => {
          calls.push('plan');
          return planResult;
        },
        override: () => calls.push('override'),
        cast: () => {
          calls.push('cast');
          if (castError) throw castError;
        },
        restoreNow: () => calls.push('restoreNow'),
        scheduleRestore: () => calls.push('scheduleRestore'),
      },
    };
  }

  it('changes nothing when no target is found', () => {
    const { calls, steps: s } = steps(undefined);
    expect(executeFreeCast(s)).toBeUndefined();
    expect(calls).toEqual(['plan']);
  });

  it('restores after a successful cast', () => {
    const { calls, steps: s } = steps('target');
    expect(executeFreeCast(s)).toBe('target');
    expect(calls).toEqual(['plan', 'override', 'cast', 'restoreNow', 'scheduleRestore']);
  });

  it('still restores when the cast throws', () => {
    const { calls, steps: s } = steps('target', new Error('engine error'));
    expect(() => executeFreeCast(s)).toThrow();
    expect(calls).toEqual(['plan', 'override', 'cast', 'restoreNow', 'scheduleRestore']);
  });
});

function item(overrides: Partial<ItemDescriptor> = {}): ItemDescriptor {
  return {
    name: 'item_dagon',
    isPassive: false,
    isToggle: false,
    isChannelled: false,
    castKind: 'unit',
    targetsEnemy: true,
    targetsHero: true,
    requiresCharges: false,
    ...overrides,
  };
}

describe('Purple offensive item filter', () => {
  it('uses unit-target items that can hit enemy heroes', () => {
    expect(isOffensiveItemForButterfly(item())).toBe(true);
    // 虚灵刀敌我都能指向，仍算攻击类
    expect(isOffensiveItemForButterfly(item({ name: 'item_ethereal_blade' }))).toBe(true);
  });

  it.each([
    ['a no-target item', { castKind: 'no_target' as const }],
    ['a point-target item such as a blink', { castKind: 'point' as const }],
    ['a self or ally item', { targetsEnemy: false }],
    ['a creep-only item such as Hand of Midas', { targetsHero: false }],
    ['an item that spends charges', { requiresCharges: true }],
    ['a passive item', { isPassive: true }],
    ['a toggle item', { isToggle: true }],
    ['a channelled item', { isChannelled: true }],
  ])('skips %s', (_label, overrides) => {
    expect(isOffensiveItemForButterfly(item(overrides))).toBe(false);
  });

  it('keeps the shared item exclusions', () => {
    expect(isOffensiveItemForButterfly(item({ name: 'item_force_staff' }))).toBe(false);
    expect(isOffensiveItemForButterfly(item({ name: 'item_harpoon' }))).toBe(false);
  });
});

describe('Purple rotation', () => {
  const names = ['a', 'b', 'c'];
  const key = (name: string) => name;

  it('starts from the first candidate before anything was cast', () => {
    expect(rotateAfter(names, key)).toEqual(['a', 'b', 'c']);
  });

  it('continues after the last cast and wraps around', () => {
    expect(rotateAfter(names, key, 'a')).toEqual(['b', 'c', 'a']);
    expect(rotateAfter(names, key, 'c')).toEqual(['a', 'b', 'c']);
  });

  it('starts over when the last cast is no longer a candidate', () => {
    expect(rotateAfter(names, key, 'gone')).toEqual(['a', 'b', 'c']);
  });

  it('returns nothing when nothing is castable', () => {
    expect(rotateAfter([], key, 'a')).toEqual([]);
  });
});
