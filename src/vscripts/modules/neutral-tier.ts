/**
 * Neutral item tier schedule shared by game logic and the HUD countdown.
 *
 * The schedule depends on the difficulty multiplier, so both sides derive it from the same
 * multiplier instead of keeping separate copies of the timing table.
 */
const BASE_START_MINUTES = [0, 5, 10, 15];

// Lower difficulty delays the tiers further so bots do not out-scale the players.
const DIFFICULTY_DELAY_MINUTES: { minMultiplier: number; delays: number[] }[] = [
  { minMultiplier: 15, delays: [0, 0, 0, 0] },
  { minMultiplier: 10, delays: [1, 1, 1, 1] },
  { minMultiplier: 8, delays: [2, 2, 2, 3] },
  { minMultiplier: 6, delays: [3, 3, 4, 5] },
  { minMultiplier: 4, delays: [4, 5, 6, 7] },
];
const FALLBACK_DELAY_MINUTES = [5, 6, 7, 8];

export function getNeutralTierStartTimes(multiplier: number): number[] {
  const entry = DIFFICULTY_DELAY_MINUTES.find((rule) => multiplier >= rule.minMultiplier);
  const delays = entry ? entry.delays : FALLBACK_DELAY_MINUTES;
  return BASE_START_MINUTES.map((baseMinutes, index) => (baseMinutes + delays[index]) * 60);
}

/** Seconds left for every tier, clamped so a passed tier never counts down below zero. */
export function getNeutralTierRemainingSeconds(gameTime: number, startTimes: number[]): number[] {
  return startTimes.map((startTime) => Math.max(0, Math.ceil(startTime - gameTime)));
}

export function formatNeutralTierCountdown(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${rest.toString().padStart(2, '0')}`;
}

/** 1-based tier number of the first tier still locked, or null when every tier is open. */
export function getNextLockedNeutralTier(remainingSeconds: number[]): number | null {
  const index = remainingSeconds.findIndex((seconds) => seconds > 0);
  return index === -1 ? null : index + 1;
}
