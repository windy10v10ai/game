'use strict';

/**
 * 抽选来的额外技能不在英雄自己的技能列表里，原生悬停提示会把阿哈利姆神杖栏显示成「未找到升级效果」、魔晶栏留空。
 * 这里在提示出现后，用原生的说明控件结构和本地化文案把两栏补上，样式沿用原生。
 */
(function () {
  var MAX_ABILITY_SLOTS = 35;
  var SHARD_BUFF = 'modifier_item_aghanims_shard';
  var SNIPPET = 'AghsScepterSnippet';
  var MARKER_CLASS = 'AghsTooltipFix';

  var KINDS = {
    scepter: {
      descriptionId: 'ScepterUpgradeDescription',
      statusId: 'AghsStatusScepterContainer',
      iconId: 'AghsStatusScepterIcon',
      ownedClass: 'HeroHasScepter',
      inlineClass: 'InlineScepterDescription',
      itemToken: '#DOTA_Tooltip_ability_item_ultimate_scepter',
    },
    shard: {
      descriptionId: 'ShardUpgradeDescription',
      statusId: 'AghsStatusShardContainer',
      iconId: 'AghsStatusShardIcon',
      ownedClass: 'HeroHasShard',
      inlineClass: 'InlineShardDescription',
      itemToken: '#DOTA_Tooltip_ability_item_aghanims_shard',
    },
  };

  var root = $.GetContextPanel();
  while (root.GetParent()) root = root.GetParent();

  // 热重载后旧实例的轮询要停掉，否则会按旧逻辑继续改提示
  var instance = ($.GetContextPanel().aghsFixInstance || 0) + 1;
  $.GetContextPanel().aghsFixInstance = instance;

  var tooltipPanel = null;
  var rebuilt = false;

  function localize(token) {
    var text = $.Localize(token);
    if (!text || text === token || text.indexOf('DOTA_Tooltip') >= 0) return null;
    return text;
  }

  function formatValue(value) {
    return String(parseFloat(value.toFixed(2)));
  }

  function fillPlaceholders(text, ability) {
    // 没拥有的技能没有实体，只能按技能名取数值
    if (ability.entity === undefined)
      return GameUI.ReplaceDOTAAbilitySpecialValues(ability.name, text) || text;
    return text
      .replace(/%([A-Za-z0-9_]+)%/g, function (match, key) {
        var value = Abilities.GetSpecialValueFor(ability.entity, key);
        return value === undefined || value === null ? match : formatValue(value);
      })
      .replace(/%%/g, '%');
  }

  function hasShard(unit) {
    for (var i = 0; i < Entities.GetNumBuffs(unit); i++) {
      if (Buffs.GetName(unit, Entities.GetBuff(unit, i)) === SHARD_BUFF) return true;
    }
    return false;
  }

  // 觉醒技能名带颜色标签，提示里显示的是去掉标签后的文字
  function plainText(text) {
    var stripped = text;
    var previous;
    do {
      previous = stripped;
      stripped = stripped.replace(/<[^>]*>/g, '');
    } while (stripped !== previous);
    return stripped;
  }

  // 英文、俄文客户端的提示标题是全大写
  function matchesTitle(abilityName, title) {
    var localized = plainText($.Localize('#DOTA_Tooltip_ability_' + abilityName));
    return localized.toUpperCase() === title.toUpperCase();
  }

  // 提示面板只给了本地化后的技能名，靠它在当前选中单位的技能里反查
  function findOwnedAbility(unit, title) {
    for (var i = 0; i < MAX_ABILITY_SLOTS; i++) {
      var ability = Entities.GetAbility(unit, i);
      if (ability === -1) continue;
      var name = Abilities.GetAbilityName(ability);
      if (matchesTitle(name, title)) return { entity: ability, name: name };
    }
    return null;
  }

  // 觉醒预览、抽选面板里悬停的技能不在单位身上，名字由这些界面记下（utils/hovered-ability.ts）
  function findPreviewedAbility(title) {
    var name = GameUI.CustomUIConfig().hoveredAbilityName;
    return name && matchesTitle(name, title) ? { name: name } : null;
  }

  // 原生写法有 _description 与 _Description 两种大小写，本地化接口按原样匹配
  function upgradeText(ability, kind) {
    var base = '#DOTA_Tooltip_ability_' + ability.name + '_' + kind + '_';
    var text = localize(base + 'description') || localize(base + 'Description');
    return text === null ? null : fillPlaceholders(text, ability);
  }

  // 原生已经有说明时最前面是标题行控件，没有时只有一行「未找到」
  function isNativeFilled(desc, kind) {
    return !!desc.FindChildTraverse(KINDS[kind].statusId);
  }

  function hideCosts(costs) {
    costs.AddClass('Hidden');
    costs.visible = false;
    for (var i = 0; i < costs.GetChildCount(); i++) costs.GetChild(i).AddClass('Hidden');
  }

  function buildDescription(desc, kind, text, owned) {
    var cfg = KINDS[kind];
    rebuilt = true;
    desc.RemoveAndDeleteChildren();

    var header = $.CreatePanel('Panel', desc, '');
    header.style.flowChildren = 'right';
    var status = $.CreatePanel('Panel', header, cfg.statusId);
    $.CreatePanel('Panel', status, cfg.iconId);
    var title = $.CreatePanel('Label', header, '');
    title.text = $.Localize(cfg.itemToken);
    title.style.fontSize = '20px';
    title.style.marginLeft = '10px';

    desc.BLoadLayoutSnippet(SNIPPET);
    var body = desc.GetChild(1);
    var inner = body.GetChild(1);
    body.GetChild(0).visible = false;
    inner.GetChild(0).visible = false;
    var label = inner.GetChild(1);
    label.html = true;
    label.text = text;

    hideCosts(inner.GetChild(3));
    desc.SetHasClass('NoUpgrade', false);
    desc.SetHasClass('Hidden', false);
    desc.SetHasClass(cfg.ownedClass, owned);
    desc.SetHasClass(cfg.inlineClass, true);
    desc.AddClass('AghsDescriptionContents');
    desc.AddClass(MARKER_CLASS);
    desc.visible = true;
  }

  function patchKind(tooltip, hovered, kind, owned) {
    var desc = tooltip.FindChildTraverse(KINDS[kind].descriptionId);
    if (!desc) return;
    var text = upgradeText(hovered, kind);
    if (text === null) {
      // 没有说明文案时原生自己会显示「未找到」或留空，不能动它的内容，只摘掉我们留下的标记
      desc.RemoveClass(MARKER_CLASS);
      return;
    }
    var ours = desc.BHasClass(MARKER_CLASS);
    // 补过且内容还在就不重建；原生后来把内容换成「未找到」时这里会重新补
    if (ours && desc.FindChildTraverse(KINDS[kind].statusId)) return;
    if (!ours && isNativeFilled(desc, kind)) return;
    buildDescription(desc, kind, text, owned);
  }

  // 自带技能原生就有神杖、魔晶说明，不碰；没有记录的单位同样保持原生
  function isAddedAbility(unit, abilityName) {
    var native = CustomNetTables.GetTableValue('hero_native_abilities', String(unit));
    return !!native && !native[abilityName];
  }

  // 补过的技能返回 true
  function patch(tooltip) {
    var unit = Players.GetLocalPlayerPortraitUnit();
    var titleLabel = tooltip.FindChildTraverse('AbilityName');
    if (unit === -1 || !titleLabel) return;
    var hovered = findPreviewedAbility(titleLabel.text);
    if (!hovered) {
      hovered = findOwnedAbility(unit, titleLabel.text);
      if (!hovered || !isAddedAbility(unit, hovered.name)) return;
    }
    patchKind(tooltip, hovered, 'scepter', Entities.HasScepter(unit));
    patchKind(tooltip, hovered, 'shard', hasShard(unit));
    return true;
  }

  // 原生只在弹出时按当时的高度定位，补高后超出屏幕就只上移内容框，箭头仍由原生对准图标
  function keepOnScreen(tooltip, patched) {
    var contents = tooltip.FindChildTraverse('Contents');
    // 减掉已加的外边距就是原生位置，重复计算不会越移越偏
    var top = contents.GetPositionWithinWindow().y - contents.actualyoffset;
    var overflow = top + tooltip.actuallayoutheight - Game.GetScreenHeight();
    // 面板还没排版时读到的是极大值，超过一屏的结果一律不用
    var fits = overflow > 0 && overflow < Game.GetScreenHeight();
    var shift = patched && fits ? overflow / contents.actualuiscale_y : 0;
    // 上下外边距相抵，布局尺寸不变，原生对提示框和箭头的定位不受影响
    contents.style.marginTop = -shift + 'px';
    contents.style.marginBottom = shift + 'px';
    if (!shift) return;
    contents.GetParent().style.overflow = 'noclip';
    tooltip.style.overflow = 'noclip';
  }

  function poll() {
    if ($.GetContextPanel().aghsFixInstance !== instance) return;
    if (!tooltipPanel) tooltipPanel = root.FindChildTraverse('DOTAAbilityTooltip');
    var tooltip = tooltipPanel;
    // 收起后面板仍是 visible，且淡出时不能移动它，只处理正在显示的提示
    if (tooltip && tooltip.BHasClass('TooltipVisible')) {
      // 原生面板是复用的，冷启动时内容要晚一步才填好，所以每轮都补一次，补过会跳过
      try {
        rebuilt = false;
        var patched = patch(tooltip);
        // 刚重建时布局高度还是旧的，下一轮再挪，否则会先落回原位再弹上去
        if (!rebuilt) keepOnScreen(tooltip, patched);
      } catch (e) {
        // 游戏更新改了原生控件结构时，保持原生提示不报错
        $.Msg('[aghs_tooltip_fix] ' + e);
      }
    }
    // 间隔要短，否则换到别的技能时能看到上一次的偏移
    $.Schedule(0.03, poll);
  }
  poll();
})();
