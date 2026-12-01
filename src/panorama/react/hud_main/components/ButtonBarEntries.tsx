import React from 'react';
import { GetLocalPlayerSteamAccountID, GetWebsiteUrl, IsInHeroSelectionLayer } from '@utils/utils';
import { useNavigation } from '../store/NavigationContext';
import { useNetTable } from '../../shared/hooks/useNetTable';
import { ButtonBarEntry } from './ButtonBarEntry';

const PROFILE_ICON = 'file://{images}/custom_game/profile/icon_profile.png';
const MEMBER_ICON = 'file://{images}/custom_game/member/golden_crown.png';
const MEMBER_ICON_INACTIVE = 'file://{images}/custom_game/member/golden_crown_grey.png';
const WEBSITE_ICON = 'file://{images}/custom_game/website/icon_website.png';
const FEEDBACK_ICON = 'file://{images}/custom_game/feedback/icon_feedback.png';
const CHECK_IN_ICON = 'file://{images}/custom_game/website/icon_check_in_cake.png';

// 12 月网站签到活动期间占用反馈入口的位置，反馈仍可从个人主页进入；载入时定一次，避免挂到 Dota 按钮栏的按钮中途增删
const CHECK_IN_OPEN = Date.now() < Date.UTC(2027, 0, 1);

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
      {CHECK_IN_OPEN ? (
        <ButtonBarEntry
          id="checkInButton"
          icon={CHECK_IN_ICON}
          tooltip={$.Localize('#check_in_button_tooltip')}
          onActivate={() => $.DispatchEvent('ExternalBrowserGoToURL', GetWebsiteUrl())}
        />
      ) : (
        <ButtonBarEntry
          id="feedbackButton"
          icon={FEEDBACK_ICON}
          tooltip={$.Localize('#feedback_open_button')}
          iconScale={84}
          onActivate={() => toggleProfile('feedback')}
        />
      )}
    </>
  );
}
