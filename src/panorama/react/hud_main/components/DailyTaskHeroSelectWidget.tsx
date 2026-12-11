import React, { useEffect, useState } from 'react';
import { IsInHeroSelectionLayer } from '@utils/utils';
import { PrimaryButton } from '../../shared/components';
import { useNetTable } from '../../shared/hooks/useNetTable';
import { previewNativeHero } from './native-hero-preview';
import { getDisplayCandidates } from '../pages/profile/tabs/dailytask/dailytask-ui';
import { useDailyTaskRefreshButton } from '../pages/profile/tabs/dailytask/useDailyTaskRefreshButton';

const localize = (key: string): string => $.Localize(key);

/**
 * 选英雄阶段的每日任务候选速览：屏幕中下方常驻 3 行，可直接领取任务，不需要打开个人中心。
 */
export function DailyTaskHeroSelectWidget() {
  const playerId = Game.GetLocalPlayerID();
  const dailyTask = useNetTable('daily_task', playerId >= 0 ? String(playerId) : null);
  const refreshBtn = useDailyTaskRefreshButton(dailyTask?.refreshRemaining);
  // hud_main 同时注册在三层，这个浮窗只在选英雄层渲染一份；所在层不会变，只判定一次
  const [inHeroSelectLayer] = useState(IsInHeroSelectionLayer);

  const selectedHeroName = dailyTask?.candidates.find(
    (c) => c.taskId === dailyTask.selectedTaskId,
  )?.heroName;

  // Preview the task hero once per newly selected task; the player still locks in themselves
  useEffect(() => {
    if (!inHeroSelectLayer || !selectedHeroName) return undefined;
    let scheduleId: ScheduleID | undefined;
    const tryPreview = () => {
      scheduleId = undefined;
      if (previewNativeHero(selectedHeroName) === 'wait') {
        scheduleId = $.Schedule(0.5, tryPreview);
      }
    };
    tryPreview();
    return () => {
      if (scheduleId !== undefined) $.CancelScheduled(scheduleId);
    };
  }, [inHeroSelectLayer, selectedHeroName]);

  const handleSelect = (taskId: string) => {
    GameEvents.SendCustomGameEventToServer('dailytask_select_candidate', { taskId });
  };

  const displayCandidates = dailyTask?.enabled
    ? getDisplayCandidates(dailyTask.candidates, $.Language(), localize)
    : [];
  const hidden = !inHeroSelectLayer || displayCandidates.length === 0;

  return (
    <Panel className="dailytask-heroselect" style={{ visibility: hidden ? 'collapse' : 'visible' }}>
      {displayCandidates.map(({ candidate, title }) => {
        const selected = candidate.taskId === dailyTask?.selectedTaskId;
        return (
          <Panel key={candidate.taskId} className="dailytask-heroselect-row">
            <Panel className="dailytask-heroselect-row-left">
              <Panel className={`dailytask-star-badge dailytask-star-${candidate.star}`}>
                <Label className="dailytask-star-visual" text={'★'.repeat(candidate.star)} />
              </Panel>
              {candidate.heroName ? (
                <DOTAHeroImage
                  className="dailytask-heroselect-hero-icon"
                  heroname={candidate.heroName}
                  heroimagestyle="icon"
                />
              ) : null}
              <Label className="dailytask-heroselect-title" html={true} text={title} />
            </Panel>
            {selected ? (
              <Panel className="dailytask-heroselect-claimed-badge">
                <Label
                  className="dailytask-heroselect-claimed-label"
                  text={localize('#dailytask_selected_label')}
                />
              </Panel>
            ) : (
              <PrimaryButton
                className="dailytask-heroselect-select-btn"
                onClick={() => handleSelect(candidate.taskId)}
                label={localize('#dailytask_select_button')}
              />
            )}
          </Panel>
        );
      })}
      <PrimaryButton
        className="dailytask-heroselect-refresh-btn"
        variant="ghost"
        enabled={refreshBtn.enabled}
        onClick={refreshBtn.handleClick}
        label={localize(
          refreshBtn.used ? '#dailytask_refresh_used_label' : '#dailytask_refresh_button',
        )}
      />
    </Panel>
  );
}
