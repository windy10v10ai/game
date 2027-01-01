import { useRef } from 'react';
import { PrimaryButton } from '../../../../shared/components';
import { useNetTable } from '../../../../shared/hooks/useNetTable';
import { formatStatNumberParts } from '../../../../shared/utils/format-stat-number';
import { isMemberActive } from '../../../../shared/utils/member';
import { GetLocalPlayerSteamAccountID, GetWebsiteProfileUrl } from '@utils/utils';
import { AWAKEN_ABILITIES } from './AwakenTab';
import { RecentFormRadar } from './RecentFormRadar';

const AVATAR_BORDER_GOLD =
  'url("s2r://panorama/images/custom_game/profile/avatar-square-gold-border.png")';
const AVATAR_BORDER_NORMAL =
  'url("s2r://panorama/images/custom_game/profile/avatar-square-normal-border.png")';

const LIFETIME_STATS = [
  { key: 'kills', label: '#profile_stat_lifetime_kills', tone: 'good' },
  { key: 'deaths', label: '#profile_stat_lifetime_deaths', tone: 'bad' },
  { key: 'assists', label: '#profile_stat_lifetime_assists', tone: 'good' },
  { key: 'lastHits', label: '#profile_stat_lifetime_last_hits', tone: 'neutral' },
  { key: 'totalGoldEarned', label: '#profile_stat_lifetime_total_gold', tone: 'gold' },
  { key: 'heroDamage', label: '#profile_stat_lifetime_hero_damage', tone: 'damage' },
  { key: 'damageTaken', label: '#profile_stat_lifetime_damage_taken', tone: 'bad' },
  { key: 'healing', label: '#profile_stat_lifetime_healing', tone: 'good' },
  { key: 'towerKills', label: '#profile_stat_lifetime_tower_kills', tone: 'neutral' },
  { key: 'stuns', label: '#profile_stat_lifetime_stuns', tone: 'neutral' },
  { key: 'roshanKills', label: '#profile_stat_lifetime_roshan_kills', tone: 'neutral' },
] as const;

const ENTRY_ICON_ATTRIBUTES = 'file://{images}/custom_game/profile/icon_entry_attributes.png';
const ENTRY_ICON_AWAKEN = 'file://{images}/custom_game/profile/icon_entry_awaken.png';

function formatThousands(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

interface LevelProgressProps {
  label: string;
  level: number;
  current?: number;
  next?: number;
  numberClass: string;
  fillClass: string;
}

/** 等级与升级进度；离线快照不带进度，缺失时进度栏留空，文字写「—」 */
function LevelProgress({
  label,
  level,
  current,
  next,
  numberClass,
  fillClass,
}: LevelProgressProps) {
  const known = current !== undefined && next !== undefined && next > 0;
  const percent = known ? Math.min(100, Math.max(0, (current / next) * 100)) : 0;
  const remaining = known
    ? $.Localize('#profile_level_remaining_fmt')
        .replace('{level}', String(level + 1))
        .replace('{n}', formatThousands(Math.max(0, next - current)))
    : '—';
  return (
    <Panel className="stats-level">
      <Panel className="stats-level-head">
        <Label className="stats-level-label" text={label} />
        <Label className={`stats-level-number ${numberClass}`} text={String(level)} />
      </Panel>
      <Panel className="stats-level-bar">
        <Panel className={`stats-level-fill ${fillClass}`} style={{ width: `${percent}%` }} />
      </Panel>
      <Label className="stats-level-remaining" text={remaining} />
    </Panel>
  );
}

interface EntryRowProps {
  icon: string;
  title: string;
  valueHtml: string;
  dim?: boolean;
  onClick: () => void;
}

function EntryRow({ icon, title, valueHtml, dim, onClick }: EntryRowProps) {
  return (
    <Button className="stats-entry" onactivate={onClick}>
      <Image className="stats-entry-icon" src={icon} />
      <Panel className="stats-entry-text">
        <Label className="stats-entry-title" text={title} />
        <Label
          className={dim ? 'stats-entry-value stats-entry-value-dim' : 'stats-entry-value'}
          html={true}
          text={valueHtml}
        />
      </Panel>
      <Label className="stats-entry-arrow" text="›" />
    </Button>
  );
}

interface StatsTabProps {
  onOpenTab: (tab: 'attributes' | 'awaken') => void;
}

/**
 * 战绩 Tab：左侧头像/昵称面板 + 右侧数据卡片。
 * 头像边框根据 player.member.enable 切换 gold / normal。
 */
export function StatsTab({ onOpenTab }: StatsTabProps) {
  const steamId = GetLocalPlayerSteamAccountID();
  const player = useNetTable('player_table', steamId);
  const isMember = isMemberActive(player?.member);
  const borderUrl = isMember ? AVATAR_BORDER_GOLD : AVATAR_BORDER_NORMAL;

  const matchCount = player?.matchCount ?? 0;
  const winRate =
    matchCount > 0 ? Math.round(((player?.winCount ?? 0) / matchCount) * 100) + '%' : '0%';
  const conductPoint = player?.conductPoint ?? 100;
  // 80-109 含默认起始值 100，用面板默认字色不额外强调；只在明显偏离基准时上色
  const conductColor =
    conductPoint < 60
      ? '#E87D7D'
      : conductPoint < 80
        ? '#FFA726'
        : conductPoint >= 110
          ? '#7FD47F'
          : undefined;
  const commendCount = player?.commendCount ?? 0;
  const reportCount = player?.reportCount ?? 0;
  const conductNet = commendCount - reportCount;
  const isPositive = conductNet >= 0;
  const conductIcon = isPositive
    ? 's2r://panorama/images/custom_game/conduct/thumb_up_fill_png.vtex'
    : 's2r://panorama/images/custom_game/conduct/thumb_down_fill_png.vtex';
  const conductTipRef = useRef<ImagePanel | null>(null);
  const conductNetRef = useRef<Panel | null>(null);
  const lifetimeStats = player?.statsLifetime;
  const isChinese = $.Language() === 'schinese';
  const usablePoints = player?.useableLevel ?? 0;
  const totalPoints = player?.totalLevel ?? 0;
  const allSpent = usablePoints === 0 && totalPoints > 0;
  const attributesValue = allSpent
    ? $.Localize('#profile_entry_attributes_done')
    : totalPoints === 0
      ? '—'
      : $.Localize('#profile_entry_attributes_left_fmt')
          .replace('{n}', `<font color='#daa520'>${usablePoints}</font>`)
          .replace('{total}', String(totalPoints));
  const awakenValue = $.Localize('#profile_entry_awaken_fmt')
    .replace('{n}', String((player?.awakenedHeroes ?? []).length))
    .replace('{total}', String(AWAKEN_ABILITIES.length));
  const openHistoryWebsite = () =>
    $.DispatchEvent('ExternalBrowserGoToURL', GetWebsiteProfileUrl());

  return (
    <Panel className="stats-layout">
      <Panel className="stats-player-card">
        <Panel className="stats-avatar-wrap" style={{ backgroundImage: borderUrl }}>
          <DOTAAvatarImage
            className="stats-avatar"
            steamid="local"
            style={{ width: '112px', height: '112px' }}
          />
        </Panel>
        <DOTAUserName className="stats-username" steamid="local" />
        <Panel className="stats-conduct-counts">
          <Panel
            ref={conductNetRef}
            className={`stats-conduct-count ${isPositive ? 'commend' : 'report'}`}
            onmouseover={() =>
              conductNetRef.current &&
              $.DispatchEvent(
                'DOTAShowTextTooltip',
                conductNetRef.current,
                $.Localize('#profile_stat_conduct_net_tooltip'),
              )
            }
            onmouseout={() => $.DispatchEvent('DOTAHideTextTooltip')}
          >
            <Image className="stats-conduct-icon" src={conductIcon} />
            <Label className="stats-conduct-count-text" text={String(Math.abs(conductNet))} />
          </Panel>
        </Panel>
        <LevelProgress
          label={$.Localize('#profile_level_battle')}
          level={player?.seasonLevel ?? 0}
          current={player?.seasonCurrrentLevelPoint}
          next={player?.seasonNextLevelPoint}
          numberClass="stats-level-number-battle"
          fillClass="stats-level-fill-battle"
        />
        <LevelProgress
          label={$.Localize('#profile_level_member')}
          level={player?.memberLevel ?? 0}
          current={player?.memberCurrentLevelPoint}
          next={player?.memberNextLevelPoint}
          numberClass="stats-level-number-member"
          fillClass="stats-level-fill-member"
        />
        <Panel className="stats-entries">
          <EntryRow
            icon={ENTRY_ICON_ATTRIBUTES}
            title={$.Localize('#profile_entry_attributes')}
            valueHtml={attributesValue}
            dim={allSpent}
            onClick={() => onOpenTab('attributes')}
          />
          <EntryRow
            icon={ENTRY_ICON_AWAKEN}
            title={$.Localize('#profile_entry_awaken')}
            valueHtml={awakenValue}
            onClick={() => onOpenTab('awaken')}
          />
        </Panel>
      </Panel>

      <Panel className="stats-container">
        <Panel className="stats-summary-column">
          <Panel className="stat-row">
            <Label className="stat-label" text={$.Localize('#profile_stat_games')} />
            <Label className="stat-value" text={String(matchCount)} />
          </Panel>
          <Panel className="stat-row">
            <Label className="stat-label" text={$.Localize('#profile_stat_winrate')} />
            <Label className="stat-value" text={winRate} />
          </Panel>
          <Panel className="stat-row">
            <Label className="stat-label" text={$.Localize('#profile_stat_conduct')} />
            <Label
              className="stat-value"
              text={String(conductPoint)}
              style={conductColor ? { color: conductColor } : undefined}
            />
            <Image
              ref={conductTipRef}
              className="stat-tip-icon"
              src="s2r://panorama/images/status_icons/information_psd.vtex"
              onmouseover={() =>
                conductTipRef.current &&
                $.DispatchEvent(
                  'DOTAShowTextTooltip',
                  conductTipRef.current,
                  $.Localize('#profile_stat_conduct_tooltip'),
                )
              }
              onmouseout={() => $.DispatchEvent('DOTAHideTextTooltip')}
            />
          </Panel>
          <RecentFormRadar />
          <Panel className="stats-summary-spacer" />
          <PrimaryButton
            className="stats-history-btn"
            variant="ghost"
            label={$.Localize('#profile_stat_history_button')}
            onClick={openHistoryWebsite}
          />
        </Panel>

        <Panel className="stats-lifetime-column">
          <Panel className="stats-lifetime-list">
            {LIFETIME_STATS.map(({ key, label, tone }) => {
              const formatted = formatStatNumberParts(
                Math.round(lifetimeStats?.[key] ?? 0),
                isChinese,
              );
              return (
                <Panel key={key} className={`stat-row lifetime-${tone}`}>
                  <Label className="stat-label" text={$.Localize(label)} />
                  <Panel className="stat-value-parts">
                    <Label className="stat-value-number" text={formatted.value} />
                    <Label className="stat-value-unit" text={formatted.unit} />
                  </Panel>
                </Panel>
              );
            })}
          </Panel>
        </Panel>
      </Panel>
    </Panel>
  );
}
