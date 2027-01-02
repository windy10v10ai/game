/**
 * Use instead of showtooltip on abilities the selected unit may not own: the native tooltip
 * only exposes the localized title, so aghs_tooltip_fix.js needs the name recorded here.
 * A custom onmouseover replaces the showtooltip handler, so the tooltip is dispatched here too.
 * Key the image by ability name: the engine drops these handlers when abilityname changes.
 */
export function abilityTooltipEvents(abilityName: string) {
  const config = GameUI.CustomUIConfig() as { hoveredAbilityName?: string };
  return {
    onmouseover: (panel: Panel) => {
      config.hoveredAbilityName = abilityName;
      $.DispatchEvent('DOTAShowAbilityTooltip', panel, abilityName);
    },
    onmouseout: () => {
      config.hoveredAbilityName = undefined;
      $.DispatchEvent('DOTAHideAbilityTooltip');
    },
  };
}
