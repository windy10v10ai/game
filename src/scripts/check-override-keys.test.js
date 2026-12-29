/** Unit tests for ability override key checker. */
const {
  sortVersionDirs,
  extractReferenceAbilities,
  findInvalidOverrideKeys,
  formatIssue,
} = require('./check-override-keys');

test('sorts version directories and ignores non-version names', () => {
  const dirs = [
    '7.42a',
    'panorama',
    '7.41f',
    'scripts',
    '7.42',
    '7.41',
    '7.10',
    '7.9',
    'tenvten-7.40',
  ];
  expect(sortVersionDirs(dirs)).toEqual(['7.9', '7.10', '7.41', '7.41f', '7.42', '7.42a']);
});

test('detects renamed keys across nested hero definitions and reports last seen version', () => {
  const ref741f = extractReferenceAbilities(`
    "DOTAAbilities"
    {
      "venomancer_plague_ward"
      {
        "AbilityValues"
        {
          "ward_damage_tooltip" "16 24 32 40"
          "duration" 40
        }
      }
    }
  `);
  const ref742a = extractReferenceAbilities(`
    "DOTAHeroes"
    {
      "npc_dota_hero_venomancer"
      {
        "AbilityDefinitions"
        {
          "venomancer_plague_ward"
          {
            "AbilityValues"
            {
              "ward_base_damage" "16 24 32 40"
              "duration" 40
            }
          }
          "venomancer_plague_ward"
          {
            "AbilityValues"
            {
              "ward_max_health" "150 250 350 450"
            }
          }
        }
      }
    }
  `);
  const override = `
    #base "npc_abilities_creep.txt"
    "DOTAAbilities"
    {
      "venomancer_plague_ward"
      {
        "AbilityValues"
        {
          "ward_base_damage" "48 72 96 120 144"
          "ward_max_health" "300 500 700 900 1100"
          "ward_damage_tooltip" "48 72 96 120 144" // renamed in 7.42
          "never_existed" "1"
        }
      }
      "unknown_custom_ability"
      {
        "AbilityValues"
        {
          "anything" "1"
        }
      }
    }
  `;

  const issues = findInvalidOverrideKeys(
    override,
    [
      { version: '7.42a', abilities: ref742a },
      { version: '7.41f', abilities: ref741f },
    ],
    'override.txt',
  );

  expect(issues).toEqual([
    {
      file: 'override.txt',
      line: 11,
      ability: 'venomancer_plague_ward',
      key: 'ward_damage_tooltip',
      expectedLocation: null,
      lastSeenVersion: '7.41f',
    },
    {
      file: 'override.txt',
      line: 12,
      ability: 'venomancer_plague_ward',
      key: 'never_existed',
      expectedLocation: null,
      lastSeenVersion: null,
    },
  ]);
  expect(formatIssue(issues[0])).toContain('override.txt:11');
  expect(formatIssue(issues[0])).toContain('7.41f');
  expect(formatIssue(issues[1])).toContain('从未出现');
});

test('skips keys with 原版不存在 comment on trailing line or inside sub-block', () => {
  const ref = extractReferenceAbilities(`
    "DOTAAbilities"
    {
      "demo_ability"
      {
        "AbilityValues"
        {
          "damage" "100"
        }
      }
    }
  `);
  const override = `
    "DOTAAbilities"
    {
      "demo_ability"
      {
        "AbilityValues"
        {
          "custom_scalar" "5" // 原版不存在，手动修改
          "custom_block"
          {
            "value" "1" // 原版不存在
          }
          "fake_in_string" "// 原版不存在"
          "still_flagged" "10" // 5 x2
        }
      }
    }
  `;

  const issues = findInvalidOverrideKeys(override, [{ version: '7.42a', abilities: ref }]);
  expect(issues.map((i) => i.key)).toEqual(['fake_in_string', 'still_flagged']);
});

test('marks keys placed in AbilityValues when reference defines them at ability top level', () => {
  const ref741f = extractReferenceAbilities(`
    "DOTAAbilities"
    {
      "demo_ability"
      {
        "AbilityValues"
        {
          "AbilityCooldown" "10"
        }
      }
    }
  `);
  const ref742a = extractReferenceAbilities(`
    "DOTAAbilities"
    {
      "demo_ability"
      {
        "AbilityCooldown" "10"
        "AbilityValues"
        {
          "damage" "100"
        }
      }
    }
  `);
  const override = `
    "DOTAAbilities"
    {
      "demo_ability"
      {
        "AbilityValues"
        {
          "AbilityCooldown"
          {
            "value" "8"
          }
        }
      }
    }
  `;

  const issues = findInvalidOverrideKeys(
    override,
    [
      { version: '7.41f', abilities: ref741f },
      { version: '7.42a', abilities: ref742a },
    ],
    'override.txt',
  );

  expect(issues).toEqual([
    {
      file: 'override.txt',
      line: 8,
      ability: 'demo_ability',
      key: 'AbilityCooldown',
      expectedLocation: '技能块顶层',
      lastSeenVersion: '7.41f',
    },
  ]);
  expect(formatIssue(issues[0])).toContain('位置不同');
});

test('flags a top-level override of a key the reference moved into AbilityValues', () => {
  const reference = extractReferenceAbilities(
    '"DOTAAbilities" { "demo" { "AbilityManaCost" "1" "AbilityValues" { "AbilityCooldown" "8" } } }',
  );
  const override =
    '"DOTAAbilities" { "demo" { "AbilityManaCost" "2" "AbilityCooldown" "5" } }';

  const issues = findInvalidOverrideKeys(override, [{ version: '7.42', abilities: reference }]);

  expect(issues.map((issue) => [issue.key, issue.expectedLocation])).toEqual([
    ['AbilityCooldown', 'AbilityValues'],
  ]);
});

test('flags talents the reference removed from a value block but not map-only talents', () => {
  const kv = (talents) =>
    `"DOTAAbilities" { "demo" { "AbilityValues" { "damage" { "value" "1" ${talents} } } } }`;
  const earlier = extractReferenceAbilities(kv('"special_bonus_unique_old" "+30"'));
  const latest = extractReferenceAbilities(kv('"special_bonus_unique_new" "+30"'));

  const issues = findInvalidOverrideKeys(
    kv(
      '"special_bonus_unique_old" "+60" "special_bonus_unique_new" "+60" "special_bonus_unique_map" "+60"',
    ),
    [
      { version: '7.41f', abilities: earlier },
      { version: '7.42a', abilities: latest },
    ],
  );

  expect(issues.map((issue) => [issue.key, issue.lastSeenVersion])).toEqual([
    ['damage/special_bonus_unique_old', '7.41f'],
  ]);
});
