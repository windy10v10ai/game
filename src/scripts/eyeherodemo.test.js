const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(
  path.join(__dirname, '../../content/panorama/layout/custom_game/eyeherodemo/eyeherodemo.js'),
  'utf8',
);

function makePanel(id = '') {
  const classes = new Set();
  const children = [];
  return {
    id,
    text: '',
    style: {},
    SetHasClass: (cls, flag) => {
      if (flag) classes.add(cls);
      else classes.delete(cls);
    },
    BHasClass: (cls) => classes.has(cls),
    AddClass: (cls) => classes.add(cls),
    RemoveClass: (cls) => classes.delete(cls),
    ToggleClass: (cls) => {
      if (classes.has(cls)) classes.delete(cls);
      else classes.add(cls);
    },
    FindChildTraverse: () => ({ text: '', SetFocus: () => {} }),
    IsSelected: () => false,
    SetSelected: () => {},
    GetChildCount: () => children.length,
    GetChild: (index) => children[index],
    _children: children,
    _classes: classes,
  };
}

function loadDebugPanel({ selected, portrait, inputs = {} }) {
  const dispatched = [];
  const sounds = [];
  const hudErrors = [];
  const messages = [];
  const scheduled = [];
  const eventSubscribers = new Map();
  const contextPanel = makePanel('root');
  const panels = new Map();

  const getPanel = (selector) => {
    if (!panels.has(selector)) {
      const panel = makePanel(selector);
      if (selector in inputs) panel.text = inputs[selector];
      else if (selector === '#AddToUnitInput') panel.text = 'item_blink';
      panels.set(selector, panel);
    }
    return panels.get(selector);
  };

  const $ = (selector) => getPanel(selector);
  $.RegisterEventHandler = () => {};
  $.DispatchEvent = (type, eventName, str) => {
    if (type === 'FireCustomGameEvent_Str') dispatched.push({ eventName, str });
  };
  $.GetContextPanel = () => contextPanel;
  $.Localize = (token) => token;
  // The 0.25s invulnerability switch sync is left out so tests can step the stats poll alone.
  $.Schedule = (delay, fn) => {
    if (delay !== 0.25) scheduled.push({ delay, fn });
  };
  $.Msg = (msg) => messages.push(msg);
  $.CreatePanel = (_type, parent) => {
    const child = makePanel();
    parent._children.push(child);
    return child;
  };

  let currentSelected = selected;
  let currentPortrait = portrait;

  const sandbox = {
    $,
    Entities: { GetNumBuffs: () => 0 },
    Game: {
      GetLocalPlayerID: () => 0,
      EmitSound: (sound) => sounds.push(sound),
    },
    GameEvents: {
      Subscribe: (name, cb) => eventSubscribers.set(name, cb),
      SendCustomGameEventToServer: (eventName, payload) => dispatched.push({ eventName, payload }),
    },
    GameUI: {
      SendCustomHUDError: (msg, sound) => hudErrors.push({ msg, sound }),
    },
    Players: {
      GetSelectedEntities: () => currentSelected,
      GetLocalPlayerPortraitUnit: () => currentPortrait,
    },
  };
  vm.runInNewContext(source, sandbox);
  dispatched.length = 0;
  sounds.length = 0;
  return {
    ...sandbox,
    contextPanel,
    panels,
    dispatched,
    sounds,
    hudErrors,
    messages,
    scheduled,
    emitServerEvent: (name, payload) => eventSubscribers.get(name)?.(payload),
    setTarget: (nextSelected, nextPortrait) => {
      currentSelected = nextSelected;
      currentPortrait = nextPortrait;
    },
  };
}

test('targets the inspected portrait unit when clicking an uncontrollable bot', () => {
  const panel = loadDebugPanel({ selected: { 0: 100 }, portrait: 300 });
  panel.RemoveSelectedHeroes();
  panel.RefreshSelectedUnits();
  panel.AddItemToSelected();

  expect(panel.dispatched).toEqual([
    { eventName: 'RemoveHeroButtonPressed', str: '300' },
    { eventName: 'RefreshHero', str: '300' },
    {
      eventName: 'debug_panel_add_to_unit',
      payload: { entindex: 300, kind: 'item', name: 'item_blink' },
    },
  ]);
  expect(panel.sounds).toEqual(['UI.Button.Pressed', 'UI.Button.Pressed', 'UI.Button.Pressed']);
});

test('keeps all selected controllable units when the portrait unit is part of the selection', () => {
  const panel = loadDebugPanel({ selected: { 0: 100, 1: 200 }, portrait: 100 });
  panel.LevelUpSelectedHeroes();

  expect(panel.dispatched).toEqual([
    { eventName: 'LevelUpHero', str: '100' },
    { eventName: 'LevelUpHero', str: '200' },
  ]);
  expect(panel.sounds).toEqual(['UI.Button.Pressed']);
});

test.each([-1, 0, undefined])(
  'falls back to selected units when portrait unit is invalid (%p)',
  (portrait) => {
    const panel = loadDebugPanel({ selected: { 0: 100 }, portrait });
    panel.ScepterSelectedHeroes();

    expect(panel.dispatched).toEqual([{ eventName: 'ScepterHero', str: '100' }]);
    expect(panel.sounds).toEqual(['UI.Button.Pressed']);
  },
);

test('plays cancel sound when neither selection nor portrait has a valid entity', () => {
  const panel = loadDebugPanel({ selected: {}, portrait: -1 });
  panel.RemoveSelectedHeroes();

  expect(panel.dispatched).toEqual([]);
  expect(panel.sounds).toEqual(['General.Cancel']);
});

test('keeps HeroExtra and DebugDetails drawers mutually exclusive and closes Stats with HeroExtra', () => {
  const panel = loadDebugPanel({ selected: { 0: 100 }, portrait: 100 });

  panel.ToggleHeroExtra();
  expect(panel.contextPanel.BHasClass('ExtraVisible')).toBe(true);
  expect(panel.contextPanel.BHasClass('DetailsVisible')).toBe(false);

  panel.ToggleHeroStats();
  expect(panel.contextPanel.BHasClass('StatsVisible')).toBe(true);

  panel.ToggleDetails();
  expect(panel.contextPanel.BHasClass('DetailsVisible')).toBe(true);
  expect(panel.contextPanel.BHasClass('ExtraVisible')).toBe(false);
  expect(panel.contextPanel.BHasClass('StatsVisible')).toBe(false);

  panel.ToggleHeroExtra();
  expect(panel.contextPanel.BHasClass('ExtraVisible')).toBe(true);
  expect(panel.contextPanel.BHasClass('DetailsVisible')).toBe(false);
});

test('rejects invalid control duration and damage input with HUD error and cancel sound', () => {
  const panel = loadDebugPanel({
    selected: { 0: 100 },
    portrait: 100,
    inputs: { '#ControlDurationInput': 'abc', '#DamageAmountInput': '-50' },
  });

  panel.ApplyControlToSelected('stun');
  panel.DealDamageToSelected();

  expect(panel.dispatched).toEqual([]);
  expect(panel.hudErrors).toEqual([
    { msg: 'debug_panel_error_invalid_duration', sound: 'General.CastFail_InvalidTarget' },
    { msg: 'debug_panel_error_invalid_damage', sound: 'General.CastFail_InvalidTarget' },
  ]);
  expect(panel.sounds).toEqual(['General.Cancel', 'General.Cancel']);
});

test('polls stats every 0.5s following target unit, freezes and prints snapshot, and stops when closed', () => {
  const panel = loadDebugPanel({ selected: { 0: 100 }, portrait: 100 });

  panel.ToggleHeroStats();
  expect(panel.dispatched).toEqual([{ eventName: 'debug_panel_request_stats', payload: { entindex: 100 } }]);
  expect(panel.scheduled).toHaveLength(1);
  expect(panel.scheduled[0].delay).toBe(0.5);

  panel.emitServerEvent('debug_panel_stats_update', {
    valid: 1,
    entindex: 100,
    unitName: 'npc_dota_hero_sven',
    ehpPhysical: 5980,
    ehpMagical: 3950,
    attackInterval: 0.62,
    cooldownReductionPct: 25,
    castRangeBonus: 250,
    attackLifesteal: 20,
    spellLifesteal: 15,
    dealtPhysical: 1820,
    dealtMagical: 640,
    dealtPure: 0,
    takenDamage: 530,
    properties: { 1: { name: 'property_stats_strength_bonus', value: '+20' } },
    modifiers: {
      1: { name: 'modifier_item_moon_shard_datadriven_consumed', stacks: 2, remaining: -1 },
      2: { name: 'modifier_stunned', stacks: 0, remaining: 3.2 },
    },
  });

  expect(panel.panels.get('#StatsEhpValue').text).toBe('5980 / 3950');
  expect(panel.panels.get('#StatsCdrValue').text).toBe('25%');
  expect(panel.panels.get('#StatsModifiersList').GetChildCount()).toBe(2);

  // Switch selected unit and fire scheduled 0.5s poll.
  panel.setTarget({ 0: 200 }, 200);
  panel.scheduled.shift().fn();
  expect(panel.dispatched[1]).toEqual({ eventName: 'debug_panel_request_stats', payload: { entindex: 200 } });

  // Freeze stops polling, ignores subsequent updates, and logs snapshot to client and server consoles.
  panel.ToggleHeroStatsFreeze();
  expect(panel.contextPanel.BHasClass('StatsFrozen')).toBe(true);
  expect(panel.messages).toHaveLength(1);
  expect(panel.messages[0]).toContain('npc_dota_hero_sven');
  expect(panel.dispatched[2].eventName).toBe('debug_panel_print_stats');

  // Pending tick from before freeze must not request stats.
  panel.scheduled.shift().fn();
  expect(panel.dispatched).toHaveLength(3);

  // Subsequent server update while frozen must not overwrite displayed values.
  panel.emitServerEvent('debug_panel_stats_update', {
    valid: 1,
    entindex: 200,
    unitName: 'npc_dota_hero_axe',
    ehpPhysical: 9999,
    ehpMagical: 9999,
    attackInterval: 1.0,
    cooldownReductionPct: 0,
    castRangeBonus: 0,
    attackLifesteal: 0,
    spellLifesteal: 0,
    dealtPhysical: 0,
    dealtMagical: 0,
    dealtPure: 0,
    takenDamage: 0,
    properties: {},
    modifiers: {},
  });
  expect(panel.panels.get('#StatsEhpValue').text).toBe('5980 / 3950');

  // Unfreeze resumes polling; closing stats stops it.
  panel.ToggleHeroStatsFreeze();
  expect(panel.contextPanel.BHasClass('StatsFrozen')).toBe(false);
  expect(panel.dispatched[3]).toEqual({ eventName: 'debug_panel_request_stats', payload: { entindex: 200 } });

  panel.ToggleHeroStats();
  panel.scheduled.shift().fn();
  expect(panel.dispatched).toHaveLength(4);
});
