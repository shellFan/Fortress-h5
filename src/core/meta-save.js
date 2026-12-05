(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('../../config/game-config.js'),
      require('../platform/miniapp-bridge.js')
    );
  } else {
    root.IronBastion = root.IronBastion || {};
    root.IronBastion.MetaSave = factory(root.IronBastion.Config, root.IronBastion.Bridge);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Config, Bridge) {
  const SAVE_KEY = 'iron_bastion_horde_save_v2';

  function createDefaultSave() {
    return {
      gold: 200,
      gems: 60,
      highestStage: 1,
      selectedStage: 1,
      themeId: 'military',
      adFree: false,
      starterBuff: false,
      purchasedPacks: {},
      unlockedBalls: ['classic'],
      equippedBall: 'classic',
      skillWorkshop: {}, // { skillId: level (>=1 表示已永久解锁) }
      upgrades: { atk: 0, turret: 0, hp: 0, car: 0, crit: 0, cd: 0 },
      stats: { totalKills: 0, totalRuns: 0, adsWatched: 0 }
    };
  }

  class MetaSave {
    constructor() {
      this.data = createDefaultSave();
      this.load();
    }

    load() {
      const raw = Bridge.storageGet(SAVE_KEY);
      if (raw) {
        try {
          const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
          this.data = Object.assign(createDefaultSave(), parsed);
          this.data.upgrades = Object.assign(createDefaultSave().upgrades, parsed.upgrades || {});
          this.data.stats = Object.assign(createDefaultSave().stats, parsed.stats || {});
          if (!Array.isArray(this.data.unlockedBalls) || !this.data.unlockedBalls.includes('classic')) {
            this.data.unlockedBalls = ['classic'];
          }
          if (!this.data.equippedBall) this.data.equippedBall = 'classic';
          this.data.skillWorkshop = parsed.skillWorkshop || {};
        } catch (_) {}
      }

      // 本地测试环境 (localhost / 127.0.0.1) 自动解锁全部 50 关，方便测试，不影响微信/抖音正式线上包
      const isLocalDev =
        typeof window !== 'undefined' &&
        window.location &&
        (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
      if (isLocalDev && Config && Config.STAGES) {
        this.data.highestStage = Config.STAGES.length;
      }
    }

    save() {
      try {
        Bridge.storageSet(SAVE_KEY, JSON.stringify(this.data));
      } catch (_) {}
    }

    getUpgradeCost(upgradeId) {
      const def = Config.META_UPGRADES.find((u) => u.id === upgradeId);
      if (!def) return Infinity;
      const lv = this.data.upgrades[upgradeId] || 0;
      if (lv >= def.maxLevel) return Infinity;
      // 平滑线性 + 轻二次经济曲线（告别指数爆炸）
      const step = def.stepCost || 25;
      const quad = def.quadCost || 0.8;
      return Math.round(def.baseCost + lv * step + lv * lv * quad);
    }

    getSkillWorkshopCost(skillId) {
      const def = (Config.SKILL_WORKSHOP || []).find((s) => s.id === skillId);
      if (!def) return Infinity;
      const lv = this.data.skillWorkshop[skillId] || 0;
      if (lv === 0) return def.unlockCost;
      if (lv >= def.maxLevel) return Infinity;
      return Math.round(def.baseUpCost + (lv - 1) * def.stepCost + (lv - 1) * (lv - 1) * 1.6);
    }

    unlockOrUpgradeSkill(skillId, viaAd) {
      const def = (Config.SKILL_WORKSHOP || []).find((s) => s.id === skillId);
      if (!def) return { ok: false, reason: 'not_found' };
      const lv = this.data.skillWorkshop[skillId] || 0;
      if (lv >= def.maxLevel) return { ok: false, reason: 'max_level' };
      if (lv === 0 && def.unlockType === 'ad' && !viaAd) {
        return { ok: false, reason: 'need_ad' };
      }
      const cost = this.getSkillWorkshopCost(skillId);
      if (!(lv === 0 && viaAd)) {
        if (this.data.gold < cost) return { ok: false, reason: 'no_gold' };
        this.data.gold -= cost;
      }
      this.data.skillWorkshop[skillId] = lv + 1;
      this.save();
      return { ok: true, level: lv + 1, unlocked: lv === 0 };
    }

    buyUpgrade(upgradeId) {
      const def = Config.META_UPGRADES.find((u) => u.id === upgradeId);
      if (!def) return { ok: false, reason: 'not_found' };
      const lv = this.data.upgrades[upgradeId] || 0;
      if (lv >= def.maxLevel) return { ok: false, reason: 'max_level' };
      const cost = this.getUpgradeCost(upgradeId);
      if (this.data.gold < cost) return { ok: false, reason: 'no_gold' };
      this.data.gold -= cost;
      this.data.upgrades[upgradeId] = lv + 1;
      this.save();
      return { ok: true, level: lv + 1 };
    }

    getEquippedBall() {
      const id = this.data.equippedBall || 'classic';
      return (Config.BALL_SKINS || []).find((b) => b.id === id) || Config.BALL_SKINS[0];
    }

    unlockBall(ballId, viaAd) {
      const skin = (Config.BALL_SKINS || []).find((b) => b.id === ballId);
      if (!skin) return { ok: false, reason: 'not_found' };
      if (this.data.unlockedBalls.includes(ballId)) {
        this.data.equippedBall = ballId;
        this.save();
        return { ok: true, equipped: true };
      }
      if (!viaAd && skin.unlockType === 'gold') {
        if (this.data.gold < skin.cost) return { ok: false, reason: 'no_gold' };
        this.data.gold -= skin.cost;
      }
      this.data.unlockedBalls.push(ballId);
      this.data.equippedBall = ballId;
      this.save();
      return { ok: true, unlocked: true };
    }

    equipBall(ballId) {
      if (!this.data.unlockedBalls.includes(ballId)) return false;
      this.data.equippedBall = ballId;
      this.save();
      return true;
    }

    getBonuses() {
      const u = this.data.upgrades;
      const hpLv = u.hp || 0;
      const carLv = u.car || 0;
      const turretLv = u.turret || 0;
      const ball = this.getEquippedBall();
      const bb = ball ? ball.bonuses : {};
      // 城墙 5 阶进化：0钢铁 / 1电网 / 2烈焰 / 3护盾 / 4黄金圣殿
      const wallTier = hpLv >= 35 ? 4 : hpLv >= 22 ? 3 : hpLv >= 12 ? 2 : hpLv >= 5 ? 1 : 0;
      // 战车 3 阶进化：1黑金赛车 / 2烈焰重装车 / 3紫金超新星霸主
      const carTier = carLv >= 16 ? 3 : carLv >= 8 ? 2 : 1;
      // 左右侧翼炮塔：0未解锁 / 1左塔 / 2双塔 / 3黄金双发重炮 / 4紫金离子双塔
      const turretTier = turretLv >= 22 ? 4 : turretLv >= 12 ? 3 : turretLv >= 5 ? 2 : turretLv >= 1 ? 1 : 0;
      return {
        atkMult: 1 + (u.atk || 0) * 0.22 + (bb.dmgMult || 0) + (this.data.starterBuff ? 0.25 : 0),
        hpMult: 1 + hpLv * 0.28,
        wallTier,
        ballSkin: ball,
        skillWorkshop: Object.assign({}, this.data.skillWorkshop || {}),
        turretLv,
        turretTier,
        carLv,
        carTier,
        carDmgMult: 1 + carLv * 0.30,
        startWithCar: carLv >= 3,
        critBonus: (u.crit || 0) * 0.05 + (bb.critBonus || 0),
        cdMult: Math.max(0.42, 1 - (u.cd || 0) * 0.04)
      };
    }

    applyIapPack(pack) {
      if (!pack || !pack.rewards) return;
      if (pack.rewards.gold) this.data.gold += pack.rewards.gold;
      if (pack.rewards.gems) this.data.gems += pack.rewards.gems;
      if (pack.rewards.adFree) this.data.adFree = true;
      if (pack.rewards.starterBuff) this.data.starterBuff = true;
      this.data.purchasedPacks[pack.id] = (this.data.purchasedPacks[pack.id] || 0) + 1;
      this.save();
    }

    recordRunResult(stage, victory, goldEarned, gemsEarned, kills) {
      this.data.gold += goldEarned;
      this.data.gems += gemsEarned;
      this.data.stats.totalKills += kills;
      this.data.stats.totalRuns += 1;
      if (victory && stage >= this.data.highestStage && stage < Config.STAGES.length) {
        this.data.highestStage = stage + 1;
        this.data.selectedStage = this.data.highestStage;
      }
      this.save();
    }
  }

  return MetaSave;
});
