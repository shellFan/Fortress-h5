(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.IronBastion = root.IronBastion || {};
    root.IronBastion.Config = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // 5大主动协同技能 + 主枪线
  const SKILLS = {
    gun: {
      id: 'gun',
      name: '重装机枪',
      tag: '核心主炮',
      color: '#f59e0b',
      hex: 0xf59e0b,
      maxLevel: 8
    },
    thermo: {
      id: 'thermo',
      name: '温压弹',
      tag: '火焰爆破',
      color: '#ef4444',
      hex: 0xef4444,
      cooldown: 4.0,
      damage: 78,
      radius: 3.4,
      burnDps: 24,
      maxLevel: 5
    },
    frost: {
      id: 'frost',
      name: '冰暴发生器',
      tag: '范围冰冻',
      color: '#06b6d4',
      hex: 0x38bdf8,
      cooldown: 5.2,
      damage: 48,
      radius: 3.8,
      slow: 0.55,
      freezeSec: 1.5,
      maxLevel: 5
    },
    laser: {
      id: 'laser',
      name: '高能射线',
      tag: '纵深贯穿',
      color: '#a855f7',
      hex: 0xc084fc,
      cooldown: 4.8,
      damage: 96,
      width: 1.5,
      maxLevel: 5
    },
    car: {
      id: 'car',
      name: '装甲战车',
      tag: '全线碾压',
      color: '#22c55e',
      hex: 0x22c55e,
      cooldown: 6.0,
      damage: 92,
      width: 2.2,
      knockback: 3.6,
      maxLevel: 5
    },
    lightning: {
      id: 'lightning',
      name: '电磁连锁',
      tag: '高压弹射',
      color: '#3b82f6',
      hex: 0x60a5fa,
      cooldown: 3.6,
      damage: 54,
      chains: 5,
      maxLevel: 5
    }
  };

  // 局内升级三选一池（按条件动态解锁，还原《向僵尸开炮》越打越爽的构筑感）
  const UPGRADE_CARDS = [
    // 主枪线核心进化
    {
      id: 'gun_multishot',
      skillId: 'gun',
      name: '齐射弹道 +1',
      rarity: 'gold',
      desc: '主枪线每次额外并发 +1 发子弹，火力覆盖面大增',
      maxPicks: 3,
      apply: (s) => { s.gun.multishot += 1; s.skillLevels.gun++; }
    },
    {
      id: 'gun_burst',
      skillId: 'gun',
      name: '连发弹匣 +1',
      rarity: 'gold',
      desc: '每次射击连续发射 +1 轮子弹，倾泻密集弹幕',
      maxPicks: 2,
      apply: (s) => { s.gun.burst += 1; s.skillLevels.gun++; }
    },
    {
      id: 'gun_split',
      skillId: 'gun',
      name: '破片分裂弹',
      rarity: 'gold',
      desc: '主枪子弹命中后向四周分裂 4 枚高爆破片（清屏神技）',
      maxPicks: 2,
      apply: (s) => { s.gun.splitCount += 4; s.skillLevels.gun++; }
    },
    {
      id: 'gun_pierce',
      skillId: 'gun',
      name: '钨芯穿甲弹',
      rarity: 'purple',
      desc: '主枪子弹穿透 +2 名僵尸，且基础伤害 +25%',
      maxPicks: 3,
      apply: (s) => { s.gun.pierce += 2; s.gun.damageMult += 0.25; s.skillLevels.gun++; }
    },
    {
      id: 'gun_fire',
      skillId: 'gun',
      name: '高爆燃烧弹',
      rarity: 'purple',
      desc: '主枪命中触发小范围爆炸并附加持续灼烧',
      maxPicks: 2,
      apply: (s) => { s.gun.explosiveRadius += 1.35; s.gun.burnDps += 18; s.skillLevels.gun++; }
    },
    {
      id: 'gun_rapid',
      skillId: 'gun',
      name: '液压超频枪管',
      rarity: 'blue',
      desc: '主枪射速 +30%，暴击率 +10%',
      maxPicks: 3,
      apply: (s) => { s.gun.fireRateMult += 0.30; s.gun.critChance += 0.10; s.skillLevels.gun++; }
    },

    // 解锁 & 升级 5 大主动技能
    {
      id: 'unlock_thermo',
      skillId: 'thermo',
      name: '温压弹',
      rarity: 'purple',
      desc: '周期发射重型温压弹，大范围爆破并点燃焦土',
      isUnlock: true,
      maxPicks: 1,
      apply: (s) => { s.skillLevels.thermo = 1; }
    },
    {
      id: 'up_thermo',
      skillId: 'thermo',
      name: '超载温压弹',
      rarity: 'purple',
      requiresSkill: 'thermo',
      desc: '温压弹伤害 +50%，爆炸范围 +30%，额外连发 +1 枚',
      maxPicks: 3,
      apply: (s) => { s.skillLevels.thermo++; s.skillMods.thermoCount += 1; s.skillMods.thermoDmg += 0.5; }
    },
    {
      id: 'unlock_frost',
      skillId: 'frost',
      name: '冰暴发生器',
      rarity: 'blue',
      desc: '在尸潮最密集处降下冰雹风暴，大范围冻结减速',
      isUnlock: true,
      maxPicks: 1,
      apply: (s) => { s.skillLevels.frost = 1; }
    },
    {
      id: 'up_frost',
      skillId: 'frost',
      name: '极寒冰风暴',
      rarity: 'purple',
      requiresSkill: 'frost',
      desc: '冰暴范围 +35%，伤害 +55%，冷却缩短 20%',
      maxPicks: 3,
      apply: (s) => { s.skillLevels.frost++; s.skillMods.frostDmg += 0.55; s.skillMods.frostCd *= 0.8; }
    },
    {
      id: 'unlock_laser',
      skillId: 'laser',
      name: '高能射线',
      rarity: 'purple',
      desc: '发射纵深穿透离子光束，瞬间扫平一整列尸潮',
      isUnlock: true,
      maxPicks: 1,
      apply: (s) => { s.skillLevels.laser = 1; }
    },
    {
      id: 'up_laser',
      skillId: 'laser',
      name: '双束超新星射线',
      rarity: 'gold',
      requiresSkill: 'laser',
      desc: '高能射线伤害 +55%，光束数量 +1 道',
      maxPicks: 3,
      apply: (s) => { s.skillLevels.laser++; s.skillMods.laserCount += 1; s.skillMods.laserDmg += 0.55; }
    },
    {
      id: 'unlock_car',
      skillId: 'car',
      name: '装甲战车',
      rarity: 'purple',
      desc: '呼叫重装战车沿公路全速冲锋，碾压并大幅击退敌人',
      isUnlock: true,
      maxPicks: 1,
      apply: (s) => { s.skillLevels.car = 1; }
    },
    {
      id: 'up_car',
      skillId: 'car',
      name: '钢铁洪流车队',
      rarity: 'gold',
      requiresSkill: 'car',
      desc: '每次额外出动 +1 辆装甲战车，碾压伤害 +45%',
      maxPicks: 3,
      apply: (s) => { s.skillLevels.car++; s.skillMods.carCount += 1; s.skillMods.carDmg += 0.45; }
    },
    {
      id: 'unlock_lightning',
      skillId: 'lightning',
      name: '电磁连锁',
      rarity: 'blue',
      desc: '释放高压电磁脉冲，在尸潮间连续跳跃电击 5 个目标',
      isUnlock: true,
      maxPicks: 1,
      apply: (s) => { s.skillLevels.lightning = 1; }
    },
    {
      id: 'up_lightning',
      skillId: 'lightning',
      name: '雷暴矩阵',
      rarity: 'purple',
      requiresSkill: 'lightning',
      desc: '电弧连锁目标 +3，伤害 +50%，冷却缩短 18%',
      maxPicks: 3,
      apply: (s) => { s.skillLevels.lightning++; s.skillMods.lightningChains += 3; s.skillMods.lightningDmg += 0.5; }
    },
    {
      id: 'wall_repair',
      skillId: 'gun',
      name: '防线紧急抢修',
      rarity: 'blue',
      desc: '立即恢复防线 35% 耐久，最大耐久 +20%',
      maxPicks: 2,
      apply: (s) => {
        s.maxHp = Math.round(s.maxHp * 1.2);
        s.hp = Math.min(s.maxHp, s.hp + Math.round(s.maxHp * 0.35));
      }
    }
  ];

  // 敌人模板
  const ENEMIES = {
    zombie: { id: 'zombie', name: '行尸', hp: 52, speed: 2.05, damage: 10, xp: 14, radius: 0.56, color: 0x5c8a3c, scale: 1.0 },
    runner: { id: 'runner', name: '狂暴犬尸', hp: 34, speed: 3.45, damage: 8, xp: 14, radius: 0.46, color: 0xd97706, scale: 0.85 },
    brute: { id: 'brute', name: '重装防暴尸', hp: 165, speed: 1.35, damage: 18, xp: 28, radius: 0.78, color: 0x475569, scale: 1.32 },
    hazmat: { id: 'hazmat', name: '毒液防化尸', hp: 78, speed: 1.85, damage: 14, xp: 20, radius: 0.58, color: 0xa3e635, scale: 1.06 },
    boss: { id: 'boss', name: '暴君毁灭者', hp: 2200, speed: 0.92, damage: 45, xp: 140, radius: 1.45, color: 0xdc2626, scale: 2.25, isBoss: true }
  };

  // 5 关递进（单局 5 波连续高压割草，不需要繁琐点“开始下一波”，全自动连贯推进！）
  const STAGES = [
    {
      stage: 1,
      name: '1号公路检查站',
      hpScale: 1.0,
      waves: [
        { count: 16, interval: 0.65, mix: ['zombie', 'zombie', 'runner'] },
        { count: 24, interval: 0.52, mix: ['zombie', 'runner', 'zombie'] },
        { count: 30, interval: 0.44, mix: ['zombie', 'runner', 'brute'] },
        { count: 34, interval: 0.40, mix: ['zombie', 'runner', 'hazmat', 'brute'] },
        { count: 24, interval: 0.45, mix: ['zombie', 'runner', 'brute'], boss: true }
      ],
      clearRewardGold: 220,
      clearRewardGems: 35
    },
    {
      stage: 2,
      name: '废弃立交桥',
      hpScale: 1.85,
      waves: [
        { count: 20, interval: 0.58, mix: ['zombie', 'runner', 'brute'] },
        { count: 28, interval: 0.46, mix: ['zombie', 'hazmat', 'runner'] },
        { count: 34, interval: 0.38, mix: ['runner', 'brute', 'hazmat'] },
        { count: 38, interval: 0.36, mix: ['brute', 'hazmat', 'runner', 'zombie'] },
        { count: 28, interval: 0.40, mix: ['brute', 'hazmat', 'runner'], boss: true }
      ],
      clearRewardGold: 320,
      clearRewardGems: 45
    },
    {
      stage: 3,
      name: '炼油厂防线',
      hpScale: 3.4,
      waves: [
        { count: 24, interval: 0.52, mix: ['zombie', 'brute', 'runner'] },
        { count: 32, interval: 0.42, mix: ['runner', 'brute', 'hazmat'] },
        { count: 38, interval: 0.35, mix: ['brute', 'hazmat', 'runner'] },
        { count: 42, interval: 0.32, mix: ['brute', 'hazmat', 'runner'] },
        { count: 30, interval: 0.38, mix: ['brute', 'hazmat', 'runner'], boss: true }
      ],
      clearRewardGold: 460,
      clearRewardGems: 60
    },
    {
      stage: 4,
      name: '核电站外围',
      hpScale: 5.2,
      waves: [
        { count: 28, interval: 0.46, mix: ['runner', 'brute', 'hazmat'] },
        { count: 36, interval: 0.38, mix: ['brute', 'hazmat', 'runner'] },
        { count: 44, interval: 0.32, mix: ['brute', 'hazmat', 'runner'] },
        { count: 48, interval: 0.28, mix: ['brute', 'hazmat', 'runner'] },
        { count: 34, interval: 0.34, mix: ['brute', 'hazmat', 'runner'], boss: true }
      ],
      clearRewardGold: 620,
      clearRewardGems: 85
    },
    {
      stage: 5,
      name: '终末核心要塞',
      hpScale: 7.4,
      waves: [
        { count: 32, interval: 0.42, mix: ['runner', 'brute', 'hazmat'] },
        { count: 40, interval: 0.35, mix: ['brute', 'hazmat', 'runner'] },
        { count: 48, interval: 0.28, mix: ['brute', 'hazmat', 'runner'] },
        { count: 52, interval: 0.26, mix: ['brute', 'hazmat', 'runner'] },
        { count: 38, interval: 0.30, mix: ['brute', 'hazmat', 'runner'], boss: true }
      ],
      clearRewardGold: 880,
      clearRewardGems: 130
    }
  ];

  // 局外装备/核心强化
  const META_UPGRADES = [
    { id: 'atk', name: '枪械火力核心', desc: '全技能与枪械基础伤害 +15% / 级', baseCost: 90, costGrowth: 1.5, maxLevel: 20 },
    { id: 'hp', name: '防线复合城墙', desc: '防线最大耐久 +20% / 级', baseCost: 80, costGrowth: 1.45, maxLevel: 20 },
    { id: 'crit', name: '暴击火控芯片', desc: '初始暴击率 +5% / 级', baseCost: 120, costGrowth: 1.55, maxLevel: 10 },
    { id: 'cd', name: '技能冷却模组', desc: '主动技能冷却缩减 -5% / 级', baseCost: 130, costGrowth: 1.6, maxLevel: 10 }
  ];

  const MONETIZATION = {
    adSlots: {
      refresh_skill: { label: '免费刷新技能', rewardDesc: '重新抽取 3 张强化卡牌' },
      take_all_skill: { label: '我全都要', rewardDesc: '一次性获得全部 3 张强化卡牌' },
      revive_nuke: { label: '核弹清屏复活', rewardDesc: '核弹清空尸潮并恢复 75% 防线耐久' },
      double_reward: { label: '双倍结算奖励', rewardDesc: '本局金币与钻石收益翻倍' }
    },
    iapPacks: [
      {
        id: 'ad_free_card',
        name: '终身免广告特权卡',
        priceCNY: 30,
        badge: '最热销',
        desc: '永久跳过全部激励视频，所有广告福利一键秒领 + 赠 300 钻石',
        rewards: { adFree: true, gems: 300, gold: 600 }
      },
      {
        id: 'starter_pack',
        name: '6元首充战神包',
        priceCNY: 6,
        badge: '10倍返利',
        desc: '立即获 900 金币 + 200 钻石 + 全技能永久伤害 +20%',
        rewards: { gold: 900, gems: 200, starterBuff: true }
      },
      {
        id: 'gem_chest',
        name: '重装军需补给箱',
        priceCNY: 18,
        badge: '超值',
        desc: '立即获 2400 金币 + 500 钻石',
        rewards: { gold: 2400, gems: 500 }
      }
    ]
  };

  return {
    BASE_WALL_HP: 300,
    SKILLS,
    UPGRADE_CARDS,
    ENEMIES,
    STAGES,
    META_UPGRADES,
    MONETIZATION
  };
});
