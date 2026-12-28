import React, { useEffect, useRef, useState } from 'react';
import { IsInGameHudLayer } from '@utils/utils';
import { useNetTable } from '../../shared/hooks/useNetTable';
import { TormentorTooltip, TormentorTooltipData } from './TormentorTooltip';
import { getTormentorTimerState } from './tormentor-timer-state';

const OWN_ID = 'WindyTormentorTimer';
const MAX_FIND_ATTEMPTS = 30;

// 原版控件没有固定 id，只能按类型找
function findByType(panel: Panel, type: string): Panel | null {
  if (panel.paneltype === type) return panel;
  for (const child of panel.Children()) {
    const found = findByType(child, type);
    if (found) return found;
  }
  return null;
}

// 结构与类名照搬原版控件，尺寸、底图等静态样式由原版样式表提供
function createIcon(timer: Panel) {
  timer.FindChildTraverse(OWN_ID)?.DeleteAsync(0);
  const nativeContents = timer.FindChildrenWithClassTraverse('TormentorTimerContents');
  const contents = $.CreatePanel('Panel', timer, OWN_ID);
  contents.AddClass('TormentorTimerContents');
  contents.hittest = false;
  const create = (id: string) => {
    const panel = $.CreatePanel('Panel', contents, id);
    panel.hittest = false;
    return panel;
  };
  const background = create('TormentorIconBackground');
  const icon = create('TormentorIcon');
  const radial = create('TormentorTimerRadial');
  for (const native of nativeContents) {
    if (native.id !== OWN_ID) native.style.visibility = 'collapse';
  }
  return { timer, contents, background, icon, radial };
}

/**
 * 脚本刷新的痛苦魔方，原版倒计时的时间是错的：把原版控件的内容和鼠标事件换成自己的。
 * 没有数据或找不到控件时不做任何改动，原版图标照常显示。
 */
export function TormentorTimer() {
  const status = useNetTable('tormentor_timer', 'status');
  const [inHudLayer] = useState(IsInGameHudLayer);
  const [tooltip, setTooltip] = useState<TormentorTooltipData | null>(null);
  // 网表更新只换数据，控件与悬停状态保持
  const statusRef = useRef(status);
  const ready = status !== null;
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    if (!inHudLayer || !ready) return undefined;
    let view: ReturnType<typeof createIcon> | undefined;
    let attempts = 0;
    let scheduled: ScheduleID;
    let showTooltip: (() => void) | undefined;
    let hovered = false;
    const hideTooltip = () => {
      hovered = false;
      setTooltip(null);
    };

    const attach = () => {
      let root = $.GetContextPanel();
      while (root.GetParent()) root = root.GetParent()!;
      const timer = findByType(root, 'DOTATormentorTimer');
      if (!timer) return undefined;
      const created = createIcon(timer);
      // 原版点击会把引擎的时间发到队伍聊天
      timer.SetPanelEvent('onactivate', () => {});
      timer.SetPanelEvent('onmouseover', () => {
        hovered = true;
        created.contents.style.brightness = '2';
        showTooltip?.();
      });
      timer.SetPanelEvent('onmouseout', () => {
        created.contents.style.brightness = '1';
        hideTooltip();
      });
      return created;
    };

    const update = () => {
      scheduled = $.Schedule(1, update);
      if (!view || !view.contents.IsValid()) {
        // 控件重建时收不到移开事件
        hideTooltip();
        if (attempts >= MAX_FIND_ATTEMPTS) return;
        attempts++;
        view = attach();
        if (!view) return;
        attempts = 0;
      }
      const { timer, contents, background, icon, radial } = view;
      const { nextSpawnTime, duration } = statusRef.current!;
      const state = getTormentorTimerState(nextSpawnTime, duration, Game.GetDOTATime(false, false));
      // 图标随刷新点区分昼夜
      const side = Game.IsDayTime() ? 'radiant' : 'dire';
      icon.style.backgroundImage = `url("s2r://panorama/images/hud/tormentor_timer_icon_${side}_png.vtex")`;
      icon.style.washColor = state.alive ? 'white' : 'rgb(234, 248, 255)';
      icon.style.saturation = state.alive ? '1' : '0';
      icon.style.brightness = state.alive ? '1' : '0.4';
      background.style.backgroundColor = state.alive
        ? 'gradient(radial, 50% 45%, 0% 0%, 58% 58%, from(#a5ff8422), color-stop(0.5, #afff8417), to(#FFFFFF00))'
        : 'gradient(radial, 50% 65%, 0% 0%, 55% 55%, from(#d4ecff30), color-stop(0.5, #c5d5ff15), to(#67BBFF00))';
      radial.style.visibility = state.alive ? 'collapse' : 'visible';
      radial.style.clip = `radial(50% 50%, 0deg, ${state.progress * 360}deg)`;
      showTooltip = () =>
        setTooltip({ alive: state.alive, time: state.time, side, anchor: timer, inner: contents });
      // 原版提示在悬停期间跟着走字
      if (hovered) showTooltip();
    };

    update();
    return () => $.CancelScheduled(scheduled);
  }, [inHudLayer, ready]);

  return <TormentorTooltip data={tooltip} />;
}
