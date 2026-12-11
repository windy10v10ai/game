import React, { useRef, useState } from 'react';
import { TabNavigation } from '../../../shared/components';
import { useDataOffline } from '../../../shared/hooks/useDataOffline';
import { useNetTable } from '../../../shared/hooks/useNetTable';
import { GetLocalPlayerSteamAccountID } from '@utils/utils';
import { useNavigation } from '../../store/NavigationContext';
import { StatsTab } from './tabs/StatsTab';
import { AwakenTab } from './tabs/AwakenTab';
import { AttributesTab } from './tabs/attributes';
import { MemberTab } from './tabs/member';
import { MemberSubTab } from './tabs/member/constants';
import { DailyTaskTab } from './tabs/dailytask';
import { FeedbackTab } from './tabs/FeedbackTab';
import { OfflineHint } from './OfflineHint';

export type ProfileTabId = 'stats' | 'attributes' | 'awaken' | 'member' | 'dailytask' | 'feedback';

interface ProfilePageProps {
  // 支持 'tab' 或 'tab:subTab'（如 'member:points'）定位到一级 tab 内的子页
  initialTab?: string;
}

const PROFILE_TABS: { id: ProfileTabId; label: string }[] = [
  { id: 'stats', label: $.Localize('#profile_tab_stats') },
  { id: 'attributes', label: $.Localize('#profile_tab_attributes') },
  { id: 'awaken', label: $.Localize('#profile_tab_awaken') },
  { id: 'member', label: $.Localize('#profile_tab_member') },
  { id: 'dailytask', label: $.Localize('#profile_tab_dailytask') },
  { id: 'feedback', label: $.Localize('#profile_tab_feedback') },
];

export function ProfilePage({ initialTab = 'stats' }: ProfilePageProps) {
  const [tab, subTab] = initialTab.split(':');
  const [currentTab, setCurrentTab] = useState<ProfileTabId>(tab as ProfileTabId);
  // 个人中心已经开着时再被指定页签打开，要跟着切过去
  const [openedTab, setOpenedTab] = useState(tab);
  if (openedTab !== tab) {
    setOpenedTab(tab);
    setCurrentTab(tab as ProfileTabId);
  }
  const { closePage } = useNavigation();
  const offline = useDataOffline();
  // 每日任务的奖励要靠局末结算发放，读不到服务端时做完也拿不到，直接不展示
  const tabs = offline ? PROFILE_TABS.filter((t) => t.id !== 'dailytask') : PROFILE_TABS;
  const activeTab = offline && currentTab === 'dailytask' ? 'stats' : currentTab;
  const steamId = GetLocalPlayerSteamAccountID();
  const player = useNetTable('player_table', steamId);
  const seasonPointTotal = player?.seasonPointTotal ?? 0;
  const memberPointTotal = player?.memberPointTotal ?? 0;
  const useableSeasonPoint = player?.useableSeasonPoint ?? 0;
  const useableMemberPoint = player?.useableMemberPoint ?? 0;
  const seasonPointRef = useRef<Panel | null>(null);
  const memberPointRef = useRef<Panel | null>(null);

  return (
    <Panel className="profile-overlay" onactivate={closePage}>
      <Panel
        className={`modal-panel profile-modal ${offline ? 'profile-modal-offline' : ''}`}
        hittest={true}
        onactivate={() => {}}
      >
        <Panel className="modal-header">
          <Label className="modal-title" text={$.Localize('#profile_title')} />
          <Panel className="profile-header-points">
            <Panel
              ref={seasonPointRef}
              className="profile-header-point-item"
              onmouseover={() =>
                seasonPointRef.current &&
                $.DispatchEvent(
                  'DOTAShowTextTooltip',
                  seasonPointRef.current,
                  $.Localize('#profile_point_season_tooltip'),
                )
              }
              onmouseout={() => $.DispatchEvent('DOTAHideTextTooltip')}
            >
              <Image
                className="profile-header-point-icon"
                src="s2r://panorama/images/custom_game/battlepass/pts_earned_png.vtex"
              />
              <Label
                className="profile-header-point-prefix"
                text={$.Localize('#profile_point_useable_prefix')}
              />
              <Label
                className="profile-header-point-value-season"
                text={String(useableSeasonPoint)}
              />
              <Label
                className="profile-header-point-total"
                text={$.Localize('#profile_point_total_fmt').replace(
                  '{n}',
                  String(seasonPointTotal),
                )}
              />
            </Panel>
            <Panel
              ref={memberPointRef}
              className="profile-header-point-item"
              onmouseover={() =>
                memberPointRef.current &&
                $.DispatchEvent(
                  'DOTAShowTextTooltip',
                  memberPointRef.current,
                  $.Localize('#profile_point_member_tooltip'),
                )
              }
              onmouseout={() => $.DispatchEvent('DOTAHideTextTooltip')}
            >
              <Image
                className="profile-header-point-icon"
                src="s2r://panorama/images/custom_game/battlepass/charge_point_png.vtex"
              />
              <Label
                className="profile-header-point-prefix"
                text={$.Localize('#profile_point_useable_prefix')}
              />
              <Label className="profile-header-point-value" text={String(useableMemberPoint)} />
              <Label
                className="profile-header-point-total"
                text={$.Localize('#profile_point_total_fmt').replace(
                  '{n}',
                  String(memberPointTotal),
                )}
              />
            </Panel>
          </Panel>
          <Button className="btn-close" onactivate={closePage} />
        </Panel>

        <OfflineHint visible={offline} />

        <Panel className="tab-nav-wrapper">
          <TabNavigation tabs={tabs} currentTab={activeTab} onTabChange={setCurrentTab} />
        </Panel>

        <Panel className="content-area">
          {activeTab === 'stats' && <StatsTab onOpenTab={setCurrentTab} />}
          {activeTab === 'attributes' && <AttributesTab />}
          {activeTab === 'awaken' && <AwakenTab />}
          {activeTab === 'member' && (
            <MemberTab initialSubTab={subTab as MemberSubTab | undefined} />
          )}
          {activeTab === 'dailytask' && <DailyTaskTab />}
          {activeTab === 'feedback' && <FeedbackTab />}
        </Panel>
      </Panel>
    </Panel>
  );
}
