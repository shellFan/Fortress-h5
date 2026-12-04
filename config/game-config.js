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
    { id: 'gun_multishot', skillId: 'gun', name: '多重篮球齐射 +1', rarity: 'gold', desc: '每次额外并发 +1 颗高速旋转篮球，横扫全场', maxPicks: 3, apply: (s) => { s.gun.multishot += 1; s.skillLevels.gun++; } },
    { id: 'gun_burst', skillId: 'gun', name: '极速连发 +1', rarity: 'gold', desc: '每次射击连续抛射 +1 轮篮球弹幕', maxPicks: 2, apply: (s) => { s.gun.burst += 1; s.skillLevels.gun++; } },
    { id: 'gun_split', skillId: 'gun', name: '弹力分裂篮球', rarity: 'gold', desc: '篮球命中后向四周弹射分裂 4 颗迷你篮球（清屏神技）', maxPicks: 2, apply: (s) => { s.gun.splitCount += 4; s.skillLevels.gun++; } },
    { id: 'gun_pierce', skillId: 'gun', name: '大力穿心球', rarity: 'purple', desc: '篮球额外穿透 +2 名敌人，伤害 +25%', maxPicks: 3, apply: (s) => { s.gun.pierce += 2; s.gun.damageMult += 0.25; s.skillLevels.gun++; } },
    { id: 'gun_fire', skillId: 'gun', name: '火焰暴扣球', rarity: 'purple', desc: '篮球命中引发火焰爆炸并点燃周围敌人', maxPicks: 2, apply: (s) => { s.gun.explosiveRadius += 1.35; s.gun.burnDps += 18; s.skillLevels.gun++; } },
    { id: 'gun_rapid', skillId: 'gun', name: '节奏超频手速', rarity: 'blue', desc: '射击速度 +30%，暴击率 +10%', maxPicks: 3, apply: (s) => { s.gun.fireRateMult += 0.30; s.gun.critChance += 0.10; s.skillLevels.gun++; } },

    { id: 'unlock_thermo', skillId: 'thermo', name: '烈焰灌篮弹', rarity: 'purple', desc: '发射巨型火焰灌篮弹，大范围爆破并点燃球场', isUnlock: true, maxPicks: 1, apply: (s) => { s.skillLevels.thermo = 1; } },
    { id: 'up_thermo', skillId: 'thermo', name: '超级暴扣连弹', rarity: 'purple', requiresSkill: 'thermo', desc: '灌篮弹伤害 +50%，范围 +30%，额外连发 +1 枚', maxPicks: 3, apply: (s) => { s.skillLevels.thermo++; s.skillMods.thermoCount += 1; s.skillMods.thermoDmg += 0.5; } },
    { id: 'unlock_frost', skillId: 'frost', name: '极寒冰风暴', rarity: 'blue', desc: '在怪群最密集处召唤冰暴，大范围冻结成冰雕', isUnlock: true, maxPicks: 1, apply: (s) => { s.skillLevels.frost = 1; } },
    { id: 'up_frost', skillId: 'frost', name: '绝对零度冰场', rarity: 'purple', requiresSkill: 'frost', desc: '冰暴范围 +35%，伤害 +55%，冷却缩短 20%', maxPicks: 3, apply: (s) => { s.skillLevels.frost++; s.skillMods.frostDmg += 0.55; s.skillMods.frostCd *= 0.8; } },
    { id: 'unlock_laser', skillId: 'laser', name: '聚光镭射炮', rarity: 'purple', desc: '舞台高能紫光纵深横扫，瞬间清空一整列敌人', isUnlock: true, maxPicks: 1, apply: (s) => { s.skillLevels.laser = 1; } },
    { id: 'up_laser', skillId: 'laser', name: '双倍聚光灯', rarity: 'gold', requiresSkill: 'laser', desc: '聚光镭射伤害 +55%，光束数量 +1 道', maxPicks: 3, apply: (s) => { s.skillLevels.laser++; s.skillMods.laserCount += 1; s.skillMods.laserDmg += 0.55; } },
    { id: 'unlock_car', skillId: 'car', name: '潮车全线漂移', rarity: 'purple', desc: '呼叫涂鸦敞篷潮车全速冲锋，碾压并击飞成排敌人', isUnlock: true, maxPicks: 1, apply: (s) => { s.skillLevels.car = 1; } },
    { id: 'up_car', skillId: 'car', name: '豪华漂移车队', rarity: 'gold', requiresSkill: 'car', desc: '每次额外出动 +1 辆潮车，撞击伤害 +45%', maxPicks: 3, apply: (s) => { s.skillLevels.car++; s.skillMods.carCount += 1; s.skillMods.carDmg += 0.45; } },
    { id: 'unlock_lightning', skillId: 'lightning', name: '电音连锁闪电', rarity: 'blue', desc: '释放狂暴电音闪电，在敌群中连续跳跃电击 5 次', isUnlock: true, maxPicks: 1, apply: (s) => { s.skillLevels.lightning = 1; } },
    { id: 'up_lightning', skillId: 'lightning', name: '狂欢雷暴节拍', rarity: 'purple', requiresSkill: 'lightning', desc: '闪电弹射目标 +3，伤害 +50%，冷却缩短 18%', maxPicks: 3, apply: (s) => { s.skillLevels.lightning++; s.skillMods.lightningChains += 3; s.skillMods.lightningDmg += 0.5; } },
    { id: 'wall_repair', skillId: 'gun', name: '舞台紧急加固', rarity: 'blue', desc: '立即恢复防线 35% 耐久，最大耐久 +20%', maxPicks: 2, apply: (s) => { s.maxHp = Math.round(s.maxHp * 1.2); s.hp = Math.min(s.maxHp, s.hp + Math.round(s.maxHp * 0.35)); } }
  ];

  const ENEMIES = {
    zombie: { id: 'zombie', name: '练习鸡', hp: 52, speed: 2.05, damage: 10, xp: 14, radius: 0.56, color: '#facc15', scale: 1.0 },
    runner: { id: 'runner', name: '铁山靠快鸡', hp: 34, speed: 3.45, damage: 8, xp: 14, radius: 0.46, color: '#fb923c', scale: 0.88 },
    brute: { id: 'brute', name: '篮板重甲鸡', hp: 165, speed: 1.35, damage: 18, xp: 28, radius: 0.78, color: '#60a5fa', scale: 1.32 },
    hazmat: { id: 'hazmat', name: '荧光尖叫鸡', hp: 78, speed: 1.85, damage: 14, xp: 20, radius: 0.58, color: '#a3e635', scale: 1.06 },
    boss: { id: 'boss', name: '巨无霸黑金鸡王', hp: 2200, speed: 0.92, damage: 45, xp: 140, radius: 1.45, color: '#1e293b', scale: 2.1, isBoss: true }
  };

  const STAGES = [
    {
      stage: 1,
      name: '街头半场热身',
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
      name: '地下潮酷球馆',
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
      name: '选秀狂欢舞台',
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
      name: '万人巨星体育馆',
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
      name: '终极巅峰总决赛',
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
