(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.IronBastion = root.IronBastion || {};
    root.IronBastion.Config = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const SKILLS = {
    gun: { id: 'gun', name: '篮球加特林', tag: '核心主炮', color: '#f97316', hex: 0xf97316, maxLevel: 10 },
    thermo: { id: 'thermo', name: '烈焰灌篮弹', tag: '火焰爆破', color: '#ef4444', hex: 0xef4444, cooldown: 4.0, damage: 78, radius: 3.4, burnDps: 24, maxLevel: 5 },
    frost: { id: 'frost', name: '极寒冰风暴', tag: '范围冰冻', color: '#06b6d4', hex: 0x38bdf8, cooldown: 5.2, damage: 48, radius: 3.8, slow: 0.55, freezeSec: 1.5, maxLevel: 5 },
    laser: { id: 'laser', name: '聚光镭射炮', tag: '舞台贯穿', color: '#a855f7', hex: 0xc084fc, cooldown: 4.8, damage: 96, width: 1.5, maxLevel: 5 },
    car: { id: 'car', name: '潮车全线漂移', tag: '撞飞碾压', color: '#22c55e', hex: 0x22c55e, cooldown: 6.0, damage: 92, width: 2.2, knockback: 3.6, maxLevel: 5 },
    lightning: { id: 'lightning', name: '电音连锁闪电', tag: '高压弹射', color: '#3b82f6', hex: 0x60a5fa, cooldown: 3.6, damage: 54, chains: 5, maxLevel: 5 }
  };

  const UPGRADE_CARDS = [
    { id: 'gun_multishot', skillId: 'gun', name: '多重篮球齐射', stat: '弹道 +1', rarity: 'gold', desc: '每次额外并发 1 颗旋转篮球横扫全场', maxPicks: 3, apply: (s) => { s.gun.multishot += 1; s.skillLevels.gun++; } },
    { id: 'gun_burst', skillId: 'gun', name: '极速连发弹匣', stat: '连发 +1', rarity: 'gold', desc: '每次射击连续抛射 1 轮密集篮球弹幕', maxPicks: 2, apply: (s) => { s.gun.burst += 1; s.skillLevels.gun++; } },
    { id: 'gun_split', skillId: 'gun', name: '弹力分裂篮球', stat: '分裂 ×4', rarity: 'gold', desc: '命中后向四周弹射 4 颗迷你星光球清屏', maxPicks: 2, apply: (s) => { s.gun.splitCount += 4; s.skillLevels.gun++; } },
    { id: 'gun_pierce', skillId: 'gun', name: '雷电穿心球', stat: '穿透 +2', rarity: 'purple', desc: '进化蓝电穿甲球，穿透 +2 且伤害 +25%', maxPicks: 3, apply: (s) => { s.gun.pierce += 2; s.gun.damageMult += 0.25; s.skillLevels.gun++; } },
    { id: 'gun_fire', skillId: 'gun', name: '烈焰暴扣球', stat: '范围灼烧', rarity: 'purple', desc: '进化烈焰火球，命中爆炸并点燃周围鸡群', maxPicks: 2, apply: (s) => { s.gun.explosiveRadius += 1.35; s.gun.burnDps += 18; s.skillLevels.gun++; } },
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

  // 魔性鸡仔家族 + 4 种特色小 Boss + 每 4 关超级大 Boss（均带无敌护盾与召唤小弟技能参数）
  const ENEMIES = {
    zombie: { id: 'zombie', spriteKey: 'zombie', name: '练习鸡', hp: 96, speed: 1.9, damage: 9, xp: 11, radius: 0.54, color: '#facc15', scale: 1.0 },
    baller: { id: 'baller', spriteKey: 'runner', name: '打篮球的鸡', hp: 115, speed: 2.35, damage: 10, xp: 13, radius: 0.56, color: '#fb923c', scale: 1.04 },
    singer: { id: 'singer', spriteKey: 'hazmat', name: '唱的鸡', hp: 108, speed: 1.85, damage: 12, xp: 13, radius: 0.56, color: '#a3e635', scale: 1.02 },
    dancer: { id: 'dancer', spriteKey: 'runner', name: '跳的鸡', hp: 82, speed: 2.85, damage: 9, xp: 12, radius: 0.5, color: '#f472b6', scale: 0.96, zigzag: true },
    parted: { id: 'parted', spriteKey: 'zombie', name: '中分头的鸡', hp: 128, speed: 2.1, damage: 11, xp: 14, radius: 0.56, color: '#e2e8f0', scale: 1.06 },
    suspender: { id: 'suspender', spriteKey: 'brute', name: '背带裤的鸡', hp: 245, speed: 1.45, damage: 16, xp: 20, radius: 0.72, color: '#60a5fa', scale: 1.25 },
    brute: { id: 'brute', spriteKey: 'brute', name: '篮板重甲鸡', hp: 290, speed: 1.3, damage: 18, xp: 22, radius: 0.76, color: '#60a5fa', scale: 1.3 },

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
      bossSkills: { invulnCd: 9.5, invulnDur: 2.2, summonCd: 8.5, summonCount: 4, summonPool: ['baller', 'parted'] },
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
      bossSkills: { invulnCd: 9.0, invulnDur: 2.4, summonCd: 8.0, summonCount: 4, summonPool: ['singer', 'dancer'] },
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
      bossSkills: { invulnCd: 8.5, invulnDur: 2.5, summonCd: 7.5, summonCount: 5, summonPool: ['dancer', 'baller'] },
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
      bossSkills: { invulnCd: 8.5, invulnDur: 2.6, summonCd: 7.5, summonCount: 5, summonPool: ['parted', 'suspender'] },
      bannerText: '小BOSS登场：中分背带裤队长 · 终极压阵！',
      quotes: ['背带裤一穿谁都不爱', '别弄乱我中分！', '练习时长两年半！']
    },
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
      bossSkills: { invulnCd: 8.0, invulnDur: 2.8, summonCd: 6.8, summonCount: 6, summonPool: ['baller', 'singer', 'dancer', 'parted', 'suspender'] },
      bannerText: '大BOSS警报：巨无霸黑金鸡王 · 你干嘛～哎呦！',
      quotes: ['你干嘛～哎呦！', '练习时长两年半！', '全员鸡仔给我上！', '哎呦！别打皇冠！']
    }
  };

  // 生成完整 20 关（每 4 关一个超级大 Boss，其余每关轮换特色小 Boss）
  const STAGE_NAMES = [
    '街头半场热身',
    '地下潮酷球馆',
    '选秀狂欢舞台',
    '万人巨星体育馆（大BOSS）',
    '巅峰总决赛预热',
    '霓虹天台球场',
    '街舞涂鸦广场',
    '全明星扣篮圣殿（大BOSS）',
    '午夜电音球馆',
    '黄金训练营中心',
    '王者三分擂台',
    '世界巡演巨蛋（大BOSS）',
    '超新星风暴主场',
    '钢铁篮球要塞',
    '赛博电音竞技场',
    '巅峰盛典主舞台（大BOSS）',
    '极限连胜挑战馆',
    '传奇中分荣誉殿',
    '背带裤终极试炼',
    '宇宙总决赛之巅（终极大BOSS）'
  ];

  const MINI_BOSS_CYCLE = ['mini_baller', 'mini_singer', 'mini_dancer', 'mini_suspender'];
  const BASE_HP_SCALES = [
    0.78, 1.15, 1.85, 2.35, 3.05,
    3.6, 4.2, 4.9, 5.7, 6.6,
    7.6, 8.8, 10.1, 11.6, 13.3,
    15.2, 17.4, 19.8, 22.5, 26.0
  ];

  const STAGES = STAGE_NAMES.map((name, idx) => {
    const stage = idx + 1;
    const isMega = stage % 4 === 0;
    const bossType = isMega ? 'boss' : MINI_BOSS_CYCLE[idx % MINI_BOSS_CYCLE.length];
    const baseCount = Math.min(58, 24 + idx * 2);
    const baseInterval = Math.max(0.14, 0.42 - idx * 0.014);

    const mix1 = stage === 1 ? ['zombie', 'baller', 'parted'] : ['baller', 'singer', 'dancer', 'parted'];
    const mix2 = ['baller', 'singer', 'dancer', 'parted', 'suspender'];
    const mix3 = ['baller', 'singer', 'dancer', 'parted', 'suspender', 'brute'];

    return {
      stage,
      name,
      isMegaStage: isMega,
      hpScale: BASE_HP_SCALES[idx],
      waves: [
        { count: baseCount, interval: baseInterval, mix: mix1 },
        { count: baseCount + 10, interval: Math.max(0.13, baseInterval - 0.05), mix: mix2 },
        { count: baseCount + 18, interval: Math.max(0.12, baseInterval - 0.08), mix: mix2 },
        { count: baseCount + 24, interval: Math.max(0.11, baseInterval - 0.10), mix: mix3 },
        { count: baseCount + 12, interval: Math.max(0.12, baseInterval - 0.08), mix: mix3, bossType }
      ],
      clearRewardGold: Math.round(240 + idx * 125 + (isMega ? 180 : 0)),
      clearRewardGems: Math.round(35 + idx * 12 + (isMega ? 30 : 0))
    };
  });

  // 20 关长线局外养成上限扩展
  const META_UPGRADES = [
    { id: 'atk', name: '黄金篮球加压', desc: '全技能与篮球基础伤害 +18% / 级', baseCost: 90, costGrowth: 1.38, maxLevel: 40 },
    { id: 'hp', name: '防线舞台护栏', desc: '舞台防线最大耐久 +22% / 级', baseCost: 80, costGrowth: 1.36, maxLevel: 40 },
    { id: 'crit', name: '墨镜精准锁头', desc: '初始暴击率 +5% / 级', baseCost: 120, costGrowth: 1.45, maxLevel: 14 },
    { id: 'cd', name: '电音节拍加速', desc: '主动技能冷却缩减 -4% / 级', baseCost: 130, costGrowth: 1.48, maxLevel: 12 }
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
