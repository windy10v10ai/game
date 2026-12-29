import { GamePresetCustomOptions, PlayerInfoDto, PointInfoDto } from '../vscripts/api/player';
import { CheckInBoardNetTableEntry } from './dto/check-in-board';
import { DailyTaskNetTableEntry, TaskCandidateDto } from './dto/daily-task';
import { LotteryDto } from './dto/lottery';
import { LotteryStatusDto } from './dto/lottery-status';

declare global {
  interface CustomNetTableDeclarations {
    player_tome_table: {
      [key: string]: { str?: number; agi?: number; int?: number };
    };
    difficulty_choice: {
      [playerId: string]: { difficulty: number };
    };
    game_options: {
      game_options: GameOptions;
      point_multiplier: {
        point_multiplier: number;
      };
    };
    game_difficulty: {
      all: { difficulty: number };
    };
    // 加载界面读取本地玩家已保存的按地图预设，key = playerId
    game_preset: {
      [playerId: string]: {
        dota?: { difficulty: number };
        hard?: { difficulty: number };
        custom?: { gameOptions: GamePresetCustomOptions };
      };
    };
    player_stats: {
      [playerId: string]: {
        steamId: string;
        heroDamage: number;
        damagereceived: number;
        healing: number;
        points: number;
        conductDelta: number;
        conductPoint: number;
        str: number;
        agi: number;
        int: number;
        towerKills: number;
        stuns: number;
        // 本局完成的每日任务，用于结算页展示明细；未完成则不下发
        dailyTask?: TaskCandidateDto;
      };
    };
    loading_status: {
      // snapshotDate 为离线快照导出日期（YYYY-MM-DD），仅在读取快照时下发
      // dedicated 为 1 表示启动器开的专用服，结算失败时由启动器上传，结算画面不提示积分未记录
      loading_status: { status: number; snapshotDate?: string; dedicated?: number };
    };
    launcher_room: {
      // entering 是启动器里还没进入游戏的玩家名，inGame 含主机
      launcher_room: { entering: string[]; inGame: number; maxPlayers: number };
    };
    // Per-player relay readiness and country, used to pick the website domain; key = playerId.
    api_route: {
      [playerId: string]: { channels: number; backupChannels: number; country: string };
    };
    server_env: {
      server_env: { is_local_host: number; is_dedicated: number; is_script_test: 0 | 1 };
    };
    treasured_shop: {
      [itemId: string]: TreasuredShopComponent;
    };
    ending_status: {
      ending_status: { status: number };
      ending_data: { winner_team_id: number };
    };
    player_table: {
      [steamAccountID: string]: PlayerInfoDto;
    };
    point_info: {
      [steamAccountID: string]: PointInfoDto[];
    };
    lottery_active_abilities: {
      [steamAccountID: string]: LotteryDto[];
    };
    lottery_passive_abilities: {
      [steamAccountID: string]: LotteryDto[];
    };
    lottery_passive_abilities_2: {
      [steamAccountID: string]: LotteryDto[];
    };
    lottery_status: {
      [steamAccountID: string]: LotteryStatusDto;
    };
    lottery_item: {
      [playerId: string]: {
        candidates: LotteryDto[];
        roundId: number;
        isAttributeTome: 0 | 1;
        isRefreshed: boolean;
        // 已使用会员积分刷新的次数；每个藏宝箱单独计算，新藏宝箱从 0 开始。
        paidRefreshCount: number;
        // 奖池档位（initial/default/premium/ultra）。命名为 poolType 而非 tier，避免与物品自身的 1~7 级 tier 混淆。
        poolType: string;
      };
    };
    // 被动技能书抽奖与遗忘（key = playerId）
    lottery_passive_tome: {
      [playerId: string]: {
        candidates: LotteryDto[];
        isRefreshed: boolean;
        // 已使用会员积分刷新的次数，每次使用技能书从 0 开始
        paidRefreshCount: number;
        // 遗忘选择窗口是否打开
        forgetting: boolean;
        // 被动技能书学到的被动，供遗忘技能书选择
        owned: string[];
      };
    };
    // 添加虚拟金币表定义
    player_virtual_gold: {
      [playerID: string]: {
        virtual_gold: number;
        transferred_back_total: number; // 从虚拟金币库转回的总金额
      };
    };
    // Bot 被动技能表
    bot_passive_abilities: {
      [playerID: string]: {
        passiveAbilityName1: string; // Bot 的第一个被动技能名称
        passiveAbilityName2: string; // Bot 的第二个被动技能名称
      };
    };
    alipay_order: {
      [steamAccountID: string]: AlipayOrderState;
    };
    // 随机抽选觉醒的当前候选集（API get-or-create 的权威候选），key = steamAccountID；清空时传 {}
    awaken_random: {
      [steamAccountID: string]: { candidates?: string[] };
    };
    // 英雄出生时自带的技能名（值为 1），key = 英雄实体索引，不含之后抽选、觉醒加上的技能
    hero_native_abilities: {
      [heroEntityIndex: string]: { [abilityName: string]: 1 };
    };
    // 每日任务：本局候选、本地选择与当日完成状态，key = playerId
    daily_task: {
      [playerId: string]: DailyTaskNetTableEntry;
    };
    // 每日任务局内实时进度，key = playerId。展示所需的星级/指标/目标值都在 daily_task 里且整局不变，
    // 这里只推每秒会变的当前值；taskId 不用于展示，只用于对齐数值归属，防止改选任务瞬间数字串号
    daily_task_progress: {
      [playerId: string]: { taskId: string; value: number };
    };
    // 痛苦魔方倒计时，nextSpawnTime 为下次刷新的游戏时间，0 表示在场
    tormentor_timer: {
      status: { nextSpawnTime: number; duration: number };
    };
    // 游戏内签到板：读取状态、本次签到状态与签到板内容，key = playerId，只在玩家打开签到界面后才有
    check_in_board: {
      [playerId: string]: CheckInBoardNetTableEntry;
    };
  }
}

export interface TreasuredShopComponent {
  name: string;
  id: number;
  cost: number;
  treasured: number;
  recipes?: number[][];
}

export type AlipayOrderStatus =
  | 'IDLE'
  | 'CREATING'
  | 'WAITING'
  | 'SUCCESS'
  | 'CLOSED'
  | 'FAILED'
  | 'ERROR'
  | 'RATE_LIMITED';

export interface AlipayOrderState {
  status: AlipayOrderStatus;
  outTradeNo?: string;
  qrCode?: string;
  totalAmount?: string;
  subject?: string;
  productCode?: string;
  quantity?: number;
  expiresAt?: string;
  errorMessage?: string;
  updatedAt: number;
  clientEpoch: number; // 客户端为本次订阅生成的递增编号；前端用它过滤旧订单残留
}

export interface GameOptions {
  multiplier_radiant: number;
  multiplier_dire: number;
  player_number_radiant: number;
  player_number_dire: number;
  tower_power_pct: number;
  respawn_time_pct: number;
  starting_gold_player: number;
  starting_gold_bot: number;
  max_level: number;
  force_random_hero: number;
  enable_player_attribute: number;
  mid_only_mode: number;
}
