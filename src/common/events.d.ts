/**
 * This file contains types for the events you want to send between the UI (Panorama)
 * and the server (VScripts).
 *
 * IMPORTANT:
 *
 * The dota engine will change the type of event data slightly when it is sent, so on the
 * Panorama side your event handlers will have to handle NetworkedData<EventType>, changes are:
 *   - Booleans are turned to 0 | 1
 *   - Arrays are automatically translated to objects when sending them as event. You have
 *     to change them back into arrays yourself! See 'toArray()' in src/panorama/hud.ts
 */

// To declare an event for use, add it to this table with the type of its data
interface CustomGameEventDeclarations {
  choose_difficulty: ChooseDifficultyEventData;
  game_options_change: GameOptionsChangeEventData;
  loading_set_options: LoadingSetOptionsEventData; // 仅在lua中使用，在js中使用game_options_change
  player_language: PlayerLanguageEventData;

  lottery_pick_ability: LotteryPickEventData;
  lottery_refresh_ability: LotteryRefreshEventData;
  save_bind_ability_key: SaveBindAbilityKeyEventData;
  save_game_preset: SaveGamePresetEventData;
  lottery_reset_ability: LotteryRefreshEventData;
  lottery_pick_item: LotteryItemPickEventData;
  lottery_refresh_item: { roundId: number };
  lottery_pick_passive_tome: LotteryPickItemEventData;
  lottery_refresh_passive_tome: Record<string, never>;
  lottery_forget_passive_tome: LotteryForgetPassiveTomeEventData;
  lottery_cancel_forget_passive_tome: Record<string, never>;
  player_info_refresh: Record<string, never>;
  toggle_custom_pause: Record<string, never>;
  awaken_unlock_hero: AwakenUnlockHeroEventData;
  awaken_unlock_result: Record<string, never>;
  awaken_random_request: Record<string, never>;

  alipay_order_create: AlipayOrderCreateEventData;
  alipay_order_query: AlipayOrderQueryEventData;
  alipay_order_clear: Record<string, never>;

  hud_open_page: HudOpenPageEventData;

  player_conduct: PlayerConductEventData;

  feedback_submit: FeedbackSubmitEventData;
  feedback_result: FeedbackResultEventData;

  player_stats_radar_request: Record<string, never>;
  player_stats_radar_result: PlayerStatsRadarResultEventData;

  debug_panel_add_to_unit: DebugPanelAddToUnitEventData;
  debug_panel_hero_action: DebugPanelHeroActionEventData;
  debug_panel_request_stats: DebugPanelRequestStatsEventData;
  debug_panel_stats_update: DebugPanelStatsUpdateEventData;
  debug_panel_print_stats: DebugPanelPrintStatsEventData;
  SpawnToTeamButtonPressed: DebugPanelSpawnEventData;
  MoveToCoordPressed: DebugPanelMoveEventData;
  display_custom_error: { message: string };

  dailytask_select_candidate: DailyTaskSelectCandidateEventData;
  dailytask_refresh_candidates: Record<string, never>;
  dailytask_load_history: Record<string, never>;

  check_in_board_load: Record<string, never>;
  check_in_board_check_in: Record<string, never>;

  api_html_proxy_ready: ApiHtmlProxyReadyEventData;
  api_html_proxy_ack: ApiHtmlProxyReadyEventData;
  api_html_proxy_request: ApiHtmlProxyRequestEventData;
  api_html_proxy_response: ApiHtmlProxyResponseEventData;
  api_html_proxy_failure: ApiHtmlProxyFailureEventData;
  api_html_proxy_cancel: ApiHtmlProxyCancelEventData;
}

interface CustomGameEventDataBase {
  PlayerID: PlayerID;
}

interface FeedbackSubmitEventData {
  type: 'problem' | 'suggestion';
  /** 逗号拼接：数组过事件会变成以下标为键的对象 */
  topics: string;
  description: string;
}

type FeedbackResult = 'sent' | 'failed' | 'too_many_reports' | 'daily_limit_reached';

interface FeedbackResultEventData {
  result: FeedbackResult;
}

/** 各项是近期各局在同难度玩家中百分位的平均，0–100，越大越好 */
interface PlayerStatsRadar {
  damage: number;
  gold: number;
  participation: number;
  push: number;
  /** 已反过来算，死得越少越高 */
  deaths: number;
  tank: number;
  healing: number;
  assists: number;
  stuns: number;
}

interface PlayerStatsRadarResultEventData {
  status: 'ready' | 'failed';
  matchCount: number;
  minMatchCount: number;
  /** 局数不够或还没有基准时没有 */
  radar?: PlayerStatsRadar;
}

interface ChooseDifficultyEventData {
  difficulty: number;
}

interface GameOptionsChangeEventData {
  multiplier_radiant: number;
  multiplier_dire: number;
  player_number_radiant: number;
  player_number_dire: number;
  tower_power_pct: number;
  respawn_time_pct: number;
  starting_gold_player: number;
  starting_gold_bot: number;
  max_level: number;
  fixed_ability: string;
  force_random_hero: number;
  enable_player_attribute: number;
  mid_only_mode: number;
}

interface LoadingSetOptionsEventData {
  host_privilege: boolean;
  game_options: {
    player_gold_xp_multiplier: string;
    bot_gold_xp_multiplier: string;
    radiant_player_number: string;
    dire_player_number: string;
    respawn_time_percentage: string;
    tower_power: string;
    starting_gold_player: string;
    starting_gold_bot: string;
    max_level: string;
    fixed_ability: string;
    force_random_hero: boolean;
    enable_player_attribute: boolean;
  };
}

interface PlayerLanguageEventData {
  language: string;
}

interface LotteryPickEventData {
  name: string;
  type: string;
  level: number;
}

interface LotteryRefreshEventData {
  type: string;
}

interface LotteryItemPickEventData extends LotteryPickItemEventData {
  roundId: number;
}

interface LotteryPickItemEventData {
  name: string;
  level: number;
}

interface LotteryForgetPassiveTomeEventData {
  name: string;
}

interface AlipayOrderCreateEventData {
  productCode: string;
  quantity: number;
  clientEpoch: number;
}

interface AlipayOrderQueryEventData {
  outTradeNo: string;
}

interface HudOpenPageEventData {
  page: string;
  param?: string;
  playerId: PlayerID;
}

interface AwakenUnlockHeroEventData {
  heroName: string;
  useMemberPoint: number;
}

interface PlayerConductEventData {
  toPlayerId: PlayerID;
  type: string; // 'commend' | 'report'
}

interface DebugPanelSpawnEventData {
  str: string;
  with_ai: 0 | 1;
}

interface DebugPanelMoveEventData {
  str: string;
  entindex: number;
}
interface DebugPanelAddToUnitEventData {
  entindex: number;
  kind: string; // 'item' | 'ability'
  name: string;
}

interface DebugPanelHeroActionEventData {
  entindex: number;
  action: string; // 'stun' | 'silence' | 'root' | 'hp_10' | 'mp_10' | 'damage' | 'kill'
  value?: string;
}

interface DebugPanelRequestStatsEventData {
  entindex: number;
}

interface DebugPanelStatsProperty {
  name: string;
  value: string;
}

interface DebugPanelStatsModifier {
  name: string;
  stacks: number;
  remaining: number;
}

interface DebugPanelStatsUpdateEventData {
  valid: 0 | 1;
  entindex?: number;
  unitName?: string;
  ehpPhysical?: number;
  ehpMagical?: number;
  attackInterval?: number;
  cooldownReductionPct?: number;
  castRangeBonus?: number;
  attackLifesteal?: number;
  spellLifesteal?: number;
  dealtPhysical?: number;
  dealtMagical?: number;
  dealtPure?: number;
  takenDamage?: number;
  properties?: DebugPanelStatsProperty[];
  modifiers?: DebugPanelStatsModifier[];
}

interface DebugPanelPrintStatsEventData {
  text: string;
}

// 玩家在候选卡里本地选择一个每日任务，taskId 不认识时服务端忽略
interface DailyTaskSelectCandidateEventData {
  taskId: string;
}

// 客户端代发 HTTP 请求：服务端拿不到 CreateHTTPRequestScriptVM 请求对象时（游廊对局），
// 交由一名已连接玩家的客户端用 DOTAHTMLPanel 代发，响应经由 title 带回
// The client reports ready widget counts per line and the server throttles on them; the ack echoes them back.
// country is the code returned by the main entry's bridge page, empty when unknown.
interface ApiHtmlProxyReadyEventData {
  channels: number;
  backupChannels: number;
  country: string;
}

interface ApiHtmlProxyRequestEventData {
  requestId: string;
  url: string;
}

interface ApiHtmlProxyCancelEventData {
  requestId: string;
}

interface ApiHtmlProxyResponseEventData {
  requestId: string;
  data: string;
}

interface ApiHtmlProxyFailureEventData {
  requestId: string;
  reason: string;
}

// 按地图记住/清除游戏预设的意图开关。仅传 remember，
// 服务端在 PRE_GAME 用已有数据（难度票 / GameRules.Option）按地图持久化。
interface SaveGamePresetEventData {
  mapName: string;
  remember: boolean;
}

interface SaveBindAbilityKeyEventData {
  isRememberAbilityKey: boolean;
  activeAbilityKey: string;
  passiveAbilityKey: string;
  passiveAbilityKey2?: string;
  activeAbilityQuickCast: boolean;
  passiveAbilityQuickCast: boolean;
  passiveAbilityQuickCast2?: boolean;
  wardObserverKey?: string;
  wardObserverQuickCast?: boolean;
  wardSentryKey?: string;
  wardSentryQuickCast?: boolean;
  inventorySlot7Key?: string;
  inventorySlot7QuickCast?: boolean;
  inventorySlot8Key?: string;
  inventorySlot8QuickCast?: boolean;
  inventorySlot9Key?: string;
  inventorySlot9QuickCast?: boolean;
}
