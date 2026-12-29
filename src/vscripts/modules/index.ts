import { AI } from '../ai/AI';
import { AlipayApi } from '../api/alipay';
import { AlipayProxy } from '../api/alipay-proxy';
import { GA4PlayerLanguageTracker } from '../api/analytics/ga4/ga4-player-language-tracker';
import { ApiClient } from '../api/api-client';
import { ApiHtmlProxy } from '../api/api-html-proxy';
import { ConductApi } from '../api/conduct';
import { FeedbackApi } from '../api/feedback';
import { FeedbackProxy } from '../api/feedback-proxy';
import { PlayerStatsRadarApi } from '../api/player-stats-radar';
import { PlayerStatsRadarProxy } from '../api/player-stats-radar-proxy';
import { CheckInBoardApi } from '../api/check-in-board';
import { CheckInBoardProxy } from '../api/check-in-board-proxy';
import { DailyTaskProxy } from '../api/daily-task-proxy';
import { GameProbeProxy } from '../api/game-probe-proxy';
import { GameEndProxy } from '../api/game-end-proxy';
import { GameStartProxy } from '../api/game-start-proxy';
import { HeroItemUsage } from '../api/analytics/hero-item-usage';
import { HeroItemUsageApi } from '../api/hero-item-usage';
import { LotteryRoundsApi } from '../api/lottery-rounds';
import { PlayerHeroAwakeningApi } from '../api/player-hero-awakening';
import { PlayerInfoApi } from '../api/player-info';
import { PlayerInfoProxy } from '../api/player-info-proxy';
import { PlayerPropertyApi } from '../api/player-property';
import { PlayerGamePresetApi, PlayerSettingApi } from '../api/player-setting';
import { PlayerWriteProxy } from '../api/player-write-proxy';
import { GameConfig } from './GameConfig';
import { VirtualGoldBank } from './bank/virtual-gold-bank';
import { DailyTask } from './daily-task/daily-task';
import { HeroDebugPanel } from './debug-panel/hero-debug-panel';
import { Debug } from './debug/Debug';
import { DEBUG_LAUNCH_CONFIG } from './debug/launch-config';
import { PERF_CONFIG } from './debug/perf-config';
import { Event } from './event/event';
import { DragonWishFilter } from './filter/dragon-wish-filter';
import { publishTreasuredShopRecipes } from './filter/treasured-shop';
import { GoldXPFilter } from './filter/gold-xp-filter';
import { Lottery } from './lottery/lottery';
import { CollectiblePurchaser } from './item-purchaser/collectible-purchaser';
import { Option } from './option';
import { PropertyController } from './property/property_controller';
import { Treasure } from './treasure/treasure';
import { WardSlot } from './ward-slot/ward-slot';

declare global {
  interface CDOTAGameRules {
    // 声明所有的GameRules模块，这个主要是为了方便其他地方的引用（保证单例模式）
    AI: AI;
    GameConfig: GameConfig;
    Option: Option;
    Lottery: Lottery;
    Event: Event;
    GoldXPFilter: GoldXPFilter;
    Treasure: Treasure;
    WardSlot: WardSlot;
    DailyTask: DailyTask;
  }
}

/**
 * 这个方法会在game_mode实体生成之后调用，且仅调用一次
 * 因此在这里作为单例模式使用
 **/
export function ActivateModules() {
  CustomNetTables.SetTableValue('server_env', 'server_env', {
    is_local_host: ApiClient.IsLocalhost() ? 1 : 0,
    is_dedicated: IsDedicatedServer() ? 1 : 0,
    is_script_test: PERF_CONFIG !== undefined || DEBUG_LAUNCH_CONFIG?.scriptTest === true ? 1 : 0,
  });

  // 初始化所有的GameRules模块

  if (GameRules.GameConfig == null) {
    // 如果某个模块不需要在其他地方使用，那么直接在这里使用即可
    new Debug();

    // 英雄调试面板，内部自带 IsInToolsMode 守卫，正式环境不注册任何监听
    new HeroDebugPanel();

    new PropertyController();

    new CollectiblePurchaser();

    new DragonWishFilter();
    publishTreasuredShopRecipes();

    new VirtualGoldBank();

    // 玩家相关事件监听：property 升级/重置 + setting 保存 + player info 刷新
    new PlayerInfoApi();
    new CheckInBoardApi();
    new PlayerPropertyApi();
    new PlayerSettingApi();
    new PlayerGamePresetApi();
    new PlayerHeroAwakeningApi();
    new AlipayApi();
    new ConductApi();
    new FeedbackApi();
    new PlayerStatsRadarApi();

    // 玩家语言统计：监听 player_language 事件，收到即发 GA4 并缓存供 mid-only-mode 查询
    new GA4PlayerLanguageTracker();

    // 客户端 HTTP 代理：服务端拿不到请求对象时（游廊对局），转交客户端代发白名单路径
    ApiHtmlProxy.Initialize();
    GameProbeProxy.Register();
    GameEndProxy.Register();
    HeroItemUsageApi.Register();
    LotteryRoundsApi.Register();
    HeroItemUsage.Initialize();
    GameStartProxy.Register();
    PlayerInfoProxy.Register();
    DailyTaskProxy.Register();
    CheckInBoardProxy.Register();
    PlayerWriteProxy.Register();
    AlipayProxy.Register();
    FeedbackProxy.Register();
    PlayerStatsRadarProxy.Register();
  }

  if (GameRules.AI == null) GameRules.AI = new AI();

  if (GameRules.GameConfig == null) GameRules.GameConfig = new GameConfig();

  if (GameRules.Option == null) GameRules.Option = new Option();

  if (GameRules.Lottery == null) GameRules.Lottery = new Lottery();

  if (GameRules.Event == null) GameRules.Event = new Event();

  if (GameRules.GoldXPFilter == null) GameRules.GoldXPFilter = new GoldXPFilter();

  if (GameRules.Treasure == null) GameRules.Treasure = new Treasure();

  if (GameRules.DailyTask == null) GameRules.DailyTask = new DailyTask();

  GameRules.WardSlot = new WardSlot();
}
