'use strict';

function GetLocalPlayerID() {
  return Game.GetLocalPlayerID();
}

function GetTargetEntities() {
  var entities = Players.GetSelectedEntities(GetLocalPlayerID()) || {};
  var selected = [];

  Object.keys(entities).forEach(function (key) {
    var entindex = entities[key];
    if (Number.isInteger(entindex) && entindex > 0) {
      selected.push(entindex);
    }
  });

  // Clicking an uncontrollable unit opens it in the portrait without changing selection.
  var portrait = Players.GetLocalPlayerPortraitUnit();
  if (Number.isInteger(portrait) && portrait > 0 && selected.indexOf(portrait) === -1) {
    return [portrait];
  }

  return selected;
}

function ForEachSelectedEntity(action) {
  var targets = GetTargetEntities();

  targets.forEach(function (entindex) {
    action(entindex);
  });

  Game.EmitSound(targets.length > 0 ? 'UI.Button.Pressed' : 'General.Cancel');
}

function DispatchForSelectedEntities(eventName) {
  ForEachSelectedEntity(function (entindex) {
    $.DispatchEvent('FireCustomGameEvent_Str', eventName, String(entindex));
  });
}

function Init() {
  $.RegisterEventHandler(
    'DOTAUIHeroPickerHeroSelected',
    $('#SelectHeroContainer'),
    SwitchToNewHero,
  );
  $.DispatchEvent('FireCustomGameEvent_Str', 'RequestInitialSpawnHeroID', null);
}

var bHeroPickerVisible = false;

function ToggleHeroPicker(bMainHero) {
  Game.EmitSound('UI.Button.Pressed');
  $('#SelectHeroContainer').SetHasClass('PickMainHero', bMainHero);
  $.GetContextPanel().RemoveClass('DetailsVisible');
  SetHeroPickerVisible(!bHeroPickerVisible);
}

function EscapeHeroPickerSearch() {
  SetHeroPickerVisible(false);
}

function CloseHeroPicker() {
  SetHeroPickerVisible(false);
}

function SetHeroPickerVisible(bVisible) {
  if (bHeroPickerVisible && !bVisible) {
    $('#SelectHeroContainer').RemoveClass('HeroPickerVisible');
    $('#SelectHeroContainer').FindChildTraverse('HeroSearchTextEntry').text = '';
  } else if (!bHeroPickerVisible && bVisible) {
    $('#SelectHeroContainer').AddClass('HeroPickerVisible');
    $('#SelectHeroContainer').FindChildTraverse('HeroSearchTextEntry').SetFocus();
  }
  bHeroPickerVisible = bVisible;
}

function SwitchToNewHero(nHeroID) {
  Game.EmitSound('UI.Button.Pressed');

  if ($('#SelectHeroContainer').BHasClass('PickMainHero')) {
    $.DispatchEvent('FireCustomGameEvent_Str', 'SelectMainHeroButtonPressed', String(nHeroID));
  } else {
    $.DispatchEvent('FireCustomGameEvent_Str', 'SelectSpawnHeroButtonPressed', String(nHeroID));
  }

  $('#SelectHeroContainer').RemoveClass('PickMainHero');
  SetHeroPickerVisible(false);
}

function OnSetSpawnHeroID(event_data) {
  var heroPickerImage = $('#HeroPickerImage');
  if (heroPickerImage != null) {
    heroPickerImage.heroid = event_data.hero_id;
  }

  var spawnHeroButton = $('#SpawnHeroButton');
  if (spawnHeroButton != null) {
    spawnHeroButton.SetDialogVariable('hero_name', $.Localize('#' + event_data.hero_name));
  }
}
GameEvents.Subscribe('set_spawn_hero_id', OnSetSpawnHeroID);

GameEvents.Subscribe('display_custom_error', function (event) {
  if (event.message && event.message.indexOf('#debug_panel_error_') === 0) {
    GameUI.SendCustomHUDError(event.message.slice(1), 'General.CastFail_InvalidTarget');
  }
});

function RemoveSelectedHeroes() {
  DispatchForSelectedEntities('RemoveHeroButtonPressed');
}

function ToggleInvulnerability() {
  DispatchForSelectedEntities('ToggleInvulnerabilityHero');
}

function InvulnerableOn() {
  DispatchForSelectedEntities('InvulnOnHero');
}

function InvulnerableOff() {
  DispatchForSelectedEntities('InvulnOffHero');
}

function RefreshSelectedUnits() {
  DispatchForSelectedEntities('RefreshHero');
}

function LevelUpSelectedHeroes() {
  DispatchForSelectedEntities('LevelUpHero');
}

function MaxLevelUpSelectedHeroes() {
  DispatchForSelectedEntities('MaxLevelUpHero');
}

function ResetSelectedHeroes() {
  DispatchForSelectedEntities('ResetHero');
}

function ShardSelectedHeroes() {
  DispatchForSelectedEntities('ShardHero');
}

function ScepterSelectedHeroes() {
  DispatchForSelectedEntities('ScepterHero');
}

function AwakenStoneSelectedHeroes() {
  DispatchAddToSelectedEntitiesWithName('item', 'item_awaken_stone');
}

function BkbSelectedHeroes() {
  DispatchAddToSelectedEntitiesWithName('item', 'item_black_king_bar');
}

function DispatchAddToSelectedEntitiesWithName(kind, name) {
  ForEachSelectedEntity(function (entindex) {
    GameEvents.SendCustomGameEventToServer('debug_panel_add_to_unit', {
      entindex: entindex,
      kind: kind,
      name: name,
    });
  });
}

function AddItemToSelected() {
  DispatchAddToSelectedEntitiesWithName('item', $('#AddToUnitInput').text);
}

function AddAbilityToSelected() {
  DispatchAddToSelectedEntitiesWithName('ability', $('#AddToUnitInput').text);
}

function LogModifiersOfSelected() {
  DispatchForSelectedEntities('LogModifiersButtonPressed');
}

function MoveSelectedUnitsToCoord() {
  var raw = $('#CoordInput').text || '';
  ForEachSelectedEntity(function (entindex) {
    GameEvents.SendCustomGameEventToServer('MoveToCoordPressed', {
      str: raw,
      entindex: entindex,
    });
  });
}

function SpawnTreasureAtCoord() {
  var raw = $('#CoordInput').text;
  $.DispatchEvent('FireCustomGameEvent_Str', 'SpawnTreasureAtCoordPressed', raw || '');
}

function MouseOverRune(strRuneID, strRuneTooltip) {
  var runePanel = $('#' + strRuneID);
  runePanel.StartAnimating();
  $.DispatchEvent('UIShowTextTooltip', runePanel, strRuneTooltip);
}

function MouseOutRune(strRuneID) {
  var runePanel = $('#' + strRuneID);
  runePanel.StopAnimating();
  $.DispatchEvent('UIHideTextTooltip', runePanel);
}

function ToggleDetails() {
  Game.EmitSound('UI.Button.Pressed');
  SetHeroPickerVisible(false);
  $.GetContextPanel().ToggleClass('DetailsVisible');
}

function SlideThumbActivate() {
  var panel = $.GetContextPanel();
  var wasMinimized = panel.BHasClass('Minimized');
  Game.EmitSound(wasMinimized ? 'ui_settings_slide_out' : 'ui_settings_slide_in');
  if (!wasMinimized) {
    SetHeroPickerVisible(false);
    panel.RemoveClass('DetailsVisible');
  }
  panel.ToggleClass('Minimized');
}

function SpawnToTeam(iTeamNumber) {
  GameEvents.SendCustomGameEventToServer('SpawnToTeamButtonPressed', {
    str: String(iTeamNumber),
    with_ai: $('#SpawnWithAi').IsSelected() ? 1 : 0,
  });
}

Init();
