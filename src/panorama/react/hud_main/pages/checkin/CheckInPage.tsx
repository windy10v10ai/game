import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GetWebsiteUrl } from '@utils/utils';
import { useNetTable } from '../../../shared/hooks/useNetTable';
import { useNavigation } from '../../store/NavigationContext';
import { CheckInCell } from './CheckInCell';
import { RevealOverlay } from './RevealOverlay';
import { format, prizeName } from './checkin-text';
import {
  BOARD_COLUMNS,
  BOARD_SIZE,
  RevealFace,
  canCheckIn,
  decideWaiting,
  getCells,
  getPlaque,
  getRevealFace,
  isComplete,
  toBoardView,
} from './checkin-ui';

const FADE_SECONDS = 0.25;
// 结果再快也停够这么久，避免牌背一闪而过
const MIN_WAIT_SECONDS = 0.6;
const REVEAL_HOLD_SECONDS = 1.2;

type Phase = 'none' | 'waiting' | 'reveal';

const ROWS = Array.from({ length: BOARD_SIZE / BOARD_COLUMNS }, (_, r) => r);

function plaqueText(plaque: ReturnType<typeof getPlaque>): string {
  if (!plaque) return '';
  switch (plaque.kind) {
    case 'tap':
      return $.Localize('#check_in_plaque_tap');
    case 'todayPrize':
      return format('#check_in_plaque_today_prize', { prize: prizeName(plaque.prize) });
    default:
      return format('#check_in_plaque_next', {
        days: plaque.days,
        prize: prizeName(plaque.prize),
      });
  }
}

export function CheckInPage() {
  const { closePage } = useNavigation();
  const playerKey = String(Game.GetLocalPlayerID());
  const entry = useNetTable('check_in_board', playerKey);
  const view = useMemo(() => toBoardView(entry), [entry]);

  const [phase, setPhase] = useState<Phase>('none');
  const [overlayMounted, setOverlayMounted] = useState(false);
  const [overlayShown, setOverlayShown] = useState(false);
  const [face, setFace] = useState<'back' | RevealFace>('back');
  const [minWaitDone, setMinWaitDone] = useState(false);
  const [concealedN, setConcealedN] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  const scheduled = useRef<ScheduleID[]>([]);

  const schedule = useCallback((seconds: number, fn: () => void) => {
    scheduled.current.push($.Schedule(seconds, fn));
  }, []);

  useEffect(() => {
    GameEvents.SendCustomGameEventToServer('check_in_board_load', {});
    const ids = scheduled.current;
    return () => {
      ids.forEach((id) => $.CancelScheduled(id));
      $.DispatchEvent('DOTAHideTextTooltip');
    };
  }, []);

  // 点下后的结果在渲染期间推进状态，避免在 effect 里同步 setState
  if (phase === 'waiting') {
    const outcome = decideWaiting(view, minWaitDone);
    if (outcome !== 'wait') {
      const revealFace = outcome === 'reveal' ? getRevealFace(view) : null;
      if (revealFace) {
        setFace(revealFace);
        setPhase('reveal');
      } else {
        if (outcome === 'failed') setFailed(true);
        setPhase('none');
        setOverlayShown(false);
      }
    }
  }

  useEffect(() => {
    if (phase !== 'reveal') return undefined;
    const id = $.Schedule(REVEAL_HOLD_SECONDS, () => {
      setPhase('none');
      setOverlayShown(false);
    });
    return () => $.CancelScheduled(id);
  }, [phase]);

  useEffect(() => {
    if (!overlayMounted || overlayShown || phase !== 'none') return undefined;
    const id = $.Schedule(FADE_SECONDS + 0.05, () => {
      setOverlayMounted(false);
      setConcealedN(null);
    });
    return () => $.CancelScheduled(id);
  }, [overlayMounted, overlayShown, phase]);

  const onToday = () => {
    if (!canCheckIn(view) || overlayMounted) return;
    $.DispatchEvent('DOTAHideTextTooltip');
    setFailed(false);
    setFace('back');
    setMinWaitDone(false);
    setConcealedN(view.flips.length + 1);
    setPhase('waiting');
    setOverlayMounted(true);
    schedule(0.03, () => setOverlayShown(true));
    schedule(MIN_WAIT_SECONDS, () => setMinWaitDone(true));
    GameEvents.SendCustomGameEventToServer('check_in_board_check_in', {});
  };

  const onOverlayActivate = () => {
    if (phase !== 'reveal') return;
    setPhase('none');
    setOverlayShown(false);
  };

  const cells = getCells(view);
  const plaque = getPlaque(view);
  const loadFailed = view.load === 'failed';
  const count = view.flips.length;

  return (
    <Panel className="checkin-overlay" onactivate={closePage}>
      <Panel className="checkin-modal" hittest={true} onactivate={() => {}}>
        <Panel className="modal-header">
          <Label className="modal-title" text={$.Localize('#check_in_title')} />
          <Button className="btn-close" onactivate={closePage} />
        </Panel>

        <Panel className="checkin-body">
          <Panel className="checkin-side">
            <Image
              className="checkin-art"
              scaling="stretch-to-fit-preserve-aspect"
              src="file://{images}/custom_game/check_in/check_in_header.png"
            />
            <Panel className="checkin-side-text">
              <Panel className="checkin-side-top">
                <Label className="checkin-subtitle" text={$.Localize('#check_in_subtitle')} />
                <Panel
                  className="checkin-count"
                  style={{ visibility: loadFailed ? 'collapse' : 'visible' }}
                >
                  <Label
                    className="checkin-count-caption"
                    text={$.Localize('#check_in_total_caption')}
                  />
                  <Label className="checkin-count-number" text={String(count)} />
                </Panel>
              </Panel>
              <Label className="checkin-refresh" text={$.Localize('#check_in_refresh')} />
            </Panel>
          </Panel>

          <Panel className="checkin-main">
            <Panel
              className="checkin-album"
              style={{ visibility: loadFailed ? 'collapse' : 'visible' }}
            >
              <Panel className="checkin-corner checkin-corner-tl" />
              <Panel className="checkin-corner checkin-corner-tr" />
              <Panel className="checkin-corner checkin-corner-bl" />
              <Panel className="checkin-corner checkin-corner-br" />
              <Panel className="checkin-album-content">
                <Panel
                  className="checkin-plaque"
                  style={{ visibility: plaque ? 'visible' : 'collapse' }}
                >
                  <Label className="checkin-plaque-text" html={true} text={plaqueText(plaque)} />
                </Panel>
                {ROWS.map((r) => (
                  <Panel key={r} className="checkin-shelf-wrap">
                    <Panel className="checkin-shelf">
                      {cells.slice(r * BOARD_COLUMNS, (r + 1) * BOARD_COLUMNS).map((cell) => (
                        <CheckInCell
                          key={cell.n}
                          cell={cell}
                          concealed={overlayMounted && concealedN === cell.n}
                          onToday={onToday}
                        />
                      ))}
                    </Panel>
                    <Panel
                      className="checkin-divider"
                      style={{ visibility: r < ROWS.length - 1 ? 'visible' : 'collapse' }}
                    />
                  </Panel>
                ))}
              </Panel>
              <RevealOverlay
                mounted={overlayMounted}
                shown={overlayShown}
                face={face}
                onActivate={onOverlayActivate}
              />
            </Panel>

            <Panel
              className="checkin-offline"
              style={{ visibility: loadFailed ? 'visible' : 'collapse' }}
            >
              <Label className="checkin-offline-text" text={$.Localize('#check_in_load_failed')} />
              <Button
                className="btn-web"
                onactivate={() => $.DispatchEvent('ExternalBrowserGoToURL', GetWebsiteUrl())}
              >
                <Label className="btn-web-label" text={$.Localize('#check_in_go_website')} />
              </Button>
            </Panel>

            <Panel className="checkin-status">
              <Label
                className="checkin-complete"
                text={$.Localize('#check_in_complete')}
                style={{ visibility: isComplete(view) ? 'visible' : 'collapse' }}
              />
              <Label
                className="checkin-error"
                text={$.Localize('#check_in_failed')}
                style={{ visibility: failed ? 'visible' : 'collapse' }}
              />
            </Panel>
          </Panel>
        </Panel>
      </Panel>
    </Panel>
  );
}
