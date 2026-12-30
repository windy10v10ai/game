import { CMD } from './debug-cmd';
import { DEBUG_CMD_GROUPS, formatDebugHelp, matchModifierCommand } from './debug-cmd-help';

describe('matchModifierCommand', () => {
  it.each([
    [CMD.MODIFIER_ADD, 'add'],
    [CMD.MODIFIER_REMOVE, 'remove'],
    [CMD.MODIFIER_ADD_All, 'add_all'],
    [CMD.MODIFIER_ADD_DATADRIVE_All, 'add_datadriven_all'],
    [CMD.MODIFIER_REMOVE_All, 'remove_all'],
  ])('matches %s exclusively to %s', (cmd, expected) => {
    expect(matchModifierCommand(cmd)).toBe(expected);
  });

  it.each(['-maextra', '-mrextra', '-m', '-a', '-help', ''])(
    'does not match non-modifier or prefixed strings (%s)',
    (cmd) => {
      expect(matchModifierCommand(cmd)).toBeUndefined();
    },
  );
});

describe('formatDebugHelp', () => {
  it('lists all command groups when called without arguments', () => {
    const lines = formatDebugHelp();
    expect(lines[0]).toContain('-help <group>');
    for (const group of DEBUG_CMD_GROUPS) {
      expect(lines.some((line) => line.includes(group.key))).toBe(true);
    }
  });

  it('formats a specific group case-insensitively', () => {
    const lines = formatDebugHelp('MODIFIER');
    expect(lines[0]).toContain('[modifier]');
    expect(lines.some((line) => line.includes('-maall'))).toBe(true);
    expect(lines.some((line) => line.includes('-madall'))).toBe(true);
    expect(lines.some((line) => line.includes('-mrall'))).toBe(true);
  });

  it('formats all groups when given "all"', () => {
    const lines = formatDebugHelp('all');
    for (const group of DEBUG_CMD_GROUPS) {
      expect(lines.some((line) => line.startsWith(`[${group.key}]`))).toBe(true);
    }
  });

  it('reports available groups for an unknown group name', () => {
    const lines = formatDebugHelp('nope');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('Unknown help group');
    expect(lines[0]).toContain('hero');
  });

  it('covers every non-secret CMD entry in DEBUG_CMD_GROUPS', () => {
    const listed = new Set<string>();
    for (const group of DEBUG_CMD_GROUPS) {
      for (const entry of group.commands) {
        listed.add(entry.usage.split(' ')[0]);
      }
    }
    for (const cmd of Object.values(CMD)) {
      if (cmd === CMD.GET_KEY_V3) {
        expect(listed.has(cmd)).toBe(false);
        continue;
      }
      expect(listed.has(cmd)).toBe(true);
    }
  });
});
