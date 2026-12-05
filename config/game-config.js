(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.IronBastion = root.IronBastion || {};
    root.IronBastion.Config = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const SKILLS = {
    gun: { id: 'gun', name: '篮球加特林', tag: '核心主炮', color: '#f97316', hex: 0xf97316, maxLevel: 12 },
    thermo: { id: 'thermo', name: '烈焰灌篮弹', tag: '火焰爆破', color: '#ef4444', hex: 0xef4444, cooldown: 3.6, damage: 92, radius: 3.8, burnDps: 28, maxLevel: 6 },
    frost: { id: 'frost', name: '极寒冰风暴', tag: '范围冰冻', color: '#06b6d4', hex: 0x38bdf8, cooldown: 4.8, damage: 56, radius: 4.2, slow: 0.58, freezeSec: 1.6, maxLevel: 6 },
    laser: { id: 'laser', name: '聚光镭射炮', tag: '舞台贯穿', color: '#a855f7', hex: 0xc084fc, cooldown: 4.4, damage: 112, width: 1.7, maxLevel: 6 },
    car: { id: 'car', name: '潮车全线漂移', tag: '撞飞碾压', color: '#22c55e', hex: 0x22c55e, cooldown: 5.2, damage: 125, width: 2.5, knockback: 4.2, maxLevel: 6 },
    lightning: { id: 'lightning', name: '电音连锁闪电', tag: '高压弹射', color: '#3b82f6', hex: 0x60a5fa, cooldown: 3.2, damage: 64, chains: 6, maxLevel: 6 }
  };

  // 每次升级都是强质变，保证“偶尔点一次卡就很爽”
  const UPGRADE_CARDS = [
    { id: 'gun_multishot', skillId: 'gun', name: '多重篮球齐射', stat: '弹道 +1', rarity: 'gold', desc: '每次额外并发 1 颗高速篮球横扫满屏', maxPicks: 4, apply: (s) => { s.gun.multishot += 1; s.skillLevels.gun++; } },
    { id: 'gun_burst', skillId: 'gun', name: '极速连发弹匣', stat: '连发 +1', rarity: 'gold', desc: '每次射击连续倾泻 +1 轮密集篮球雨', maxPicks: 3, apply: (s) => { s.gun.burst += 1; s.skillLevels.gun++; } },
    { id: 'gun_split', skillId: 'gun', name: '弹力分裂篮球', stat: '分裂 ×4', rarity: 'gold', desc: '命中后向四周弹射 4 颗星光球清屏神技', maxPicks: 3, apply: (s) => { s.gun.splitCount += 4; s.skillLevels.gun++; } },
    { id: 'gun_pierce', skillId: 'gun', name: '雷电穿心球', stat: '穿透 +3', rarity: 'purple', desc: '进化蓝电穿甲球，穿透 +3 且伤害 +30%', maxPicks: 3, apply: (s) => { s.gun.pierce += 3; s.gun.damageMult += 0.30; s.skillLevels.gun++; } },
    { id: 'gun_fire', skillId: 'gun', name: '烈焰暴扣球', stat: '范围爆破', rarity: 'purple', desc: '进化烈焰火球，命中范围爆炸并灼烧', maxPicks: 2, apply: (s) => { s.gun.explosiveRadius += 1.6; s.gun.burnDps += 24; s.skillLevels.gun++; } },
    { id: 'gun_rapid', skillId: 'gun', name: '节奏超频手速', stat: '射速 +35%', rarity: 'blue', desc: '射击速度 +35%，暴击率额外 +12%', maxPicks: 3, apply: (s) => { s.gun.fireRateMult += 0.35; s.gun.critChance += 0.12; s.skillLevels.gun++; } },

    { id: 'unlock_thermo', skillId: 'thermo', name: '烈焰灌篮弹', stat: '范围爆破', rarity: 'purple', desc: '巨型火焰灌篮砸下，大范围爆破焦土', isUnlock: true, maxPicks: 1, apply: (s) => { s.skillLevels.thermo = 1; } },
    { id: 'up_thermo', skillId: 'thermo', name: '超级暴扣连弹', stat: '连发 +1', rarity: 'gold', requiresSkill: 'thermo', desc: '灌篮弹伤害 +60%，范围 +30%，连发 +1', maxPicks: 4, apply: (s) => { s.skillLevels.thermo++; s.skillMods.thermoCount += 1; s.skillMods.thermoDmg += 0.6; } },
    { id: 'unlock_frost', skillId: 'frost', name: '极寒冰风暴', stat: '冻结 1.6s', rarity: 'blue', desc: '怪海密集处召唤冰暴，成片冻成冰雕', isUnlock: true, maxPicks: 1, apply: (s) => { s.skillLevels.frost = 1; } },
    { id: 'up_frost', skillId: 'frost', name: '绝对零度冰场', stat: '范围 +35%', rarity: 'purple', requiresSkill: 'frost', desc: '冰暴伤害 +60%，冷却缩短 20%', maxPicks: 4, apply: (s) => { s.skillLevels.frost++; s.skillMods.frostDmg += 0.6; s.skillMods.frostCd *= 0.8; } },
    { id: 'unlock_laser', skillId: 'laser', name: '聚光镭射炮', stat: '纵深贯穿', rarity: 'purple', desc: '舞台高能紫光纵深扫平一整列鸡海', isUnlock: true, maxPicks: 1, apply: (s) => { s.skillLevels.laser = 1; } },
    { id: 'up_laser', skillId: 'laser', name: '双倍聚光灯', stat: '光束 +1', rarity: 'gold', requiresSkill: 'laser', desc: '聚光镭射伤害 +60%，光束数量 +1', maxPicks: 4, apply: (s) => { s.skillLevels.laser++; s.skillMods.laserCount += 1; s.skillMods.laserDmg += 0.6; } },
    { id: 'unlock_car', skillId: 'car', name: '潮车全线漂移', stat: '碾压清屏', rarity: 'purple', desc: '呼叫涂鸦战车全速冲锋撞飞满屏鸡仔', isUnlock: true, maxPicks: 1, apply: (s) => { s.skillLevels.car = 1; } },
    { id: 'up_car', skillId: 'car', name: '超跑车队进化', stat: '战车 +1', rarity: 'gold', requiresSkill: 'car', desc: '战车外观进化！车队 +1，撞击伤害 +55%', maxPicks: 4, apply: (s) => { s.skillLevels.car++; s.skillMods.carCount += 1; s.skillMods.carDmg += 0.55; } },
    { id: 'unlock_lightning', skillId: 'lightning', name: '电音连锁闪电', stat: '弹射 ×6', rarity: 'blue', desc: '狂暴电音闪电在鸡海中连续跳跃电击', isUnlock: true, maxPicks: 1, apply: (s) => { s.skillLevels.lightning = 1; } },
    { id: 'up_lightning', skillId: 'lightning', name: '狂欢雷暴节拍', stat: '弹射 +4', rarity: 'purple', requiresSkill: 'lightning', desc: '闪电弹射 +4，伤害 +55%，冷却缩短 18%', maxPicks: 4, apply: (s) => { s.skillLevels.lightning++; s.skillMods.lightningChains += 4; s.skillMods.lightningDmg += 0.55; } },

    // 城墙专属肉鸽强化卡
    { id: 'wall_tesla', skillId: 'gun', name: '城墙高压电网', stat: '反伤 +击退', rarity: 'purple', desc: '敌人撞墙触发高压反伤电击并强力弹飞', maxPicks: 2, apply: (s) => { s.wall.reflectDmg += 95; s.wall.knockback += 2.2; } },
    { id: 'wall_repair', skillId: 'gun', name: '城墙纳米自愈', stat: '回血 +40%', rarity: 'blue', desc: '立即恢复 40% 耐久，最大耐久 +25% 且每秒自愈', maxPicks: 2, apply: (s) => { s.maxHp = Math.round(s.maxHp * 1.25); s.hp = Math.min(s.maxHp, s.hp + Math.round(s.maxHp * 0.4)); s.wall.regenPct += 0.018; } }
  ];

  // 魔性鸡仔家族 + 4 种特色小 Boss + 每 4 关与第 50 关超级大 Boss
  const ENEMIES = {
    zombie: { id: 'zombie', spriteKey: 'zombie', name: '练习鸡', hp: 82, speed: 1.9, damage: 7, xp: 7, radius: 0.52, color: '#facc15', scale: 0.96 },
    baller: { id: 'baller', spriteKey: 'runner', name: '打篮球的鸡', hp: 96, speed: 2.35, damage: 8, xp: 8, radius: 0.54, color: '#fb923c', scale: 1.0 },
    singer: { id: 'singer', spriteKey: 'hazmat', name: '唱的鸡', hp: 92, speed: 1.85, damage: 10, xp: 8, radius: 0.54, color: '#a3e635', scale: 0.98 },
    dancer: { id: 'dancer', spriteKey: 'runner', name: '跳的鸡', hp: 70, speed: 2.85, damage: 7, xp: 8, radius: 0.48, color: '#f472b6', scale: 0.92, zigzag: true },
    parted: { id: 'parted', spriteKey: 'zombie', name: '中分头的鸡', hp: 108, speed: 2.1, damage: 9, xp: 9, radius: 0.54, color: '#e2e8f0', scale: 1.02 },
    sheep: { id: 'sheep', spriteKey: 'sheep', name: '暴走肥羊', hp: 185, speed: 1.65, damage: 12, xp: 12, radius: 0.68, color: '#f8fafc', scale: 1.18 },
    rat: { id: 'rat', spriteKey: 'rat', name: '贼溜大老鼠', hp: 58, speed: 3.35, damage: 6, xp: 6, radius: 0.44, color: '#94a3b8', scale: 0.86 },
    suspender: { id: 'suspender', spriteKey: 'brute', name: '背带裤的鸡', hp: 205, speed: 1.45, damage: 14, xp: 14, radius: 0.7, color: '#60a5fa', scale: 1.22 },
    brute: { id: 'brute', spriteKey: 'brute', name: '篮板重甲鸡', hp: 245, speed: 1.3, damage: 15, xp: 15, radius: 0.74, color: '#60a5fa', scale: 1.26 },

    mini_baller: {
      id: 'mini_baller',
      spriteKey: 'runner',
      name: '运球鸡队长',
      hp: 2500,
      speed: 1.02,
      damage: 24,
      xp: 80,
      radius: 1.12,
      color: '#f97316',
      scale: 1.68,
      isBoss: true,
      isMiniBoss: true,
      bossSkills: { invulnCd: 9.5, invulnDur: 2.2, summonCd: 8.5, summonCount: 5, summonPool: ['baller', 'parted'] },
      bannerText: '小BOSS登场：练习时长两年半 · 运球鸡队长！',
      quotes: ['练习时长两年半！', '看我运球过人！', '你干嘛～哎呦！']
    },
    mini_singer: {
      id: 'mini_singer',
      spriteKey: 'hazmat',
      name: '灵魂麦霸鸡',
      hp: 2950,
      speed: 1.0,
      damage: 26,
      xp: 90,
      radius: 1.12,
      color: '#a3e635',
      scale: 1.68,
      isBoss: true,
      isMiniBoss: true,
      bossSkills: { invulnCd: 9.0, invulnDur: 2.3, summonCd: 8.0, summonCount: 5, summonPool: ['singer', 'dancer'] },
      bannerText: '小BOSS登场：你干嘛～哎呦 · 灵魂麦霸鸡！',
      quotes: ['你干嘛～哎呦！', '唱一首给你听♪', '别打我麦克风！']
    },
    mini_dancer: {
      id: 'mini_dancer',
      spriteKey: 'runner',
      name: '铁山靠舞王鸡',
      hp: 3400,
      speed: 1.12,
      damage: 28,
      xp: 95,
      radius: 1.12,
      color: '#f472b6',
      scale: 1.68,
      zigzag: true,
      isBoss: true,
      isMiniBoss: true,
      bossSkills: { invulnCd: 8.5, invulnDur: 2.4, summonCd: 7.5, summonCount: 6, summonPool: ['dancer', 'baller'] },
      bannerText: '小BOSS登场：铁山靠舞王鸡 · 丝滑登场！',
      quotes: ['铁山靠警告！', '看我丝滑舞步～', '哎呦！踩我脚了！']
    },
    mini_suspender: {
      id: 'mini_suspender',
      spriteKey: 'brute',
      name: '中分背带裤队长',
      hp: 4200,
      speed: 0.95,
      damage: 32,
      xp: 105,
      radius: 1.18,
      color: '#60a5fa',
      scale: 1.75,
      isBoss: true,
      isMiniBoss: true,
      bossSkills: { invulnCd: 8.5, invulnDur: 2.5, summonCd: 7.5, summonCount: 6, summonPool: ['parted', 'suspender'] },
      bannerText: '小BOSS登场：中分背带裤队长 · 终极压阵！',
      quotes: ['背带裤一穿谁都不爱', '别弄乱我中分！', '练习时长两年半！']
    },
    boss: {
      id: 'boss',
      spriteKey: 'boss',
      name: '巨无霸黑金鸡王',
      hp: 6800,
      speed: 0.78,
      damage: 42,
      xp: 160,
      radius: 1.48,
      color: '#1e293b',
      scale: 2.25,
      isBoss: true,
      isMegaBoss: true,
      bossSkills: { invulnCd: 8.2, invulnDur: 2.6, summonCd: 6.8, summonCount: 7, summonPool: ['baller', 'singer', 'dancer', 'parted', 'suspender'] },
      bannerText: '大BOSS警报：巨无霸黑金鸡王 · 你干嘛～哎呦！',
      quotes: ['你干嘛～哎呦！', '练习时长两年半！', '全员鸡仔给我上！', '哎呦！别打皇冠！']
    }
  };

  // 完整 50 关（5 大赛区 × 10 关，每波满屏怪海成排涌出！）
  const ZONES = [
    { prefix: '街头新秀', venues: ['半场热身', '铁网球场', '涂鸦街区', '高架桥下', '社区夜场', '水泥擂台', '滑板公园', '天台决战', '老街广场', '街球之王'] },
    { prefix: '潮酷电音', venues: ['霓虹训练馆', '节拍舞台', '音浪走廊', '迪斯科球场', '激光剧场', '电音派对', '狂欢看台', '重低音馆', '午夜巨蛋', '电音总决赛'] },
    { prefix: '全明星赛', venues: ['选秀红毯', '扣篮大赛', '三分擂台', '技巧挑战', '黄金球馆', '明星主场', '粉丝方阵', '巅峰对决', '聚光圣殿', '全明星之巅'] },
    { prefix: '世界巡演', venues: ['港口球场', '沙漠竞技场', '冰川球馆', '云端摩天台', '海岛露天场', '古堡赛场', '火山热浪馆', '极光体育馆', '钢铁要塞', '世界总决赛'] },
    { prefix: '宇宙巅峰', venues: ['近地轨道场', '月球环形馆', '火星红土场', '木星风暴台', '土星光环馆', '超新星舞台', '黑洞引力场', '星际巨蛋', '银河圣殿', '宇宙终极之巅'] }
  ];

  const MINI_BOSS_CYCLE = ['mini_baller', 'mini_singer', 'mini_dancer', 'mini_suspender'];

  const STAGES = [];
  for (let i = 0; i < 50; i++) {
    const stage = i + 1;
    const zone = ZONES[Math.floor(i / 10)];
    const venue = zone.venues[i % 10];
    const isMega = stage % 4 === 0 || stage === 50;
    const bossType = isMega ? 'boss' : MINI_BOSS_CYCLE[i % MINI_BOSS_CYCLE.length];

    // 第 1~2 关新手必爽；第 3 关轻度挑战；第 4 关（首个大 Boss 关）设精准商业化卡点（不看广告/不升级打不过，领广告神器/升级后爽过！）
    const hpScale =
      stage === 1 ? 0.72 :
      stage === 2 ? 1.05 :
      stage === 3 ? 1.45 :
      stage === 4 ? 2.85 :
      Number((2.85 * Math.pow(1.082, stage - 4)).toFixed(2));

    // 满屏动物怪海再加量：每波 56 ~ 140 只，一次成排刷 3~6 只！
    const baseCount = Math.min(115, 56 + Math.floor(i * 1.3));
    const batch = i < 3 ? 3 : i < 16 ? 4 : 5;
    const baseInterval = Math.max(0.18, 0.38 - i * 0.004);

    const mix1 = stage === 1 ? ['zombie', 'rat', 'baller', 'sheep', 'parted'] : ['baller', 'rat', 'sheep', 'singer', 'dancer', 'parted'];
    const mix2 = ['baller', 'rat', 'sheep', 'singer', 'dancer', 'parted', 'suspender'];
    const mix3 = ['rat', 'sheep', 'baller', 'singer', 'dancer', 'parted', 'suspender', 'brute'];

    STAGES.push({
      stage,
      name: `${zone.prefix} · ${venue}${isMega ? '（大BOSS）' : ''}`,
      isMegaStage: isMega,
      hpScale,
      waves: [
        { count: baseCount, batch, interval: baseInterval, mix: mix1 },
        { count: baseCount + 14, batch, interval: Math.max(0.20, baseInterval - 0.04), mix: mix2 },
        { count: baseCount + 26, batch: Math.min(5, batch + 1), interval: Math.max(0.18, baseInterval - 0.06), mix: mix2 },
        { count: baseCount + 34, batch: Math.min(5, batch + 1), interval: Math.max(0.17, baseInterval - 0.08), mix: mix3 },
        { count: baseCount + 20, batch, interval: Math.max(0.20, baseInterval - 0.05), mix: mix3, bossType }
      ],
      clearRewardGold: Math.round(280 + i * 160 + (isMega ? 260 : 0)),
      clearRewardGems: Math.round(40 + i * 14 + (isMega ? 35 : 0))
    });
  }

  // 独立「战球工坊」：5 款外观、加成、实战特效截然不同的攻击球（4 款金币/免费 + 1 款看广告解锁）
  const BALL_SKINS = [
    {
      id: 'classic',
      name: '经典街头橙球',
      style: 'normal',
      rarity: 'common',
      unlockType: 'free',
      cost: 0,
      badge: '初始装备',
      statLine: '均衡稳定 · 经典手感',
      desc: '标准街头高弹篮球，射速与伤害均衡稳定。',
      bonuses: { dmgMult: 0, rateMult: 0, critBonus: 0, pierce: 0, split: 0, explode: 0, burnDps: 0, slow: 0, freezeChance: 0 }
    },
    {
      id: 'magma',
      name: '烈焰熔岩火球',
      style: 'magma',
      rarity: 'purple',
      unlockType: 'gold',
      cost: 600,
      badge: '火焰爆破',
      statLine: '伤害 +20% · 范围爆炸灼烧',
      desc: '命中立刻引发小型烈焰爆破，并持续灼烧周围鸡群。',
      bonuses: { dmgMult: 0.20, rateMult: 0, critBonus: 0, pierce: 0, split: 0, explode: 1.35, burnDps: 22, slow: 0, freezeChance: 0 }
    },
    {
      id: 'frost',
      name: '极寒霜冻冰球',
      style: 'frost',
      rarity: 'blue',
      unlockType: 'gold',
      cost: 1200,
      badge: '冰霜控场',
      statLine: '攻速 +15% · 减速40% + 概率冰冻',
      desc: '自带极寒尾迹，命中大幅减速敌人并有 14% 概率直接冻成冰雕！',
      bonuses: { dmgMult: 0.12, rateMult: 0.15, critBonus: 0, pierce: 0, split: 0, explode: 0, burnDps: 0, slow: 0.42, freezeChance: 0.14 }
    },
    {
      id: 'plasma',
      name: '雷电穿甲离子球',
      style: 'plasma',
      rarity: 'purple',
      unlockType: 'gold',
      cost: 2200,
      badge: '穿透收割',
      statLine: '伤害 +35% · 开局穿透 +2',
      desc: '包裹蓝电破风锥，天生贯穿 2 名敌人，专克密集鸡海！',
      bonuses: { dmgMult: 0.35, rateMult: 0.08, critBonus: 0.05, pierce: 2, split: 0, explode: 0, burnDps: 0, slow: 0, freezeChance: 0 }
    },
    {
      id: 'supernova',
      name: '紫金超新星霸主球',
      style: 'supernova',
      rarity: 'gold',
      unlockType: 'ad',
      cost: 0,
      badge: '广告限定 · 传说',
      statLine: '伤害 +45% · 暴击+10% · 自带分裂+穿透',
      desc: '看 1 次激励视频永久解锁！开局自带命中分裂 2 颗星光球与穿甲！',
      bonuses: { dmgMult: 0.45, rateMult: 0.10, critBonus: 0.10, pierce: 1, split: 2, explode: 1.1, burnDps: 15, slow: 0, freezeChance: 0 }
    }
  ];

  // 独立「技能工坊」：明确区分【主动技能（底部点击释放）】与【被动技能（自动触发 / 永久光环）】
  const SKILL_WORKSHOP = [
    // === 主动技能（战斗底部点击释放，也可一键托管） ===
    {
      id: 'laser',
      kind: 'active',
      name: '聚光镭射炮',
      unlockType: 'ad',
      unlockCost: 0,
      baseUpCost: 140,
      stepCost: 65,
      maxLevel: 20,
      rarity: 'gold',
      badge: '主动 · 广告解锁',
      ballCoeffBase: 3.8,
      ballCoeffPerLv: 0.50,
      desc: '【主动】底部点击瞬间释放多道高能紫光贯穿清屏，伤害 = 球伤 × 倍率'
    },
    {
      id: 'car',
      kind: 'active',
      name: '潮车全线漂移',
      unlockType: 'gold',
      unlockCost: 800,
      baseUpCost: 150,
      stepCost: 70,
      maxLevel: 20,
      rarity: 'purple',
      badge: '主动 · 金币解锁',
      ballCoeffBase: 3.4,
      ballCoeffPerLv: 0.45,
      desc: '【主动】底部点击瞬间召唤涂鸦战车冲锋撞飞鸡海，伤害 = 球伤 × 倍率'
    },
    // === 被动技能（自动循环释放 / 永久光环） ===
    {
      id: 'thermo',
      kind: 'passive',
      name: '烈焰灌篮弹',
      unlockType: 'gold',
      unlockCost: 400,
      baseUpCost: 120,
      stepCost: 55,
      maxLevel: 20,
      rarity: 'purple',
      badge: '被动 · 自动轰炸',
      ballCoeffBase: 2.6,
      ballCoeffPerLv: 0.35,
      desc: '【被动】自动周期抛射火焰灌篮大范围爆破，伤害 = 球伤 × 倍率'
    },
    {
      id: 'frost',
      kind: 'passive',
      name: '极寒冰风暴',
      unlockType: 'gold',
      unlockCost: 600,
      baseUpCost: 130,
      stepCost: 60,
      maxLevel: 20,
      rarity: 'blue',
      badge: '被动 · 自动冻结',
      ballCoeffBase: 1.9,
      ballCoeffPerLv: 0.26,
      desc: '【被动】自动在怪海最密处降下冰暴冻结，伤害 = 球伤 × 倍率'
    },
    {
      id: 'lightning',
      kind: 'passive',
      name: '电音连锁闪电',
      unlockType: 'gold',
      unlockCost: 700,
      baseUpCost: 135,
      stepCost: 60,
      maxLevel: 20,
      rarity: 'blue',
      badge: '被动 · 自动电击',
      ballCoeffBase: 2.2,
      ballCoeffPerLv: 0.30,
      desc: '【被动】自动释放高压雷电在鸡群间弹射，伤害 = 球伤 × 倍率'
    },
    {
      id: 'passive_frenzy',
      kind: 'passive',
      isAura: true,
      name: '狂暴弹幕光环',
      unlockType: 'gold',
      unlockCost: 500,
      baseUpCost: 110,
      stepCost: 50,
      maxLevel: 20,
      rarity: 'purple',
      badge: '被动 · 永久光环',
      ballCoeffBase: 0,
      ballCoeffPerLv: 0,
      desc: '【光环】永久提升全军主炮射速 +10% (+2.5%/级)，越打越快！'
    },
    {
      id: 'passive_greed',
      kind: 'passive',
      isAura: true,
      name: '黄金暴富光环',
      unlockType: 'gold',
      unlockCost: 500,
      baseUpCost: 110,
      stepCost: 50,
      maxLevel: 20,
      rarity: 'gold',
      badge: '被动 · 永久光环',
      ballCoeffBase: 0,
      ballCoeffPerLv: 0,
      desc: '【光环】永久提升每局通关金币收益 +20% (+6%/级)，刷金神器！'
    }
  ];

  // 局外 6 大核心战力养成（平滑线性+轻二次金币曲线：Lv.25 仅需 ~1100 金，彻底告别指数爆炸！）
  const META_UPGRADES = [
    { id: 'atk', icon: 'gun', name: '黄金篮球加压', short: '伤害 +20%/级', desc: '全技能与主炮基础伤害大幅提升', baseCost: 60, stepCost: 24, quadCost: 0.8, maxLevel: 60 },
    { id: 'turret', icon: 'turret', name: '左右侧翼炮塔', short: 'Lv.1/5/12/22进化', desc: '防线两侧部署自动索敌双管炮台', baseCost: 90, stepCost: 32, quadCost: 1.0, maxLevel: 40 },
    { id: 'hp', icon: 'wall', name: '城墙防线进化', short: '耐久 +28%/级', desc: '5/12/22/35级解锁电网/烈焰/护盾/圣殿墙', baseCost: 55, stepCost: 22, quadCost: 0.7, maxLevel: 60 },
    { id: 'car', icon: 'car', name: '战车引擎改装', short: 'Lv.8/16进化战车', desc: '战车伤害 +28%/级，Lv.8/16进化烈焰/紫金车', baseCost: 85, stepCost: 30, quadCost: 0.9, maxLevel: 40 },
    { id: 'crit', icon: 'crit', name: '墨镜精准锁头', short: '暴击 +5%/级', desc: '提升全军暴击几率，黄字暴击满屏炸裂', baseCost: 80, stepCost: 45, quadCost: 2.0, maxLevel: 15 },
    { id: 'cd', icon: 'cd', name: '电音节拍加速', short: '冷却 -4%/级', desc: '大幅缩短温压弹/冰暴/战车/雷电冷却', baseCost: 90, stepCost: 50, quadCost: 2.2, maxLevel: 14 }
  ];

  const MONETIZATION = {
    adSlots: {
      refresh_skill: { label: '免费刷新技能', rewardDesc: '重新抽取 3 张强化卡牌' },
      take_all_skill: { label: '我全都要', rewardDesc: '一次性获得全部 3 张强化卡牌' },
      revive_nuke: { label: '巨型金球清屏复活', rewardDesc: '天降巨型金篮球清空全场并恢复 75% 耐久' },
      double_reward: { label: '双倍结算奖励', rewardDesc: '本局金币与钻石收益翻倍' },
      unlock_supernova_ball: { label: '解锁紫金超新星霸主球', rewardDesc: '永久获得传说级紫金超新星攻击特效球' },
      unlock_laser_skill: { label: '解锁聚光镭射炮技能', rewardDesc: '永久解锁传说级聚光镭射炮，开局自带且伤害叠加球伤' }
    },
    iapPacks: [
      { id: 'ad_free_card', name: '终身免广告特权卡', priceCNY: 30, badge: '最热销', desc: '永久跳过全部激励视频，所有福利一键秒领 + 赠 300 钻石', rewards: { adFree: true, gems: 300, gold: 600 } },
      { id: 'starter_pack', name: '6元酷鸡战神首充', priceCNY: 6, badge: '10倍返利', desc: '立即获 900 金币 + 200 钻石 + 全技能永久伤害 +25%', rewards: { gold: 900, gems: 200, starterBuff: true } },
      { id: 'gem_chest', name: '球馆豪华补给箱', priceCNY: 18, badge: '超值', desc: '立即获 2800 金币 + 600 钻石', rewards: { gold: 2800, gems: 600 } }
    ]
  };

  return { BASE_WALL_HP: 360, SKILLS, UPGRADE_CARDS, ENEMIES, STAGES, BALL_SKINS, SKILL_WORKSHOP, META_UPGRADES, MONETIZATION };
});
