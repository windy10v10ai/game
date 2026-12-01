import { PrimaryButton } from '../../../../../shared/components';
import { useDataOffline } from '../../../../../shared/hooks/useDataOffline';
import { useNetTable } from '../../../../../shared/hooks/useNetTable';
import { usePlayerInfoRefresh } from '../../../../../shared/hooks/usePlayerInfoRefresh';
import { GetLocalPlayerSteamAccountID, GetWebsiteProfileUrl } from '@utils/utils';
import { EXTERNAL_LINK_ICON } from '../member/constants';
import {
  PROPERTY_GROUPS,
  PROPERTY_LIST,
  PROPERTY_MAX_LEVEL,
  PropertyDef,
  PropertyGroup,
  cellColor,
  cellsFilled,
  formatPropertyNumber,
  formatPropertyValue,
  isOneShot,
  levelColors,
  valueColor,
} from './property-config';

const TILES_PER_ROW = 3;
// 十六进制颜色后缀的两位透明度
const ALPHA_BORDER = '99';
const ALPHA_GLOW = '29';

function chunk<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

/** 一次升满的属性没有中间档位，进度条用八档颜色的整条渐变表示已激活 */
function gradientOf(def: PropertyDef): string {
  const colors = levelColors(def);
  const last = colors.length - 1;
  const stops = colors.slice(1, last).map((c, i) => `color-stop(${(i + 1) / last}, ${c})`);
  return `gradient(linear, 0% 0%, 100% 0%, from(${colors[0]}), ${stops.join(', ')}, to(${colors[last]}))`;
}

function PropertyCells({ def, level }: { def: PropertyDef; level: number }) {
  if (isOneShot(def)) {
    const active = level >= PROPERTY_MAX_LEVEL;
    return (
      <Panel className="attr-cells attr-cells-one">
        <Panel
          className="attr-cells-one-fill"
          style={active ? { backgroundColor: gradientOf(def) } : { width: '0px' }}
        />
      </Panel>
    );
  }
  const filled = cellsFilled(def, level);
  return (
    <Panel className="attr-cells">
      {Array.from({ length: def.barCells }, (_, i) => (
        <Panel
          key={i}
          className={i === def.barCells - 1 ? 'attr-cell attr-cell-last' : 'attr-cell'}
          style={i < filled ? { backgroundColor: cellColor(def, i) } : undefined}
        />
      ))}
    </Panel>
  );
}

function PropertyTile({
  def,
  level,
  hasGap,
}: {
  def: PropertyDef;
  level: number;
  hasGap: boolean;
}) {
  const oneShot = isOneShot(def);
  const full = level >= PROPERTY_MAX_LEVEL;
  const classes = ['attr-tile', level > 0 ? 'attr-tile-on' : 'attr-tile-zero'];
  if (full) classes.push('attr-tile-full');
  if (hasGap) classes.push('attr-tile-gap');

  // 属性色只出现在图标描边、左侧色条、进度格与数值上
  let tileStyle: Partial<VCSSStyleDeclaration> | undefined;
  if (level > 0) {
    tileStyle = {
      borderLeft: `3px solid ${def.color}`,
      backgroundColor: `gradient(linear, 0% 0%, 100% 0%, from(${def.color}${ALPHA_GLOW}), color-stop(0.6, #00000070), to(#00000070))`,
    };
    if (full) {
      tileStyle.border = `1px solid ${def.color}${ALPHA_BORDER}`;
      tileStyle.borderLeft = `3px solid ${def.color}`;
      tileStyle.boxShadow = `inset 0px 0px 10px 0px ${def.color}${ALPHA_GLOW}`;
    }
  }

  let valueText: string;
  if (oneShot) {
    valueText = $.Localize(full ? '#profile_attr_active' : '#profile_attr_inactive');
  } else if (def.name === 'property_skill_points_bonus') {
    valueText = $.Localize('#profile_attr_skill_value_fmt').replace(
      '{v}',
      formatPropertyNumber(def, level),
    );
  } else {
    valueText = formatPropertyValue(def, level);
  }
  const valueStyle = level > 0 && !oneShot ? { color: valueColor(def, level) } : undefined;

  return (
    <Panel className={classes.join(' ')} style={tileStyle}>
      <Image
        className="attr-tile-icon"
        src={`file://{images}/custom_game/property/${def.icon}.png`}
        style={level > 0 ? { border: `1px solid ${def.color}${ALPHA_BORDER}` } : undefined}
      />
      <Panel className="attr-tile-text">
        <Panel className="attr-tile-title">
          <Label className="attr-tile-name" text={$.Localize(`#profile_attr_${def.name}`)} />
          {full && !oneShot && (
            <Label
              className="attr-tile-max"
              text={$.Localize('#profile_attr_max')}
              style={{
                color: def.color,
                border: `1px solid ${def.color}${ALPHA_BORDER}`,
              }}
            />
          )}
          <Label
            className={oneShot && full ? 'attr-tile-value attr-tile-value-ok' : 'attr-tile-value'}
            text={valueText}
            style={valueStyle}
          />
        </Panel>
        <PropertyCells def={def} level={level} />
      </Panel>
    </Panel>
  );
}

function PropertyGroupSection({
  group,
  levels,
}: {
  group: PropertyGroup;
  levels: { [name: string]: number };
}) {
  const defs = PROPERTY_LIST.filter((d) => d.group === group);
  return (
    <Panel className="attr-group">
      <Panel className="attr-group-header">
        <Label
          className="attr-group-title"
          text={$.Localize(`#profile_attr_group_${group}_title`)}
        />
        <Label className="attr-group-hint" text={$.Localize(`#profile_attr_group_${group}_hint`)} />
      </Panel>
      {chunk(defs, TILES_PER_ROW).map((row, rowIndex) => (
        <Panel key={rowIndex} className="attr-row">
          {Array.from({ length: TILES_PER_ROW }, (_, i) => {
            const def = row[i];
            const hasGap = i < TILES_PER_ROW - 1;
            // 末行不满三格时用空位占住宽度，格子宽度与上面几行一致
            return def ? (
              <PropertyTile
                key={def.name}
                def={def}
                level={levels[def.name] ?? 0}
                hasGap={hasGap}
              />
            ) : (
              <Panel
                key={`empty-${i}`}
                className={hasGap ? 'attr-tile-empty attr-tile-gap' : 'attr-tile-empty'}
              />
            );
          })}
        </Panel>
      ))}
    </Panel>
  );
}

/**
 * 属性 Tab：只读展示属性点与每项属性的加点进度。游戏内不能加点，入口是去网站，回来点刷新。
 */
export function AttributesTab() {
  const player = useNetTable('player_table', GetLocalPlayerSteamAccountID());
  const offline = useDataOffline();
  const { refreshing, refresh, canRefresh, updated } = usePlayerInfoRefresh();

  const usable = player?.useableLevel ?? 0;
  const total = player?.totalLevel ?? 0;
  const levels: { [name: string]: number } = {};
  (player?.properties ?? []).forEach((p) => {
    levels[p.name] = p.level;
  });

  const hintKey = usable > 0 ? 'left' : 'done';
  const hintDesc =
    usable > 0 && offline
      ? $.Localize('#website_local_host_notice_offline')
      : $.Localize(`#profile_attr_hint_${hintKey}_desc`);

  return (
    <Panel className="attr-root">
      <Panel className="attr-top">
        <Panel className="attr-points">
          <Label
            className={usable > 0 ? 'attr-num' : 'attr-num attr-num-zero'}
            text={String(usable)}
          />
          <Panel className="attr-points-text">
            <Label className="attr-points-label" text={$.Localize('#profile_attr_usable')} />
            <Label
              className="attr-points-total"
              text={$.Localize('#profile_attr_total_fmt').replace('{n}', String(total))}
            />
          </Panel>
        </Panel>
        <Panel className="attr-top-divider" />
        <Panel className="attr-hint">
          <Label
            className={usable > 0 ? 'attr-hint-title' : 'attr-hint-title attr-hint-title-done'}
            text={$.Localize(`#profile_attr_hint_${hintKey}_title`)}
          />
          <Label className="attr-hint-desc" text={hintDesc} />
        </Panel>
        <Panel className="attr-actions">
          <Label
            className="attr-updated"
            text={$.Localize('#profile_attr_updated')}
            style={{ visibility: updated && !refreshing ? 'visible' : 'collapse' }}
          />
          <PrimaryButton
            className="attr-refresh-btn"
            variant="ghost"
            enabled={!refreshing}
            visible={canRefresh}
            label={$.Localize('#player_info_refresh')}
            onClick={refresh}
          />
          <Button
            className="btn-web"
            onactivate={() =>
              $.DispatchEvent('ExternalBrowserGoToURL', GetWebsiteProfileUrl('property'))
            }
          >
            <Label className="btn-web-label" text={$.Localize('#profile_attr_website_button')} />
            <Image className="btn-web-icon" src={EXTERNAL_LINK_ICON} />
          </Button>
        </Panel>
      </Panel>
      <Panel className="attr-scroll">
        {PROPERTY_GROUPS.map((group) => (
          <PropertyGroupSection key={group} group={group} levels={levels} />
        ))}
      </Panel>
    </Panel>
  );
}
