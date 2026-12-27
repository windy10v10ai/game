export interface TormentorTimerState {
  alive: boolean;
  /** 剩余时间 m:ss */
  time: string;
  /** 本轮等待已走过的比例 0~1 */
  progress: number;
}

export function getTormentorTimerState(
  nextSpawnTime: number,
  duration: number,
  now: number,
): TormentorTimerState {
  if (nextSpawnTime === 0) {
    return { alive: true, time: '', progress: 1 };
  }
  const remaining = Math.max(0, Math.ceil(nextSpawnTime - now));
  const seconds = remaining % 60;
  return {
    alive: false,
    time: `${Math.floor(remaining / 60)}:${seconds < 10 ? '0' : ''}${seconds}`,
    progress: Math.min(1, Math.max(0, 1 - remaining / duration)),
  };
}
