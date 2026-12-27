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
let customPauseBound = false;
function TryBindDedicatedPause(value) {
  if (customPauseBound) return;
  if (!value || value.is_dedicated !== 1) return;
  customPauseBound = true;
  Game.CreateCustomKeyBind('F9', '+custom_pause_toggle');
  Game.AddCommand(
    '+custom_pause_toggle',
    function () {
      GameEvents.SendCustomGameEventToServer('toggle_custom_pause', {});
    },
    '',
    1 << 32,
  );
}
(function () {
  GameEvents.Subscribe('game_rules_state_change', UpdateHeroSelection);
  TryBindDedicatedPause(CustomNetTables.GetTableValue('server_env', 'server_env'));
  CustomNetTables.SubscribeNetTableListener('server_env', function (_table, key, value) {
    if (key === 'server_env') TryBindDedicatedPause(value);
  });
})();
