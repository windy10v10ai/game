import React from 'react';
import { GetLocalPlayerSteamAccountID, GetWebsiteUrl, IsInHeroSelectionLayer } from '@utils/utils';
import { useNavigation } from '../store/NavigationContext';
import { useNetTable } from '../../shared/hooks/useNetTable';
import { getButtonTheme } from '../pages/checkin/checkin-theme';
import { ButtonBarEntry } from './ButtonBarEntry';

const PROFILE_ICON = 'file://{images}/custom_game/profile/icon_profile.png';
const MEMBER_ICON = 'file://{images}/custom_game/member/golden_crown.png';
const MEMBER_ICON_INACTIVE = 'file://{images}/custom_game/member/golden_crown_grey.png';
const WEBSITE_ICON = 'file://{images}/custom_game/website/icon_website.png';

// 载入时定一次外观，到点后下次进游戏才换，避免 render 里读时间
const CHECK_IN_THEME = getButtonTheme(Date.now());

/** 按钮栏里的自定义入口，按这里的先后排列 */
export function ButtonBarEntries() {
  const { currentPage, currentParam, openPage, closePage } = useNavigation();
  const player = useNetTable('player_table', GetLocalPlayerSteamAccountID());
  const memberActive = player?.member?.enable ?? false;
  const heroSelect = IsInHeroSelectionLayer();

  // 已打开任何页面时再点即关闭
  const toggleProfile = (tab: string) =>
    currentPage !== null ? closePage() : openPage('profile', tab);

  return (
    <>
      <ButtonBarEntry
        id="OpenProfileButton"
        icon={PROFILE_ICON}
        tooltip={$.Localize('#profile_title')}
        showInHeroSelect={true}
        // 选英雄阶段先看觉醒；每日任务在选英雄界面上已有单独的选择面板
        onActivate={() => toggleProfile(heroSelect ? 'awaken' : 'stats')}
      />
      <ButtonBarEntry
        id="memberButton"
        icon={memberActive ? MEMBER_ICON : MEMBER_ICON_INACTIVE}
        tooltip={$.Localize(
          memberActive ? '#member_button_tooltip_active' : '#member_button_tooltip_inactive',
        )}
        onActivate={() =>
          currentPage === 'profile' && currentParam === 'member'
            ? closePage()
            : openPage('profile', 'member')
        }
      />
      <ButtonBarEntry
        id="websiteButton"
        icon={WEBSITE_ICON}
        tooltip={$.Localize('#website_open_button')}
        iconScale={84}
        onActivate={() => $.DispatchEvent('ExternalBrowserGoToURL', GetWebsiteUrl())}
      />
      <ButtonBarEntry
        id="checkInButton"
        icon={CHECK_IN_THEME.buttonIcon}
        tooltip={$.Localize(CHECK_IN_THEME.buttonTooltipKey)}
        onActivate={() => (currentPage !== null ? closePage() : openPage('checkin'))}
      />
    </>
  );
}
