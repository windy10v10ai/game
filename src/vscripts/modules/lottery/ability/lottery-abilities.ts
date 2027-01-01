import { Tier } from '../shared/tier';

/**
 * 技能列表，Tier 5-1
 * 确保概率从低到高排列
 */
export const abilityTiersActive: Tier[] = [
  {
    level: 5,
    names: [
      // 主动技能
      // 大招
      'abaddon_borrowed_time', // 回光返照
      'alchemist_chemical_rage', // 化学狂暴
      'life_stealer_rage', // 狂暴
      'marci_unleash', // 怒拳破
      // 小技能
      'dark_willow_shadow_realm', // 暗影之境
    ],
  },
  {
    level: 4,
    names: [
      // 主动技能
      // 大招
      'juggernaut_omni_slash', // 无敌斩
      'sven_gods_strength', // 神之力量
      'legion_commander_duel', // 决斗
      'mars_bulwark', // 护身甲盾
      'faceless_void_time_zone', // 逆转时空
      'doom_bringer_doom_awakened', // 末日
      'puck_dream_coil', // 梦境缠绕
      'windrunner_whirlwind_custom', // 风行者 旋风

      // 小技能
      'antimage_counterspell', // 法术反制
      'marci_bodyguard', // 护卫术
      'magnataur_empower', // 授予力量

      // 自定义技能
      'imba_chaos_knight_phantasm', // 混沌之军
      'bloodseeker_blood_mist2', // 血魔 血雾
      'ability_trigger_on_active', //紫蝴蝶
      'brewmaster_drunken_boxing', // 酒仙 醉拳
      'ability_fate_roulette', // 命运轮盘
    ],
  },
  {
    level: 3,
    names: [
      // 主动技能
      // 大招
      'shadow_shaman_mass_serpent_ward', // 群蛇守卫
      'necrolyte_reapers_scythe', // 死神镰刀
      'storm_spirit_ball_lightning', // 球状闪电
      'slark_shadow_dance', // 暗影之舞
      'brewmaster_primal_split_lua', // 元素分离 改
      // 'dragon_knight_elder_dragon_form', //变龙 近战选择有问题
      'elder_titan_earth_splitter', // 上古巨神 裂地沟壑
      'void_spirit_astral_step', // 太虚之径
      'lich_chain_frost', // 连环霜冻
      'jakiro_macropyre', // 烈焰焚身
      'axe_culling_blade', // 淘汰之刃
      'treant_overgrowth', // 疯狂生长
      'zuus_thundergods_wrath', // 雷神之怒
      'crystal_maiden_freezing_field', // 极寒领域
      'enigma_black_hole', // 黑洞
      'phantom_assassin_blur', // 魅影无形
      'furion_teleportation', // 自然传送

      // 小技能
      'gyrocopter_flak_cannon', // 高射火炮
      'dark_willow_bramble_maze', // 荆棘迷宫
      'ember_spirit_sleight_of_fist', // 无影拳
      'shredder_whirling_death', // 死亡旋风
      'tidehunter_kraken_shell', // 海妖外壳
      'earthshaker_enchant_totem', // 强化图腾
      'dark_seer_vacuum', // 真空

      // 自定义技能
      'clinkz_burning_barrage2', // 炽烈火雨
      'ancient_apparition_freezing_aura', // 极寒光环
      'special_bonus_unique_sniper_assassinate_upgrade', // 狙击 觉醒群体暗杀
    ],
  },
  {
    level: 2,
    names: [
      // 主动技能
      // 大招
      'tidehunter_ravage', // 毁灭
      'bounty_hunter_track_awaken', // 追踪术（觉醒，自动施放）
      'lion_finger_of_death', // 死亡一指
      'silencer_global_silence', // 全领域禁默
      'winter_wyvern_winters_curse', // 寒冬诅咒
      'kunkka_ghostship', // 幽灵船
      'pangolier_gyroshell', // 地雷滚滚
      'tinker_rearm_lua', // 再装填
      'batrider_flaming_lasso', // 燃烧枷锁
      'dazzle_bad_juju', // 邪能
      'omniknight_guardian_angel', // 守护天使
      'chen_hand_of_god', // 上帝之手

      // 小技能
      // 'warlock_fatal_bonds', // 致命连接（计算量大可能导致游戏崩溃）
      'lion_impale', // 裂地尖刺
      'sven_storm_bolt', // 风暴之拳 斯温
      'omniknight_repel', // 咸鱼恩赐
      'templar_assassin_refraction', // 圣堂刺客 折光
      'tinker_defense_matrix', // 防御矩阵
      'centaur_double_edge', // 双刃剑
      'axe_berserkers_call', // 狂战士之吼
      'faceless_void_chronosphere', // 时间结界
      'tidehunter_anchor_smash', // 锚击
      'primal_beast_trample', // 踏
      'mars_gods_rebuke', // 神之遣戒
      'antimage_blink', // 闪烁
      'abyssal_underlord_firestorm', // 火焰风暴
      'obsidian_destroyer_objurgation', // 责难
      'magnataur_reverse_polarity', // 两级反转
      'bloodseeker_bloodrage', // 血怒
      'batrider_firefly', // 火焰飞行
      'pugna_nether_blast', // 幽冥爆轰
      'undying_decay', // 不朽尸王 腐朽
      'mirana_starfall', // 群星风暴
      'jakiro_dual_breath', // 冰火交加
      'jakiro_ice_path', // 冰封路径
      'monkey_king_boundless_strike', // 棒击大地
      'earthshaker_fissure', // 沟壑
      'mirana_arrow', // 月神之箭

      // 自定义技能
      'lina_flame_cloak2', // 火女 腾焰斗篷
      'dazzle_rain_of_vermin', // 诅咒之雨
      'alchemist_berserk_potion2', // 炼金 狂暴药剂
      'pudge_meat_hook_lua', // 屠夫 觉醒肉钩
    ],
  },
  {
    level: 1,
    names: [
      // 主动技能
      // 大招
      'centaur_stampede', // 奔袭冲撞
      'bloodseeker_rupture', // 割裂
      'queenofpain_sonic_wave', // 超声冲击波
      'earthshaker_echo_slam', // 回音击
      'witch_doctor_death_ward', // 死亡守卫
      'slardar_amplify_damage', // 侵蚀雾霭 点灯
      'medusa_stone_gaze', // 石化凝视

      // 小技能
      'lina_light_strike_array', // 光击阵
      // 'ringmaster_impalement', // 尖刀戏
      'dazzle_shadow_wave', // 暗影波
      'skywrath_mage_arcane_bolt', // 天怒奥法鹰隼
      'kunkka_torrent', // 洪流
      'leshrac_split_earth', // 撕裂大地
      'witch_doctor_paralyzing_cask', // 麻痹药剂
      'templar_assassin_meld', // 圣堂刺客 隐匿
      'bounty_hunter_wind_walk', // 暗影步
      'alchemist_acid_spray', // 酸雾
      'treant_living_armor', // 活体护甲
      'witch_doctor_maledict', // 诅咒
      'rattletrap_rocket_flare', // 照明火箭
      // 'tinker_heat_seeking_missile', // 热导飞弹：玩家反馈施放后无伤害，原版已改为隐藏技能，暂移出抽选池
      'ancient_apparition_ice_vortex', // 冰霜漩涡
      'shadow_shaman_voodoo', // 妖术
      'lich_frost_armor', // 霜冻护甲
      'crystal_maiden_crystal_nova', // 冰霜新星
      'crystal_maiden_frostbite', // 冰封禁制
      // 'luna_lucent_beam', // 月光
      'magnataur_shockwave', // 震荡波
      'lich_death_charge', // 献身
      'treant_natures_grasp', // 自然卷握

      // 自定义技能
      'arc_warden_scepter2', // 人工神符
    ],
  },
];

export const abilityTiersPassive: Tier[] = [
  {
    level: 5,
    names: [
      // 被动技能
      'muerta_gunslinger', // 神枪在手
      'slark_essence_shift', // 能量转移

      // 法球/开关技能
      'winter_wyvern_arctic_burn', // 严寒灼烧

      // 自定义技能
      'batrider_smoldering_resin2', // 蝙蝠骑士 树脂
      'jakiro_double_trouble2', // 双头龙 天生一对
    ],
  },
  {
    level: 4,
    names: [
      // 被动技能
      'faceless_void_time_lock', // 时间锁定
      'dazzle_good_juju', // 善咒
      'templar_assassin_psi_blades', // 灵能之刃
      // 'luna_moon_glaive', // 月刃：与天生一对等交互有 bug 且极卡，已移出抽选池
      'phantom_assassin_coup_de_grace', // 恩赐解脱
      'slardar_bash', // 深海重击
      'clinkz_infernal_shred2', // 克林克兹先天 地狱之裂
      'shadow_demon_menace', // 暗影恶魔 威胁

      // 法球/开关技能
      'medusa_split_shot', // 分裂箭

      // 自定义技能
      'spectre_dispersion2', // 幽鬼 折射改
      'dark_seer_normal_punch2', // 普通一拳
      'ogre_magi_multicast_lua', // 多重施法
      'leshrac_defilement2', // 大肆污染 拉席克
      'tinker_eureka2', // 修补匠 尤里卡！
      'rubick_curiosity2', // 拉比克 先天 奇心

      'ability_trigger_learned_skills', //蓝蝴蝶
      'ability_trigger_on_cast', //红蝴蝶
      'ability_trigger_on_attacked', //金蝴蝶
    ],
  },
  {
    level: 3,
    names: [
      // 被动技能
      'riki_innate_backstab', // 力丸 背刺
      'elder_titan_natural_order', // 自然秩序 降低魔抗不生效
      'muerta_supernatural', // 琼英碧灵 超自然
      'dawnbreaker_luminosity', // 熠熠生辉
      'earthshaker_aftershock', // 余震
      'chaos_knight_chaos_strike', // 混沌一击
      'riki_backstab', // 刀光谍影
      'weaver_geminate_attack', // 连击
      'spectre_desolate', // 荒芜
      'brewmaster_fire_phase', // 永久相位
      'juggernaut_blade_dance', // 剑舞
      'tiny_grow', // 长大
      'sven_great_cleave', // 巨力挥舞
      'silencer_glaives_of_wisdom', // 智慧之刃
      'tiny_insurmountable', // 小小 不可逾越
      'drow_ranger_trueshot', // 精准光环
      // 'death_prophet_witchcraft', // 死亡先知 巫术精研 因为卡顿删除

      // 法球/开关技能
      'omniknight_hammer_of_purity', // 纯洁之锤

      // 自定义技能
      'dragon_knight_dragon_blood2', // 龙骑 龙族血统
      'primal_beast_colossal2', // 獸 庞
      'morphling_ebb_and_flow2', // 变体精灵 潮涨潮落
      'silencer_brain_drain2', // 沉默术士 默默受苦
      'sven_wrath_of_god2', // 斯文 神之愤怒
      'centaur_sturdy', // 人马 不屈
      'ancient_apparition_frost_orb', // 冰霜法球
      'crystal_maiden_ice_explosion', // 冰女 冰暴
      'ability_trigger_on_move', //橙影蝴蝶
      'ability_trigger_on_spell_reflect', //绿蝴蝶
      'ability_charge_damage', //青蝴蝶
    ],
  },
  {
    level: 2,
    names: [
      // 被动技能
      'shredder_reactive_armor', // 活性活甲
      'nevermore_dark_lord', // 魔王降临
      'nevermore_necromastery', // 影魔 支配死灵
      'tusk_bitter_chill', // 巨牙 严寒
      'ursa_fury_swipes', // 怒意狂击
      'vengefulspirit_command_aura', // 复仇光环
      'bloodseeker_thirst', // 焦渴
      'rubick_arcane_supremacy', // 奥术至尊
      'monkey_king_jingu_mastery', // 如意棒法
      'skeleton_king_mortal_strike', // 本命一击
      'abyssal_underlord_atrophy_aura', // 衰退光环
      // 'obsidian_destroyer_equilibrium', // 精华变迁
      'abaddon_frostmourne', // 魔霭诅咒
      'lycan_feral_impulse', // 野性驱使
      'axe_counter_helix', // 反击螺旋
      'centaur_return', // 人马 反伤
      'necrolyte_heartstopper_aura', // 竭心光环
      'drow_ranger_marksmanship', // 射手天赋
      'undying_ceaseless_dirge', // 不朽尸王 挽歌犹唱
      'nyx_assassin_neuro_sting', // 司夜刺客 法力燃烧
      'zuus_static_field', // 宙斯 静电场
      'furion_spirit_of_the_forest', // 先知 丛林之魂
      'magnataur_solid_core', // 马格纳斯 坚固核心
      'medusa_mana_shield', // 魔法盾
      'luna_lunar_blessing', // 露娜 月之祝福
      'bloodseeker_sanguivore', // 血魔 食血动物
      'bounty_hunter_jinada', // 忍术
      'antimage_mana_break', // 法力损毁
      'lina_fiery_soul', // 炽魂
      'alchemist_goblins_greed2', // 贪婪
      'pudge_innate_graft_flesh', // 腐肉堆积

      // 单位技能
      'frostbitten_golem_time_warp_aura', // 萨满 时间扭曲光环

      // 法球/开关技能
      'doom_bringer_infernal_blade', // 阎刃
      'viper_poison_attack', // 毒性攻击
      'tusk_walrus_punch', //海象神拳
      'kunkka_tidebringer', // 潮汐使者 水刀
      'mirana_celestial_quiver', // 米拉娜 天界箭袋

      // 自定义技能
      'sniper_keen_scope2', // 狙击手 基恩瞄准镜
      'ursa_maul2', // 拍拍 暴烈之爪 +攻击
      'axe_one_man_army2', // 斧王 一人成军
      'dark_seer_quick_wit2', // 才思敏捷
      'rubick_might_and_magus2', // 拉比克 力量与魔法
    ],
  },
  {
    level: 1,
    names: [
      // 被动技能
      'ancient_apparition_bone_chill2', // 冰魂 先天 刺骨严寒
      'huskar_berserkers_blood', // 狂战士之血
      'night_stalker_hunter_in_the_night', // 暗夜猎影
      'legion_commander_moment_of_courage', // 勇气之霎
      'phoenix_dying_light', // 凤凰 消逝之光
      'pangolier_fortune_favors_the_bold', // 滚滚 天佑勇者
      'enchantress_untouchable', // 不可侵犯
      'spirit_breaker_greater_bash', // 巨力重击
      'sniper_headshot', // 爆头
      'razor_storm_surge', // 风暴涌动
      'troll_warlord_fervor', // 热血战魂
      'visage_gravekeepers_cloak', // 陵卫斗篷
      // 'life_stealer_ghoul_frenzy', // 尸鬼狂怒
      'viper_corrosive_skin', // 腐蚀皮肤
      'rubick_null_field', // 失效立场
      'pangolier_lucky_shot', // 幸运一击
      'faceless_void_backtrack2', // 虚空 回到过去
      'gyrocopter_afterburner', // 矮人直升机 加力燃烧器
      'omniknight_degen_aura', // 全能骑士 退化光环
      'legion_commander_outfight_them', // 军团指挥官 迎难而战
      'crystal_maiden_brilliance_aura', // 奥术光环 冰女

      // 法球/开关技能
      'drow_ranger_frost_arrows', // 霜冻之箭
      'enchantress_impetus', // 推进
      'ancient_apparition_chilling_touch', // 极寒之触
      'slark_saltwater_shiv', // 海浪短刀

      // 单位技能
      'kobold_taskmaster_speed_aura', // 狗头人 速度光环
      'black_drake_magic_amplification_aura', // 黑蜉蝣 魔法增强光环

      // 自定义技能
      'abyssal_underlord_firestorm2', // 火雨降临
      'bounty_hunter_cutpurse2', // 赏金 妙手空空 技能偷钱
      'abyssal_underlord_malice_aura', // 怨念光环
      'crystal_maiden_glacial_guard2', // 冰女 先天 冰川护体
    ],
  },
];

// 蝴蝶系列被动过强，bot 抽到会严重影响玩家体验，需从 bot 抽取池中排除
export const butterflyPassiveAbilities = [
  'ability_trigger_on_active', // 紫蝴蝶
  'ability_trigger_learned_skills', // 蓝蝴蝶
  'ability_trigger_on_spell_reflect', // 绿蝴蝶
  'ability_charge_damage', // 青蝴蝶
  'ability_trigger_on_cast', // 红蝴蝶
  'ability_trigger_on_attacked', // 金蝴蝶
  'ability_trigger_on_move', // 橙影蝴蝶
];

// 英雄自带技能与抽选技能叠加会出 bug 或过强时，该英雄不会抽到对应技能
// 月刃每次弹射都算完整攻击，会反复触发攻击类被动，额外攻击又带出新的弹射，叠成无限攻击
export const heroAbilityConflicts: Record<string, string[]> = {
  // 觉醒版靠隐藏的原版追踪术实现效果，两者同时持有会互相覆盖
  bounty_hunter_track: ['bounty_hunter_track_awaken'],
  luna_moon_glaive: [
    'jakiro_double_trouble2', // 天生一对
    'faceless_void_time_lock', // 时间锁定
    'weaver_geminate_attack', // 连击
    'muerta_gunslinger', // 神枪在手
    'medusa_split_shot', // 分裂箭
    'ability_trigger_learned_skills', // 蓝蝴蝶
  ],
};
