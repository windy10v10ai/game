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
  $.Localize = (token) =>
    token === '#HeroStats_PermanentEffects' ? 'Permanent Effects ({s:count})' : token;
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

test('opens on Actions without polling and keeps the two drawers mutually exclusive', () => {
  const panel = loadDebugPanel({ selected: { 0: 100 }, portrait: 100 });
  panel.SelectHeroExtraTab(true);
  panel.ToggleHeroExtra();
  expect(panel.contextPanel.BHasClass('ExtraVisible')).toBe(true);
  expect(panel.contextPanel.BHasClass('StatsTabActive')).toBe(false);
  expect(panel.dispatched).toEqual([]);

  panel.SelectHeroExtraTab(true);
  expect(panel.contextPanel.BHasClass('StatsTabActive')).toBe(true);

  panel.ToggleDetails();
  expect(panel.contextPanel.BHasClass('DetailsVisible')).toBe(true);
  expect(panel.contextPanel.BHasClass('ExtraVisible')).toBe(false);
  expect(panel.contextPanel.BHasClass('StatsTabActive')).toBe(false);

  panel.ToggleHeroExtra();
  expect(panel.contextPanel.BHasClass('ExtraVisible')).toBe(true);
  expect(panel.contextPanel.BHasClass('DetailsVisible')).toBe(false);
  expect(panel.contextPanel.BHasClass('StatsTabActive')).toBe(false);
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

const statsSnapshot = {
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
      3: { name: 'modifier_permanent', stacks: 0, remaining: -1 },
    },
};

function openStats() {
  const panel = loadDebugPanel({ selected: { 0: 100 }, portrait: 100 });
  panel.ToggleHeroExtra();
  panel.SelectHeroExtraTab(true);
  return panel;
}

test('polls stats every 0.5s following target unit and freezes a complete snapshot', () => {
  const panel = openStats();
  expect(panel.dispatched).toEqual([{ eventName: 'debug_panel_request_stats', payload: { entindex: 100 } }]);
  expect(panel.scheduled).toHaveLength(1);
  expect(panel.scheduled[0].delay).toBe(0.5);

  panel.emitServerEvent('debug_panel_stats_update', statsSnapshot);
  expect(panel.panels.get('#StatsEhpValue').text).toBe('5980 / 3950');
  expect(panel.panels.get('#StatsCdrValue').text).toBe('25%');
  expect(panel.panels.get('#StatsModifiersList').GetChildCount()).toBe(2);

  panel.setTarget({ 0: 200 }, 200);
  panel.scheduled.shift().fn();
  expect(panel.dispatched[1]).toEqual({ eventName: 'debug_panel_request_stats', payload: { entindex: 200 } });

  panel.ToggleHeroStatsFreeze();
  expect(panel.contextPanel.BHasClass('StatsFrozen')).toBe(true);
  expect(panel.messages).toHaveLength(1);
  expect(panel.messages[0]).toContain('npc_dota_hero_sven');
  expect(panel.messages[0]).toContain('modifier_stunned');
  expect(panel.messages[0]).toContain('modifier_item_moon_shard_datadriven_consumed');
  expect(panel.messages[0]).toContain('modifier_permanent');
  expect(panel.messages[0]).toContain('Account Attributes: #profile_attr_property_stats_strength_bonus +20');
  expect(panel.dispatched[2]).toEqual({
    eventName: 'debug_panel_print_stats',
    payload: { text: panel.messages[0] },
  });

  panel.scheduled.shift().fn();
  expect(panel.dispatched).toHaveLength(3);
  panel.emitServerEvent('debug_panel_stats_update', { ...statsSnapshot, ehpPhysical: 9999 });
  expect(panel.panels.get('#StatsEhpValue').text).toBe('5980 / 3950');

  panel.ToggleHeroStatsFreeze();
  expect(panel.contextPanel.BHasClass('StatsFrozen')).toBe(false);
  expect(panel.dispatched[3]).toEqual({ eventName: 'debug_panel_request_stats', payload: { entindex: 200 } });
});

test('defaults to collapsed permanent effects and account bonuses and preserves both states on refresh', () => {
  const panel = openStats();
  panel.emitServerEvent('debug_panel_stats_update', statsSnapshot);
  const permanent = panel.$('#StatsPermanentSection');
  const account = panel.$('#StatsAccountSection');
  const activeList = panel.$('#StatsModifiersList');
  const permanentList = panel.$('#StatsPermanentList');
  const heading = panel.$('#StatsPermanentLabel');

  expect(permanent.BHasClass('StatsSectionExpanded')).toBe(false);
  expect(account.BHasClass('StatsSectionExpanded')).toBe(false);
  expect(heading.text).toBe('Permanent Effects (1)');
  expect(activeList.GetChild(0).GetChild(0).text).toBe('modifier_item_moon_shard_datadriven_consumed');
  expect(activeList.GetChild(1).GetChild(0).text).toBe('modifier_stunned');
  expect(permanentList.GetChild(0).GetChild(0).text).toBe('modifier_permanent');

  panel.ToggleStatsSection('StatsPermanentSection');
  panel.ToggleStatsSection('StatsAccountSection');
  panel.emitServerEvent('debug_panel_stats_update', {
    ...statsSnapshot,
    properties: { 1: { name: 'property_stats_strength_bonus', value: '+30' } },
    modifiers: {
      ...statsSnapshot.modifiers,
      4: { name: 'modifier_other_permanent', stacks: 0, remaining: 0 },
    },
  });
  expect(permanent.BHasClass('StatsSectionExpanded')).toBe(true);
  expect(account.BHasClass('StatsSectionExpanded')).toBe(true);
  expect(heading.text).toBe('Permanent Effects (2)');
  expect(panel.$('#StatsAccountPropsValue').text).toContain('+30');

  panel.ToggleStatsSection('StatsPermanentSection');
  panel.ToggleStatsSection('StatsAccountSection');
  panel.emitServerEvent('debug_panel_stats_update', { valid: 0 });
  expect(permanent.BHasClass('StatsSectionExpanded')).toBe(false);
  expect(account.BHasClass('StatsSectionExpanded')).toBe(false);
  expect(heading.text).toBe('Permanent Effects (0)');
  expect(permanentList.GetChild(0).style.visibility).toBe('collapse');
});

test.each([
  ['switching to Actions', (panel) => panel.SelectHeroExtraTab(false)],
  ['closing the drawer', (panel) => panel.ToggleHeroExtra()],
  ['minimizing the main panel', (panel) => panel.SlideThumbActivate()],
  ['opening the items drawer', (panel) => panel.ToggleDetails()],
])('stops stats polling and ignores late updates after %s', (_label, hideStats) => {
  const panel = openStats();
  panel.emitServerEvent('debug_panel_stats_update', statsSnapshot);
  hideStats(panel);
  panel.scheduled.shift().fn();
  expect(panel.dispatched).toHaveLength(1);
  expect(panel.scheduled).toHaveLength(0);
  expect(panel.contextPanel.BHasClass('StatsTabActive')).toBe(false);
  panel.emitServerEvent('debug_panel_stats_update', { ...statsSnapshot, ehpPhysical: 9999 });
  expect(panel.$('#StatsEhpValue').text).toBe('5980 / 3950');
});

test('resumes one poll loop after switching from Stats to Actions and back', () => {
  const panel = openStats();
  panel.SelectHeroExtraTab(false);
  panel.SelectHeroExtraTab(true);
  panel.SelectHeroExtraTab(true);
  expect(panel.dispatched).toHaveLength(2);
  expect(panel.scheduled).toHaveLength(2);
  panel.scheduled.shift().fn();
  expect(panel.dispatched).toHaveLength(2);
  panel.scheduled.shift().fn();
  expect(panel.dispatched).toHaveLength(3);
  expect(panel.scheduled).toHaveLength(1);
});
