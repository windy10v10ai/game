const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(
  path.join(__dirname, '../../content/panorama/scripts/custom_game/game_mode.js'),
  'utf8',
);

function loadGameMode(tools) {
  const panels = new Map();
  const options = [];
  const state = { DOTA_GAMERULES_STATE_HERO_SELECTION: 1 };
  const $ = (id) => {
    if (!panels.has(id)) {
      let selected = '10';
      panels.set(id, {
        style: {},
        SetSelected: (id) => {
          selected = id;
        },
        GetSelected: () => ({ id: selected }),
        FindDropDownMenuChild: () => true,
        SetPanelEvent: () => {},
      });
    }
    return panels.get(id);
  };
  $.Localize = (token) => token;
  $.Language = () => 'english';
  const sandbox = {
    $,
    Game: {
      GameStateIsAfter: () => false,
      GameStateIs: (value) => value === state.DOTA_GAMERULES_STATE_HERO_SELECTION,
      IsInToolsMode: () => tools,
      GetLocalPlayerID: () => 0,
      GetLocalPlayerInfo: () => ({ player_has_host_privileges: true }),
      GetMapInfo: () => ({ map_display_name: 'custom' }),
    },
    CustomNetTables: { SubscribeNetTableListener: () => {}, GetTableValue: () => undefined },
    GameEvents: {
      Subscribe: () => {},
      SendCustomGameEventToServer: (event, payload) => {
        if (event === 'game_options_change') options.push(payload);
      },
    },
    DOTA_GameState: state,
  };
  vm.runInNewContext(source, sandbox);
  return { ...sandbox, options };
}

test.each([
  [true, undefined, 5, 5],
  [true, 0, 5, 5],
  [true, 1, 5, 5],
  [true, 6, 5, 5],
  [false, 0, 1, 10],
  [false, 1, 1, 10],
])('Tools=%s difficulty=%s starts with %i v %i', (tools, difficulty, radiant, dire) => {
  const game = loadGameMode(tools);
  if (difficulty !== undefined) game.OnDifficultyDropDownChanged(difficulty);
  game.StateChange();
  expect(game.options.at(-1)).toMatchObject({
    player_number_radiant: radiant,
    player_number_dire: dire,
  });
});

test('a saved custom preset still overrides both Tools team sizes', () => {
  const game = loadGameMode(true);
  game.OnDifficultyDropDownChanged(0);
  game.LoadCustomPreset({
    custom: { gameOptions: { playerNumberRadiant: 8, playerNumberDire: 4 } },
  });
  game.StateChange();
  expect(game.options.at(-1)).toMatchObject({ player_number_radiant: 8, player_number_dire: 4 });
});
