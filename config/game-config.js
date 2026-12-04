(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.IronBastion = root.IronBastion || {};
    root.IronBastion.Config = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const WEAPONS = {
    gatling: {
      id: 'gatling',
      icon: '🔫',
      role: 'dps',
      color: 0xf59e0b,
      badgeColor: '#f59e0b',
      cost: 4,
      damage: 14,
      fireRate: 3.4, // shots/sec
      range: 24,
      projectileSpeed: 28,
      splash: 0,
      pierce: 0,
      slow: 0,
      chain: 0,
      desc: '高频连射，单点压制主力'
    },
    rocket: {
      id: 'rocket',
      icon: '🚀',
      role: 'aoe',
      color: 0xef4444,
      badgeColor: '#ef4444',
      cost: 6,
      damage: 38,
      fireRate: 0.9,
      range: 25,
      projectileSpeed: 18,
      splash: 2.8,
      pierce: 0,
      slow: 0,
      chain: 0,
      desc: '范围爆破，专克密集尸潮'
    },
    tesla: {
      id: 'tesla',
      icon: '⚡',
      role: 'chain',
      color: 0x38bdf8,
      badgeColor: '#38bdf8',
      cost: 6,
      damage: 20,
      fireRate: 1.5,
      range: 22,
      projectileSpeed: 36,
      splash: 0,
      pierce: 0,
      slow: 0,
      chain: 3,
      desc: '连锁电弧，同时电击3个目标'
    },
    frost: {
      id: 'frost',
      icon: '❄️',
      role: 'cc',
      color: 0x67e8f9,
      badgeColor: '#06b6d4',
      cost: 5,
      damage: 13,
      fireRate: 1.4,
      range: 23,
      projectileSpeed: 22,
      splash: 2.2,
      pierce: 0,
      slow: 0.42,
      chain: 0,
      desc: '范围减速42%，大幅延缓敌军'
    },
    laser: {
      id: 'laser',
      icon: '🔦',
      role: 'pierce',
      color: 0xc084fc,
      badgeColor: '#a855f7',
      cost: 7,
      damage: 30,
      fireRate: 1.35,
      range: 26,
      projectileSpeed: 42,
      splash: 0,
      pierce: 3,
      slow: 0,
      chain: 0,
      desc: '高能贯穿，直线穿透3名敌人'
    },
    ammo: {
      id: 'ammo',
      icon: '🔋',
      role: 'support',
      color: 0x22c55e,
      badgeColor: '#22c55e',
      cost: 5,
      damage: 0,
      fireRate: 0,
      range: 0,
      projectileSpeed: 0,
      splash: 0,
      pierce: 0,
      slow: 0,
      chain: 0,
      adjacentDmgBonus: 0.25, // 相邻炮塔伤害+25%（随星级提升）
      adjacentRateBonus: 0.15, // 相邻炮塔攻速+15%
      desc: '协同核心：上下左右相邻炮塔伤害+25%、攻速+15%'
    }
  };

  // 星级成长倍率（同级拖拽合成：1星->2星->3星->4星）
  const TIER_MULTIPLIERS = {
    1: 1.0,
    2: 2.15,
    3: 4.5,
    4: 9.2
  };

  // 肉鸽三选一词条（波次间隙弹出，支持激励视频“我全都要”）
  const AFFIXES = [
    {
      id: 'multishot',
      name: '多重齐射',
      icon: '🔥',
      rarity: 'epic',
      desc: '所有炮塔额外发射 +1 发弹道（伤害 75%）',
      apply: (mods) => { mods.extraProjectiles += 1; }
    },
    {
      id: 'atk_boost',
      name: '高爆装药',
      icon: '💥',
      rarity: 'rare',
      desc: '全军炮塔基础伤害 +28%',
      apply: (mods) => { mods.damageMult += 0.28; }
    },
    {
      id: 'rate_boost',
      name: '液压超频',
      icon: '⚙️',
      rarity: 'rare',
      desc: '全军炮塔攻击速度 +24%',
      apply: (mods) => { mods.fireRateMult += 0.24; }
    },
    {
      id: 'crit_protocol',
      name: '弱点锁定',
      icon: '🎯',
      rarity: 'epic',
      desc: '暴击率 +20%，暴击伤害提升至 220%',
      apply: (mods) => { mods.critChance += 0.20; mods.critMult = Math.max(mods.critMult, 2.2); }
    },
    {
      id: 'pierce_all',
      name: '穿甲钨芯',
      icon: '🗡️',
      rarity: 'rare',
      desc: '所有实弹额外穿透 +1 名敌人',
      apply: (mods) => { mods.bonusPierce += 1; }
    },
    {
      id: 'burn_ammo',
      name: '燃烧白磷弹',
      icon: '🌋',
      rarity: 'epic',
      desc: '命中附加灼烧，每秒造成目标 8% 最大生命伤害（Boss 减半）',
      apply: (mods) => { mods.burnDpsPct += 0.08; }
    },
    {
      id: 'repair_armor',
      name: '战地抢修队',
      icon: '🛠️',
      rarity: 'common',
      desc: '立即恢复堡垒 35% 生命，且最大生命 +25%',
      apply: (mods, state) => {
        mods.maxHpMult += 0.25;
        if (state) {
          state.maxHp = Math.round(state.baseMaxHp * mods.maxHpMult);
          state.hp = Math.min(state.maxHp, state.hp + Math.round(state.maxHp * 0.35));
        }
      }
    },
    {
      id: 'gold_rush',
      name: '战利品掠夺',
      icon: '💰',
      rarity: 'common',
      desc: '立即获得 12 局内军费，击杀金币产出 +30%',
      apply: (mods, state) => {
        mods.goldMult += 0.30;
        if (state) state.battleGold += 12;
      }
    },
    {
      id: 'splash_expand',
      name: '震荡冲击波',
      icon: '💣',
      rarity: 'rare',
      desc: '所有爆炸与冰霜范围 +40%',
      apply: (mods) => { mods.splashMult += 0.40; }
    }
  ];

  // 敌人模板
  const ENEMIES = {
    grunt: {
      id: 'grunt',
      hp: 42,
      speed: 2.35,
      damage: 8,
      reward: 2,
      radius: 0.55,
      color: 0x65a30d,
      scale: 1.0
    },
    runner: {
      id: 'runner',
      hp: 28,
      speed: 3.9,
      damage: 6,
      reward: 2,
      radius: 0.48,
      color: 0xf97316,
      scale: 0.88
    },
    shield: {
      id: 'shield',
      hp: 115,
      speed: 1.55,
      damage: 14,
      reward: 4,
      radius: 0.72,
      color: 0x64748b,
      scale: 1.25
    },
    spitter: {
      id: 'spitter',
      hp: 55,
      speed: 2.0,
      damage: 12,
      reward: 3,
      radius: 0.58,
      color: 0x84cc16,
      scale: 1.05
    },
    boss: {
      id: 'boss',
      hp: 1250,
      speed: 1.05,
      damage: 38,
      reward: 25,
      radius: 1.35,
      color: 0xdc2626,
      scale: 2.1,
      isBoss: true
    }
  };

  // 关卡设计：
  // 第1关：必爽过（买量首局正反馈）
  // 第2关：引入重装盾兵与协同摆位教学
  // 第3关：商业化首个软卡点（触发局外升级/激励视频扩格或全选）
  // 第4关：高密度尸潮割草爽感
  // 第5关：强压迫 Boss 战（触发免广告卡/核弹清屏/核心养成锚点）
  const STAGES = [
    {
      stage: 1,
      name: '前沿哨站',
      hpScale: 3.2,
      startGold: 14,
      waves: [
        { count: 10, interval: 0.95, mix: ['grunt', 'grunt', 'runner'] },
        { count: 15, interval: 0.78, mix: ['grunt', 'runner', 'grunt'] },
        { count: 20, interval: 0.65, mix: ['grunt', 'runner', 'shield'] },
        { count: 18, interval: 0.65, mix: ['grunt', 'runner', 'shield'], boss: true }
      ],
      clearRewardGold: 180,
      clearRewardGems: 30
    },
    {
      stage: 2,
      name: '废弃高架桥',
      hpScale: 7.0,
      startGold: 15,
      waves: [
        { count: 14, interval: 0.8, mix: ['grunt', 'runner', 'shield'] },
        { count: 18, interval: 0.68, mix: ['grunt', 'spitter', 'runner', 'shield'] },
        { count: 24, interval: 0.56, mix: ['runner', 'shield', 'spitter', 'grunt'] },
        { count: 22, interval: 0.58, mix: ['shield', 'spitter', 'runner'], boss: true }
      ],
      clearRewardGold: 260,
      clearRewardGems: 40
    },
    {
      stage: 3,
      name: '炼油厂防线',
      hpScale: 13.5,
      startGold: 16,
      waves: [
        { count: 16, interval: 0.72, mix: ['grunt', 'shield', 'runner'] },
        { count: 22, interval: 0.60, mix: ['runner', 'shield', 'spitter'] },
        { count: 28, interval: 0.50, mix: ['shield', 'spitter', 'runner', 'grunt'] },
        { count: 26, interval: 0.52, mix: ['shield', 'spitter', 'runner'], boss: true }
      ],
      clearRewardGold: 360,
      clearRewardGems: 55
    },
    {
      stage: 4,
      name: '核电站外围',
      hpScale: 20.0,
      startGold: 18,
      waves: [
        { count: 20, interval: 0.64, mix: ['runner', 'shield', 'spitter'] },
        { count: 26, interval: 0.52, mix: ['shield', 'spitter', 'runner'] },
        { count: 32, interval: 0.44, mix: ['runner', 'shield', 'spitter'] },
        { count: 30, interval: 0.46, mix: ['shield', 'spitter', 'runner'], boss: true }
      ],
      clearRewardGold: 480,
      clearRewardGems: 75
    },
    {
      stage: 5,
      name: '末日核心堡垒',
      hpScale: 28.0,
      startGold: 20,
      waves: [
        { count: 24, interval: 0.56, mix: ['runner', 'shield', 'spitter'] },
        { count: 30, interval: 0.46, mix: ['shield', 'spitter', 'runner'] },
        { count: 36, interval: 0.40, mix: ['shield', 'spitter', 'runner'] },
        { count: 34, interval: 0.42, mix: ['shield', 'spitter', 'runner'], boss: true }
      ],
      clearRewardGold: 680,
      clearRewardGems: 120
    }
  ];

  // 局外科技树（长线留存 & 金币回收）
  const META_UPGRADES = [
    {
      id: 'atk',
      name: '炮管膛线强化',
      icon: '⚔️',
      desc: '全炮塔基础伤害 +12% / 级',
      baseCost: 80,
      costGrowth: 1.48,
      maxLevel: 20,
      perLevel: 0.12
    },
    {
      id: 'hp',
      name: '复合装甲底盘',
      icon: '🛡️',
      desc: '堡垒最大生命 +18% / 级',
      baseCost: 70,
      costGrowth: 1.45,
      maxLevel: 20,
      perLevel: 0.18
    },
    {
      id: 'gold',
      name: '后勤补给线',
      icon: '💰',
      desc: '开局军费 +2 / 级',
      baseCost: 110,
      costGrowth: 1.6,
      maxLevel: 10,
      perLevel: 2
    },
    {
      id: 'crit',
      name: '火控雷达芯片',
      icon: '🎯',
      desc: '全军初始暴击率 +4% / 级',
      baseCost: 120,
      costGrowth: 1.55,
      maxLevel: 10,
      perLevel: 0.04
    }
  ];

  // 商业化配置（IAA + IAP 混变点位）
  const MONETIZATION = {
    adSlots: {
      refresh_shop: { label: '免费刷新商店', rewardDesc: '刷新3件高级装备' },
      unlock_cell: { label: '扩容战车格位', rewardDesc: '本局永久解锁2个锁死格位' },
      take_all_affix: { label: '我全都要', rewardDesc: '一次性获得全部3个强化词条' },
      revive_nuke: { label: '核弹清屏复活', rewardDesc: '清空全场敌人并恢复70%堡垒生命' },
      double_reward: { label: '双倍结算奖励', rewardDesc: '本局金币与钻石收益翻倍' }
    },
    iapPacks: [
      {
        id: 'ad_free_card',
        name: '终身免广告特权卡',
        priceCNY: 30,
        badge: '最热销',
        desc: '永久跳过全部激励视频，直接领全部广告奖励 + 每日领 100 钻石',
        rewards: { adFree: true, gems: 300, gold: 500 }
      },
      {
        id: 'starter_pack',
        name: '首充钢铁战神包',
        priceCNY: 6,
        badge: '10倍返利',
        desc: '立即获得 800 金币 + 180 钻石 + 全军永久伤害 +15%',
        rewards: { gold: 800, gems: 180, starterBuff: true }
      },
      {
        id: 'gem_chest',
        name: '指挥官补给箱',
        priceCNY: 18,
        badge: '超值',
        desc: '立即获得 2000 金币 + 450 钻石',
        rewards: { gold: 2000, gems: 450 }
      }
    ]
  };

  return {
    GRID_COLS: 5,
    GRID_ROWS: 3,
    INITIAL_UNLOCKED_CELLS: 9, // 初始解锁中间 3x3，两侧6格可通过军费或激励视频解锁
    BASE_FORTRESS_HP: 220,
    SHOP_REFRESH_COST: 2,
    CELL_UNLOCK_GOLD_COST: 6,
    WEAPONS,
    TIER_MULTIPLIERS,
    AFFIXES,
    ENEMIES,
    STAGES,
    META_UPGRADES,
    MONETIZATION
  };
});
