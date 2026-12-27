import { useEffect, useRef, useState } from 'react';
import { FindDotaHudElement, IsInGameHudLayer } from '@utils/utils';
import { useNetTable } from '../../shared/hooks/useNetTable';

const OVERLAY_ROOT_ID = 'TreasureMinimapOverlayRoot';
const ICON_SIZE_PX = 18;
const ICON_HALF_PX = ICON_SIZE_PX / 2;
const ICON_SRC = 'file://{images}/custom_game/minimap_treasure_chest.png';
const RETRY_DELAY_SECONDS = 0.25;

function findMinimapTargets(): { container: Panel; minimap: Panel } | null {
  let minimap: Panel | null = null;
  try {
    minimap = FindDotaHudElement('minimap');
  } catch {
    return null;
  }
  if (!minimap || !minimap.IsValid()) {
    return null;
  }
  // Attach to minimap's direct parent (sibling overlay) so native DOTAMinimap
  // rendering cannot clip or hide our child Image panels.
  const parent = minimap.GetParent() ?? minimap;
  if (!parent || !parent.IsValid()) {
    return null;
  }
  return { container: parent, minimap };
}

function ensureOverlayRoot(container: Panel, minimap: Panel): Panel | null {
  if (!container.IsValid() || !minimap.IsValid()) return null;
  const existing = container.FindChild(OVERLAY_ROOT_ID);
  if (existing && existing.IsValid()) {
    return existing;
  }
  const root = $.CreatePanel('Panel', container, OVERLAY_ROOT_ID);
  root.hittest = false;
  root.style.width = '100%';
  root.style.height = '100%';
  root.style.horizontalAlign = 'left';
  root.style.verticalAlign = 'top';
  root.style.zIndex = 50;
  return root;
}

function clearOverlayChildren(root: Panel | null): void {
  if (!root || !root.IsValid()) return;
  root.RemoveAndDeleteChildren();
}

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

/**
 * Renders golden treasure chest icons directly over the Dota minimap so they
 * stay visible through fog of war without revealing map vision.
 */
export function TreasureMinimapOverlay() {
  const [inHudLayer] = useState(IsInGameHudLayer);
  const chestState = useNetTable('treasure_chests', inHudLayer ? 'state' : null);
  const rootRef = useRef<Panel | null>(null);
  const minimapRef = useRef<Panel | null>(null);
  const retryHandleRef = useRef<ScheduleID | null>(null);

  useEffect(() => {
    if (!inHudLayer) return;

    const renderIcons = (root: Panel, minimap: Panel): boolean => {
      if (!root.IsValid() || !minimap.IsValid()) return false;
      clearOverlayChildren(root);

      if (!chestState || !chestState.bounds || !chestState.chests) {
        return true;
      }

      const scaleX = minimap.actualuiscale_x || 1;
      const scaleY = minimap.actualuiscale_y || 1;
      const mapWidthPx = minimap.actuallayoutwidth / scaleX;
      const mapHeightPx = minimap.actuallayoutheight / scaleY;
      const offsetX = minimap.actualxoffset / scaleX;
      const offsetY = minimap.actualyoffset / scaleY;
      if (!(mapWidthPx > 0) || !(mapHeightPx > 0)) {
        return false;
      }

      const { minX, minY, maxX, maxY } = chestState.bounds;
      const worldWidth = maxX - minX;
      const worldHeight = maxY - minY;
      if (!(worldWidth > 0) || !(worldHeight > 0)) {
        return true;
      }

      const entries = Object.entries(chestState.chests);

      for (const [entIndex, pos] of entries) {
        if (!pos) continue;
        const u = clamp01((pos.x - minX) / worldWidth);
        const v = clamp01((maxY - pos.y) / worldHeight);
        const leftPx = Math.round(offsetX + u * mapWidthPx - ICON_HALF_PX);
        const topPx = Math.round(offsetY + v * mapHeightPx - ICON_HALF_PX);

        const icon = $.CreatePanel('Image', root, `TreasureMinimapIcon_${entIndex}`);
        icon.hittest = false;
        icon.SetImage(ICON_SRC);
        icon.style.width = `${ICON_SIZE_PX}px`;
        icon.style.height = `${ICON_SIZE_PX}px`;
        icon.style.horizontalAlign = 'left';
        icon.style.verticalAlign = 'top';
        icon.style.marginLeft = `${leftPx}px`;
        icon.style.marginTop = `${topPx}px`;
        icon.style.zIndex = 60;
      }
      return true;
    };

    const attachAndRender = () => {
      retryHandleRef.current = null;
      try {
        const currentRoot = rootRef.current;
        const currentMinimap = minimapRef.current;
        if (currentRoot && currentMinimap && currentRoot.IsValid() && currentMinimap.IsValid()) {
          if (!renderIcons(currentRoot, currentMinimap)) {
            retryHandleRef.current = $.Schedule(RETRY_DELAY_SECONDS, attachAndRender);
          }
          return;
        }

        const targets = findMinimapTargets();
        if (!targets) {
          retryHandleRef.current = $.Schedule(RETRY_DELAY_SECONDS, attachAndRender);
          return;
        }

        const root = ensureOverlayRoot(targets.container, targets.minimap);
        rootRef.current = root;
        minimapRef.current = targets.minimap;
        if (root && !renderIcons(root, targets.minimap)) {
          retryHandleRef.current = $.Schedule(RETRY_DELAY_SECONDS, attachAndRender);
        }
      } catch (err) {
        $.Msg(`[TreasureMinimap] ERROR: ${String(err)}`);
      }
    };

    attachAndRender();

    return () => {
      if (retryHandleRef.current !== null) {
        $.CancelScheduled(retryHandleRef.current);
        retryHandleRef.current = null;
      }
    };
  }, [inHudLayer, chestState]);

  useEffect(() => {
    if (!inHudLayer) return;
    return () => {
      clearOverlayChildren(rootRef.current);
      rootRef.current = null;
      minimapRef.current = null;
    };
  }, [inHudLayer]);

  return null;
}
