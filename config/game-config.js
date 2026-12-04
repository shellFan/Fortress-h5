(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.IronBastion = root.IronBastion || {};
    root.IronBastion.Config = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const SKILLS = {
    gun: { id: 'gun', name: '篮球加特林', tag: '核心主炮', color: '#f97316', hex: 0xf97316, maxLevel: 8 },
    thermo: { id: 'thermo', name: '烈焰灌篮弹', tag: '火焰爆破', color: '#ef4444', hex: 0xef4444, cooldown: 4.0, damage: 78, radius: 3.4, burnDps: 24, maxLevel: 5 },
    frost: { id: 'frost', name: '极寒冰风暴', tag: '范围冰冻', color: '#06b6d4', hex: 0x38bdf8, cooldown: 5.2, damage: 48, radius: 3.8, slow: 0.55, freezeSec: 1.5, maxLevel: 5 },
    laser: { id: 'laser', name: '聚光镭射炮', tag: '舞台贯穿', color: '#a855f7', hex: 0xc084fc, cooldown: 4.8, damage: 96, width: 1.5, maxLevel: 5 },
    car: { id: 'car', name: '潮车全线漂移', tag: '撞飞碾压', color: '#22c55e', hex: 0x22c55e, cooldown: 6.0, damage: 92, width: 2.2, knockback: 3.6, maxLevel: 5 },
    lightning: { id: 'lightning', name: '电音连锁闪电', tag: '高压弹射', color: '#3b82f6', hex: 0x60a5fa, cooldown: 3.6, damage: 54, chains: 5, maxLevel: 5 }
  };

  const UPGRADE_CARDS = [
    { id: 'gun_multishot', skillId: 'gun', name: '多重篮球齐射', stat: '弹道 +1', rarity: 'gold', desc: '每次额外并发 1 颗旋转篮球横扫全场', maxPicks: 3, apply: (s) => { s.gun.multishot += 1; s.skillLevels.gun++; } },
    { id: 'gun_burst', skillId: 'gun', name: '极速连发弹匣', stat: '连发 +1', rarity: 'gold', desc: '每次射击连续抛射 1 轮密集篮球弹幕', maxPicks: 2, apply: (s) => { s.gun.burst += 1; s.skillLevels.gun++; } },
    { id: 'gun_split', skillId: 'gun', name: '弹力分裂篮球', stat: '分裂 ×4', rarity: 'gold', desc: '命中后向四周弹射 4 颗迷你篮球清屏', maxPicks: 2, apply: (s) => { s.gun.splitCount += 4; s.skillLevels.gun++; } },
    { id: 'gun_pierce', skillId: 'gun', name: '大力穿心球', stat: '穿透 +2', rarity: 'purple', desc: '额外穿透 2 名敌人且基础伤害 +25%', maxPicks: 3, apply: (s) => { s.gun.pierce += 2; s.gun.damageMult += 0.25; s.skillLevels.gun++; } },
    { id: 'gun_fire', skillId: 'gun', name: '火焰暴扣球', stat: '范围灼烧', rarity: 'purple', desc: '命中引发火焰爆炸并点燃周围鸡群', maxPicks: 2, apply: (s) => { s.gun.explosiveRadius += 1.35; s.gun.burnDps += 18; s.skillLevels.gun++; } },
    { id: 'gun_rapid', skillId: 'gun', name: '节奏超频手速', stat: '射速 +30%', rarity: 'blue', desc: '射击速度 +30%，暴击率额外 +10%', maxPicks: 3, apply: (s) => { s.gun.fireRateMult += 0.30; s.gun.critChance += 0.10; s.skillLevels.gun++; } },

    { id: 'unlock_thermo', skillId: 'thermo', name: '烈焰灌篮弹', stat: '范围爆破', rarity: 'purple', desc: '巨型火焰灌篮砸下，爆破并点燃球场', isUnlock: true, maxPicks: 1, apply: (s) => { s.skillLevels.thermo = 1; } },
    { id: 'up_thermo', skillId: 'thermo', name: '超级暴扣连弹', stat: '伤害 +50%', rarity: 'purple', requiresSkill: 'thermo', desc: '范围 +30%，额外连发 +1 枚灌篮弹', maxPicks: 3, apply: (s) => { s.skillLevels.thermo++; s.skillMods.thermoCount += 1; s.skillMods.thermoDmg += 0.5; } },
    { id: 'unlock_frost', skillId: 'frost', name: '极寒冰风暴', stat: '冻结 1.5s', rarity: 'blue', desc: '怪群最密集处召唤冰暴冻成冰雕', isUnlock: true, maxPicks: 1, apply: (s) => { s.skillLevels.frost = 1; } },
    { id: 'up_frost', skillId: 'frost', name: '绝对零度冰场', stat: '范围 +35%', rarity: 'purple', requiresSkill: 'frost', desc: '冰暴伤害 +55%，技能冷却缩短 20%', maxPicks: 3, apply: (s) => { s.skillLevels.frost++; s.skillMods.frostDmg += 0.55; s.skillMods.frostCd *= 0.8; } },
    { id: 'unlock_laser', skillId: 'laser', name: '聚光镭射炮', stat: '纵深贯穿', rarity: 'purple', desc: '舞台高能紫光横扫清空一整列鸡群', isUnlock: true, maxPicks: 1, apply: (s) => { s.skillLevels.laser = 1; } },
    { id: 'up_laser', skillId: 'laser', name: '双倍聚光灯', stat: '光束 +1', rarity: 'gold', requiresSkill: 'laser', desc: '聚光镭射伤害 +55%，双束齐射', maxPicks: 3, apply: (s) => { s.skillLevels.laser++; s.skillMods.laserCount += 1; s.skillMods.laserDmg += 0.55; } },
    { id: 'unlock_car', skillId: 'car', name: '潮车全线漂移', stat: '击退碾压', rarity: 'purple', desc: '黑金涂鸦战车全速冲锋撞飞成排鸡仔', isUnlock: true, maxPicks: 1, apply: (s) => { s.skillLevels.car = 1; } },
    { id: 'up_car', skillId: 'car', name: '豪华漂移车队', stat: '战车 +1', rarity: 'gold', requiresSkill: 'car', desc: '每次额外出动 1 辆战车，伤害 +45%', maxPicks: 3, apply: (s) => { s.skillLevels.car++; s.skillMods.carCount += 1; s.skillMods.carDmg += 0.45; } },
    { id: 'unlock_lightning', skillId: 'lightning', name: '电音连锁闪电', stat: '弹射 ×5', rarity: 'blue', desc: '狂暴电音闪电在鸡群中跳跃电击 5 次', isUnlock: true, maxPicks: 1, apply: (s) => { s.skillLevels.lightning = 1; } },
    { id: 'up_lightning', skillId: 'lightning', name: '狂欢雷暴节拍', stat: '弹射 +3', rarity: 'purple', requiresSkill: 'lightning', desc: '闪电伤害 +50%，技能冷却缩短 18%', maxPicks: 3, apply: (s) => { s.skillLevels.lightning++; s.skillMods.lightningChains += 3; s.skillMods.lightningDmg += 0.5; } },
    { id: 'wall_repair', skillId: 'gun', name: '舞台紧急加固', stat: '回血 +35%', rarity: 'blue', desc: '立即恢复 35% 耐久，最大耐久 +20%', maxPicks: 2, apply: (s) => { s.maxHp = Math.round(s.maxHp * 1.2); s.hp = Math.min(s.maxHp, s.hp + Math.round(s.maxHp * 0.35)); } }
  ];

  // 魔性鸡仔家族（含打篮球、唱、跳、中分头、背带裤 + 4种特色小Boss + 第4关超级大Boss）
  const ENEMIES = {
    zombie: { id: 'zombie', spriteKey: 'zombie', name: '练习鸡', hp: 96, speed: 1.9, damage: 9, xp: 11, radius: 0.54, color: '#facc15', scale: 1.0 },
    baller: { id: 'baller', spriteKey: 'runner', name: '打篮球的鸡', hp: 115, speed: 2.35, damage: 10, xp: 13, radius: 0.56, color: '#fb923c', scale: 1.04 },
    singer: { id: 'singer', spriteKey: 'hazmat', name: '唱的鸡', hp: 108, speed: 1.85, damage: 12, xp: 13, radius: 0.56, color: '#a3e635', scale: 1.02 },
    dancer: { id: 'dancer', spriteKey: 'runner', name: '跳的鸡', hp: 82, speed: 2.85, damage: 9, xp: 12, radius: 0.5, color: '#f472b6', scale: 0.96, zigzag: true },
    parted: { id: 'parted', spriteKey: 'zombie', name: '中分头的鸡', hp: 128, speed: 2.1, damage: 11, xp: 14, radius: 0.56, color: '#e2e8f0', scale: 1.06 },
    suspender: { id: 'suspender', spriteKey: 'brute', name: '背带裤的鸡', hp: 245, speed: 1.45, damage: 16, xp: 20, radius: 0.72, color: '#60a5fa', scale: 1.25 },
    brute: { id: 'brute', spriteKey: 'brute', name: '篮板重甲鸡', hp: 290, speed: 1.3, damage: 18, xp: 22, radius: 0.76, color: '#60a5fa', scale: 1.3 },

    // 每关小 Boss（体型 1.65x，带专属出场台词与头顶气泡）
    mini_baller: {
      id: 'mini_baller',
      spriteKey: 'runner',
      name: '运球鸡队长',
      hp: 2600,
      speed: 1.05,
      damage: 28,
      xp: 90,
      radius: 1.12,
      color: '#f97316',
      scale: 1.68,
      isBoss: true,
      isMiniBoss: true,
      bannerText: '小BOSS登场：练习时长两年半 · 运球鸡队长！',
      quotes: ['练习时长两年半！', '看我运球过人！', '你干嘛～哎呦！']
    },
    mini_singer: {
      id: 'mini_singer',
      spriteKey: 'hazmat',
      name: '灵魂麦霸鸡',
      hp: 3100,
      speed: 1.02,
      damage: 30,
      xp: 100,
      radius: 1.12,
      color: '#a3e635',
      scale: 1.68,
      isBoss: true,
      isMiniBoss: true,
      bannerText: '小BOSS登场：你干嘛～哎呦 · 灵魂麦霸鸡！',
      quotes: ['你干嘛～哎呦！', '唱一首给你听♪', '别打我麦克风！']
    },
    mini_dancer: {
      id: 'mini_dancer',
      spriteKey: 'runner',
      name: '铁山靠舞王鸡',
      hp: 3600,
      speed: 1.15,
      damage: 32,
      xp: 110,
      radius: 1.12,
      color: '#f472b6',
      scale: 1.68,
      zigzag: true,
      isBoss: true,
      isMiniBoss: true,
      bannerText: '小BOSS登场：铁山靠舞王鸡 · 丝滑登场！',
      quotes: ['铁山靠警告！', '看我丝滑舞步～', '哎呦！踩我脚了！']
    },
    mini_suspender: {
      id: 'mini_suspender',
      spriteKey: 'brute',
      name: '中分背带裤队长',
      hp: 4500,
      speed: 0.96,
      damage: 36,
      xp: 120,
      radius: 1.18,
      color: '#60a5fa',
      scale: 1.75,
      isBoss: true,
      isMiniBoss: true,
      bannerText: '小BOSS登场：中分背带裤队长 · 终极压阵！',
      quotes: ['背带裤一穿谁都不爱', '别弄乱我中分！', '练习时长两年半！']
    },

    // 第 4 关超级大 Boss（黑金皇冠红墨镜鸡王！）
    boss: {
      id: 'boss',
      spriteKey: 'boss',
      name: '巨无霸黑金鸡王',
      hp: 7200,
      speed: 0.80,
      damage: 48,
      xp: 180,
      radius: 1.48,
      color: '#1e293b',
      scale: 2.25,
      isBoss: true,
      isMegaBoss: true,
      bannerText: '大BOSS警报：巨无霸黑金鸡王 · 你干嘛～哎呦！',
      quotes: ['你干嘛～哎呦！', '练习时长两年半！', '全员鸡仔给我上！', '哎呦！别打皇冠！']
    }
  };

  // 5 关完整设计：大幅增加鸡的数量，每关都有专属小 Boss，第 4 关出超级大 Boss！
  const STAGES = [
    {
      stage: 1,
      name: '街头半场热身',
      hpScale: 0.78,
      waves: [
        { count: 24, interval: 0.42, mix: ['zombie', 'baller', 'parted'] },
        { count: 34, interval: 0.34, mix: ['zombie', 'baller', 'dancer', 'parted'] },
        { count: 42, interval: 0.28, mix: ['baller', 'singer', 'dancer', 'parted'] },
        { count: 48, interval: 0.25, mix: ['baller', 'singer', 'dancer', 'suspender'] },
        { count: 36, interval: 0.28, mix: ['baller', 'parted', 'dancer'], bossType: 'mini_baller' }
      ],
      clearRewardGold: 240,
      clearRewardGems: 35
    },
    {
      stage: 2,
      name: '地下潮酷球馆',
      hpScale: 1.15,
      waves: [
        { count: 30, interval: 0.38, mix: ['zombie', 'singer', 'baller', 'parted'] },
        { count: 40, interval: 0.30, mix: ['singer', 'dancer', 'baller', 'suspender'] },
        { count: 48, interval: 0.25, mix: ['singer', 'dancer', 'parted', 'suspender'] },
        { count: 54, interval: 0.22, mix: ['singer', 'baller', 'suspender', 'brute'] },
        { count: 40, interval: 0.26, mix: ['singer', 'dancer', 'suspender'], bossType: 'mini_singer' }
      ],
      clearRewardGold: 340,
      clearRewardGems: 45
    },
    {
      stage: 3,
      name: '选秀狂欢舞台',
      hpScale: 1.85,
      waves: [
        { count: 36, interval: 0.34, mix: ['dancer', 'baller', 'parted', 'suspender'] },
        { count: 46, interval: 0.27, mix: ['dancer', 'singer', 'suspender', 'brute'] },
        { count: 54, interval: 0.23, mix: ['dancer', 'parted', 'suspender', 'singer'] },
        { count: 60, interval: 0.20, mix: ['dancer', 'baller', 'suspender', 'brute'] },
        { count: 44, interval: 0.24, mix: ['dancer', 'suspender', 'parted'], bossType: 'mini_dancer' }
      ],
      clearRewardGold: 480,
      clearRewardGems: 65
    },
    {
      stage: 4,
      name: '万人巨星体育馆（大BOSS）',
      hpScale: 2.35,
      waves: [
        { count: 40, interval: 0.30, mix: ['baller', 'singer', 'dancer', 'parted'] },
        { count: 50, interval: 0.25, mix: ['parted', 'suspender', 'dancer', 'brute'] },
        { count: 58, interval: 0.21, mix: ['baller', 'singer', 'suspender', 'brute'] },
        { count: 64, interval: 0.19, mix: ['parted', 'dancer', 'suspender', 'brute'] },
        { count: 48, interval: 0.23, mix: ['baller', 'singer', 'dancer', 'suspender'], bossType: 'boss' }
      ],
      clearRewardGold: 680,
      clearRewardGems: 95
    },
    {
      stage: 5,
      name: '终极巅峰总决赛',
      hpScale: 3.1,
      waves: [
        { count: 44, interval: 0.28, mix: ['parted', 'suspender', 'baller', 'dancer'] },
        { count: 54, interval: 0.23, mix: ['singer', 'dancer', 'suspender', 'brute'] },
        { count: 62, interval: 0.19, mix: ['parted', 'baller', 'suspender', 'brute'] },
        { count: 68, interval: 0.17, mix: ['singer', 'dancer', 'parted', 'suspender'] },
        { count: 52, interval: 0.21, mix: ['parted', 'suspender', 'baller', 'dancer'], bossType: 'mini_suspender' }
      ],
      clearRewardGold: 920,
      clearRewardGems: 140
    }
  ];

  const META_UPGRADES = [
    { id: 'atk', name: '黄金篮球加压', desc: '全技能与篮球基础伤害 +15% / 级', baseCost: 90, costGrowth: 1.5, maxLevel: 20 },
    { id: 'hp', name: '防线舞台护栏', desc: '舞台防线最大耐久 +20% / 级', baseCost: 80, costGrowth: 1.45, maxLevel: 20 },
    { id: 'crit', name: '墨镜精准锁头', desc: '初始暴击率 +5% / 级', baseCost: 120, costGrowth: 1.55, maxLevel: 10 },
    { id: 'cd', name: '电音节拍加速', desc: '主动技能冷却缩减 -5% / 级', baseCost: 130, costGrowth: 1.6, maxLevel: 10 }
  ];

  const MONETIZATION = {
    adSlots: {
      refresh_skill: { label: '免费刷新技能', rewardDesc: '重新抽取 3 张强化卡牌' },
      take_all_skill: { label: '我全都要', rewardDesc: '一次性获得全部 3 张强化卡牌' },
      revive_nuke: { label: '巨型金球清屏复活', rewardDesc: '天降巨型金篮球清空全场并恢复 75% 耐久' },
      double_reward: { label: '双倍结算奖励', rewardDesc: '本局金币与钻石收益翻倍' }
    },
    iapPacks: [
      { id: 'ad_free_card', name: '终身免广告特权卡', priceCNY: 30, badge: '最热销', desc: '永久跳过全部激励视频，所有福利一键秒领 + 赠 300 钻石', rewards: { adFree: true, gems: 300, gold: 600 } },
      { id: 'starter_pack', name: '6元酷鸡战神首充', priceCNY: 6, badge: '10倍返利', desc: '立即获 900 金币 + 200 钻石 + 全技能永久伤害 +20%', rewards: { gold: 900, gems: 200, starterBuff: true } },
      { id: 'gem_chest', name: '球馆豪华补给箱', priceCNY: 18, badge: '超值', desc: '立即获 2400 金币 + 500 钻石', rewards: { gold: 2400, gems: 500 } }
    ]
  };

  return { BASE_WALL_HP: 300, SKILLS, UPGRADE_CARDS, ENEMIES, STAGES, META_UPGRADES, MONETIZATION };
});
