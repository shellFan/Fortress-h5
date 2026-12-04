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
  const SAVE_KEY = 'iron_bastion_save_v1';

  function createDefaultSave() {
    return {
      gold: 160,
      gems: 50,
      highestStage: 1,
      selectedStage: 1,
      themeId: 'military',
      adFree: false,
      starterBuff: false,
      purchasedPacks: {},
      upgrades: {
        atk: 0,
        hp: 0,
        gold: 0,
        crit: 0
      },
      stats: {
        totalKills: 0,
        totalRuns: 0,
        adsWatched: 0
      }
    };
  }

  class MetaSave {
    constructor() {
      this.data = createDefaultSave();
      this.load();
    }

    load() {
      const raw = Bridge.storageGet(SAVE_KEY);
      if (!raw) return;
      try {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        this.data = Object.assign(createDefaultSave(), parsed);
        this.data.upgrades = Object.assign(createDefaultSave().upgrades, parsed.upgrades || {});
        this.data.stats = Object.assign(createDefaultSave().stats, parsed.stats || {});
        this.data.purchasedPacks = parsed.purchasedPacks || {};
      } catch (_) {}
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
      return Math.round(def.baseCost * Math.pow(def.costGrowth, lv));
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
      return { ok: true, level: lv + 1, cost };
    }

    getBonuses() {
      const u = this.data.upgrades;
      return {
        atkMult: 1 + (u.atk || 0) * 0.12 + (this.data.starterBuff ? 0.15 : 0),
        hpMult: 1 + (u.hp || 0) * 0.18,
        startGoldBonus: (u.gold || 0) * 2,
        critBonus: (u.crit || 0) * 0.04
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
