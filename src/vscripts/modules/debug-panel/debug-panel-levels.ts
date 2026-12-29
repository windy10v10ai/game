export function advanceLevels(readLevel: () => number, limit: number, advance: () => void): void {
  let level = readLevel();
  while (level < limit) {
    advance();
    const nextLevel = readLevel();
    if (nextLevel <= level) return;
    level = nextLevel;
  }
}

// The binding is typed as Boolean, but the engine also exposes numeric learn results.
export function canUpgrade(result: boolean | number, allowed: number): boolean {
  return result === true || result === allowed;
}
