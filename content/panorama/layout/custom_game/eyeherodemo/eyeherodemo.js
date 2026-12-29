'use strict';

var DEFAULT_CONTROL_DURATION = 5;
var DEFAULT_DAMAGE_AMOUNT = 500;
var STATS_REFRESH_INTERVAL = 0.5;

var bHeroPickerVisible = false;
var bStatsVisible = false;
var invulnerableSyncToken = 0;
var bStatsFrozen = false;
var statsPollToken = 0;
var lastStatsSnapshot = null;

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

function ToSortedArray(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  return Object.keys(raw)
    .sort(function (a, b) {
      return Number(a) - Number(b);
    })
    .map(function (key) {
      return raw[key];
    });
}

function ParsePositiveNumberInput(raw, defaultValue) {
  var trimmed = raw == null ? '' : String(raw).trim();
  if (trimmed === '') return defaultValue;
  var value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

function Init() {
  $.RegisterEventHandler(
    'DOTAUIHeroPickerHeroSelected',
    $('#SelectHeroContainer'),
    SwitchToNewHero,
  );
  $.DispatchEvent('FireCustomGameEvent_Str', 'RequestInitialSpawnHeroID', null);
}

function CloseAllDrawers() {
  var panel = $.GetContextPanel();
  panel.RemoveClass('DetailsVisible');
  panel.RemoveClass('ExtraVisible');
  CloseHeroStats();
}

function ToggleHeroPicker(bMainHero) {
  Game.EmitSound('UI.Button.Pressed');
  $('#SelectHeroContainer').SetHasClass('PickMainHero', bMainHero);
  CloseAllDrawers();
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

function ToggleSelectedInvulnerable() {
  var on = $('#InvulnerableButton').IsSelected();
  DispatchForSelectedEntities(on ? 'InvulnOnHero' : 'InvulnOffHero');
  // Give the server time to apply it before the switch is read back from the unit.
  StartInvulnerableSync(0.5);
}

function HasBuff(entindex, name) {
  for (var i = 0; i < Entities.GetNumBuffs(entindex); i++) {
    if (Buffs.GetName(entindex, Entities.GetBuff(entindex, i)) === name) return true;
  }
  return false;
}

// The switch shows the selected unit's state, so it follows selection changes while visible.
function StartInvulnerableSync(delay) {
  var token = ++invulnerableSyncToken;
  function tick() {
    if (token !== invulnerableSyncToken || !$.GetContextPanel().BHasClass('ExtraVisible')) return;
    var targets = GetTargetEntities();
    var on = targets.length > 0 && HasBuff(targets[0], 'modifier_debug_invulnerable');
    $('#InvulnerableButton').SetSelected(on);
    $.Schedule(0.25, tick);
  }
  if (delay) $.Schedule(delay, tick);
  else tick();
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

function DispatchHeroAction(action, value) {
  ForEachSelectedEntity(function (entindex) {
    var payload = { entindex: entindex, action: action };
    if (value !== undefined) payload.value = value;
    GameEvents.SendCustomGameEventToServer('debug_panel_hero_action', payload);
  });
}

function ApplyControlToSelected(kind) {
  var raw = $('#ControlDurationInput').text || '';
  if (ParsePositiveNumberInput(raw, DEFAULT_CONTROL_DURATION) === null) {
    GameUI.SendCustomHUDError(
      'debug_panel_error_invalid_duration',
      'General.CastFail_InvalidTarget',
    );
    Game.EmitSound('General.Cancel');
    return;
  }
  DispatchHeroAction(kind, raw);
}

function DealDamageToSelected() {
  var raw = $('#DamageAmountInput').text || '';
  if (ParsePositiveNumberInput(raw, DEFAULT_DAMAGE_AMOUNT) === null) {
    GameUI.SendCustomHUDError('debug_panel_error_invalid_damage', 'General.CastFail_InvalidTarget');
    Game.EmitSound('General.Cancel');
    return;
  }
  DispatchHeroAction('damage', raw);
}

function SpawnDummyAtSelected() {
  var targets = GetTargetEntities();
  var targetStr = targets.length > 0 ? String(targets[0]) : '';
  $.DispatchEvent('FireCustomGameEvent_Str', 'DummyTargetButtonPressed', targetStr);
  Game.EmitSound('UI.Button.Pressed');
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

function ToggleHeroExtra() {
  Game.EmitSound('UI.Button.Pressed');
  SetHeroPickerVisible(false);
  var panel = $.GetContextPanel();
  panel.RemoveClass('DetailsVisible');
  if (panel.BHasClass('ExtraVisible')) {
    panel.RemoveClass('ExtraVisible');
    CloseHeroStats();
  } else {
    panel.AddClass('ExtraVisible');
    StartInvulnerableSync();
  }
}

function ToggleDetails() {
  Game.EmitSound('UI.Button.Pressed');
  SetHeroPickerVisible(false);
  var panel = $.GetContextPanel();
  panel.RemoveClass('ExtraVisible');
  CloseHeroStats();
  panel.ToggleClass('DetailsVisible');
}

function StopStatsPolling() {
  statsPollToken++;
}

function RequestCurrentUnitStats() {
  var targets = GetTargetEntities();
  var entindex = targets.length > 0 ? targets[0] : 0;
  GameEvents.SendCustomGameEventToServer('debug_panel_request_stats', {
    entindex: entindex,
  });
}

function StartStatsPolling() {
  StopStatsPolling();
  var token = statsPollToken;
  function tick() {
    if (token !== statsPollToken || !bStatsVisible || bStatsFrozen) return;
    RequestCurrentUnitStats();
    $.Schedule(STATS_REFRESH_INTERVAL, tick);
  }
  tick();
}

function CloseHeroStats() {
  bStatsVisible = false;
  bStatsFrozen = false;
  StopStatsPolling();
  var panel = $.GetContextPanel();
  panel.RemoveClass('StatsVisible');
  panel.RemoveClass('StatsFrozen');
  var freezeLabel = $('#HeroStatsFreezeLabel');
  if (freezeLabel) {
    freezeLabel.text = $.Localize('#HeroStats_Freeze_Button');
  }
}

function ToggleHeroStats() {
  Game.EmitSound('UI.Button.Pressed');
  if (bStatsVisible) {
    CloseHeroStats();
    return;
  }
  var panel = $.GetContextPanel();
  panel.RemoveClass('DetailsVisible');
  panel.AddClass('ExtraVisible');
  StartInvulnerableSync();
  panel.AddClass('StatsVisible');
  panel.RemoveClass('StatsFrozen');
  bStatsVisible = true;
  bStatsFrozen = false;
  var freezeLabel = $('#HeroStatsFreezeLabel');
  if (freezeLabel) {
    freezeLabel.text = $.Localize('#HeroStats_Freeze_Button');
  }
  StartStatsPolling();
}

function FormatModifierMeta(mod) {
  var unitSec = $.Localize('#HeroStats_UnitSeconds');
  var unitStacks = $.Localize('#HeroStats_UnitStacks');
  var perm = $.Localize('#HeroStats_Permanent');
  var timeText = mod.remaining > 0 ? mod.remaining.toFixed(1) + ' ' + unitSec : perm;
  if (mod.stacks > 0) {
    return mod.stacks + ' ' + unitStacks + ', ' + timeText;
  }
  return timeText;
}

function FormatAccountProperties(properties) {
  if (!properties || properties.length === 0) {
    return $.Localize('#HeroStats_None');
  }
  return properties
    .map(function (prop) {
      var label = $.Localize('#profile_attr_' + prop.name);
      return prop.value ? label + ' ' + prop.value : label;
    })
    .join(', ');
}

function FormatSignedNumber(value) {
  var n = Number(value || 0);
  if (n > 0) return '+' + n;
  return String(n);
}

function FormatStatsSnapshotForConsole(snapshot) {
  if (!snapshot || snapshot.valid !== 1) {
    return 'Detailed Stats Snapshot: (no valid unit)';
  }
  var ehpPhys = snapshot.ehpPhysical < 0 ? 'INF' : String(snapshot.ehpPhysical);
  var ehpMag = snapshot.ehpMagical < 0 ? 'INF' : String(snapshot.ehpMagical);
  var props = ToSortedArray(snapshot.properties);
  var mods = ToSortedArray(snapshot.modifiers);
  var lines = [
    '=== Detailed Stats Snapshot: ' + snapshot.unitName + ' (#' + snapshot.entindex + ') ===',
    'EHP (Physical / Magical): ' + ehpPhys + ' / ' + ehpMag,
    'Attack Interval: ' + Number(snapshot.attackInterval).toFixed(2) + 's',
    'Cooldown Reduction: ' + snapshot.cooldownReductionPct + '%',
    'Cast Range Bonus: ' + FormatSignedNumber(snapshot.castRangeBonus),
    'Lifesteal / Spell Lifesteal: ' +
      snapshot.attackLifesteal +
      '% / ' +
      snapshot.spellLifesteal +
      '%',
    'Last 5s Dealt (Phys / Mag / Pure): ' +
      snapshot.dealtPhysical +
      ' / ' +
      snapshot.dealtMagical +
      ' / ' +
      snapshot.dealtPure,
    'Last 5s Taken: ' + snapshot.takenDamage,
    'Account Attributes: ' + FormatAccountProperties(props),
    'Modifiers (' + mods.length + '):',
  ];
  mods.forEach(function (mod) {
    var timeText = mod.remaining > 0 ? mod.remaining.toFixed(1) + 's' : 'permanent';
    var stackText = mod.stacks > 0 ? 'x' + mod.stacks + ', ' : '';
    lines.push('  ' + mod.name + ' (' + stackText + timeText + ')');
  });
  return lines.join('\n');
}

function RenderModifierRows(modifiers) {
  var list = $('#StatsModifiersList');
  var emptyLabel = $('#StatsModifiersEmpty');
  if (!list) return;

  if (emptyLabel) {
    emptyLabel.style.visibility = modifiers.length === 0 ? 'visible' : 'collapse';
  }

  // Reuse existing row panels by index so 0.5s refreshes do not reset scroll position.
  var existingCount = list.GetChildCount();
  for (var i = 0; i < modifiers.length; i++) {
    var row;
    var nameLabel;
    var metaLabel;
    if (i < existingCount) {
      row = list.GetChild(i);
      nameLabel = row.GetChild(0);
      metaLabel = row.GetChild(1);
    } else {
      row = $.CreatePanel('Panel', list, '');
      row.AddClass('StatsModifierRow');
      nameLabel = $.CreatePanel('Label', row, '');
      nameLabel.AddClass('StatsModifierName');
      metaLabel = $.CreatePanel('Label', row, '');
      metaLabel.AddClass('StatsModifierMeta');
    }
    row.style.visibility = 'visible';
    nameLabel.text = modifiers[i].name;
    metaLabel.text = FormatModifierMeta(modifiers[i]);
  }
  for (var j = modifiers.length; j < existingCount; j++) {
    list.GetChild(j).style.visibility = 'collapse';
  }
}

function RenderHeroStats(snapshot) {
  if (!snapshot || snapshot.valid !== 1) {
    $('#StatsEhpValue').text = '-';
    $('#StatsAttackIntervalValue').text = '-';
    $('#StatsCdrValue').text = '-';
    $('#StatsCastRangeValue').text = '-';
    $('#StatsLifestealValue').text = '-';
    $('#StatsDealtValue').text = '-';
    $('#StatsTakenValue').text = '-';
    $('#StatsAccountPropsValue').text = $.Localize('#HeroStats_None');
    RenderModifierRows([]);
    return;
  }

  var ehpPhys = snapshot.ehpPhysical < 0 ? '∞' : String(snapshot.ehpPhysical);
  var ehpMag = snapshot.ehpMagical < 0 ? '∞' : String(snapshot.ehpMagical);
  $('#StatsEhpValue').text = ehpPhys + ' / ' + ehpMag;
  $('#StatsAttackIntervalValue').text =
    Number(snapshot.attackInterval).toFixed(2) + ' ' + $.Localize('#HeroStats_UnitSeconds');
  $('#StatsCdrValue').text = snapshot.cooldownReductionPct + '%';
  $('#StatsCastRangeValue').text = FormatSignedNumber(snapshot.castRangeBonus);
  $('#StatsLifestealValue').text =
    snapshot.attackLifesteal + '% / ' + snapshot.spellLifesteal + '%';
  $('#StatsDealtValue').text =
    snapshot.dealtPhysical + ' / ' + snapshot.dealtMagical + ' / ' + snapshot.dealtPure;
  $('#StatsTakenValue').text = String(snapshot.takenDamage);
  $('#StatsAccountPropsValue').text = FormatAccountProperties(ToSortedArray(snapshot.properties));
  RenderModifierRows(ToSortedArray(snapshot.modifiers));
}

GameEvents.Subscribe('debug_panel_stats_update', function (event) {
  if (!bStatsVisible || bStatsFrozen) return;
  lastStatsSnapshot = event;
  RenderHeroStats(event);
});

function ToggleHeroStatsFreeze() {
  if (!bStatsVisible) return;
  Game.EmitSound('UI.Button.Pressed');
  var panel = $.GetContextPanel();
  var freezeLabel = $('#HeroStatsFreezeLabel');
  if (!bStatsFrozen) {
    bStatsFrozen = true;
    StopStatsPolling();
    panel.AddClass('StatsFrozen');
    if (freezeLabel) {
      freezeLabel.text = $.Localize('#HeroStats_Unfreeze_Button');
    }
    var text = FormatStatsSnapshotForConsole(lastStatsSnapshot);
    $.Msg(text);
    GameEvents.SendCustomGameEventToServer('debug_panel_print_stats', { text: text });
  } else {
    bStatsFrozen = false;
    panel.RemoveClass('StatsFrozen');
    if (freezeLabel) {
      freezeLabel.text = $.Localize('#HeroStats_Freeze_Button');
    }
    StartStatsPolling();
  }
}

function SlideThumbActivate() {
  var panel = $.GetContextPanel();
  var wasMinimized = panel.BHasClass('Minimized');
  Game.EmitSound(wasMinimized ? 'ui_settings_slide_out' : 'ui_settings_slide_in');
  if (!wasMinimized) {
    SetHeroPickerVisible(false);
    CloseAllDrawers();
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
