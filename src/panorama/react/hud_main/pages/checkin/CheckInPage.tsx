import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GetWebsiteUrl } from '@utils/utils';
import type { CheckInGiftDto } from '../../../../../common/dto/check-in-board';
import { useNetTable } from '../../../shared/hooks/useNetTable';
import { useNavigation } from '../../store/NavigationContext';
import { CheckInCell } from './CheckInCell';
import { GiftCard } from './GiftCard';
import { GiftOverlay } from './GiftOverlay';
import { RevealOverlay } from './RevealOverlay';
import { format, prizeName } from './checkin-text';
import { getPageTheme } from './checkin-theme';
import {
  BOARD_COLUMNS,
  BOARD_SIZE,
  RevealFace,
  canCheckIn,
  claimedGift,
  decideWaiting,
  getCells,
  getPlaque,
  getRevealFace,
  toBoardView,
} from './checkin-ui';

const FADE_SECONDS = 0.25;
// 结果再快也停够这么久，避免牌背一闪而过
const MIN_WAIT_SECONDS = 0.6;
const REVEAL_HOLD_SECONDS = 1.2;
const GIFT_HOLD_SECONDS = 3;

type Phase = 'none' | 'waiting' | 'reveal';

const ROWS = Array.from({ length: BOARD_SIZE / BOARD_COLUMNS }, (_, r) => r);

function plaqueText(plaque: ReturnType<typeof getPlaque>): string {
  if (!plaque) return '';
  switch (plaque.kind) {
    case 'tap':
      return $.Localize('#check_in_plaque_tap');
    case 'loading':
      return $.Localize('#check_in_loading');
    case 'complete':
      return $.Localize('#check_in_complete');
    case 'todayPrize':
      return format('#check_in_plaque_today_prize', { prize: prizeName(plaque.prize) });
    default:
      return format('#check_in_plaque_next', {
        days: plaque.days,
        prize: prizeName(plaque.prize),
      });
  }
}

const LOADED_AT = Date.now();

export function CheckInPage() {
  const { closePage } = useNavigation();
  const playerKey = String(Game.GetLocalPlayerID());
  const entry = useNetTable('check_in_board', playerKey);
  const view = useMemo(() => toBoardView(entry), [entry]);
  const theme = getPageTheme(entry?.period, LOADED_AT);

  const [phase, setPhase] = useState<Phase>('none');
  const [overlayMounted, setOverlayMounted] = useState(false);
  const [overlayShown, setOverlayShown] = useState(false);
  const [face, setFace] = useState<'back' | RevealFace>('back');
  const [minWaitDone, setMinWaitDone] = useState(false);
  const [concealedN, setConcealedN] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  const [celebration, setCelebration] = useState<CheckInGiftDto | null>(null);
  const [celebrationShown, setCelebrationShown] = useState(false);

  const giftBefore = useRef<CheckInGiftDto | null>(null);
  // 本次签到领到的礼包，等翻牌大牌收起后再弹
  const pendingGift = useRef<CheckInGiftDto | null>(null);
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
    pendingGift.current = claimedGift(giftBefore.current, view.gift);
    const id = $.Schedule(REVEAL_HOLD_SECONDS, () => {
      setPhase('none');
      setOverlayShown(false);
    });
    return () => $.CancelScheduled(id);
  }, [phase, view.gift]);

  useEffect(() => {
    if (!overlayMounted || overlayShown || phase !== 'none') return undefined;
    const id = $.Schedule(FADE_SECONDS + 0.05, () => {
      setOverlayMounted(false);
      setConcealedN(null);
      const gift = pendingGift.current;
      if (!gift) return;
      pendingGift.current = null;
      setCelebration(gift);
      schedule(0.03, () => setCelebrationShown(true));
    });
    return () => $.CancelScheduled(id);
  }, [overlayMounted, overlayShown, phase, schedule]);

  const closeCelebration = useCallback(() => {
    setCelebrationShown(false);
    schedule(FADE_SECONDS + 0.05, () => setCelebration(null));
  }, [schedule]);

  useEffect(() => {
    if (!celebrationShown) return undefined;
    const id = $.Schedule(GIFT_HOLD_SECONDS, closeCelebration);
    return () => $.CancelScheduled(id);
  }, [celebrationShown, closeCelebration]);

  const onToday = () => {
    if (!canCheckIn(view) || overlayMounted || celebration) return;
    giftBefore.current = view.gift;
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
          <Label className="modal-title" text={$.Localize(theme.titleKey)} />
          <Button className="btn-close" onactivate={closePage} />
        </Panel>

        <Panel className="checkin-body">
          <Panel className="checkin-side">
            <Image
              className="checkin-art"
              scaling="stretch-to-fit-preserve-aspect"
              src={theme.headerImage}
            />
            <Panel className="checkin-side-text">
              <Panel className="checkin-side-top">
                <Label className="checkin-subtitle" text={$.Localize(theme.subtitleKey)} />
                <Panel
                  className="checkin-count"
                  style={{ visibility: view.load === 'ready' ? 'visible' : 'collapse' }}
                >
                  <Label
                    className="checkin-count-caption"
                    text={$.Localize('#check_in_total_caption')}
                  />
                  <Label className="checkin-count-number" text={String(count)} />
                </Panel>
                <GiftCard gift={view.gift} checkedToday={view.checkedToday} />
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
                  className={`checkin-plaque ${failed ? 'checkin-plaque-error' : ''}`}
                  style={{ opacity: plaque || failed ? '1' : '0' }}
                >
                  <Label
                    className="checkin-plaque-text"
                    html={true}
                    text={failed ? $.Localize('#check_in_failed') : plaqueText(plaque)}
                  />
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
              <GiftOverlay
                gift={celebration}
                shown={celebrationShown}
                onActivate={closeCelebration}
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
          </Panel>
        </Panel>
      </Panel>
    </Panel>
  );
}
