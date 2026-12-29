/** Grouped debug chat command catalog and exact modifier command matching. */
import { CMD } from './debug-cmd';

export type ModifierDebugAction =
  | 'add'
  | 'remove'
  | 'add_all'
  | 'add_datadriven_all'
  | 'remove_all';

export interface DebugCmdEntry {
  usage: string;
  summary: string;
}

export interface DebugCmdGroup {
  key: string;
  title: string;
  commands: DebugCmdEntry[];
}

export const DEBUG_CMD_GROUPS: DebugCmdGroup[] = [
  {
    key: 'general',
    title: 'General & Inspection',
    commands: [
      { usage: '-debug', summary: 'Toggle global debug switch' },
      { usage: '-help [group|all]', summary: 'Show command groups or commands in a group' },
      { usage: '-s', summary: 'Print stuns, healing, and damage taken' },
      { usage: '-d', summary: 'Print raw player damage' },
      { usage: '-v', summary: 'Print main hero coordinates' },
      { usage: '-m', summary: 'List all modifiers on main hero' },
      { usage: '-a', summary: 'List all abilities on main hero' },
      { usage: '-time', summary: 'Print engine, game, and DOTA time' },
    ],
  },
  {
    key: 'hero',
    title: 'Hero Stats & Control',
    commands: [
      { usage: '-g', summary: 'Add 99999 gold/XP to self and refresh TP scroll' },
      { usage: '-gall', summary: 'Add 50000 gold/XP to all players' },
      { usage: '-l', summary: 'Add 5000 gold/XP to all players' },
      { usage: '-lall', summary: 'Level up all players and add 5000 gold every 3s (30x)' },
      { usage: '-k', summary: 'Kill own main hero' },
      { usage: '-kall', summary: 'Kill all players main heroes' },
      { usage: '-resetAbility', summary: 'Set abilities in slots 0-15 to level 0' },
      { usage: '-refreshBuyback', summary: 'Reset buyback cooldown' },
      { usage: '-damagePure <amount>', summary: 'Deal pure self-damage' },
      { usage: '-hploss', summary: 'Reduce current HP to 10%' },
      { usage: '-mploss', summary: 'Reduce current MP to 10%' },
      { usage: '-stun [sec]', summary: 'Stun self (default 5s)' },
      { usage: '-silence [sec]', summary: 'Silence self (default 5s)' },
      { usage: '-root [sec]', summary: 'Root self (default 5s)' },
    ],
  },
  {
    key: 'item',
    title: 'Items',
    commands: [
      { usage: '-bkball', summary: 'Give item_black_king_bar_2 to all players' },
      { usage: '-phaseaxeall', summary: 'Give item_manta_2 to all players' },
      { usage: '-additemall <item>', summary: 'Give an item to all players' },
      { usage: '-rmiall', summary: 'Remove main slots 0-5 items from all players' },
      { usage: '-rmitem <item>', summary: 'Remove one matching item from self' },
      { usage: '-rn <item>', summary: 'Replace neutral active slot item' },
      { usage: '-re <item>', summary: 'Replace neutral passive enhancement slot item' },
      { usage: '-rpa <item>', summary: 'Replace all 6 main slots on all players with item' },
      { usage: '-rpl', summary: 'Equip preset 3 beast shields + 3 magic crit blades on all' },
    ],
  },
  {
    key: 'modifier',
    title: 'Modifiers',
    commands: [
      { usage: '-ma <modifier>', summary: 'Add Lua modifier to self' },
      { usage: '-mr <modifier>', summary: 'Remove modifier from self' },
      { usage: '-maall <modifier>', summary: 'Add Lua modifier 50x to all players' },
      { usage: '-madall <modifier>', summary: 'Add DataDriven modifier 50x to all players' },
      { usage: '-mrall <modifier>', summary: 'Remove modifier 50x from all players' },
    ],
  },
  {
    key: 'game',
    title: 'Match, Lottery & Settlement',
    commands: [
      { usage: '-lottery', summary: 'Re-initialize ability lottery for all human players' },
      { usage: '-treasure', summary: 'Spawn initial treasure chest' },
      { usage: '-pickitem', summary: 'Trigger item lottery UI directly' },
      { usage: '-end [team]', summary: 'End match (3 = Dire wins, otherwise Radiant)' },
      { usage: '-relaysettle [count]', summary: 'Simulate concurrent settlement copies' },
      { usage: '-relayread [count]', summary: 'Send parallel relay probe reads' },
      { usage: '-uistate [load] [ded] [end]', summary: 'Force loading/ending net tables' },
      { usage: '-dc [sec]', summary: 'Simulate disconnect duration (<0 reconnects)' },
    ],
  },
  {
    key: 'ai',
    title: 'Bot AI & Units',
    commands: [
      { usage: '-r', summary: 'Re-register AI specs, clear consumed buffs, enable AI' },
      { usage: '-bte', summary: 'Enable native bot thinking' },
      { usage: '-btd', summary: 'Disable native bot thinking' },
      { usage: '-aion', summary: 'Enable custom bot AI (Tools)' },
      { usage: '-aioff', summary: 'Disable custom bot AI (Tools)' },
      { usage: '-clearunits', summary: 'Remove creeps, neutrals, and summons (Tools)' },
      { usage: '-spawnunits [count]', summary: 'Spawn melee creeps in mid lane (Tools)' },
    ],
  },
  {
    key: 'perf',
    title: 'Performance Profiling (Tools)',
    commands: [
      { usage: '-perf', summary: 'Toggle performance sampling' },
      { usage: '-perfmark [label]', summary: 'Switch sampling phase label' },
      { usage: '-perfprof', summary: 'Toggle Lua profiler' },
      { usage: '-perfauto [sec] [reps] [scale]', summary: 'Run automated A/B perf suite' },
    ],
  },
  {
    key: 'test',
    title: 'Live Testing (Tools)',
    commands: [
      { usage: '-stat', summary: 'Print hero and dummy stats snapshot' },
      { usage: '-watch [radius]', summary: 'Toggle modifier and stat diff watcher' },
      { usage: '-cast <name> [dx dy|@dummy]', summary: 'Cast ability or item by order' },
      { usage: '-dummy [dx dy]', summary: 'Spawn neutral target dummy' },
      { usage: '-tp <x> <y>', summary: 'Teleport hero to coordinates' },
      { usage: '-refresh', summary: 'Max visible abilities, reset cooldowns, restore MP' },
      { usage: '-give <item>', summary: 'Give item directly on server' },
      { usage: '-hurt [damage]', summary: 'Deal pure damage from latest dummy' },
      { usage: '-run <module>', summary: 'Reload and run a Lua script under vscripts/' },
    ],
  },
];

// Exact matching prevents -maall / -madall / -mrall from also triggering -ma / -mr.
export function matchModifierCommand(cmd: string): ModifierDebugAction | undefined {
  if (cmd === CMD.MODIFIER_ADD) return 'add';
  if (cmd === CMD.MODIFIER_REMOVE) return 'remove';
  if (cmd === CMD.MODIFIER_ADD_All) return 'add_all';
  if (cmd === CMD.MODIFIER_ADD_DATADRIVE_All) return 'add_datadriven_all';
  if (cmd === CMD.MODIFIER_REMOVE_All) return 'remove_all';
  return undefined;
}

/** Formats grouped debug command help lines for console/chat output. */
export function formatDebugHelp(groupArg?: string): string[] {
  const normalized = groupArg?.trim().toLowerCase() ?? '';
  if (normalized === '') {
    const lines = ['Debug command groups (use -help <group> or -help all):'];
    for (const group of DEBUG_CMD_GROUPS) {
      lines.push(`  ${group.key} (${group.commands.length}) - ${group.title}`);
    }
    return lines;
  }

  if (normalized === 'all') {
    const lines: string[] = [];
    for (const group of DEBUG_CMD_GROUPS) {
      lines.push(`[${group.key}] ${group.title}`);
      for (const entry of group.commands) {
        lines.push(`  ${entry.usage} : ${entry.summary}`);
      }
    }
    return lines;
  }

  const matched = DEBUG_CMD_GROUPS.find((group) => group.key === normalized);
  if (!matched) {
    const keys = DEBUG_CMD_GROUPS.map((group) => group.key).join(', ');
    return [`Unknown help group "${groupArg}". Available: ${keys}, all`];
  }

  const lines = [`[${matched.key}] ${matched.title}`];
  for (const entry of matched.commands) {
    lines.push(`  ${entry.usage} : ${entry.summary}`);
  }
  return lines;
}
