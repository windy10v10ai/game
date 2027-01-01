export type PreviewResult = 'done' | 'skip' | 'wait';

// Native card states where the player cannot pick the hero anyway
const UNPICKABLE_CARD_CLASSES = ['Banned', 'Unavailable', 'AlreadyPicked'];

function findDotaHud(): Panel {
  let panel = $.GetContextPanel();
  for (let parent = panel.GetParent(); parent; parent = parent.GetParent()) {
    panel = parent;
  }
  return panel;
}

function hasClassInAncestors(panel: Panel, className: string): boolean {
  for (let p: Panel | null = panel; p; p = p.GetParent()) {
    if (p.BHasClass(className)) return true;
  }
  return false;
}

function findHeroCard(grid: Panel, shortName: string): Panel | null {
  const stack = [...grid.Children()];
  while (stack.length > 0) {
    const panel = stack.pop()!;
    if (panel.paneltype === 'DOTAHeroImage' && (panel as HeroImage).heroname === shortName) {
      let card: Panel | null = panel;
      while (card && !card.BHasClass('HeroCard')) card = card.GetParent();
      return card;
    }
    stack.push(...panel.Children());
  }
  return null;
}

/**
 * Show a hero in the native picker's inspect panel without locking it in.
 * The native picker has no API for this, so we simulate a click on its grid card;
 * custom heroes reuse vanilla hero names, so this also works for them.
 */
export function previewNativeHero(heroName: string): PreviewResult {
  if (Game.GameStateIsAfter(DOTA_GameState.DOTA_GAMERULES_STATE_HERO_SELECTION)) return 'skip';
  const grid = findDotaHud().FindChildTraverse('HeroGrid');
  if (!grid) return 'wait';
  if (hasClassInAncestors(grid, 'HasSelectedHero')) return 'skip';
  // A preview during the ban phase sits next to the Ban button and invites banning the task hero
  if (hasClassInAncestors(grid, 'IsInBanPhase')) return 'wait';

  // Hidden (blacklisted) heroes have no card
  const card = findHeroCard(grid, heroName.replace('npc_dota_hero_', ''));
  if (!card || UNPICKABLE_CARD_CLASSES.some((c) => card.BHasClass(c))) return 'skip';

  $.DispatchEvent('Activated', card, 'mouse');
  return 'done';
}
