(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('../../config/game-config.js'),
      require('./bag-grid.js')
    );
  } else {
    root.IronBastion = root.IronBastion || {};
    root.IronBastion.CombatSim = factory(root.IronBastion.Config, root.IronBastion.BagGrid);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Config, BagGrid) {
  // 确定性伪随机（用于仿真可复现，同时默认使用随机种子）
  function createRng(seed) {
    let s = (seed || Date.now()) >>> 0;
    return function () {
      s = (1664525 * s + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  class CombatSim {
    constructor(options) {
      options = options || {};
      this.rng = createRng(options.seed);
      this.bag = new BagGrid();
      this.events = [];
      this.phase = 'HOME'; // HOME | PREPARE | BATTLE | AFFIX | VICTORY | DEFEAT
      this.stageConfig = Config.STAGES[0];
      this.waveIndex = 0;
      this.metaBonuses = { atkMult: 1, hpMult: 1, startGoldBonus: 0, critBonus: 0 };
      this.shopItems = [];
      this.affixChoices = [];
      this.enemies = [];
      this.projectiles = [];
      this.turretCooldowns = {};
      this.reviveUsed = false;
      this.doubleRewardClaimed = false;
      this.resetRun(1, this.metaBonuses);
    }

    resetRun(stageNumber, metaBonuses) {
      const idx = Math.max(0, Math.min(Config.STAGES.length - 1, (stageNumber || 1) - 1));
      this.stageConfig = Config.STAGES[idx];
      this.metaBonuses = Object.assign(
        { atkMult: 1, hpMult: 1, startGoldBonus: 0, critBonus: 0 },
        metaBonuses || {}
      );
      this.bag.reset();
      this.events = [];
      this.enemies = [];
      this.projectiles = [];
      this.turretCooldowns = {};
      this.waveIndex = 0;
      this.kills = 0;
      this.totalDamage = 0;
      this.reviveUsed = false;
      this.doubleRewardClaimed = false;
      this.runTime = 0;
      this._entitySeq = 1;

      this.mods = {
        damageMult: this.metaBonuses.atkMult,
        fireRateMult: 1.0,
        critChance: 0.08 + this.metaBonuses.critBonus,
        critMult: 1.8,
        extraProjectiles: 0,
        bonusPierce: 0,
        burnDpsPct: 0,
        maxHpMult: 1.0,
        goldMult: 1.0,
        splashMult: 1.0
      };

      this.baseMaxHp = Math.round(Config.BASE_FORTRESS_HP * this.metaBonuses.hpMult);
      this.maxHp = this.baseMaxHp;
      this.hp = this.maxHp;
      this.battleGold = this.stageConfig.startGold + this.metaBonuses.startGoldBonus;

      // 开局赠送 2 座基础加特林，保证第 1 秒就能开打且有合成引导
      this.bag.placeNewItem('gatling', 1, 6);
      this.bag.placeNewItem('gatling', 1, 7);

      this.spawnQueue = [];
      this.spawnTimer = 0;
      this.affixChoices = [];
      this.rollShop(true);
      this.phase = 'PREPARE';
      this.pushEvent('run_start', { stage: this.stageConfig.stage });
    }

    pushEvent(type, payload) {
      this.events.push({ type, payload });
    }

    drainEvents() {
      const out = this.events;
      this.events = [];
      return out;
    }

    rollShop(isFree) {
      if (!isFree) {
        if (this.battleGold < Config.SHOP_REFRESH_COST) return false;
        this.battleGold -= Config.SHOP_REFRESH_COST;
      }
      const weaponKeys = Object.keys(Config.WEAPONS);
      const list = [];
      for (let i = 0; i < 3; i++) {
        // 第1波偏向基础输出，后续解锁更多辅助与AOE
        const id = weaponKeys[Math.floor(this.rng() * weaponKeys.length)];
        const def = Config.WEAPONS[id];
        const tier = this.waveIndex >= 2 && this.rng() < 0.22 ? 2 : 1;
        const cost = tier === 2 ? Math.round(def.cost * 1.8) : def.cost;
        list.push({
          slot: i,
          weaponId: id,
          tier,
          cost,
          bought: false
        });
      }
      this.shopItems = list;
      return true;
    }

    buyShopItem(slotIndex, targetCellIndex) {
      const offer = this.shopItems[slotIndex];
      if (!offer || offer.bought) return { ok: false, reason: 'sold_out' };
      if (this.battleGold < offer.cost) return { ok: false, reason: 'no_gold' };

      const res = this.bag.placeNewItem(offer.weaponId, offer.tier, targetCellIndex);
      if (!res.ok) return res;

      this.battleGold -= offer.cost;
      offer.bought = true;
      if (res.action === 'merged') {
        this.pushEvent('merge', { cellIndex: res.cellIndex, item: res.item });
      }
      return res;
    }

    unlockCellWithGold(cellIndex) {
      if (this.battleGold < Config.CELL_UNLOCK_GOLD_COST) return { ok: false, reason: 'no_gold' };
      const ok = this.bag.unlockCell(cellIndex);
      if (!ok) return { ok: false, reason: 'already_unlocked' };
      this.battleGold -= Config.CELL_UNLOCK_GOLD_COST;
      return { ok: true };
    }

    startNextWave() {
      if (this.phase !== 'PREPARE') return false;
      const waveDef = this.stageConfig.waves[this.waveIndex];
      if (!waveDef) return false;

      this.spawnQueue = [];
      for (let i = 0; i < waveDef.count; i++) {
        const typeId = waveDef.mix[Math.floor(this.rng() * waveDef.mix.length)];
        this.spawnQueue.push({ typeId, delay: waveDef.interval });
      }
      if (waveDef.boss) {
        this.spawnQueue.push({ typeId: 'boss', delay: 1.4 });
      }
      this.spawnTimer = 0.2;
      this.phase = 'BATTLE';
      this.pushEvent('wave_start', {
        wave: this.waveIndex + 1,
        totalWaves: this.stageConfig.waves.length,
        hasBoss: !!waveDef.boss
      });
      return true;
    }

    _spawnEnemy(typeId) {
      const tpl = Config.ENEMIES[typeId] || Config.ENEMIES.grunt;
      const waveScale = 1 + this.waveIndex * 0.28;
      const hp = Math.round(tpl.hp * this.stageConfig.hpScale * waveScale);
      const laneX = (this.rng() * 2 - 1) * (tpl.isBoss ? 1.5 : 5.2);
      const enemy = {
        uid: this._entitySeq++,
        typeId,
        x: laneX,
        z: -24 - this.rng() * 2.5,
        hp,
        maxHp: hp,
        speed: tpl.speed,
        damage: tpl.damage,
        reward: tpl.reward,
        radius: tpl.radius,
        color: tpl.color,
        scale: tpl.scale,
        isBoss: !!tpl.isBoss,
        slowTimer: 0,
        slowFactor: 0,
        burnTimer: 0,
        burnDps: 0,
        hitFlash: 0
      };
      this.enemies.push(enemy);
      this.pushEvent('enemy_spawn', { enemy });
    }

    _getTurretWorldPos(turret) {
      // 5列映射到 X [-4.2, 4.2]，3行映射到 Z [2.2, 5.2]
      const x = (turret.col - 2) * 2.05;
      const z = 2.6 + turret.row * 1.35;
      return { x, z };
    }

    _findNearestEnemy(tx, tz, range) {
      let best = null;
      let bestScore = Infinity;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const dx = e.x - tx;
        const dz = e.z - tz;
        const dist = Math.hypot(dx, dz);
        if (dist <= range) {
          // 优先攻击更靠近堡垒（z 更大）的敌人
          const threat = (5.0 - e.z) * 0.7 + dist * 0.3;
          if (threat < bestScore) {
            bestScore = threat;
            best = e;
          }
        }
      }
      return best;
    }

    _damageEnemy(enemy, amount, isCrit, sourceWeaponId) {
      if (!enemy || enemy.hp <= 0) return;
      enemy.hp -= amount;
      enemy.hitFlash = 0.12;
      this.totalDamage += amount;
      this.pushEvent('hit', {
        x: enemy.x,
        z: enemy.z,
        amount: Math.round(amount),
        isCrit: !!isCrit,
        weaponId: sourceWeaponId
      });

      if (this.mods.burnDpsPct > 0) {
        enemy.burnTimer = 3.0;
        const pct = enemy.isBoss ? this.mods.burnDpsPct * 0.5 : this.mods.burnDpsPct;
        enemy.burnDps = Math.max(enemy.burnDps, enemy.maxHp * pct);
      }

      if (enemy.hp <= 0) {
        enemy.hp = 0;
        this.kills += 1;
        const goldGain = Math.max(1, Math.round(enemy.reward * this.mods.goldMult));
        this.battleGold += goldGain;
        this.pushEvent('kill', {
          x: enemy.x,
          z: enemy.z,
          isBoss: enemy.isBoss,
          color: enemy.color,
          goldGain
        });
      }
    }

    _fireTurret(turret, target) {
      const origin = this._getTurretWorldPos(turret);
      const baseDmg =
        turret.def.damage *
        turret.tierMult *
        (1 + turret.synergy.dmgBonus) *
        this.mods.damageMult;
      const shots = 1 + this.mods.extraProjectiles;
      const dmgPerShot = shots > 1 ? baseDmg * 0.75 : baseDmg;

      const baseAngle = Math.atan2(target.x - origin.x, target.z - origin.z);

      for (let s = 0; s < shots; s++) {
        const spread = shots === 1 ? 0 : (s - (shots - 1) / 2) * 0.14;
        const angle = baseAngle + spread;
        const isCrit = this.rng() < this.mods.critChance;
        const finalDmg = dmgPerShot * (isCrit ? this.mods.critMult : 1);

        if (turret.def.chain > 0) {
          // 特斯拉电弧瞬时连锁命中
          const hitList = [target];
          this._damageEnemy(target, finalDmg, isCrit, turret.weaponId);
          let cur = target;
          for (let c = 1; c < turret.def.chain; c++) {
            let next = null;
            let bestDist = 6.5;
            for (const other of this.enemies) {
              if (other.hp <= 0 || hitList.includes(other)) continue;
              const d = Math.hypot(other.x - cur.x, other.z - cur.z);
              if (d < bestDist) {
                bestDist = d;
                next = other;
              }
            }
            if (!next) break;
            hitList.push(next);
            this._damageEnemy(next, finalDmg * 0.78, isCrit, turret.weaponId);
            cur = next;
          }
          this.pushEvent('chain', {
            from: origin,
            points: hitList.map((e) => ({ x: e.x, z: e.z })),
            color: turret.def.color
          });
        } else {
          this.projectiles.push({
            uid: this._entitySeq++,
            weaponId: turret.weaponId,
            x: origin.x,
            z: origin.z,
            vx: Math.sin(angle) * turret.def.projectileSpeed,
            vz: Math.cos(angle) * turret.def.projectileSpeed,
            damage: finalDmg,
            isCrit,
            splash: turret.def.splash * this.mods.splashMult,
            pierceLeft: turret.def.pierce + this.mods.bonusPierce,
            slow: turret.def.slow,
            color: turret.def.color,
            hitIds: new Set(),
            life: 1.8
          });
        }
      }

      this.pushEvent('shoot', {
        cellIndex: turret.cellIndex,
        weaponId: turret.weaponId,
        angle: baseAngle
      });
    }

    step(dt) {
      dt = Math.min(Math.max(dt, 0), 0.1);
      if (this.phase !== 'BATTLE') return;
      this.runTime += dt;

      // 1. 刷怪队列
      if (this.spawnQueue.length > 0) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          const next = this.spawnQueue.shift();
          this._spawnEnemy(next.typeId);
          this.spawnTimer = next.delay;
        }
      }

      // 2. 炮塔自动索敌开火
      const turrets = this.bag.getActiveTurrets();
      for (const turret of turrets) {
        const key = turret.uid;
        let cd = (this.turretCooldowns[key] || 0) - dt;
        if (cd <= 0) {
          const pos = this._getTurretWorldPos(turret);
          const target = this._findNearestEnemy(pos.x, pos.z, turret.def.range);
          if (target) {
            this._fireTurret(turret, target);
            const rate =
              turret.def.fireRate * (1 + turret.synergy.rateBonus) * this.mods.fireRateMult;
            cd = 1 / Math.max(0.25, rate);
          } else {
            cd = 0.08;
          }
        }
        this.turretCooldowns[key] = cd;
      }

      // 3. 弹道飞行与碰撞
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        p.life -= dt;
        let remove = p.life <= 0 || p.z < -28 || Math.abs(p.x) > 10;

        if (!remove) {
          for (const e of this.enemies) {
            if (e.hp <= 0 || p.hitIds.has(e.uid)) continue;
            const d = Math.hypot(e.x - p.x, e.z - p.z);
            if (d <= e.radius + 0.35) {
              p.hitIds.add(e.uid);
              if (p.splash > 0) {
                for (const other of this.enemies) {
                  if (other.hp <= 0) continue;
                  if (Math.hypot(other.x - p.x, other.z - p.z) <= p.splash) {
                    this._damageEnemy(other, p.damage, p.isCrit, p.weaponId);
                    if (p.slow > 0) {
                      other.slowTimer = 2.4;
                      other.slowFactor = Math.max(other.slowFactor, p.slow);
                    }
                  }
                }
                this.pushEvent('explosion', {
                  x: p.x,
                  z: p.z,
                  radius: p.splash,
                  color: p.color
                });
              } else {
                this._damageEnemy(e, p.damage, p.isCrit, p.weaponId);
                if (p.slow > 0) {
                  e.slowTimer = 2.2;
                  e.slowFactor = Math.max(e.slowFactor, p.slow);
                }
              }

              if (p.pierceLeft > 0) {
                p.pierceLeft -= 1;
              } else {
                remove = true;
                break;
              }
            }
          }
        }

        if (remove) {
          this.projectiles.splice(i, 1);
        }
      }

      // 4. 敌人推进、状态效果、撞击堡垒防线 (z >= 1.2)
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.hp <= 0) {
          this.enemies.splice(i, 1);
          continue;
        }
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
        if (e.slowTimer > 0) {
          e.slowTimer -= dt;
          if (e.slowTimer <= 0) e.slowFactor = 0;
        }
        if (e.burnTimer > 0) {
          e.burnTimer -= dt;
          this._damageEnemy(e, e.burnDps * dt, false, 'burn');
          if (e.hp <= 0) {
            this.enemies.splice(i, 1);
            continue;
          }
        }

        const speedMult = 1 - e.slowFactor;
        e.z += e.speed * speedMult * dt;

        if (e.z >= 1.2) {
          this.hp = Math.max(0, this.hp - e.damage);
          this.pushEvent('fortress_hit', { damage: e.damage, hp: this.hp, maxHp: this.maxHp });
          if (!e.isBoss) {
            this.enemies.splice(i, 1);
          } else {
            // Boss 撞击后击退并继续压迫
            e.z -= 3.2;
          }
          if (this.hp <= 0) {
            this.phase = 'DEFEAT';
            this.pushEvent('defeat', this.getSummary(false));
            return;
          }
        }
      }

      // 5. 波次清空判定
      if (this.spawnQueue.length === 0 && this.enemies.length === 0) {
        this.projectiles = [];
        if (this.waveIndex >= this.stageConfig.waves.length - 1) {
          this.phase = 'VICTORY';
          this.pushEvent('victory', this.getSummary(true));
        } else {
          this.waveIndex += 1;
          this.battleGold += 8 + this.waveIndex * 2;
          this.affixChoices = this._rollAffixes(3);
          this.phase = 'AFFIX';
          this.pushEvent('affix_offer', { choices: this.affixChoices });
        }
      }
    }

    _rollAffixes(count) {
      const pool = Config.AFFIXES.slice();
      const picks = [];
      for (let i = 0; i < count && pool.length > 0; i++) {
        const idx = Math.floor(this.rng() * pool.length);
        picks.push(pool.splice(idx, 1)[0]);
      }
      return picks;
    }

    chooseAffix(affixIndex, takeAll) {
      if (this.phase !== 'AFFIX') return false;
      if (takeAll) {
        for (const a of this.affixChoices) {
          a.apply(this.mods, this);
        }
      } else {
        const chosen = this.affixChoices[affixIndex];
        if (!chosen) return false;
        chosen.apply(this.mods, this);
      }
      this.affixChoices = [];
      this.rollShop(true);
      this.phase = 'PREPARE';
      return true;
    }

    triggerReviveNuke() {
      if (this.phase !== 'DEFEAT' || this.reviveUsed) return false;
      this.reviveUsed = true;
      this.hp = Math.round(this.maxHp * 0.7);
      // 清空全场非 Boss 敌人，对 Boss 造成 35% 最大生命伤害
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.isBoss) {
          this._damageEnemy(e, e.maxHp * 0.35, true, 'nuke');
          e.z = Math.min(e.z, -12);
        } else {
          this._damageEnemy(e, e.hp + 999, true, 'nuke');
        }
      }
      this.enemies = this.enemies.filter((e) => e.hp > 0);
      this.phase = 'BATTLE';
      this.pushEvent('nuke', {});
      return true;
    }

    getSummary(victory) {
      const progressRatio = (this.waveIndex + (victory ? 1 : 0)) / this.stageConfig.waves.length;
      const gold = victory
        ? this.stageConfig.clearRewardGold + this.kills * 2
        : Math.round(this.stageConfig.clearRewardGold * 0.35 * Math.max(0.25, progressRatio)) + this.kills;
      const gems = victory
        ? this.stageConfig.clearRewardGems
        : Math.round(this.stageConfig.clearRewardGems * 0.25);
      return {
        stage: this.stageConfig.stage,
        stageName: this.stageConfig.name,
        victory,
        kills: this.kills,
        totalDamage: Math.round(this.totalDamage),
        waveReached: this.waveIndex + 1,
        totalWaves: this.stageConfig.waves.length,
        rewardGold: gold,
        rewardGems: gems
      };
    }
  }

  return CombatSim;
});
