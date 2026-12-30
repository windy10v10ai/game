GameUI.CustomUIConfig().multiteam_top_scoreboard = {
  shouldSort: false,
};
GameUI.SetDefaultUIEnabled(DotaDefaultUIElement_t.DOTA_DEFAULT_UI_SHOP_SUGGESTEDITEMS, true);
// GameUI.SetDefaultUIEnabled( DotaDefaultUIElement_t.DOTA_DEFAULT_UI_TOP_HEROES, false );
GameUI.SetDefaultUIEnabled(DotaDefaultUIElement_t.DOTA_DEFAULT_UI_FLYOUT_SCOREBOARD, false);
GameUI.SetDefaultUIEnabled(DotaDefaultUIElement_t.DOTA_DEFAULT_UI_ENDGAME, false);
// Fix for Valve overlay covering team select
function UpdateHeroSelection() {
  if (Game.GameStateIsBefore(DOTA_GameState.DOTA_GAMERULES_STATE_HERO_SELECTION)) {
    $.GetContextPanel().GetParent().GetParent().FindChild('PreGame').visible = false;
  } else if (Game.GameStateIs(DOTA_GameState.DOTA_GAMERULES_STATE_HERO_SELECTION)) {
    $.GetContextPanel().GetParent().GetParent().FindChild('PreGame').visible = true;
  } else if (Game.GameStateIs(DOTA_GameState.DOTA_GAMERULES_STATE_PRE_GAME)) {
    $.GetContextPanel().GetParent().GetParent().FindChild('PreGame').visible = false;
  }
}
let customPauseCommand = null;
function TryBindDedicatedPause(value) {
  if (!value || value.is_dedicated !== 1) return;
  if (!customPauseCommand) {
    // Unique command name per UI context, so reconnecting to a new server
    // without restarting the client binds a live callback.
    customPauseCommand = '+custom_pause_toggle_' + Date.now();
    Game.AddCommand(
      customPauseCommand,
      function () {
        GameEvents.SendCustomGameEventToServer('toggle_custom_pause', {});
      },
      '',
      1 << 32,
    );
  }
  // The built-in pause is disabled on dedicated servers, so take over whichever key the player uses.
  let pauseKey = Game.GetKeybindForCommand(DOTAKeybindCommand_t.DOTA_KEYBIND_PAUSE);
  // Alt combos come back as a localized display name, which CreateCustomKeyBind does not accept.
  const altPrefix = `${$.Localize('#DOTA_Keybind_ALT')}-`;
  if (pauseKey.startsWith(altPrefix)) pauseKey = `ALT+${pauseKey.slice(altPrefix.length)}`;
  if (pauseKey) Game.CreateCustomKeyBind(pauseKey, customPauseCommand);
}
(function () {
  GameEvents.Subscribe('game_rules_state_change', function () {
    UpdateHeroSelection();
    TryBindDedicatedPause(CustomNetTables.GetTableValue('server_env', 'server_env'));
  });
  GameEvents.Subscribe('keybind_changed', function () {
    TryBindDedicatedPause(CustomNetTables.GetTableValue('server_env', 'server_env'));
  });
  TryBindDedicatedPause(CustomNetTables.GetTableValue('server_env', 'server_env'));
  CustomNetTables.SubscribeNetTableListener('server_env', function (_table, key, value) {
    if (key === 'server_env') TryBindDedicatedPause(value);
  });
})();
