import { useEffect, useRef, useState } from 'react';
import { GetLocalPlayerSteamAccountID } from '@utils/utils';
import { useDataOffline } from './useDataOffline';
import { useNetTable } from './useNetTable';

// 请求失败时 net table 不会更新，超时后也要解除刷新中状态
const REFRESH_TIMEOUT_S = 5;

/** 让服务端重新拉取玩家信息，用于同步网站或外部平台上的改动。updated 表示最近一次刷新收到了新数据；服务端没有失败回执，超时只解除刷新中状态 */
export function usePlayerInfoRefresh() {
  const [refreshing, setRefreshing] = useState(false);
  const [updated, setUpdated] = useState(false);
  const refreshingRef = useRef(false);
  const player = useNetTable('player_table', GetLocalPlayerSteamAccountID());
  // 刷新同样要经服务端拉取，读不到服务端时按钮没有意义
  const canRefresh = !useDataOffline();

  const finish = (gotNewData: boolean) => {
    if (refreshingRef.current) {
      refreshingRef.current = false;
      setRefreshing(false);
      setUpdated(gotNewData);
    }
  };

  useEffect(() => {
    finish(true);
  }, [player]);

  const refresh = () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setRefreshing(true);
    setUpdated(false);
    GameEvents.SendCustomGameEventToServer('player_info_refresh', {});
    $.Schedule(REFRESH_TIMEOUT_S, () => finish(false));
  };

  return { refreshing, refresh, canRefresh, updated };
}
