(function (root) {
  root.IronBastion = root.IronBastion || {};

  // 商业级 2.5D 高清厚涂精灵 + 炫光粒子渲染引擎
  class Scene3D {
    constructor(canvas, theme) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.theme = theme;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = 460;
      this.h = 840;
      this.shakeTrauma = 0;
      this.gunRecoil = 0;
      this.muzzleFlash = 0;
      this.gunAngle = Math.PI;
      this.sideRecoil = { left: 0, right: 0 };
      this.particles = [];
      this.fxList = [];

      this.sprites = {};
      this._loadAssets();
      this.resize();
    }

    _loadAssets() {
      const files = {
        bg_court: './assets/bg_court.jpg',
        zombie: './assets/enemy_grunt.png',
        runner: './assets/enemy_runner.png',
        brute: './assets/enemy_brute.png',
        hazmat: './assets/enemy_hazmat.png',
        boss: './assets/enemy_boss.png'
      };
      Object.keys(files).forEach((key) => {
        const img = new Image();
        img.src = files[key];
        img.onload = () => {
          this.sprites[key] = img;
        };
      });
    }

    applyTheme(theme) {
      if (theme) this.theme = theme;
    }

    resize() {
      const parent = this.canvas.parentElement;
      const w = parent ? parent.clientWidth : window.innerWidth;
      const h = parent ? parent.clientHeight : window.innerHeight;
      if (w <= 0 || h <= 0) return;
      this.w = w;
      this.h = h;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(w * this.dpr);
      this.canvas.height = Math.round(h * this.dpr);
    }

    // 精确对齐 bg_court.jpg 的透视球场与底部金属防线护栏 (y ≈ 78% 处为防线)
    worldToScreen(wx, wz) {
      const t = Math.max(0, Math.min(1.18, (wz + 26) / 27.0));
      const topY = this.h * 0.135;
      const botY = this.h * 0.785;
      const sy = topY + Math.pow(t, 1.12) * (botY - topY);
      const scale = 0.54 + t * 0.54;
      const halfCourtW = this.w * 0.37 * scale;
      const sx = this.w * 0.5 + (wx / 5.8) * halfCourtW;
      return { x: sx, y: sy, scale };
    }

    projectToScreen(x, y, z) {
      const p = this.worldToScreen(x, z);
      return { x: p.x, y: p.y - y * 22 * p.scale };
    }

    screenToGround(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const topY = this.h * 0.135;
      const botY = this.h * 0.785;
      const normY = Math.max(0.02, Math.min(0.98, (sy - topY) / (botY - topY)));
      const t = Math.pow(normY, 1 / 1.12);
      const wz = t * 27.0 - 26;
      const scale = 0.54 + t * 0.54;
      const halfCourtW = this.w * 0.37 * scale;
      const wx = ((sx - this.w * 0.5) / halfCourtW) * 5.8;
      return {
        x: Math.max(-5.6, Math.min(5.6, wx)),
        z: Math.max(-24.5, Math.min(-0.5, wz))
      };
    }

    handleEvents(events) {
      const SFX = root.IronBastion.SFX;
      for (const ev of events) {
        if (ev.type === 'gun_fire') {
          this.gunAngle = ev.payload.angle;
          this.gunRecoil = 1.0;
          this.muzzleFlash = 0.065;
          if (SFX) SFX.playShoot();
        } else if (ev.type === 'side_turret_fire') {
          if (ev.payload.side < 0) this.sideRecoil.left = 1.0;
          else this.sideRecoil.right = 1.0;
        } else if (ev.type === 'explosion') {
          this.fxList.push({
            kind: 'explosion',
            x: ev.payload.x,
            z: ev.payload.z,
            radius: ev.payload.radius,
            life: 0.38,
            maxLife: 0.38
          });
          this._spawnParticles(ev.payload.x, ev.payload.z, '#fb923c', 14, 1.35);
          this._spawnParticles(ev.payload.x, ev.payload.z, '#fef08a', 8, 1.0);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.3);
          if (SFX) SFX.playExplosion(ev.payload.radius > 2.2);
        } else if (ev.type === 'frost_nova') {
          this.fxList.push({
            kind: 'frost',
            x: ev.payload.x,
            z: ev.payload.z,
            radius: ev.payload.radius,
            life: 0.5,
            maxLife: 0.5
          });
          this._spawnParticles(ev.payload.x, ev.payload.z, '#7dd3fc', 16, 1.1);
          if (SFX) SFX.playFrost();
        } else if (ev.type === 'laser_beam') {
          this.fxList.push({ kind: 'laser', x: ev.payload.x, life: 0.3, maxLife: 0.3 });
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.22);
          if (SFX) SFX.playLaser();
        } else if (ev.type === 'lightning_chain') {
          this.fxList.push({ kind: 'lightning', points: ev.payload.points, life: 0.22, maxLife: 0.22 });
          if (SFX) SFX.playFrost();
        } else if (ev.type === 'kill') {
          this._spawnParticles(ev.payload.x, ev.payload.z, '#ffffff', ev.payload.isBoss ? 22 : 6, 1.1);
          this._spawnParticles(ev.payload.x, ev.payload.z, '#facc15', ev.payload.isBoss ? 24 : 5, 1.25);
          if (ev.payload.isBoss) {
            this.shakeTrauma = 1.0;
            if (SFX) SFX.playExplosion(true);
          }
        } else if (ev.type === 'wall_hit') {
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.36);
        } else if (ev.type === 'airstrike') {
          for (const x of [-3.5, 0, 3.5]) {
            this.fxList.push({ kind: 'gold_ball_drop', x, z: -10, life: 0.58, maxLife: 0.58 });
            this._spawnParticles(x, -10, '#facc15', 18, 1.9);
          }
          this.shakeTrauma = 1.0;
          if (SFX) SFX.playExplosion(true);
        } else if (ev.type === 'boss_intro_start') {
          this.shakeTrauma = 0.85;
          this.fxList.push({
            kind: 'explosion',
            x: 0,
            z: -11.2,
            radius: ev.payload.isMegaBoss ? 5.2 : 3.6,
            life: 0.45,
            maxLife: 0.45
          });
          if (SFX) SFX.playExplosion(true);
        } else if (ev.type === 'boss_invuln') {
          this.fxList.push({ kind: 'frost', x: ev.payload.x, z: ev.payload.z, radius: 3.4, life: 0.45, maxLife: 0.45 });
          this._spawnParticles(ev.payload.x, ev.payload.z, '#fef08a', 14, 1.3);
          if (SFX) SFX.playFrost();
        } else if (ev.type === 'boss_summon' || ev.type === 'boss_rage') {
          this.fxList.push({ kind: 'explosion', x: ev.payload.x, z: ev.payload.z, radius: 4.2, life: 0.5, maxLife: 0.5 });
          this._spawnParticles(ev.payload.x, ev.payload.z, '#c084fc', 16, 1.4);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.4);
          if (SFX) SFX.playLaser();
        } else if (ev.type === 'level_up') {
          if (SFX) SFX.playLevelUp();
        }
      }
    }

    _spawnParticles(wx, wz, color, count, power) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (2.0 + Math.random() * 4.8) * (power || 1);
        this.particles.push({
          x: wx,
          z: wz,
          y: 0.7,
          vx: Math.cos(a) * spd,
          vz: Math.sin(a) * spd,
          vy: 3.2 + Math.random() * 4.4,
          color,
          size: 4 + Math.random() * 6,
          life: 0.36 + Math.random() * 0.25,
          maxLife: 0.61
        });
      }
    }

    _drawBackground(ctx, now) {
      const bg = this.sprites.bg_court;
      if (bg) {
        // Cover 比例铺满整个竖屏容器
        const imgRatio = bg.width / bg.height;
        const viewRatio = this.w / this.h;
        let dw = this.w;
        let dh = this.h;
        let dx = 0;
        let dy = 0;
        if (viewRatio > imgRatio) {
          dh = this.w / imgRatio;
          dy = (this.h - dh) * 0.5;
        } else {
          dw = this.h * imgRatio;
          dx = (this.w - dw) * 0.5;
        }
        ctx.drawImage(bg, dx, dy, dw, dh);
      } else {
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(0, 0, this.w, this.h);
      }

      // 电音夜场皮肤：叠加霓虹紫蓝光效与动态舞台扫光
      if (this.theme && this.theme.id === 'cyber-mecha') {
        ctx.save();
        ctx.fillStyle = 'rgba(24, 16, 66, 0.48)';
        ctx.fillRect(0, 0, this.w, this.h);

        ctx.globalCompositeOperation = 'lighter';
        for (const side of [-1, 1]) {
          const sx = side < 0 ? 0 : this.w;
          const beamAngle = Math.sin(now * 1.4 + side) * 0.35;
          const grad = ctx.createLinearGradient(sx, 0, this.w * 0.5 + beamAngle * 180, this.h * 0.65);
          grad.addColorStop(0, side < 0 ? 'rgba(0, 229, 255, 0.35)' : 'rgba(236, 72, 153, 0.35)');
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(this.w * 0.5 + beamAngle * 220 - 80, this.h * 0.72);
          ctx.lineTo(this.w * 0.5 + beamAngle * 220 + 80, this.h * 0.72);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 商业厚涂质感主角：墨镜背带裤「酷鸡炮手」+ 黄金双管篮球加特林
    _drawHeroCoolChicken(ctx, time, isHome) {
      const pos = this.worldToScreen(0, 1.45);
      const bob = Math.sin(time * (isHome ? 5.0 : 9.5)) * (isHome ? 5 : 2.5);
      const squashX = 1 + this.gunRecoil * 0.14;
      const squashY = 1 - this.gunRecoil * 0.12;
      const heroScale = isHome ? 1.24 : 1.06;

      ctx.save();
      ctx.translate(pos.x, pos.y + 18 + bob);
      ctx.scale(heroScale * squashX, heroScale * squashY);

      // 发光舞台光圈
      const ringGrad = ctx.createRadialGradient(0, 28, 6, 0, 28, 52);
      ringGrad.addColorStop(0, 'rgba(56, 189, 248, 0.5)');
      ringGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = ringGrad;
      ctx.beginPath();
      ctx.ellipse(0, 28, 52, 18, 0, 0, Math.PI * 2);
      ctx.fill();

      // 厚涂圆润身体（暖白到暖灰立体球面渐变 + 深棕粗描边）
      const bodyGrad = ctx.createRadialGradient(-8, -4, 4, 0, 6, 30);
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(0.7, '#f1f5f9');
      bodyGrad.addColorStop(1, '#cbd5e1');
      ctx.beginPath();
      ctx.ellipse(0, 6, 26, 28, 0, 0, Math.PI * 2);
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#2b1810';
      ctx.stroke();

      // 黑灰潮酷背带裤
      const pantsGrad = ctx.createLinearGradient(0, 2, 0, 32);
      pantsGrad.addColorStop(0, '#475569');
      pantsGrad.addColorStop(1, '#1e293b');
      ctx.beginPath();
      ctx.arc(0, 11, 24, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.lineTo(-22, 11);
      ctx.closePath();
      ctx.fillStyle = pantsGrad;
      ctx.fill();
      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // 两条背带 + 闪亮金扣
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(-12, -8);
      ctx.lineTo(-10, 15);
      ctx.moveTo(12, -8);
      ctx.lineTo(10, 15);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.5;
      for (const bx of [-10, 10]) {
        ctx.beginPath();
        ctx.arc(bx, 15, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // 头部（立体高光球面渐变）
      const headGrad = ctx.createRadialGradient(-7, -30, 3, 0, -24, 24);
      headGrad.addColorStop(0, '#ffffff');
      headGrad.addColorStop(0.75, '#f8fafc');
      headGrad.addColorStop(1, '#d6d3d1');
      ctx.beginPath();
      ctx.arc(0, -24, 22, 0, Math.PI * 2);
      ctx.fillStyle = headGrad;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#2b1810';
      ctx.stroke();

      // 红色立体大鸡冠
      const combGrad = ctx.createLinearGradient(0, -58, 0, -38);
      combGrad.addColorStop(0, '#ff6b6b');
      combGrad.addColorStop(1, '#dc2626');
      ctx.beginPath();
      ctx.moveTo(-9, -43);
      ctx.quadraticCurveTo(-3, -61, 4, -45);
      ctx.quadraticCurveTo(12, -59, 14, -40);
      ctx.closePath();
      ctx.fillStyle = combGrad;
      ctx.fill();
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = '#2b1810';
      ctx.stroke();

      // 银灰中分潮酷刘海
      const hairGrad = ctx.createLinearGradient(0, -48, 0, -24);
      hairGrad.addColorStop(0, '#f1f5f9');
      hairGrad.addColorStop(1, '#94a3b8');
      ctx.beginPath();
      ctx.moveTo(-22, -26);
      ctx.quadraticCurveTo(-13, -48, 0, -35);
      ctx.quadraticCurveTo(13, -48, 22, -26);
      ctx.quadraticCurveTo(10, -37, 0, -28);
      ctx.quadraticCurveTo(-10, -37, -22, -26);
      ctx.closePath();
      ctx.fillStyle = hairGrad;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#2b1810';
      ctx.stroke();

      // 炫酷反光大墨镜
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-18, -29, 16, 11, 3.5);
      ctx.roundRect(2, -29, 16, 11, 3.5);
      ctx.fill();
      ctx.fillRect(-3, -26, 6, 3.5);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-14, -27);
      ctx.lineTo(-9, -20);
      ctx.moveTo(6, -27);
      ctx.lineTo(11, -20);
      ctx.stroke();

      // 橙色立体鸡嘴
      ctx.beginPath();
      ctx.moveTo(-6, -16);
      ctx.lineTo(6, -16);
      ctx.lineTo(0, -7);
      ctx.closePath();
      ctx.fillStyle = '#fb923c';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#2b1810';
      ctx.stroke();

      // 黄金双管篮球加特林炮
      ctx.save();
      ctx.translate(18, -2);
      const aimRad = isHome ? Math.sin(time * 1.5) * 0.34 : (this.gunAngle - Math.PI) * 0.85;
      ctx.rotate(-aimRad);

      const gunGrad = ctx.createLinearGradient(-12, 0, 12, 0);
      gunGrad.addColorStop(0, '#d97706');
      gunGrad.addColorStop(0.5, '#fde047');
      gunGrad.addColorStop(1, '#b45309');
      ctx.fillStyle = gunGrad;
      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.roundRect(-11, -36 + this.gunRecoil * 7, 22, 40, 7);
      ctx.fill();
      ctx.stroke();

      // 金属散热条纹
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-10, -28 + this.gunRecoil * 7, 20, 4);
      ctx.fillRect(-10, -18 + this.gunRecoil * 7, 20, 4);

      // 漫画风星形枪口焰
      if (this.muzzleFlash > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fGrad = ctx.createRadialGradient(0, -44, 2, 0, -44, 22);
        fGrad.addColorStop(0, '#ffffff');
        fGrad.addColorStop(0.45, '#fde047');
        fGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.arc(0, -44, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      ctx.restore();
    }

    // 渲染高清真透明厚涂敌人精灵 + 5种魔性特色配件（篮球/麦克风音符/舞步圈/中分/背带裤）+ Boss台词气泡
    _drawEnemy(ctx, e, runTime, introState) {
      const p = this.worldToScreen(e.x, e.z);
      const isIntroFocus = introState && introState.enemy === e;
      const introScale = isIntroFocus ? (introState.scaleBoost || 1.3) : 1.0;
      const dropY = isIntroFocus ? (introState.dropHeight || 0) : 0;
      const baseSize = (e.isMegaBoss ? 132 : e.isMiniBoss ? 92 : 52 * e.scale) * p.scale * introScale;
      const waddleSpeed = e.zigzag ? 16 : 11;
      const waddleAmp = e.zigzag ? 0.24 : 0.12;
      const waddle = e.freezeTimer > 0 || isIntroFocus ? 0 : Math.sin(runTime * waddleSpeed + e.uid) * waddleAmp;
      const bounce = e.freezeTimer > 0 || isIntroFocus ? 0 : Math.abs(Math.sin(runTime * waddleSpeed + e.uid)) * (e.zigzag ? 8 : 5) * p.scale;

      ctx.save();
      ctx.translate(p.x, p.y);

      // 地面接触投影 + 跳的鸡霓虹舞池圈 + Boss 领域光环
      if (e.typeId === 'dancer' || e.typeId === 'mini_dancer') {
        ctx.beginPath();
        ctx.ellipse(0, 4 * p.scale, baseSize * 0.56, baseSize * 0.22, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(236, 72, 153, 0.35)';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#f472b6';
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 4 * p.scale, baseSize * 0.44, baseSize * 0.18, 0, 0, Math.PI * 2);
        ctx.fillStyle = e.isBoss ? 'rgba(239, 68, 68, 0.42)' : 'rgba(15, 23, 42, 0.34)';
        ctx.fill();
        if (e.isBoss) {
          ctx.lineWidth = 3;
          ctx.strokeStyle = e.isMegaBoss ? '#facc15' : '#fb923c';
          ctx.stroke();
        }
      }

      ctx.translate(0, -baseSize * 0.46 - bounce - dropY);
      ctx.rotate(waddle);

      const sprite = this.sprites[e.spriteKey || e.typeId] || this.sprites.zombie;
      if (e.typeId === 'sheep') {
        // 厚涂卡通「暴走肥羊」：蓬松云朵白羊毛 + 金棕卷角 + 呆萌粉鼻
        const r = baseSize * 0.46;
        ctx.save();
        if (e.hitFlash > 0) ctx.filter = 'brightness(2.2)';
        else if (e.freezeTimer > 0) ctx.filter = 'hue-rotate(155deg) saturate(1.8)';

        // 蓬松羊毛云团身体
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#2b1810';
        ctx.lineWidth = Math.max(2, 2.8 * p.scale);
        const puffs = [
          [0, 0, r * 0.85], [-r * 0.55, -r * 0.2, r * 0.52], [r * 0.55, -r * 0.2, r * 0.52],
          [-r * 0.45, r * 0.35, r * 0.48], [r * 0.45, r * 0.35, r * 0.48], [0, -r * 0.52, r * 0.52]
        ];
        for (const [px, py, pr] of puffs) {
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // 金棕卷角
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = Math.max(2.5, 4 * p.scale);
        ctx.beginPath();
        ctx.arc(-r * 0.58, -r * 0.52, r * 0.26, 0.3, Math.PI * 1.45);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(r * 0.58, -r * 0.52, r * 0.26, -Math.PI * 0.45, Math.PI * 0.7);
        ctx.stroke();
        // 呆萌小黑脸 + 粉鼻 + 白大眼
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, r * 0.08, r * 0.52, r * 0.44, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-r * 0.2, -r * 0.02, r * 0.14, 0, Math.PI * 2);
        ctx.arc(r * 0.2, -r * 0.02, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-r * 0.2, -r * 0.01, r * 0.07, 0, Math.PI * 2);
        ctx.arc(r * 0.2, -r * 0.01, r * 0.07, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fda4af';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.22, r * 0.14, r * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (e.typeId === 'rat') {
        // 厚涂卡通「贼溜大老鼠」：圆灰鼠身 + 粉红大圆耳 + 尖鼻胡须 + 甩动长尾巴
        const r = baseSize * 0.44;
        ctx.save();
        if (e.hitFlash > 0) ctx.filter = 'brightness(2.2)';
        else if (e.freezeTimer > 0) ctx.filter = 'hue-rotate(155deg) saturate(1.8)';

        // 甩动粉色长尾
        const tailWag = Math.sin(runTime * 20 + e.uid) * r * 0.35;
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = Math.max(2, 3.2 * p.scale);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.55);
        ctx.quadraticCurveTo(tailWag, -r * 1.15, -tailWag * 0.8, -r * 1.45);
        ctx.stroke();

        // 两大粉红圆耳
        for (const sx of [-1, 1]) {
          ctx.fillStyle = '#94a3b8';
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(sx * r * 0.62, -r * 0.42, r * 0.38, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f9a8d4';
          ctx.beginPath();
          ctx.arc(sx * r * 0.62, -r * 0.42, r * 0.21, 0, Math.PI * 2);
          ctx.fill();
        }
        // 灰褐流线鼠头与躯干
        const ratGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.1, r * 0.1, 0, 0, r);
        ratGrad.addColorStop(0, '#cbd5e1');
        ratGrad.addColorStop(1, '#475569');
        ctx.fillStyle = ratGrad;
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.72, r * 0.82, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 贼亮小红眼 + 尖粉鼻 + 两侧胡须
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(-r * 0.24, r * 0.05, r * 0.13, 0, Math.PI * 2);
        ctx.arc(r * 0.24, r * 0.05, r * 0.13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(0, r * 0.42, r * 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-r * 0.32, r * 0.34); ctx.lineTo(-r * 0.92, r * 0.24);
        ctx.moveTo(-r * 0.32, r * 0.44); ctx.lineTo(-r * 0.92, r * 0.48);
        ctx.moveTo(r * 0.32, r * 0.34); ctx.lineTo(r * 0.92, r * 0.24);
        ctx.moveTo(r * 0.32, r * 0.44); ctx.lineTo(r * 0.92, r * 0.48);
        ctx.stroke();
        ctx.restore();
      } else if (sprite) {
        const aspect = sprite.width / sprite.height;
        const dh = baseSize;
        const dw = dh * aspect;

        ctx.save();
        if (e.hitFlash > 0) {
          ctx.filter = 'brightness(2.3) contrast(1.2)';
        } else if (e.freezeTimer > 0) {
          ctx.filter = 'hue-rotate(155deg) saturate(1.8) brightness(1.15)';
        } else if (e.slowTimer > 0) {
          ctx.filter = 'hue-rotate(140deg) saturate(1.3)';
        }
        ctx.drawImage(sprite, -dw * 0.5, -dh * 0.5, dw, dh);
        ctx.restore();
      }

      // 1. 中分头的鸡 / 中分背带裤队长：飘逸银灰中分大刘海
      if (e.typeId === 'parted' || e.typeId === 'mini_suspender') {
        const sway = Math.sin(runTime * 10 + e.uid) * 2.5;
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#2b1810';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-baseSize * 0.34, -baseSize * 0.16);
        ctx.quadraticCurveTo(-baseSize * 0.22 + sway, -baseSize * 0.52, 0, -baseSize * 0.3);
        ctx.quadraticCurveTo(baseSize * 0.22 + sway, -baseSize * 0.52, baseSize * 0.34, -baseSize * 0.16);
        ctx.quadraticCurveTo(baseSize * 0.14, -baseSize * 0.34, 0, -baseSize * 0.22);
        ctx.quadraticCurveTo(-baseSize * 0.14, -baseSize * 0.34, -baseSize * 0.34, -baseSize * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 2. 背带裤的鸡 / 中分背带裤队长：标志性黑灰背带裤 + 亮闪闪金扣
      if (e.typeId === 'suspender' || e.typeId === 'mini_suspender') {
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-baseSize * 0.28, baseSize * 0.14, baseSize * 0.56, baseSize * 0.26, 5);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = Math.max(3, baseSize * 0.08);
        ctx.beginPath();
        ctx.moveTo(-baseSize * 0.15, -baseSize * 0.04);
        ctx.lineTo(-baseSize * 0.13, baseSize * 0.18);
        ctx.moveTo(baseSize * 0.15, -baseSize * 0.04);
        ctx.lineTo(baseSize * 0.13, baseSize * 0.18);
        ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(-baseSize * 0.13, baseSize * 0.18, Math.max(2.5, baseSize * 0.05), 0, Math.PI * 2);
        ctx.arc(baseSize * 0.13, baseSize * 0.18, Math.max(2.5, baseSize * 0.05), 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. 打篮球的鸡 / 运球鸡队长：身侧上下弹跳的橙色卡通篮球
      if (e.typeId === 'baller' || e.typeId === 'mini_baller') {
        const dribbleY = Math.abs(Math.sin(runTime * 10 + e.uid)) * baseSize * 0.24;
        const bx = baseSize * 0.38;
        const by = baseSize * 0.18 - dribbleY;
        const br = baseSize * 0.17;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fillStyle = '#f97316';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#2b1810';
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(bx - br, by);
        ctx.lineTo(bx + br, by);
        ctx.moveTo(bx, by - br);
        ctx.lineTo(bx, by + br);
        ctx.stroke();
      }

      // 4. 唱的鸡 / 灵魂麦霸鸡：手持闪亮麦克风 + 飘浮彩色音符
      if (e.typeId === 'singer' || e.typeId === 'mini_singer') {
        const mx = -baseSize * 0.34;
        const my = baseSize * 0.06;
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = Math.max(2.5, baseSize * 0.06);
        ctx.beginPath();
        ctx.moveTo(mx, my + baseSize * 0.18);
        ctx.lineTo(mx, my);
        ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(mx, my - baseSize * 0.04, baseSize * 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const noteFloat = ((runTime * 22 + e.uid * 9) % 18);
        ctx.fillStyle = '#fde047';
        ctx.font = `900 ${Math.max(11, Math.round(baseSize * 0.24))}px sans-serif`;
        ctx.fillText('♪', -baseSize * 0.48, -baseSize * 0.25 - noteFloat);
        ctx.fillStyle = '#f472b6';
        ctx.fillText('♫', baseSize * 0.28, -baseSize * 0.32 - ((noteFloat + 9) % 18));
      }

      // 5. 篮板重甲鸡：手举反光玻璃篮球板盾牌
      if (e.typeId === 'brute') {
        const sw = baseSize * 0.88;
        const sh = baseSize * 0.48;
        ctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-sw * 0.5, baseSize * 0.05, sw, sh, 5);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-sw * 0.24, baseSize * 0.17, sw * 0.48, sh * 0.48);
      }

      // 6. 小 Boss 专属闪亮小金冠
      if (e.isMiniBoss) {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#2b1810';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-baseSize * 0.22, -baseSize * 0.42);
        ctx.lineTo(-baseSize * 0.16, -baseSize * 0.64);
        ctx.lineTo(0, -baseSize * 0.52);
        ctx.lineTo(baseSize * 0.16, -baseSize * 0.64);
        ctx.lineTo(baseSize * 0.22, -baseSize * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 冰冻晶块包裹
      if (e.freezeTimer > 0) {
        ctx.fillStyle = 'rgba(125, 211, 252, 0.42)';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-baseSize * 0.46, -baseSize * 0.46, baseSize * 0.92, baseSize * 0.92, 10);
        ctx.fill();
        ctx.stroke();
      }

      // Boss 无敌金钟罩护盾（旋转双层发光能量罩）
      if (e.invulnTimer > 0) {
        ctx.save();
        ctx.rotate(runTime * 3.8);
        const shieldR = baseSize * 0.62;
        const shGrad = ctx.createRadialGradient(0, 0, shieldR * 0.4, 0, 0, shieldR);
        shGrad.addColorStop(0, 'rgba(254, 240, 138, 0.12)');
        shGrad.addColorStop(0.75, 'rgba(250, 204, 21, 0.45)');
        shGrad.addColorStop(1, 'rgba(255, 255, 255, 0.88)');
        ctx.fillStyle = shGrad;
        ctx.beginPath();
        ctx.arc(0, 0, shieldR, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#fef08a';
        ctx.setLineDash([12, 7]);
        ctx.stroke();
        ctx.restore();
      }

      // 大 Boss 残血狂暴红焰光圈
      if (e.rageTimer > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, baseSize * (0.58 + Math.sin(runTime * 18) * 0.06), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();

      // 精致立体血条
      const barW = (e.isMegaBoss ? 104 : e.isMiniBoss ? 72 : 38) * p.scale;
      const barH = e.isBoss ? 8.5 : 5.5;
      const barY = p.y - baseSize * 1.02 - bounce - dropY;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.beginPath();
      ctx.roundRect(p.x - barW * 0.5, barY, barW, barH, 3);
      ctx.fill();
      const ratio = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = e.isMegaBoss ? '#ef4444' : e.isMiniBoss ? '#f97316' : '#22c55e';
      ctx.beginPath();
      ctx.roundRect(p.x - barW * 0.5 + 1, barY + 1, Math.max(0, (barW - 2) * ratio), barH - 2, 2);
      ctx.fill();

      // Boss 头顶漫画风搞笑对话气泡（「你干嘛～哎呦！」「练习时长两年半！」等）
      if (e.isBoss && e.activeQuote) {
        ctx.save();
        ctx.font = '900 12px "PingFang SC", "Microsoft YaHei", sans-serif';
        const tw = ctx.measureText(e.activeQuote).width;
        const bw = tw + 18;
        const bh = 24;
        const bx = Math.max(8, Math.min(this.w - bw - 8, p.x - bw * 0.5));
        const by = barY - bh - 10;

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 10);
        ctx.fill();
        ctx.stroke();

        // 气泡小尖角
        ctx.beginPath();
        ctx.moveTo(p.x - 5, by + bh);
        ctx.lineTo(p.x + 5, by + bh);
        ctx.lineTo(p.x, by + bh + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(e.activeQuote, bx + bw * 0.5, by + bh * 0.5 + 0.5);
        ctx.restore();
      }
    }

    // 5 阶炫酷进化特效球渲染（普通橙球 / 蓝电穿甲球 / 烈焰岩浆球 / 炫金分裂球 / 紫金超新星终极球）
    _drawProjectile(ctx, proj, runTime) {
      const p = this.worldToScreen(proj.x, proj.z);
      const style = proj.kind === 'thermo' ? 'thermo' : proj.kind === 'shrapnel' ? 'shrapnel' : (proj.ballStyle || 'normal');
      const r = (
        style === 'thermo' ? 18 :
        style === 'shrapnel' ? 7.5 :
        style === 'supernova' ? 13.5 :
        style === 'normal' ? 10.5 : 12
      ) * p.scale;

      // 1. 炫光加色动态拖尾 + 气动破风尾迹
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const trailColors = {
        normal: ['rgba(251, 146, 60, 0.72)', 'rgba(254, 240, 138, 0.35)'],
        frost: ['rgba(56, 189, 248, 0.85)', 'rgba(224, 242, 254, 0.65)'],
        plasma: ['rgba(56, 189, 248, 0.85)', 'rgba(224, 242, 254, 0.45)'],
        magma: ['rgba(239, 68, 68, 0.85)', 'rgba(251, 146, 60, 0.45)'],
        gold_split: ['rgba(250, 204, 21, 0.88)', 'rgba(254, 240, 138, 0.48)'],
        supernova: ['rgba(192, 132, 252, 0.92)', 'rgba(250, 204, 21, 0.55)'],
        thermo: ['rgba(239, 68, 68, 0.92)', 'rgba(253, 224, 71, 0.55)'],
        shrapnel: ['rgba(250, 204, 21, 0.75)', 'rgba(251, 146, 60, 0.35)']
      };
      const [cOuter, cInner] = trailColors[style] || trailColors.normal;
      const tx = p.x - proj.vx * 0.75;
      const ty = p.y - proj.vz * 1.05;

      const tGrad = ctx.createLinearGradient(p.x, p.y, tx, ty);
      tGrad.addColorStop(0, cOuter);
      tGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(tx, ty);
      ctx.strokeStyle = tGrad;
      ctx.lineWidth = r * 1.65;
      ctx.lineCap = 'round';
      ctx.stroke();

      // 内芯亮白光尾
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - proj.vx * 0.38, p.y - proj.vz * 0.52);
      ctx.strokeStyle = cInner;
      ctx.lineWidth = r * 0.65;
      ctx.stroke();

      // 外圈能量光晕
      if (style !== 'normal') {
        const halo = ctx.createRadialGradient(p.x, p.y, r * 0.4, p.x, p.y, r * 2.1);
        halo.addColorStop(0, cOuter);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 2. 穿甲/超新星专属前向气动破风锥
      if (style === 'plasma' || style === 'supernova') {
        const ang = Math.atan2(proj.vx, proj.vz);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(-ang + Math.PI);
        ctx.strokeStyle = style === 'supernova' ? '#fef08a' : '#bae6fd';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-r * 1.1, r * 0.4);
        ctx.quadraticCurveTo(0, -r * 1.7, r * 1.1, r * 0.4);
        ctx.stroke();
        ctx.restore();
      }

      // 3. 高速旋转立体篮球核心
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(runTime * 18 + proj.uid);

      const bGrad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.1, 0, 0, r);
      if (style === 'frost') {
        bGrad.addColorStop(0, '#ffffff');
        bGrad.addColorStop(0.5, '#7dd3fc');
        bGrad.addColorStop(1, '#0284c7');
      } else if (style === 'plasma') {
        bGrad.addColorStop(0, '#ffffff');
        bGrad.addColorStop(0.5, '#38bdf8');
        bGrad.addColorStop(1, '#1d4ed8');
      } else if (style === 'magma' || style === 'thermo') {
        bGrad.addColorStop(0, '#fef08a');
        bGrad.addColorStop(0.5, '#ef4444');
        bGrad.addColorStop(1, '#7f1d1d');
      } else if (style === 'gold_split') {
        bGrad.addColorStop(0, '#ffffff');
        bGrad.addColorStop(0.45, '#fde047');
        bGrad.addColorStop(1, '#b45309');
      } else if (style === 'supernova') {
        bGrad.addColorStop(0, '#ffffff');
        bGrad.addColorStop(0.4, '#e879f9');
        bGrad.addColorStop(0.8, '#9333ea');
        bGrad.addColorStop(1, '#f59e0b');
      } else {
        bGrad.addColorStop(0, '#fdba74');
        bGrad.addColorStop(0.55, '#f97316');
        bGrad.addColorStop(1, '#7c2d12');
      }

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = bGrad;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = style === 'supernova' ? '#fef08a' : '#2b1810';
      ctx.stroke();

      // 5 款球专属花纹（战场实弹同步精致花纹！）
      if (style === 'frost') {
        // 六角冰晶雪花纹
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 3; k++) {
          const a = (k * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * -r * 0.85, Math.sin(a) * -r * 0.85);
          ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
          ctx.stroke();
        }
      } else if (style === 'magma' || style === 'thermo') {
        // 发光熔岩裂纹
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-r * 0.7, -r * 0.3);
        ctx.lineTo(-r * 0.1, r * 0.1);
        ctx.lineTo(r * 0.25, -r * 0.5);
        ctx.moveTo(-r * 0.1, r * 0.1);
        ctx.lineTo(r * 0.65, r * 0.45);
        ctx.stroke();
      } else if (style === 'plasma') {
        // 高亮锯齿闪电纹
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(r * 0.2, -r * 0.75);
        ctx.lineTo(-r * 0.35, r * 0.05);
        ctx.lineTo(r * 0.2, r * 0.05);
        ctx.lineTo(-r * 0.25, r * 0.75);
        ctx.stroke();
      } else if (style === 'supernova') {
        // 紫金星辰十字星芒 + 璀璨土星光环
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.78);
        ctx.lineTo(r * 0.22, -r * 0.22);
        ctx.lineTo(r * 0.78, 0);
        ctx.lineTo(r * 0.22, r * 0.22);
        ctx.lineTo(0, r * 0.78);
        ctx.lineTo(-r * 0.22, r * 0.22);
        ctx.lineTo(-r * 0.78, 0);
        ctx.lineTo(-r * 0.22, -r * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.55, r * 0.52, 0.45, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // 经典双弧篮球缝线
        ctx.strokeStyle = '#431407';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-r, 0);
        ctx.lineTo(r, 0);
        ctx.moveTo(0, -r);
        ctx.lineTo(0, r);
        ctx.arc(-r * 0.75, 0, r * 0.75, -0.7, 0.7);
        ctx.moveTo(r * 0.55, -r * 0.55);
        ctx.arc(r * 0.75, 0, r * 0.75, Math.PI - 0.7, Math.PI + 0.7);
        ctx.stroke();
      }

      // 炫金分裂环绕星环
      if (style === 'gold_split') {
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.45, r * 0.55, 0.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }

    // 厚涂粗描边「黑金涂鸦篮球战车」（带大灯光束、宽胎、尾翼与蓝色氮气尾焰）
    _drawCar(ctx, car) {
      const p = this.worldToScreen(car.x, car.z);
      const w = 52 * p.scale;
      const h = 84 * p.scale;
      const now = performance.now() * 0.001;

      ctx.save();
      ctx.translate(p.x, p.y);

      // 1. 车头前方双大灯锥形光束（加色混合）
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const sx of [-w * 0.3, w * 0.3]) {
        const beam = ctx.createLinearGradient(sx, -h * 0.52, sx, -h * 1.45);
        beam.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
        beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(sx - w * 0.08, -h * 0.5);
        ctx.lineTo(sx + w * 0.08, -h * 0.5);
        ctx.lineTo(sx + w * 0.28, -h * 1.45);
        ctx.lineTo(sx - w * 0.28, -h * 1.45);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 2. 地面深色接触投影
      ctx.fillStyle = 'rgba(10, 15, 28, 0.42)';
      ctx.beginPath();
      ctx.roundRect(-w * 0.6, -h * 0.46, w * 1.2, h * 0.98, 12);
      ctx.fill();

      // 3. 四只加宽越野轮胎
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      const tireW = w * 0.2;
      const tireH = h * 0.24;
      for (const tx of [-w * 0.56, w * 0.36]) {
        for (const ty of [-h * 0.36, h * 0.16]) {
          ctx.beginPath();
          ctx.roundRect(tx, ty, tireW, tireH, 4);
          ctx.fill();
          ctx.stroke();
        }
      }

      // 4. 车尾双排气管蓝色氮气火焰
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const flameH = (18 + Math.sin(now * 45 + car.uid) * 7) * p.scale;
      for (const fx of [-w * 0.2, w * 0.2]) {
        const fGrad = ctx.createLinearGradient(fx, h * 0.48, fx, h * 0.48 + flameH);
        fGrad.addColorStop(0, '#ffffff');
        fGrad.addColorStop(0.4, '#38bdf8');
        fGrad.addColorStop(1, 'rgba(59, 130, 246, 0)');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.moveTo(fx - w * 0.09, h * 0.48);
        ctx.lineTo(fx + w * 0.09, h * 0.48);
        ctx.lineTo(fx, h * 0.48 + flameH);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 5. 流线型跑车/战车主体（随战车 1/2/3 阶进化为：黑金赛车 → 烈焰重装车 → 紫金超新星霸主！）
      const tier = car.tier || 1;
      const bodyGrad = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
      if (tier === 3) {
        bodyGrad.addColorStop(0, '#581c87');
        bodyGrad.addColorStop(0.28, '#9333ea');
        bodyGrad.addColorStop(0.5, '#facc15');
        bodyGrad.addColorStop(0.72, '#9333ea');
        bodyGrad.addColorStop(1, '#3b0764');
      } else if (tier === 2) {
        bodyGrad.addColorStop(0, '#7f1d1d');
        bodyGrad.addColorStop(0.25, '#dc2626');
        bodyGrad.addColorStop(0.5, '#fb923c');
        bodyGrad.addColorStop(0.75, '#dc2626');
        bodyGrad.addColorStop(1, '#450a0a');
      } else {
        bodyGrad.addColorStop(0, '#1e293b');
        bodyGrad.addColorStop(0.25, '#334155');
        bodyGrad.addColorStop(0.5, '#475569');
        bodyGrad.addColorStop(0.75, '#334155');
        bodyGrad.addColorStop(1, '#0f172a');
      }
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = tier === 3 ? '#fef08a' : '#1c1008';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-w * 0.42, -h * 0.48);
      ctx.quadraticCurveTo(0, -h * 0.56, w * 0.42, -h * 0.48);
      ctx.lineTo(w * 0.5, -h * 0.1);
      ctx.lineTo(w * 0.48, h * 0.45);
      ctx.quadraticCurveTo(0, h * 0.52, -w * 0.48, h * 0.45);
      ctx.lineTo(-w * 0.5, -h * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 6. 中央双条金色赛车拉花
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-w * 0.13, -h * 0.48, w * 0.09, h * 0.94);
      ctx.fillRect(w * 0.04, -h * 0.48, w * 0.09, h * 0.94);

      // 7. 炫蓝反光前挡风玻璃 + 敞篷驾驶舱
      const glassGrad = ctx.createLinearGradient(0, -h * 0.24, 0, h * 0.08);
      glassGrad.addColorStop(0, '#7dd3fc');
      glassGrad.addColorStop(0.5, '#0284c7');
      glassGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = glassGrad;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-w * 0.34, -h * 0.22, w * 0.68, h * 0.34, 6);
      ctx.fill();
      ctx.stroke();

      // 挡风玻璃斜向高光
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-w * 0.22, -h * 0.18);
      ctx.lineTo(-w * 0.06, -h * 0.05);
      ctx.stroke();

      // 8. 引擎盖橙色篮球徽章
      ctx.beginPath();
      ctx.arc(0, -h * 0.34, w * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = '#f97316';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#2b1810';
      ctx.stroke();

      // 9. 重装黄金防撞撞角（车头）+ 碳纤维大尾翼（车尾）
      const plowGrad = ctx.createLinearGradient(-w * 0.56, 0, w * 0.56, 0);
      plowGrad.addColorStop(0, '#d97706');
      plowGrad.addColorStop(0.5, '#fef08a');
      plowGrad.addColorStop(1, '#b45309');
      ctx.fillStyle = plowGrad;
      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-w * 0.56, -h * 0.44);
      ctx.lineTo(0, -h * 0.58);
      ctx.lineTo(w * 0.56, -h * 0.44);
      ctx.lineTo(w * 0.46, -h * 0.36);
      ctx.lineTo(0, -h * 0.46);
      ctx.lineTo(-w * 0.46, -h * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 车尾红色大尾翼 + 3 阶紫金能量光环
      ctx.fillStyle = tier === 3 ? '#facc15' : '#ef4444';
      ctx.beginPath();
      ctx.roundRect(-w * 0.52, h * 0.36, w * 1.04, h * 0.1, 3);
      ctx.fill();
      ctx.stroke();

      if (tier >= 2) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = tier === 3 ? 'rgba(232, 121, 249, 0.85)' : 'rgba(251, 146, 60, 0.8)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, -h * 0.1, w * 0.65, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }

    // 绘制 5 阶进化城墙防线发光特效（电网 / 烈焰 / 离子护盾 / 黄金圣殿）
    _drawWallDefense(ctx, sim, now) {
      const wall = sim.wall;
      if (!wall || (wall.tier <= 0 && wall.reflectDmg <= 0)) return;
      const wallY = this.worldToScreen(0, 0.85).y;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      if (wall.tier >= 1 || wall.reflectDmg > 0) {
        // 高压电网锯齿电弧线
        ctx.strokeStyle = wall.tier >= 4 ? '#fef08a' : '#38bdf8';
        ctx.lineWidth = wall.tier >= 4 ? 4 : 2.8;
        ctx.beginPath();
        for (let x = 16; x <= this.w - 16; x += 18) {
          const jy = wallY + Math.sin(now * 24 + x * 0.15) * 4;
          if (x === 16) ctx.moveTo(x, jy);
          else ctx.lineTo(x, jy);
        }
        ctx.stroke();
      }

      if (wall.tier >= 2) {
        // 烈焰防线热浪光带
        const fGrad = ctx.createLinearGradient(0, wallY - 14, 0, wallY + 8);
        fGrad.addColorStop(0, 'rgba(249, 115, 22, 0)');
        fGrad.addColorStop(0.6, wall.tier >= 4 ? 'rgba(250, 204, 21, 0.55)' : 'rgba(249, 115, 22, 0.45)');
        fGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = fGrad;
        ctx.fillRect(10, wallY - 14, this.w - 20, 22);
      }

      if (wall.shield > 0) {
        // 科幻离子护盾能量弧
        ctx.strokeStyle = wall.tier >= 4 ? 'rgba(254, 240, 138, 0.85)' : 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(14, wallY + 4);
        ctx.quadraticCurveTo(this.w * 0.5, wallY - 22, this.w - 14, wallY + 4);
        ctx.stroke();
      }
      ctx.restore();
    }

    render(sim, dt) {
      const ctx = this.ctx;
      const now = performance.now() * 0.001;

      if (this.gunRecoil > 0) this.gunRecoil = Math.max(0, this.gunRecoil - dt * 6);
      if (this.muzzleFlash > 0) this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);
      if (this.sideRecoil.left > 0) this.sideRecoil.left = Math.max(0, this.sideRecoil.left - dt * 7);
      if (this.sideRecoil.right > 0) this.sideRecoil.right = Math.max(0, this.sideRecoil.right - dt * 7);

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      if (this.shakeTrauma > 0) {
        this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.6);
        const amt = this.shakeTrauma * this.shakeTrauma * 13;
        ctx.translate((Math.random() - 0.5) * amt, (Math.random() - 0.5) * amt);
      }

      // 1. 高清手绘街头篮球场背景
      this._drawBackground(ctx, now);

      // 2. 持续地面区域（焦土/冰暴）
      for (const z of sim.zones) {
        const pt = this.worldToScreen(z.x, z.z);
        const rx = z.radius * 26 * pt.scale;
        const ry = rx * 0.52;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.55 * (z.life / z.maxLife);
        const zGrad = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, rx);
        zGrad.addColorStop(0, z.kind === 'frost' ? '#bae6fd' : '#fde047');
        zGrad.addColorStop(0.6, z.kind === 'frost' ? '#38bdf8' : '#f97316');
        zGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = zGrad;
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. 手动激光准星
      if (sim.phase === 'BATTLE' && sim.manualAim) {
        const aim = this.worldToScreen(sim.manualAim.x, sim.manualAim.z);
        ctx.save();
        ctx.translate(aim.x, aim.y);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.moveTo(-30, 0);
        ctx.lineTo(30, 0);
        ctx.moveTo(0, -30);
        ctx.lineTo(0, 30);
        ctx.stroke();
        ctx.restore();
      }

      // 4. 敌人按远近排序绘制（Boss 登场演出时压暗周边并打下 C 位舞台聚光灯！）
      const sortedEnemies = sim.enemies.slice().sort((a, b) => a.z - b.z);
      const introBoss = sim.bossIntro ? sim.bossIntro.enemy : null;
      for (const e of sortedEnemies) {
        if (e === introBoss) continue;
        this._drawEnemy(ctx, e, sim.runTime, null);
      }
      if (introBoss) {
        ctx.save();
        ctx.fillStyle = 'rgba(8, 12, 24, 0.58)';
        ctx.fillRect(0, 0, this.w, this.h);
        const bp = this.worldToScreen(introBoss.x, introBoss.z);
        ctx.globalCompositeOperation = 'lighter';
        const spot = ctx.createRadialGradient(bp.x, bp.y - 40, 12, bp.x, bp.y - 40, 160);
        spot.addColorStop(0, 'rgba(254, 240, 138, 0.48)');
        spot.addColorStop(0.55, 'rgba(249, 115, 22, 0.22)');
        spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = spot;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y - 40, 160, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        this._drawEnemy(ctx, introBoss, sim.runTime, sim.bossIntro);
      }

      // 5. 装甲潮车
      for (const car of sim.cars) {
        this._drawCar(ctx, car);
      }

      // 6. 旋转篮球弹幕
      for (const proj of sim.projectiles) {
        this._drawProjectile(ctx, proj, sim.runTime);
      }

      // 7. 炫光技能特效（加色混合）
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = this.fxList.length - 1; i >= 0; i--) {
        const fx = this.fxList[i];
        fx.life -= dt;
        if (fx.life <= 0) {
          this.fxList.splice(i, 1);
          continue;
        }
        const prog = 1 - fx.life / fx.maxLife;
        ctx.globalAlpha = 1 - prog;

        if (fx.kind === 'explosion' || fx.kind === 'frost') {
          const pt = this.worldToScreen(fx.x, fx.z);
          const rad = (0.35 + prog * 1.15) * fx.radius * 28 * pt.scale;
          const eGrad = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, rad);
          eGrad.addColorStop(0, '#ffffff');
          eGrad.addColorStop(0.4, fx.kind === 'frost' ? '#38bdf8' : '#f97316');
          eGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = eGrad;
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y, rad, rad * 0.6, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (fx.kind === 'laser') {
          const bot = this.worldToScreen(fx.x, 1.2);
          const top = this.worldToScreen(fx.x, -26);
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 32 * (1 - prog * 0.5);
          ctx.beginPath();
          ctx.moveTo(bot.x, bot.y);
          ctx.lineTo(top.x, top.y);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 11 * (1 - prog * 0.5);
          ctx.stroke();
        } else if (fx.kind === 'lightning' && fx.points && fx.points.length > 0) {
          const start = this.worldToScreen(0, 1.4);
          ctx.strokeStyle = '#60a5fa';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(start.x, start.y);
          for (const pt of fx.points) {
            const sp = this.worldToScreen(pt.x, pt.z);
            ctx.lineTo(sp.x + (Math.random() - 0.5) * 16, sp.y - 12);
          }
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        } else if (fx.kind === 'gold_ball_drop') {
          const pt = this.worldToScreen(fx.x, fx.z);
          const dropY = pt.y - (1 - Math.min(1, prog * 2.2)) * 280;
          ctx.beginPath();
          ctx.arc(pt.x, dropY, 38, 0, Math.PI * 2);
          ctx.fillStyle = '#facc15';
          ctx.fill();
        }
      }
      ctx.restore();

      // 8. 粒子（羽毛/金星/火花）
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.z += pt.vz * dt;
        pt.vy -= 14 * dt;
        pt.y = Math.max(0, pt.y + pt.vy * dt);
        const sp = this.worldToScreen(pt.x, pt.z);
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = pt.life / pt.maxLife;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y - pt.y * 16, pt.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // 9. 城墙防线发光护盾/电网 + 左右侧翼炮塔 + 前景主角「酷鸡炮手」
      this._drawWallDefense(ctx, sim, now);
      this._drawSideTurrets(ctx, sim, now);
      this._drawHeroCoolChicken(ctx, now, sim.phase === 'HOME');

      ctx.restore();
    }

    // 绘制左右两侧重装副炮台（未解锁显示金属空底座；解锁后随等级进化为 蓝钢机炮 → 黄金重炮 → 紫金离子塔）
    _drawSideTurrets(ctx, sim, time) {
      const list = sim.sideTurrets || [
        { side: -1, x: -4.1, z: 1.75, unlocked: false, tier: 0, angle: Math.PI },
        { side: 1, x: 4.1, z: 1.75, unlocked: false, tier: 0, angle: Math.PI }
      ];
      for (const st of list) {
        const pos = this.worldToScreen(st.x, st.z);
        const rec = st.side < 0 ? this.sideRecoil.left : this.sideRecoil.right;
        ctx.save();
        ctx.translate(pos.x, pos.y + 8);

        // 金属炮塔底座
        ctx.beginPath();
        ctx.ellipse(0, 6, 24, 10, 0, 0, Math.PI * 2);
        ctx.fillStyle = st.unlocked ? '#1e293b' : 'rgba(15, 23, 42, 0.55)';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = st.tier >= 4 ? '#e879f9' : st.tier >= 3 ? '#facc15' : st.unlocked ? '#38bdf8' : 'rgba(148,163,184,0.4)';
        ctx.stroke();

        if (!st.unlocked) {
          ctx.fillStyle = 'rgba(148,163,184,0.65)';
          ctx.font = '800 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('炮塔位', 0, 9);
          ctx.restore();
          continue;
        }

        // 旋转炮身
        const aimRad = sim.phase === 'HOME' ? Math.sin(time * 1.8 + st.side) * 0.35 : (st.angle - Math.PI) * 0.85;
        ctx.rotate(-aimRad);

        const bodyColor = st.tier >= 4 ? '#9333ea' : st.tier >= 3 ? '#f59e0b' : '#3b82f6';
        const trimColor = st.tier >= 4 ? '#fef08a' : st.tier >= 3 ? '#fef08a' : '#bae6fd';

        // 双炮管
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = trimColor;
        ctx.lineWidth = 1.6;
        for (const bx of [-6, 6]) {
          ctx.beginPath();
          ctx.roundRect(bx - 3, -28 + rec * 5, 6, 22, 2);
          ctx.fill();
          ctx.stroke();
        }

        // 装甲炮塔头
        ctx.fillStyle = bodyColor;
        ctx.strokeStyle = '#1c1008';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-14, -12 + rec * 3, 28, 22, 7);
        ctx.fill();
        ctx.stroke();

        // 核心发光宝石
        ctx.fillStyle = trimColor;
        ctx.beginPath();
        ctx.arc(0, -1 + rec * 3, 5, 0, Math.PI * 2);
        ctx.fill();

        // 开火枪口焰
        if (rec > 0.55) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = trimColor;
          ctx.beginPath();
          ctx.arc(0, -32, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.restore();
      }
    }
  }

  root.IronBastion.Scene3D = Scene3D;
})(window);
