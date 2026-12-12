import 'panorama-polyfill-x/lib/timers';
import React, { useEffect, useState } from 'react';
import { IsInGameHudLayer } from '@utils/utils';
import {
  formatNeutralTierCountdown,
  getNeutralTierRemainingSeconds,
  getNeutralTierStartTimes,
  getNextLockedNeutralTier,
} from '../../../../vscripts/modules/neutral-tier';
import type { GameOptions } from '../../../../common/net_tables';
import { useNetTable } from '../../shared/hooks/useNetTable';

const REFRESH_INTERVAL_MS = 500;

/**
 * 下一级中立物品的解锁倒计时，与游戏逻辑共用同一套难度时间表。
 */
export function NeutralTierCountdown() {
  // hud_main 同时注册在三层，只在游戏内 HUD 层渲染一份
  const [inHudLayer] = useState(IsInGameHudLayer);
  const options = useNetTable<'game_options', GameOptions>('game_options', 'game_options');
  const [remaining, setRemaining] = useState<number[]>([]);

  useEffect(() => {
    if (!inHudLayer || !options) return undefined;
    const startTimes = getNeutralTierStartTimes(options.multiplier_dire ?? 1);
    const timer = setInterval(() => {
      setRemaining(getNeutralTierRemainingSeconds(Game.GetDOTATime(false, false), startTimes));
    }, REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [inHudLayer, options]);

  const tier = inHudLayer && options ? getNextLockedNeutralTier(remaining) : null;
  const text =
    tier === null
      ? ''
      : $.Localize('#neutral_tier_countdown')
          .replace('{tier}', String(tier))
          .replace('{time}', formatNeutralTierCountdown(remaining[tier - 1]));

  return (
    <Panel
      className="neutral-tier-hud"
      style={{ visibility: tier === null ? 'collapse' : 'visible' }}
    >
      <Label className="neutral-tier-hud-text" text={text} />
    </Panel>
  );
}
