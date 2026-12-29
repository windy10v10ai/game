const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(
  path.join(__dirname, '../../content/panorama/layout/custom_game/eyeherodemo/eyeherodemo.js'),
  'utf8',
);

function loadDebugPanel({ selected, portrait }) {
  const dispatched = [];
  const sounds = [];
  const panelStub = {
    SetHasClass: () => {},
    BHasClass: () => false,
    AddClass: () => {},
    RemoveClass: () => {},
    ToggleClass: () => {},
    FindChildTraverse: () => ({ text: '', SetFocus: () => {} }),
    IsSelected: () => false,
    text: 'item_blink',
  };
  const $ = () => panelStub;
  $.RegisterEventHandler = () => {};
  $.DispatchEvent = (type, eventName, str) => {
    if (type === 'FireCustomGameEvent_Str') dispatched.push({ eventName, str });
  };
  $.GetContextPanel = () => panelStub;
  $.Localize = (token) => token;

  const sandbox = {
    $,
    Game: {
      GetLocalPlayerID: () => 0,
      EmitSound: (sound) => sounds.push(sound),
    },
    GameEvents: {
      Subscribe: () => {},
      SendCustomGameEventToServer: (eventName, payload) => dispatched.push({ eventName, payload }),
    },
    GameUI: {
      SendCustomHUDError: () => {},
    },
    Players: {
      GetSelectedEntities: () => selected,
      GetLocalPlayerPortraitUnit: () => portrait,
    },
  };
  vm.runInNewContext(source, sandbox);
  dispatched.length = 0;
  sounds.length = 0;
  return { ...sandbox, dispatched, sounds };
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
