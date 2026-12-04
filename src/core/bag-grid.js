(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../../config/game-config.js'));
  } else {
    root.IronBastion = root.IronBastion || {};
    root.IronBastion.BagGrid = factory(root.IronBastion.Config);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Config) {
  class BagGrid {
    constructor() {
      this.cols = Config.GRID_COLS;
      this.rows = Config.GRID_ROWS;
      this.cells = [];
      this.reset();
    }

    reset() {
      this.cells = [];
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          // 初始解锁中间 3 列 (c = 1, 2, 3)，两侧 (c = 0, 4) 锁定用于局内扩格/激励视频变现
          const unlocked = c >= 1 && c <= 3;
          this.cells.push({
            index: r * this.cols + c,
            row: r,
            col: c,
            unlocked,
            item: null // { uid, weaponId, tier }
          });
        }
      }
      this._uidSeq = 1;
    }

    getCell(index) {
      return this.cells[index] || null;
    }

    getCellRC(row, col) {
      if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return null;
      return this.cells[row * this.cols + col];
    }

    getLockedCells() {
      return this.cells.filter((c) => !c.unlocked);
    }

    unlockNextCells(count) {
      const locked = this.getLockedCells();
      let unlockedCount = 0;
      for (let i = 0; i < Math.min(count, locked.length); i++) {
        locked[i].unlocked = true;
        unlockedCount++;
      }
      return unlockedCount;
    }

    unlockCell(index) {
      const cell = this.getCell(index);
      if (!cell || cell.unlocked) return false;
      cell.unlocked = true;
      return true;
    }

    findFirstEmptyUnlocked() {
      return this.cells.find((c) => c.unlocked && !c.item) || null;
    }

    findMergeableCell(weaponId, tier) {
      if (tier >= 4) return null;
      return this.cells.find(
        (c) => c.unlocked && c.item && c.item.weaponId === weaponId && c.item.tier === tier
      ) || null;
    }

    placeNewItem(weaponId, tier, preferredIndex) {
      tier = tier || 1;
      if (typeof preferredIndex === 'number') {
        const target = this.getCell(preferredIndex);
        if (target && target.unlocked) {
          if (!target.item) {
            target.item = { uid: this._uidSeq++, weaponId, tier };
            return { ok: true, action: 'placed', cellIndex: target.index, item: target.item };
          }
          if (target.item.weaponId === weaponId && target.item.tier === tier && tier < 4) {
            target.item.tier += 1;
            return { ok: true, action: 'merged', cellIndex: target.index, item: target.item };
          }
        }
      }

      // 优先自动合成同级，提升移动端单手操作爽感
      const mergeTarget = this.findMergeableCell(weaponId, tier);
      if (mergeTarget) {
        mergeTarget.item.tier += 1;
        return { ok: true, action: 'merged', cellIndex: mergeTarget.index, item: mergeTarget.item };
      }

      const empty = this.findFirstEmptyUnlocked();
      if (!empty) return { ok: false, reason: 'grid_full' };
      empty.item = { uid: this._uidSeq++, weaponId, tier };
      return { ok: true, action: 'placed', cellIndex: empty.index, item: empty.item };
    }

    moveOrMerge(fromIndex, toIndex) {
      if (fromIndex === toIndex) return { ok: false, reason: 'same_cell' };
      const from = this.getCell(fromIndex);
      const to = this.getCell(toIndex);
      if (!from || !to || !from.unlocked || !to.unlocked || !from.item) {
        return { ok: false, reason: 'invalid' };
      }

      if (!to.item) {
        to.item = from.item;
        from.item = null;
        return { ok: true, action: 'moved', cellIndex: toIndex, item: to.item };
      }

      if (
        to.item.weaponId === from.item.weaponId &&
        to.item.tier === from.item.tier &&
        to.item.tier < 4
      ) {
        to.item.tier += 1;
        from.item = null;
        return { ok: true, action: 'merged', cellIndex: toIndex, item: to.item };
      }

      // 交换位置，方便调整相邻协同 Buff
      const tmp = to.item;
      to.item = from.item;
      from.item = tmp;
      return { ok: true, action: 'swapped', cellIndex: toIndex, item: to.item };
    }

    sellItem(index) {
      const cell = this.getCell(index);
      if (!cell || !cell.item) return { ok: false, refund: 0 };
      const def = Config.WEAPONS[cell.item.weaponId];
      const refund = Math.max(2, Math.floor((def ? def.cost : 4) * cell.item.tier * 0.6));
      cell.item = null;
      return { ok: true, refund };
    }

    // 计算每个炮塔格位的相邻协同加成（弹药箱/能源核心强化上下左右炮塔）
    getSynergyBonuses(index) {
      const cell = this.getCell(index);
      if (!cell || !cell.item) return { dmgBonus: 0, rateBonus: 0, linkedSources: [] };
      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1]
      ];
      let dmgBonus = 0;
      let rateBonus = 0;
      const linkedSources = [];
      for (const [dr, dc] of dirs) {
        const nb = this.getCellRC(cell.row + dr, cell.col + dc);
        if (nb && nb.unlocked && nb.item && nb.item.weaponId === 'ammo') {
          const def = Config.WEAPONS.ammo;
          const tierFactor = 1 + (nb.item.tier - 1) * 0.5;
          dmgBonus += def.adjacentDmgBonus * tierFactor;
          rateBonus += def.adjacentRateBonus * tierFactor;
          linkedSources.push(nb.index);
        }
      }
      return { dmgBonus, rateBonus, linkedSources };
    }

    getActiveTurrets() {
      const list = [];
      for (const cell of this.cells) {
        if (!cell.unlocked || !cell.item) continue;
        const def = Config.WEAPONS[cell.item.weaponId];
        if (!def || def.role === 'support') continue;
        const synergy = this.getSynergyBonuses(cell.index);
        const tierMult = Config.TIER_MULTIPLIERS[cell.item.tier] || 1;
        list.push({
          cellIndex: cell.index,
          row: cell.row,
          col: cell.col,
          uid: cell.item.uid,
          weaponId: cell.item.weaponId,
          tier: cell.item.tier,
          def,
          tierMult,
          synergy
        });
      }
      return list;
    }

    getTotalPowerScore() {
      let score = 0;
      for (const t of this.getActiveTurrets()) {
        const dps = t.def.damage * t.tierMult * (1 + t.synergy.dmgBonus) * t.def.fireRate * (1 + t.synergy.rateBonus);
        score += Math.round(dps);
      }
      return score;
    }
  }

  return BagGrid;
});
