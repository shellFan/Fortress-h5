(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../../config/game-config.js'));
  } else {
    root.IronBastion = root.IronBastion || {};
    root.IronBastion.CombatSim = factory(root.IronBastion.Config);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Config) {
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
      this.phase = 'HOME'; // HOME | BATTLE | LEVEL_UP | VICTORY | DEFEAT
      this.speedMult = 1;
      this.autoCastActive = false; // 默认主动技能(镭射/战车)手动点底部释放，也可一键切全自动托管
      this.manualAim = null; // { x, z } | null
      this.events = [];
      this.resetRun(1, {});
    }

    resetRun(stageNumber, metaBonuses) {
      const idx = Math.max(0, Math.min(Config.STAGES.length - 1, (stageNumber || 1) - 1));
      this.stageConfig = Config.STAGES[idx];
      this.metaBonuses = Object.assign(
        { atkMult: 1, hpMult: 1, wallTier: 0, ballLv: 0, ballTier: 0, turretLv: 0, turretTier: 0, carLv: 0, carTier: 1, carDmgMult: 1, startWithCar: false, critBonus: 0, cdMult: 1 },
        metaBonuses || {}
      );

      this.events = [];
      this.enemies = [];
      this.projectiles = [];
      this.cars = []; // 装甲战车实体
      this.zones = []; // 焦土/冰暴持续区域
      this.waveIndex = 0;
      this.kills = 0;
      this.combo = 0;
      this.comboTimer = 0;
      this.totalDamage = 0;
      this.runTime = 0;
      this.reviveUsed = false;
      this.doubleRewardClaimed = false;
      this.bossIntro = null; // { enemy, elapsed, duration, centerZ, backZ }
      this._seq = 1;

      this.maxHp = Math.round(Config.BASE_WALL_HP * this.metaBonuses.hpMult);
      this.hp = this.maxHp;

      // 城墙 5 阶进化属性（0钢铁 / 1电网 / 2烈焰 / 3护盾 / 4黄金圣殿）
      const wt = this.metaBonuses.wallTier || 0;
      this.wall = {
        tier: wt,
        reflectDmg: wt >= 4 ? 180 : wt >= 1 ? 70 * wt : 0,
        knockback: wt >= 1 ? 1.8 : 0,
        regenPct: wt >= 4 ? 0.025 : wt >= 2 ? 0.015 : 0,
        shield: wt >= 4 ? Math.round(this.maxHp * 0.4) : wt >= 3 ? Math.round(this.maxHp * 0.25) : 0,
        maxShield: wt >= 4 ? Math.round(this.maxHp * 0.4) : wt >= 3 ? Math.round(this.maxHp * 0.25) : 0
      };

      // 经验与升级（拉高门槛，单局满屏怪海只弹 5~6 次选卡，偶尔点一下更爽不打断）
      this.level = 1;
      this.xp = 0;
      this.xpToNext = 190;
      this.pickCounts = {};
      this.levelUpChoices = [];

      // 主动全屏大招能量（满 100 可手动释放空袭轰炸）
      this.ultCharge = 45;

      // 技能等级（技能工坊已解锁的技能开局直接自带！）
      const sw = this.metaBonuses.skillWorkshop || {};
      this.skillWorkshopLevels = sw;
      this.skillLevels = {
        gun: 1,
        thermo: sw.thermo > 0 ? 1 : 0,
        frost: sw.frost > 0 ? 1 : 0,
        laser: sw.laser > 0 ? 1 : 0,
        car: (sw.car > 0 || this.metaBonuses.startWithCar) ? 1 : 0,
        lightning: sw.lightning > 0 ? 1 : 0
      };

      // 主枪属性（继承「战球工坊」当前装备的专属战球加成 + 狂暴弹幕光环射速加成！）
      const ball = this.metaBonuses.ballSkin || (Config.BALL_SKINS && Config.BALL_SKINS[0]);
      const bb = (ball && ball.bonuses) || {};
      const sw = this.metaBonuses.skillWorkshop || {};
      const frenzyLv = sw.passive_frenzy || 0;
      const frenzyBonus = frenzyLv > 0 ? 0.10 + (frenzyLv - 1) * 0.025 : 0;
      this.greedMult = (sw.passive_greed || 0) > 0 ? 1.20 + ((sw.passive_greed || 0) - 1) * 0.06 : 1.0;
      this.equippedBallStyle = (ball && ball.style) || 'normal';
      this.gun = {
        baseDamage: 30,
        damageMult: this.metaBonuses.atkMult,
        fireRate: 3.6,
        fireRateMult: 1.0 + (bb.rateMult || 0) + frenzyBonus,
        multishot: 1,
        burst: 1,
        pierce: bb.pierce || 0,
        splitCount: bb.split || 0,
        explosiveRadius: bb.explode || 0,
        burnDps: bb.burnDps || 0,
        slow: bb.slow || 0,
        freezeChance: bb.freezeChance || 0,
        critChance: 0.12 + this.metaBonuses.critBonus,
        critMult: 2.0,
        cooldown: 0,
        burstQueue: 0,
        burstTimer: 0,
        aimAngle: Math.PI
      };

      // 左右侧翼自动副炮塔（根据局外 turretTier 解锁左塔 / 双塔 / 黄金重炮 / 紫金离子塔）
      const tt = this.metaBonuses.turretTier || 0;
      const tLv = this.metaBonuses.turretLv || 0;
      this.sideTurrets = [
        { side: -1, x: -4.1, z: 1.75, unlocked: tt >= 1, tier: tt, lv: tLv, cd: 0.4, angle: Math.PI },
        { side: 1, x: 4.1, z: 1.75, unlocked: tt >= 2, tier: tt, lv: tLv, cd: 0.7, angle: Math.PI }
      ];

      // 技能强化系数
      this.skillMods = {
        thermoCount: 1,
        thermoDmg: 1.0,
        frostDmg: 1.0,
        frostCd: 1.0,
        laserCount: 1,
        laserDmg: 1.0,
        carCount: 1,
        carDmg: 1.0,
        lightningChains: 5,
        lightningDmg: 1.0
      };

      this.skillCooldowns = {
        thermo: 1.2,
        frost: 1.8,
        laser: 2.2,
        car: 2.5,
        lightning: 1.5
      };

      this.spawnQueue = [];
      this.spawnTimer = 0;
      this._enqueueWave(0);
      this.phase = 'BATTLE';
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

    _enqueueWave(wIdx) {
      const w = this.stageConfig.waves[wIdx];
      if (!w) return;
      this.waveIndex = wIdx;
      // 3阶及以上护盾城墙：每波开始自动充满能量护盾
      if (this.wall && this.wall.maxShield > 0) {
        this.wall.shield = this.wall.maxShield;
      }
      this.spawnQueue = [];
      const batch = w.batch || 2;
      let left = w.count;
      while (left > 0) {
        const n = Math.min(batch, left);
        const types = [];
        for (let i = 0; i < n; i++) {
          types.push(w.mix[Math.floor(this.rng() * w.mix.length)]);
        }
        this.spawnQueue.push({ types, delay: w.interval });
        left -= n;
      }
      const bossKey = w.bossType || (w.boss ? 'boss' : null);
      if (bossKey) {
        this.spawnQueue.push({ types: [bossKey], delay: 1.0 });
      }
      this.spawnTimer = 0.2;
      const bossDef = bossKey ? Config.ENEMIES[bossKey] : null;
      this.pushEvent('wave_start', {
        wave: wIdx + 1,
        totalWaves: this.stageConfig.waves.length,
        hasBoss: !!bossKey,
        bannerText: bossDef && bossDef.bannerText ? bossDef.bannerText : null
      });
    }

    _spawnEnemy(typeId) {
      const tpl = Config.ENEMIES[typeId] || Config.ENEMIES.zombie;
      const waveScale = 1 + this.waveIndex * 0.24;
      const hp = Math.round(tpl.hp * this.stageConfig.hpScale * waveScale);
      const x = (this.rng() * 2 - 1) * (tpl.isBoss ? 1.5 : 5.4);
      const e = {
        uid: this._seq++,
        typeId,
        spriteKey: tpl.spriteKey || typeId,
        name: tpl.name,
        x,
        baseX: x,
        z: -25 - this.rng() * 2.5,
        hp,
        maxHp: hp,
        speed: tpl.speed,
        damage: tpl.damage,
        xp: tpl.xp,
        radius: tpl.radius,
        color: tpl.color,
        scale: tpl.scale,
        zigzag: !!tpl.zigzag,
        isBoss: !!tpl.isBoss,
        isMiniBoss: !!tpl.isMiniBoss,
        isMegaBoss: !!tpl.isMegaBoss,
        bossSkills: tpl.bossSkills || null,
        invulnTimer: 0,
        invulnCd: tpl.bossSkills ? tpl.bossSkills.invulnCd * 0.65 : 0,
        summonCd: tpl.bossSkills ? tpl.bossSkills.summonCd * 0.55 : 0,
        rageTriggered: false,
        rageTimer: 0,
        quotes: tpl.quotes || null,
        activeQuote: tpl.quotes ? tpl.quotes[0] : null,
        quoteTimer: tpl.quotes ? 2.8 : 0,
        slowTimer: 0,
        slowFactor: 0,
        freezeTimer: 0,
        burnTimer: 0,
        burnDps: 0,
        hitFlash: 0
      };
      this.enemies.push(e);

      // Boss 生成时立刻触发 C 位正中登场演出（暂停攻击 -> 正中降临摆 Pose -> 退回后方开战）
      if (e.isBoss) {
        e.x = 0;
        e.baseX = 0;
        e.z = -11.2;
        this.projectiles = []; // 清空在途子弹，避免演出期误伤
        this.bossIntro = {
          enemy: e,
          elapsed: 0,
          duration: 2.75,
          centerZ: -11.2,
          backZ: -23.0,
          scaleBoost: 1.0
        };
        this.pushEvent('boss_intro_start', {
          name: e.name,
          bannerText: tpl.bannerText || `警告：${e.name}登场！`,
          isMegaBoss: !!e.isMegaBoss
        });
      }
    }

    _pickTarget() {
      if (this.enemies.length === 0) return null;
      if (this.manualAim) {
        let best = null;
        let bestDist = Infinity;
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          const d = Math.hypot(e.x - this.manualAim.x, e.z - this.manualAim.z);
          if (d < bestDist) {
            bestDist = d;
            best = e;
          }
        }
        if (best) return best;
      }
      // 默认优先打最靠近防线的僵尸
      let best = null;
      let maxZ = -999;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (e.z > maxZ) {
          maxZ = e.z;
          best = e;
        }
      }
      return best;
    }

    _damageEnemy(e, amount, opts) {
      if (!e || e.hp <= 0) return;
      opts = opts || {};

      // Boss 无敌金身护盾期间免疫一切伤害，弹出醒目「无敌」提示！
      if (e.invulnTimer > 0) {
        if (this.rng() < 0.35) {
          this.pushEvent('damage_number', {
            x: e.x,
            z: e.z,
            text: '无敌!',
            isCrit: false,
            kind: 'immune'
          });
        }
        return;
      }

      const isCrit = opts.canCrit !== false && this.rng() < this.gun.critChance;
      const finalDmg = amount * (isCrit ? this.gun.critMult : 1);
      e.hp -= finalDmg;
      e.hitFlash = 0.11;
      this.totalDamage += finalDmg;

      this.pushEvent('damage_number', {
        x: e.x,
        z: e.z,
        amount: Math.max(1, Math.round(finalDmg)),
        isCrit,
        kind: opts.kind || 'normal'
      });

      if (e.hp <= 0) {
        e.hp = 0;
        this.kills += 1;
        this.combo += 1;
        this.comboTimer = 2.6;
        this.ultCharge = Math.min(100, this.ultCharge + (e.isBoss ? 35 : 2.8));
        this.xp += e.xp;
        this.pushEvent('kill', { x: e.x, z: e.z, color: e.color, isBoss: e.isBoss, combo: this.combo });
      }
    }

    _spawnBossMinions(boss, count) {
      const pool = (boss.bossSkills && boss.bossSkills.summonPool) || ['baller', 'parted'];
      for (let k = 0; k < count; k++) {
        const typeId = pool[Math.floor(this.rng() * pool.length)];
        const tpl = Config.ENEMIES[typeId] || Config.ENEMIES.zombie;
        const hp = Math.round(tpl.hp * this.stageConfig.hpScale * (0.9 + this.waveIndex * 0.18));
        const offsetX = ((k / Math.max(1, count - 1)) * 2 - 1) * 3.6 + (this.rng() - 0.5) * 0.6;
        const mx = Math.max(-5.2, Math.min(5.2, boss.x + offsetX));
        const mz = Math.max(-24, Math.min(-2, boss.z + 1.2 + this.rng() * 1.2));
        this.enemies.push({
          uid: this._seq++,
          typeId,
          spriteKey: tpl.spriteKey || typeId,
          name: tpl.name,
          x: mx,
          baseX: mx,
          z: mz,
          hp,
          maxHp: hp,
          speed: tpl.speed * 1.08,
          damage: tpl.damage,
          xp: Math.round(tpl.xp * 0.5),
          radius: tpl.radius,
          color: tpl.color,
          scale: tpl.scale * 0.92,
          zigzag: !!tpl.zigzag,
          isBoss: false,
          invulnTimer: 0,
          slowTimer: 0,
          slowFactor: 0,
          freezeTimer: 0,
          burnTimer: 0,
          burnDps: 0,
          hitFlash: 0
        });
      }
      this.pushEvent('boss_summon', { x: boss.x, z: boss.z, count });
    }

    _fireMainGunVolley(target) {
      const originX = 0;
      const originZ = 2.2;
      const baseAngle = Math.atan2(target.x - originX, target.z - originZ);
      this.gun.aimAngle = baseAngle;

      const count = this.gun.multishot;
      const dmg = this.gun.baseDamage * this.gun.damageMult * (count > 1 ? 0.88 : 1.0);
      // 优先展示「战球工坊」已装备的专属战球样式，若装备默认球则随局内词条动态进化！
      let ballStyle = this.equippedBallStyle || 'normal';
      if (ballStyle === 'normal') {
        const hasFire = this.gun.explosiveRadius > 0;
        const hasPierce = this.gun.pierce > 0;
        const hasSplit = this.gun.splitCount > 0;
        if (hasFire && (hasPierce || hasSplit)) ballStyle = 'supernova';
        else if (hasSplit) ballStyle = 'gold_split';
        else if (hasFire) ballStyle = 'magma';
        else if (hasPierce) ballStyle = 'plasma';
      }

      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.11;
        const ang = baseAngle + spread;
        this.projectiles.push({
          uid: this._seq++,
          kind: 'bullet',
          ballStyle,
          x: originX + Math.sin(ang) * 0.6,
          z: originZ + Math.cos(ang) * 0.6,
          vx: Math.sin(ang) * 34,
          vz: Math.cos(ang) * 34,
          damage: dmg,
          pierceLeft: this.gun.pierce,
          splitCount: this.gun.splitCount,
          explosiveRadius: this.gun.explosiveRadius,
          burnDps: this.gun.burnDps,
          slow: this.gun.slow || 0,
          freezeChance: this.gun.freezeChance || 0,
          color: this.gun.explosiveRadius > 0 ? 0xf97316 : 0xfde047,
          hitIds: new Set(),
          life: 1.4
        });
      }
      this.pushEvent('gun_fire', { angle: baseAngle });
    }

    // 统一计算当前「战球总伤害」（主炮基础 × 局外攻击 × 战球加成 × 局内伤害倍率），所有技能伤害均在此基础上叠加！
    getBallDamage() {
      return this.gun.baseDamage * this.gun.damageMult;
    }

    getWorkshopCoeff(skillId) {
      const def = (Config.SKILL_WORKSHOP || []).find((s) => s.id === skillId);
      const wLv = (this.skillWorkshopLevels && this.skillWorkshopLevels[skillId]) || 0;
      const base = def ? def.ballCoeffBase : 2.2;
      const perLv = def ? def.ballCoeffPerLv : 0.3;
      return base + Math.max(0, wLv - 1) * perLv;
    }

    _castThermo(target) {
      const def = Config.SKILLS.thermo;
      const dmg = this.getBallDamage() * this.getWorkshopCoeff('thermo') * this.skillMods.thermoDmg;
      const radius = def.radius * (1 + (this.skillLevels.thermo - 1) * 0.16);
      const count = this.skillMods.thermoCount;
      for (let i = 0; i < count; i++) {
        const t = i === 0 ? target : this.enemies[Math.floor(this.rng() * this.enemies.length)] || target;
        const tx = t.x + (i > 0 ? (this.rng() - 0.5) * 2.2 : 0);
        const tz = t.z;
        const ang = Math.atan2(tx, tz - 2.2);
        this.projectiles.push({
          uid: this._seq++,
          kind: 'thermo',
          x: 0,
          z: 2.2,
          vx: Math.sin(ang) * 20,
          vz: Math.cos(ang) * 20,
          targetZ: tz,
          damage: dmg,
          radius,
          burnDps: dmg * 0.32,
          color: def.hex,
          hitIds: new Set(),
          life: 1.8
        });
      }
      this.pushEvent('skill_cast', { skillId: 'thermo' });
    }

    _castFrost(target) {
      const def = Config.SKILLS.frost;
      const dmg = this.getBallDamage() * this.getWorkshopCoeff('frost') * this.skillMods.frostDmg;
      const radius = def.radius * (1 + (this.skillLevels.frost - 1) * 0.18);
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - target.x, e.z - target.z) <= radius) {
          this._damageEnemy(e, dmg, { kind: 'frost' });
          e.slowTimer = 3.2;
          e.slowFactor = def.slow;
          e.freezeTimer = Math.max(e.freezeTimer, e.isBoss ? 0.5 : def.freezeSec);
        }
      }
      this.zones.push({
        uid: this._seq++,
        kind: 'frost',
        x: target.x,
        z: target.z,
        radius,
        life: 2.2,
        maxLife: 2.2,
        dps: dmg * 0.35
      });
      this.pushEvent('frost_nova', { x: target.x, z: target.z, radius });
    }

    _castLaser(target) {
      const def = Config.SKILLS.laser;
      const dmg = this.getBallDamage() * this.getWorkshopCoeff('laser') * this.skillMods.laserDmg;
      const count = this.skillMods.laserCount;
      for (let i = 0; i < count; i++) {
        const beamX = i === 0 ? target.x : (this.rng() * 2 - 1) * 4.5;
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          if (Math.abs(e.x - beamX) <= def.width + e.radius) {
            this._damageEnemy(e, dmg, { kind: 'laser' });
          }
        }
        this.pushEvent('laser_beam', { x: beamX, color: def.hex });
      }
    }

    _castCar() {
      const def = Config.SKILLS.car;
      const carTier = Math.min(
        3,
        Math.max(
          this.metaBonuses.carTier || 1,
          this.skillLevels.car >= 4 ? 3 : this.skillLevels.car >= 2 ? 2 : 1
        )
      );
      const tierMult = carTier === 3 ? 1.55 : carTier === 2 ? 1.25 : 1.0;
      const dmg =
        this.getBallDamage() *
        this.getWorkshopCoeff('car') *
        (this.metaBonuses.carDmgMult || 1) *
        this.skillMods.carDmg *
        tierMult;
      const width = def.width * (carTier === 3 ? 1.45 : carTier === 2 ? 1.22 : 1.0);
      const count = this.skillMods.carCount + (carTier === 3 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        const laneX = count === 1 ? (this.rng() * 2 - 1) * 3.0 : ((i / (count - 1)) * 2 - 1) * 4.0;
        this.cars.push({
          uid: this._seq++,
          tier: carTier,
          x: laneX,
          z: 1.5,
          speed: carTier === 3 ? 21 : carTier === 2 ? 19 : 17,
          width,
          damage: dmg,
          knockback: def.knockback + (carTier - 1) * 1.1,
          hitIds: new Set()
        });
      }
      this.pushEvent('skill_cast', { skillId: 'car', tier: carTier });
    }

    _castLightning(target) {
      const def = Config.SKILLS.lightning;
      const dmg = this.getBallDamage() * this.getWorkshopCoeff('lightning') * this.skillMods.lightningDmg;
      const hitList = [target];
      this._damageEnemy(target, dmg, { kind: 'lightning' });
      let cur = target;
      for (let i = 1; i < this.skillMods.lightningChains; i++) {
        let next = null;
        let bestD = 7.5;
        for (const other of this.enemies) {
          if (other.hp <= 0 || hitList.includes(other)) continue;
          const d = Math.hypot(other.x - cur.x, other.z - cur.z);
          if (d < bestD) {
            bestD = d;
            next = other;
          }
        }
        if (!next) break;
        hitList.push(next);
        this._damageEnemy(next, dmg * 0.85, { kind: 'lightning' });
        cur = next;
      }
      this.pushEvent('lightning_chain', {
        points: hitList.map((e) => ({ x: e.x, z: e.z })),
        color: def.hex
      });
    }

    // 手动触发底部主动技能（聚光镭射炮 / 潮车全线漂移，冷却好一按即发！）
    castActiveSkill(skillId) {
      if (this.phase !== 'BATTLE') return { ok: false, reason: 'not_battle' };
      if (!this.skillLevels[skillId] || this.skillLevels[skillId] <= 0) return { ok: false, reason: 'locked' };
      if ((this.skillCooldowns[skillId] || 0) > 0) return { ok: false, reason: 'cooldown' };
      const target = this._pickTarget() || { x: 0, z: -12 };
      if (skillId === 'laser') this._castLaser(target);
      else if (skillId === 'car') this._castCar();
      else if (skillId === 'thermo') this._castThermo(target);
      else if (skillId === 'frost') this._castFrost(target);
      else if (skillId === 'lightning') this._castLightning(target);
      else return { ok: false, reason: 'unknown' };

      const baseCd = Config.SKILLS[skillId].cooldown * (skillId === 'frost' ? this.skillMods.frostCd : 1);
      this.skillCooldowns[skillId] = Math.max(1.2, baseCd * this.metaBonuses.cdMult);
      return { ok: true };
    }

    triggerAirstrikeUlt() {
      if (this.phase !== 'BATTLE' || this.ultCharge < 100) return false;
      this.ultCharge = 0;
      const baseDmg = 260 * this.metaBonuses.atkMult * (1 + this.level * 0.18);
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        this._damageEnemy(e, e.isBoss ? baseDmg * 0.75 : baseDmg * 1.4, { kind: 'fire' });
        if (e.hp > 0) e.z -= 3.0;
      }
      this.pushEvent('airstrike', {});
      return true;
    }

    _rollLevelUpChoices() {
      const unlockedSkillsCount = ['thermo', 'frost', 'laser', 'car', 'lightning'].filter(
        (k) => this.skillLevels[k] > 0
      ).length;

      const pool = Config.UPGRADE_CARDS.filter((card) => {
        const picked = this.pickCounts[card.id] || 0;
        if (picked >= card.maxPicks) return false;
        if (card.isUnlock) {
          if (this.skillLevels[card.skillId] > 0) return false;
          if (unlockedSkillsCount >= 4) return false; // 最多同时携带4个协同技能
        }
        if (card.requiresSkill && this.skillLevels[card.requiresSkill] <= 0) return false;
        return true;
      });

      const choices = [];
      const copy = pool.slice();
      while (choices.length < 3 && copy.length > 0) {
        const idx = Math.floor(this.rng() * copy.length);
        choices.push(copy.splice(idx, 1)[0]);
      }
      return choices;
    }

    refreshLevelUpChoices() {
      if (this.phase !== 'LEVEL_UP') return false;
      this.levelUpChoices = this._rollLevelUpChoices();
      return true;
    }

    chooseLevelUp(index, takeAll) {
      if (this.phase !== 'LEVEL_UP') return false;
      if (takeAll) {
        for (const c of this.levelUpChoices) {
          c.apply(this);
          this.pickCounts[c.id] = (this.pickCounts[c.id] || 0) + 1;
        }
      } else {
        const c = this.levelUpChoices[index];
        if (!c) return false;
        c.apply(this);
        this.pickCounts[c.id] = (this.pickCounts[c.id] || 0) + 1;
      }
      this.levelUpChoices = [];
      this.phase = 'BATTLE';
      return true;
    }

    triggerReviveNuke() {
      if (this.phase !== 'DEFEAT' || this.reviveUsed) return false;
      this.reviveUsed = true;
      this.hp = Math.round(this.maxHp * 0.75);
      for (const e of this.enemies) {
        if (e.isBoss) {
          this._damageEnemy(e, e.maxHp * 0.35, { kind: 'fire' });
          e.z = Math.min(e.z, -14);
        } else {
          this._damageEnemy(e, e.hp + 999, { kind: 'fire' });
        }
      }
      this.enemies = this.enemies.filter((e) => e.hp > 0);
      this.phase = 'BATTLE';
      this.pushEvent('airstrike', { isRevive: true });
      return true;
    }

    step(dt) {
      dt = Math.min(Math.max(dt, 0), 0.1) * this.speedMult;
      if (this.phase !== 'BATTLE') return;
      this.runTime += dt;

      // 0. Boss 正中登场动画演出期间：暂停我方攻击、技能、刷怪与小怪移动
      if (this.bossIntro) {
        const bi = this.bossIntro;
        bi.elapsed += dt / Math.max(1, this.speedMult); // 演出保持标准 1x 电影节奏
        const e = bi.enemy;
        if (bi.elapsed < 0.55) {
          // 阶段1：从正中上方砸落到球场正中央
          const p = bi.elapsed / 0.55;
          e.x = 0;
          e.z = bi.centerZ;
          bi.dropHeight = (1 - p * p) * 260;
          bi.scaleBoost = 1.0 + p * 0.35;
        } else if (bi.elapsed < 2.0) {
          // 阶段2：在球场正中间 C 位特写展示 + 喊出搞笑台词
          e.x = 0;
          e.z = bi.centerZ;
          bi.dropHeight = 0;
          bi.scaleBoost = 1.35 + Math.sin((bi.elapsed - 0.55) * 8) * 0.06;
        } else if (bi.elapsed < bi.duration) {
          // 阶段3：平滑跃回球场后方准备带队冲锋
          const p = (bi.elapsed - 2.0) / (bi.duration - 2.0);
          const ease = 1 - Math.pow(1 - p, 3);
          e.x = 0;
          e.baseX = 0;
          e.z = bi.centerZ + (bi.backZ - bi.centerZ) * ease;
          bi.dropHeight = Math.sin(p * Math.PI) * 90;
          bi.scaleBoost = 1.35 - 0.35 * ease;
        } else {
          // 演出结束，恢复全场战斗！
          e.x = 0;
          e.baseX = 0;
          e.z = bi.backZ;
          this.bossIntro = null;
          this.pushEvent('boss_intro_end', {});
        }
        return;
      }

      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 0;
      }

      // 1. 成排满屏刷怪（同屏最多 85 只，保证满屏鸡海爽感与 60fps 流畅度）
      if (this.spawnQueue.length > 0 && this.enemies.length < 85) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          const item = this.spawnQueue.shift();
          const list = item.types || [item.typeId];
          for (const tId of list) {
            this._spawnEnemy(tId);
          }
          this.spawnTimer = item.delay;
        }
      }

      // 城墙自愈恢复（烈焰堡垒/纳米自愈）
      if (this.wall && this.wall.regenPct > 0 && this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + this.maxHp * this.wall.regenPct * dt);
      }

      const target = this._pickTarget();

      // 2. 主枪自动射击（含连发弹匣）
      if (this.gun.burstQueue > 0) {
        this.gun.burstTimer -= dt;
        if (this.gun.burstTimer <= 0 && target) {
          this._fireMainGunVolley(target);
          this.gun.burstQueue -= 1;
          this.gun.burstTimer = 0.08;
        }
      } else {
        this.gun.cooldown -= dt;
        if (this.gun.cooldown <= 0 && target) {
          this._fireMainGunVolley(target);
          this.gun.burstQueue = this.gun.burst - 1;
          this.gun.burstTimer = 0.08;
          this.gun.cooldown = 1 / (this.gun.fireRate * this.gun.fireRateMult);
        }
      }

      // 2.5 左右侧翼自动副炮塔独立索敌开火（配合主角形成交叉火力）
      if (this.sideTurrets && this.enemies.length > 0) {
        for (const st of this.sideTurrets) {
          if (!st.unlocked) continue;
          st.cd -= dt;
          if (st.cd <= 0) {
            // 优先瞄准自己同侧最靠近防线的鸡仔
            let best = null;
            let bestScore = -999;
            for (const e of this.enemies) {
              if (e.hp <= 0) continue;
              const sideBonus = e.x * st.side >= -1 ? 4 : 0;
              const score = e.z + sideBonus;
              if (score > bestScore) {
                bestScore = score;
                best = e;
              }
            }
            if (best) {
              const ang = Math.atan2(best.x - st.x, best.z - st.z);
              st.angle = ang;
              const shots = st.tier >= 3 ? 2 : 1;
              const baseDmg = (22 + st.lv * 4.5) * this.metaBonuses.atkMult * (st.tier >= 4 ? 1.45 : st.tier >= 3 ? 1.2 : 1.0);
              const bStyle = st.tier >= 4 ? 'supernova' : st.tier >= 3 ? 'gold_split' : 'plasma';
              for (let s = 0; s < shots; s++) {
                const spread = shots === 1 ? 0 : (s - 0.5) * 0.1;
                const a = ang + spread;
                this.projectiles.push({
                  uid: this._seq++,
                  kind: 'bullet',
                  ballStyle: bStyle,
                  x: st.x + Math.sin(a) * 0.5,
                  z: st.z + Math.cos(a) * 0.5,
                  vx: Math.sin(a) * 32,
                  vz: Math.cos(a) * 32,
                  damage: baseDmg,
                  pierceLeft: st.tier >= 4 ? 2 : st.tier >= 3 ? 1 : 0,
                  splitCount: 0,
                  explosiveRadius: st.tier >= 4 ? 1.3 : 0,
                  burnDps: 0,
                  color: 0x38bdf8,
                  hitIds: new Set(),
                  life: 1.4
                });
              }
              st.cd = st.tier >= 4 ? 0.34 : st.tier >= 3 ? 0.44 : 0.56;
              this.pushEvent('side_turret_fire', { side: st.side, angle: ang });
            } else {
              st.cd = 0.15;
            }
          }
        }
      }

      // 3. 被动技能自动循环释放；主动技能(laser/car)冷却完就绪等待手动点，若开启「托管」也自动释放！
      const cdMult = this.metaBonuses.cdMult;
      for (const key of ['thermo', 'frost', 'laser', 'car', 'lightning']) {
        if (this.skillLevels[key] <= 0) continue;
        this.skillCooldowns[key] = Math.max(0, (this.skillCooldowns[key] || 0) - dt);
        const isActiveManual = (key === 'laser' || key === 'car');
        if (this.skillCooldowns[key] <= 0 && target) {
          if (!isActiveManual || this.autoCastActive) {
            if (key === 'thermo') this._castThermo(target);
            if (key === 'frost') this._castFrost(target);
            if (key === 'laser') this._castLaser(target);
            if (key === 'car') this._castCar();
            if (key === 'lightning') this._castLightning(target);
            const baseCd = Config.SKILLS[key].cooldown * (key === 'frost' ? this.skillMods.frostCd : 1);
            this.skillCooldowns[key] = Math.max(1.2, baseCd * cdMult);
          }
        }
      }
      if (this.autoCastActive && this.ultCharge >= 100 && this.enemies.length >= 6) {
        this.triggerAirstrikeUlt();
      }

      // 4. 弹道更新
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        p.life -= dt;

        let remove = p.life <= 0 || p.z < -28 || Math.abs(p.x) > 10;

        if (!remove && p.kind === 'thermo') {
          if (p.z <= p.targetZ || this.enemies.some((e) => e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) < e.radius + 0.6)) {
            for (const e of this.enemies) {
              if (e.hp <= 0) continue;
              if (Math.hypot(e.x - p.x, e.z - p.z) <= p.radius) {
                this._damageEnemy(e, p.damage, { kind: 'fire' });
                e.burnTimer = 3.0;
                e.burnDps = Math.max(e.burnDps, p.burnDps);
              }
            }
            this.zones.push({
              uid: this._seq++,
              kind: 'fire',
              x: p.x,
              z: p.z,
              radius: p.radius * 0.85,
              life: 2.5,
              maxLife: 2.5,
              dps: p.burnDps
            });
            this.pushEvent('explosion', { x: p.x, z: p.z, radius: p.radius, color: p.color });
            remove = true;
          }
        } else if (!remove) {
          for (const e of this.enemies) {
            if (e.hp <= 0 || p.hitIds.has(e.uid)) continue;
            if (Math.hypot(e.x - p.x, e.z - p.z) <= e.radius + 0.35) {
              p.hitIds.add(e.uid);
              this._damageEnemy(e, p.damage, { kind: p.explosiveRadius > 0 ? 'fire' : 'normal' });

              if (p.explosiveRadius > 0) {
                for (const other of this.enemies) {
                  if (other.hp <= 0 || other.uid === e.uid) continue;
                  if (Math.hypot(other.x - p.x, other.z - p.z) <= p.explosiveRadius) {
                    this._damageEnemy(other, p.damage * 0.55, { kind: 'fire', canCrit: false });
                  }
                }
                this.pushEvent('explosion', { x: p.x, z: p.z, radius: p.explosiveRadius, color: 0xf97316 });
              }

              if (p.burnDps > 0) {
                e.burnTimer = 2.6;
                e.burnDps = Math.max(e.burnDps, p.burnDps);
              }
              if (p.slow > 0) {
                e.slowTimer = Math.max(e.slowTimer, 2.2);
                e.slowFactor = Math.max(e.slowFactor, p.slow);
              }
              if (p.freezeChance > 0 && this.rng() < p.freezeChance) {
                e.freezeTimer = Math.max(e.freezeTimer, e.isBoss ? 0.35 : 1.1);
              }

              // 命中破片分裂
              if (p.splitCount > 0) {
                for (let s = 0; s < p.splitCount; s++) {
                  const ang = (Math.PI * 2 * s) / p.splitCount + this.rng() * 0.35;
                  this.projectiles.push({
                    uid: this._seq++,
                    kind: 'shrapnel',
                    x: e.x,
                    z: e.z,
                    vx: Math.sin(ang) * 24,
                    vz: Math.cos(ang) * 24,
                    damage: p.damage * 0.48,
                    pierceLeft: 0,
                    splitCount: 0,
                    explosiveRadius: 0,
                    burnDps: 0,
                    color: 0xfb923c,
                    hitIds: new Set([e.uid]),
                    life: 0.45
                  });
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

        if (remove) this.projectiles.splice(i, 1);
      }

      // 5. 装甲战车冲锋碾压
      for (let i = this.cars.length - 1; i >= 0; i--) {
        const car = this.cars[i];
        car.z -= car.speed * dt;
        for (const e of this.enemies) {
          if (e.hp <= 0 || car.hitIds.has(e.uid)) continue;
          if (Math.abs(e.x - car.x) <= car.width * 0.55 + e.radius && Math.abs(e.z - car.z) <= 1.5) {
            car.hitIds.add(e.uid);
            this._damageEnemy(e, car.damage, { kind: 'normal' });
            if (e.hp > 0) e.z -= e.isBoss ? car.knockback * 0.3 : car.knockback;
          }
        }
        if (car.z < -28) this.cars.splice(i, 1);
      }

      // 6. 持续区域（焦土/冰暴）
      for (let i = this.zones.length - 1; i >= 0; i--) {
        const z = this.zones[i];
        z.life -= dt;
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - z.x, e.z - z.z) <= z.radius) {
            e.hp -= z.dps * dt;
            if (z.kind === 'frost') {
              e.slowTimer = Math.max(e.slowTimer, 0.5);
              e.slowFactor = Math.max(e.slowFactor, 0.45);
            }
            if (e.hp <= 0) {
              this._damageEnemy(e, 1, { canCrit: false });
            }
          }
        }
        if (z.life <= 0) this.zones.splice(i, 1);
      }

      // 7. 敌人推进与防线撞击
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.hp <= 0) {
          this.enemies.splice(i, 1);
          continue;
        }
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
        if (e.freezeTimer > 0) {
          e.freezeTimer -= dt;
          continue;
        }
        if (e.slowTimer > 0) {
          e.slowTimer -= dt;
          if (e.slowTimer <= 0) e.slowFactor = 0;
        }
        if (e.burnTimer > 0) {
          e.burnTimer -= dt;
          e.hp -= e.burnDps * dt;
          if (e.hp <= 0) {
            this._damageEnemy(e, 1, { canCrit: false });
            this.enemies.splice(i, 1);
            continue;
          }
        }

        // Boss 专属技能：金身无敌护盾 + 召唤小弟 + 残血狂暴
        if (e.isBoss && e.bossSkills) {
          if (e.invulnTimer > 0) {
            e.invulnTimer = Math.max(0, e.invulnTimer - dt);
          } else {
            e.invulnCd -= dt;
            if (e.invulnCd <= 0 && e.z > -22) {
              e.invulnTimer = e.bossSkills.invulnDur;
              e.invulnCd = e.bossSkills.invulnCd;
              e.activeQuote = '金身无敌！你干嘛～';
              e.quoteTimer = e.invulnTimer + 0.5;
              this.pushEvent('boss_invuln', { x: e.x, z: e.z, name: e.name });
            }
          }

          e.summonCd -= dt;
          if (e.summonCd <= 0 && e.z > -23 && this.enemies.length < 48) {
            e.summonCd = e.bossSkills.summonCd;
            e.activeQuote = '兄弟们给我上！';
            e.quoteTimer = 2.6;
            this._spawnBossMinions(e, e.bossSkills.summonCount);
          }

          if (e.isMegaBoss && !e.rageTriggered && e.hp / e.maxHp <= 0.42) {
            e.rageTriggered = true;
            e.rageTimer = 4.5;
            e.invulnTimer = Math.max(e.invulnTimer, 2.2);
            e.activeQuote = '终极狂暴！全员冲锋！';
            e.quoteTimer = 3.2;
            this._spawnBossMinions(e, 6);
            this.pushEvent('boss_rage', { x: e.x, z: e.z, name: e.name });
          }
          if (e.rageTimer > 0) e.rageTimer = Math.max(0, e.rageTimer - dt);
        }

        const rageBoost = e.rageTimer > 0 ? 1.45 : 1.0;
        e.z += e.speed * rageBoost * (1 - e.slowFactor) * dt;
        // 跳的鸡 & 舞王小Boss：蛇皮 S 型舞步走位！
        if (e.zigzag) {
          e.x = Math.max(-5.4, Math.min(5.4, e.baseX + Math.sin(this.runTime * 4.2 + e.uid) * 1.4));
        }
        // Boss 头顶搞笑台词气泡轮播
        if (e.quotes && e.quotes.length > 0) {
          e.quoteTimer -= dt;
          if (e.quoteTimer <= 0) {
            e.quoteTimer = 3.2;
            e.activeQuote = e.quotes[Math.floor(this.rng() * e.quotes.length)];
          }
        }
        if (e.z >= 0.8) {
          let incoming = e.damage;
          // 城墙能量护盾优先吸收伤害
          if (this.wall && this.wall.shield > 0) {
            const absorbed = Math.min(this.wall.shield, incoming);
            this.wall.shield -= absorbed;
            incoming -= absorbed;
          }
          if (incoming > 0) {
            this.hp = Math.max(0, this.hp - incoming);
            this.pushEvent('wall_hit', { damage: incoming, hp: this.hp, maxHp: this.maxHp });
          }

          // 城墙高压电网反伤 + 击退
          if (this.wall && this.wall.reflectDmg > 0) {
            this._damageEnemy(e, this.wall.reflectDmg * this.metaBonuses.atkMult, { kind: 'lightning' });
          }

          if (e.isBoss) {
            e.z -= 3.0 + (this.wall ? this.wall.knockback * 0.4 : 0);
          } else if (this.wall && this.wall.knockback > 0 && e.hp > 0) {
            e.z -= this.wall.knockback;
            e.slowTimer = Math.max(e.slowTimer, 1.2);
            e.slowFactor = Math.max(e.slowFactor, 0.45);
          } else {
            this.enemies.splice(i, 1);
          }
          if (this.hp <= 0) {
            this.phase = 'DEFEAT';
            this.pushEvent('defeat', this.getSummary(false));
            return;
          }
        }
      }

      // 8. 升级检测（单局约 5~6 次高价值三选一，偶尔点卡不打断爽刷）
      if (this.xp >= this.xpToNext) {
        this.xp -= this.xpToNext;
        this.level += 1;
        this.xpToNext = Math.round(this.xpToNext * 1.48 + 45);
        const choices = this._rollLevelUpChoices();
        if (choices.length > 0) {
          this.levelUpChoices = choices;
          this.phase = 'LEVEL_UP';
          this.pushEvent('level_up', { level: this.level, choices });
          return;
        }
      }

      // 9. 波次自动连贯推进
      if (this.spawnQueue.length === 0 && this.enemies.length === 0) {
        if (this.waveIndex >= this.stageConfig.waves.length - 1) {
          this.phase = 'VICTORY';
          this.pushEvent('victory', this.getSummary(true));
        } else {
          this._enqueueWave(this.waveIndex + 1);
        }
      }
    }

    getSummary(victory) {
      const ratio = (this.waveIndex + (victory ? 1 : 0)) / this.stageConfig.waves.length;
      const baseGold = victory
        ? this.stageConfig.clearRewardGold + this.kills * 2
        : Math.round(this.stageConfig.clearRewardGold * 0.35 * Math.max(0.25, ratio)) + this.kills;
      const gold = Math.round(baseGold * (this.greedMult || 1));
      const gems = victory
        ? this.stageConfig.clearRewardGems
        : Math.round(this.stageConfig.clearRewardGems * 0.25);
      return {
        stage: this.stageConfig.stage,
        stageName: this.stageConfig.name,
        victory,
        kills: this.kills,
        level: this.level,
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
