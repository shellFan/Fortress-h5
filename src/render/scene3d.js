(function (root) {
  root.IronBastion = root.IronBastion || {};

  // 高精细 2.5D 卡通描边 Canvas 渲染引擎（Retina 2x 清晰度，零积木感）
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
      this.gunAngle = 0;
      this.particles = [];
      this.fxList = [];
      this.resize();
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

    // 将逻辑坐标 (x in [-6.5, 6.5], z in [-26, 2.5]) 映射到 2.5D 透视屏幕坐标
    worldToScreen(wx, wz) {
      const t = Math.max(0, Math.min(1.15, (wz + 26) / 28.2)); // 0=远处顶部, 1=防线底部
      const topY = this.h * 0.11;
      const botY = this.h * 0.77;
      const sy = topY + Math.pow(t, 1.15) * (botY - topY);
      const scale = 0.52 + t * 0.58; // 远小近大透视缩放
      const halfCourtW = this.w * 0.44 * scale;
      const sx = this.w * 0.5 + (wx / 6.2) * halfCourtW;
      return { x: sx, y: sy, scale };
    }

    projectToScreen(x, y, z) {
      const p = this.worldToScreen(x, z);
      return { x: p.x, y: p.y - y * 18 * p.scale };
    }

    screenToGround(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const topY = this.h * 0.11;
      const botY = this.h * 0.77;
      const normY = Math.max(0.02, Math.min(0.98, (sy - topY) / (botY - topY)));
      const t = Math.pow(normY, 1 / 1.15);
      const wz = t * 28.2 - 26;
      const scale = 0.52 + t * 0.58;
      const halfCourtW = this.w * 0.44 * scale;
      const wx = ((sx - this.w * 0.5) / halfCourtW) * 6.2;
      return {
        x: Math.max(-5.8, Math.min(5.8, wx)),
        z: Math.max(-24.5, Math.min(-0.5, wz))
      };
    }

    handleEvents(events) {
      const SFX = root.IronBastion.SFX;
      for (const ev of events) {
        if (ev.type === 'gun_fire') {
          this.gunAngle = ev.payload.angle;
          this.gunRecoil = 1.0;
          this.muzzleFlash = 0.06;
          if (SFX) SFX.playShoot();
        } else if (ev.type === 'explosion') {
          this.fxList.push({
            kind: 'explosion',
            x: ev.payload.x,
            z: ev.payload.z,
            radius: ev.payload.radius,
            color: '#f97316',
            life: 0.36,
            maxLife: 0.36
          });
          this._spawnParticles(ev.payload.x, ev.payload.z, '#fb923c', 12, 1.3);
          this._spawnParticles(ev.payload.x, ev.payload.z, '#fef08a', 6, 1.0);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.28);
          if (SFX) SFX.playExplosion(ev.payload.radius > 2.2);
        } else if (ev.type === 'frost_nova') {
          this.fxList.push({
            kind: 'frost',
            x: ev.payload.x,
            z: ev.payload.z,
            radius: ev.payload.radius,
            life: 0.48,
            maxLife: 0.48
          });
          this._spawnParticles(ev.payload.x, ev.payload.z, '#7dd3fc', 14, 1.1);
          if (SFX) SFX.playFrost();
        } else if (ev.type === 'laser_beam') {
          this.fxList.push({
            kind: 'laser',
            x: ev.payload.x,
            life: 0.28,
            maxLife: 0.28
          });
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.2);
          if (SFX) SFX.playLaser();
        } else if (ev.type === 'lightning_chain') {
          this.fxList.push({
            kind: 'lightning',
            points: ev.payload.points,
            life: 0.2,
            maxLife: 0.2
          });
          if (SFX) SFX.playFrost();
        } else if (ev.type === 'kill') {
          this._spawnParticles(
            ev.payload.x,
            ev.payload.z,
            ev.payload.color || '#fef08a',
            ev.payload.isBoss ? 28 : 7,
            ev.payload.isBoss ? 1.8 : 1.0
          );
          // 爆出白色羽毛特效
          this._spawnParticles(ev.payload.x, ev.payload.z, '#ffffff', ev.payload.isBoss ? 16 : 4, 0.9);
          if (ev.payload.isBoss) {
            this.shakeTrauma = 0.95;
            if (SFX) SFX.playExplosion(true);
          }
        } else if (ev.type === 'wall_hit') {
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.35);
        } else if (ev.type === 'airstrike') {
          for (const x of [-3.6, 0, 3.6]) {
            this.fxList.push({ kind: 'gold_ball_drop', x, z: -10, life: 0.55, maxLife: 0.55 });
            this._spawnParticles(x, -10, '#facc15', 16, 1.8);
          }
          this.shakeTrauma = 1.0;
          if (SFX) SFX.playExplosion(true);
        } else if (ev.type === 'level_up') {
          if (SFX) SFX.playLevelUp();
        }
      }
    }

    _spawnParticles(wx, wz, color, count, power) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (1.8 + Math.random() * 4.5) * (power || 1);
        this.particles.push({
          x: wx,
          z: wz,
          y: 0.6,
          vx: Math.cos(a) * spd,
          vz: Math.sin(a) * spd,
          vy: 3.0 + Math.random() * 4.0,
          color,
          size: 4 + Math.random() * 5,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6
        });
      }
    }

    _drawCourt(ctx, p) {
      // 1. 顶部潮流天空渐变
      const bgGrad = ctx.createLinearGradient(0, 0, 0, this.h);
      bgGrad.addColorStop(0, p.bgTop);
      bgGrad.addColorStop(0.35, p.sideGrass);
      bgGrad.addColorStop(1, p.bgBottom);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, this.w, this.h);

      // 2. 透视球场梯形主体
      const tl = this.worldToScreen(-6.5, -26);
      const tr = this.worldToScreen(6.5, -26);
      const br = this.worldToScreen(6.5, 2.2);
      const bl = this.worldToScreen(-6.5, 2.2);

      // 球场木地板渐变
      const courtGrad = ctx.createLinearGradient(0, tl.y, 0, bl.y);
      courtGrad.addColorStop(0, p.courtAlt);
      courtGrad.addColorStop(0.5, p.courtMain);
      courtGrad.addColorStop(1, p.courtAlt);

      ctx.beginPath();
      ctx.moveTo(tl.x, tl.y);
      ctx.lineTo(tr.x, tr.y);
      ctx.lineTo(br.x, br.y);
      ctx.lineTo(bl.x, bl.y);
      ctx.closePath();
      ctx.fillStyle = courtGrad;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = p.courtLine;
      ctx.stroke();

      // 地板交替条纹
      ctx.save();
      ctx.clip();
      for (let i = -6; i < 6; i += 2) {
        const a1 = this.worldToScreen(i, -26);
        const a2 = this.worldToScreen(i + 1, -26);
        const b2 = this.worldToScreen(i + 1, 2.2);
        const b1 = this.worldToScreen(i, 2.2);
        ctx.beginPath();
        ctx.moveTo(a1.x, a1.y);
        ctx.lineTo(a2.x, a2.y);
        ctx.lineTo(b2.x, b2.y);
        ctx.lineTo(b1.x, b1.y);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fill();
      }

      // 顶部油漆区（罚球区）
      const pt1 = this.worldToScreen(-2.6, -26);
      const pt2 = this.worldToScreen(2.6, -26);
      const pt3 = this.worldToScreen(2.6, -17);
      const pt4 = this.worldToScreen(-2.6, -17);
      ctx.beginPath();
      ctx.moveTo(pt1.x, pt1.y);
      ctx.lineTo(pt2.x, pt2.y);
      ctx.lineTo(pt3.x, pt3.y);
      ctx.lineTo(pt4.x, pt4.y);
      ctx.closePath();
      ctx.fillStyle = p.courtPaint;
      ctx.globalAlpha = 0.55;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = p.courtLine;
      ctx.stroke();

      // 中场线与中圈（带潮酷篮球剪影）
      const midL = this.worldToScreen(-6.5, -11);
      const midR = this.worldToScreen(6.5, -11);
      ctx.beginPath();
      ctx.moveTo(midL.x, midL.y);
      ctx.lineTo(midR.x, midR.y);
      ctx.lineWidth = 3;
      ctx.strokeStyle = p.courtLine;
      ctx.stroke();

      const center = this.worldToScreen(0, -11);
      ctx.beginPath();
      ctx.ellipse(center.x, center.y, 46 * center.scale, 24 * center.scale, 0, 0, Math.PI * 2);
      ctx.fillStyle = p.courtPaint;
      ctx.globalAlpha = 0.45;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 3;
      ctx.strokeStyle = p.courtLine;
      ctx.stroke();

      // 三分弧线
      const arcC = this.worldToScreen(0, -25);
      ctx.beginPath();
      ctx.ellipse(arcC.x, arcC.y, 130 * arcC.scale, 90 * arcC.scale, 0, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.stroke();
      ctx.restore();

      // 3. 球场底部防线舞台与警示护栏
      const wallY = this.worldToScreen(0, 1.0).y;
      const wallGrad = ctx.createLinearGradient(0, wallY, 0, this.h);
      wallGrad.addColorStop(0, p.wallMain);
      wallGrad.addColorStop(1, '#090d16');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, wallY, this.w, this.h - wallY);

      // 顶部黑黄潮酷斜纹警戒条
      ctx.fillStyle = p.wallStripe;
      ctx.fillRect(0, wallY - 6, this.w, 12);
      ctx.fillStyle = '#0f172a';
      for (let x = -20; x < this.w + 20; x += 26) {
        ctx.beginPath();
        ctx.moveTo(x, wallY - 6);
        ctx.lineTo(x + 12, wallY - 6);
        ctx.lineTo(x + 4, wallY + 6);
        ctx.lineTo(x - 8, wallY + 6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, wallY - 6);
      ctx.lineTo(this.w, wallY - 6);
      ctx.moveTo(0, wallY + 6);
      ctx.lineTo(this.w, wallY + 6);
      ctx.stroke();
    }

    // 绘制主角：墨镜背带裤「酷鸡炮手」+ 金色篮球加特林
    _drawHeroCoolChicken(ctx, time, isHome) {
      const pos = this.worldToScreen(0, 1.85);
      const bob = Math.sin(time * (isHome ? 5.2 : 9.0)) * (isHome ? 4.5 : 2.2);
      const squashX = 1 + this.gunRecoil * 0.14;
      const squashY = 1 - this.gunRecoil * 0.12;

      ctx.save();
      ctx.translate(pos.x, pos.y + bob);
      ctx.scale(squashX, squashY);

      // 舞台聚光底座
      ctx.beginPath();
      ctx.ellipse(0, 26, 44, 15, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();

      // 身体（白羽圆润造型 + 粗黑卡通描边）
      ctx.beginPath();
      ctx.ellipse(0, 4, 24, 26, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      // 标志性黑灰背带裤
      ctx.beginPath();
      ctx.arc(0, 10, 22, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.lineTo(-20, 10);
      ctx.closePath();
      ctx.fillStyle = '#334155';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.stroke();

      // 两条背带 + 金色纽扣
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-11, -6);
      ctx.lineTo(-10, 14);
      ctx.moveTo(11, -6);
      ctx.lineTo(10, 14);
      ctx.stroke();

      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(-10, 14, 3, 0, Math.PI * 2);
      ctx.arc(10, 14, 3, 0, Math.PI * 2);
      ctx.fill();

      // 头部
      ctx.beginPath();
      ctx.arc(0, -24, 21, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      // 红色酷鸡冠
      ctx.beginPath();
      ctx.moveTo(-8, -42);
      ctx.quadraticCurveTo(-2, -58, 4, -44);
      ctx.quadraticCurveTo(10, -56, 13, -40);
      ctx.closePath();
      ctx.fillStyle = '#ef4444';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      // 银灰中分潮酷刘海
      ctx.beginPath();
      ctx.moveTo(-20, -26);
      ctx.quadraticCurveTo(-12, -46, 0, -34);
      ctx.quadraticCurveTo(12, -46, 20, -26);
      ctx.quadraticCurveTo(10, -36, 0, -28);
      ctx.quadraticCurveTo(-10, -36, -20, -26);
      ctx.closePath();
      ctx.fillStyle = '#cbd5e1';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      // 大黑反光墨镜
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-17, -28, 15, 10, 3);
      ctx.roundRect(2, -28, 15, 10, 3);
      ctx.fill();
      ctx.fillRect(-3, -25, 6, 3);
      // 墨镜高光斜杠
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-13, -26);
      ctx.lineTo(-9, -20);
      ctx.moveTo(6, -26);
      ctx.lineTo(10, -20);
      ctx.stroke();

      // 橙色酷鸡嘴
      ctx.beginPath();
      ctx.moveTo(-5, -16);
      ctx.lineTo(5, -16);
      ctx.lineTo(0, -9);
      ctx.closePath();
      ctx.fillStyle = '#f97316';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      // 旋转金色篮球加特林炮（指向目标）
      ctx.save();
      ctx.translate(16, -2);
      const aimRad = isHome ? Math.sin(time * 1.4) * 0.35 : (this.gunAngle - Math.PI) * 0.85;
      ctx.rotate(-aimRad);

      // 炮身
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-10, -32 + this.gunRecoil * 6, 20, 36, 6);
      ctx.fill();
      ctx.stroke();

      // 炮口高光环
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-10, -30 + this.gunRecoil * 6, 20, 6);

      // 枪口漫画星形火焰
      if (this.muzzleFlash > 0) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, -40, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(0, -40, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();
    }

    // 绘制 5 种魔性卡通敌人（粗黑描边 + 摇摆步态 + 冰冻/闪白）
    _drawEnemy(ctx, e, runTime) {
      const p = this.worldToScreen(e.x, e.z);
      const r = 18 * e.scale * p.scale;
      const waddle = e.freezeTimer > 0 ? 0 : Math.sin(runTime * 11 + e.uid) * 0.14;
      const bounce = e.freezeTimer > 0 ? 0 : Math.abs(Math.sin(runTime * 11 + e.uid)) * 4 * p.scale;

      ctx.save();
      ctx.translate(p.x, p.y);

      // 地面投影
      ctx.beginPath();
      ctx.ellipse(0, 4 * p.scale, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fillStyle = e.isBoss ? 'rgba(239, 68, 68, 0.38)' : 'rgba(0, 0, 0, 0.3)';
      ctx.fill();
      if (e.isBoss) {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ef4444';
        ctx.stroke();
      }

      ctx.translate(0, -r * 0.85 - bounce);
      ctx.rotate(waddle);

      // 身体颜色（受击闪白 / 减速蓝）
      let fill = e.color;
      if (e.hitFlash > 0) fill = '#ffffff';
      else if (e.freezeTimer > 0) fill = '#38bdf8';
      else if (e.slowTimer > 0) fill = '#7dd3fc';

      // 圆润卡通鸡身
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = Math.max(2, 3 * p.scale);
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      // 头顶鸡冠 / Boss 皇冠
      if (e.isBoss) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, -r * 0.85);
        ctx.lineTo(-r * 0.4, -r * 1.45);
        ctx.lineTo(0, -r * 1.1);
        ctx.lineTo(r * 0.4, -r * 1.45);
        ctx.lineTo(r * 0.55, -r * 0.85);
        ctx.closePath();
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, -r * 0.98, r * 0.28, 0, Math.PI * 2);
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        ctx.stroke();
      }

      // 表情：Boss 戴红墨镜，快鸡戴红头带，普通呆萌大眼
      if (e.isBoss) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-r * 0.65, -r * 0.32, r * 1.3, r * 0.34);
        ctx.strokeRect(-r * 0.65, -r * 0.32, r * 1.3, r * 0.34);
      } else {
        if (e.typeId === 'runner') {
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(-r * 0.85, -r * 0.52, r * 1.7, r * 0.24);
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-r * 0.32, -r * 0.15, r * 0.24, 0, Math.PI * 2);
        ctx.arc(r * 0.32, -r * 0.15, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-r * 0.3, -r * 0.12, r * 0.11, 0, Math.PI * 2);
        ctx.arc(r * 0.3, -r * 0.12, r * 0.11, 0, Math.PI * 2);
        ctx.fill();
      }

      // 尖嘴巴
      ctx.beginPath();
      ctx.moveTo(-r * 0.22, r * 0.12);
      ctx.lineTo(r * 0.22, r * 0.12);
      ctx.lineTo(0, r * 0.45);
      ctx.closePath();
      ctx.fillStyle = '#f97316';
      ctx.fill();
      ctx.stroke();

      // 篮板重甲鸡：手举半透明玻璃篮球板盾牌！
      if (e.typeId === 'brute') {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-r * 0.95, r * 0.2, r * 1.9, r * 0.85, 4);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.strokeRect(-r * 0.45, r * 0.42, r * 0.9, r * 0.45);
      }

      // 冰冻块包裹
      if (e.freezeTimer > 0) {
        ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-r * 1.1, -r * 1.1, r * 2.2, r * 2.2, 6);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();

      // 头顶精致血条
      const barW = (e.isBoss ? 76 : 32) * p.scale;
      const barH = e.isBoss ? 8 : 5;
      const barY = p.y - r * 2.25 - bounce;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(p.x - barW * 0.5, barY, barW, barH);
      const ratio = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = e.isBoss ? '#ef4444' : '#22c55e';
      ctx.fillRect(p.x - barW * 0.5 + 1, barY + 1, (barW - 2) * ratio, barH - 2);
    }

    // 绘制高速旋转卡通篮球子弹
    _drawProjectile(ctx, proj, runTime) {
      const p = this.worldToScreen(proj.x, proj.z);
      const r = (proj.kind === 'thermo' ? 14 : proj.kind === 'shrapnel' ? 6 : 9) * p.scale;

      // 速度拖尾
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - proj.vx * 0.5, p.y - proj.vz * 0.7);
      ctx.strokeStyle = proj.kind === 'thermo' ? 'rgba(239, 68, 68, 0.6)' : 'rgba(251, 146, 60, 0.55)';
      ctx.lineWidth = r * 1.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(runTime * 16 + proj.uid);

      // 篮球本体
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = proj.kind === 'thermo' ? '#ef4444' : '#f97316';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      // 经典篮球十字纹路
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.restore();
    }

    // 绘制涂鸦敞篷潮车
    _drawCar(ctx, car) {
      const p = this.worldToScreen(car.x, car.z);
      const w = 44 * p.scale;
      const h = 68 * p.scale;
      ctx.save();
      ctx.translate(p.x, p.y);

      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(-w * 0.55, -h * 0.45, w * 1.1, h * 0.95);

      ctx.fillStyle = '#22c55e';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 8);
      ctx.fill();
      ctx.stroke();

      // 挡风玻璃 + 车头防撞条
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-w * 0.36, -h * 0.25, w * 0.72, h * 0.22);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-w * 0.54, -h * 0.56, w * 1.08, h * 0.14);
      ctx.strokeRect(-w * 0.54, -h * 0.56, w * 1.08, h * 0.14);
      ctx.restore();
    }

    render(sim, dt) {
      const ctx = this.ctx;
      const now = performance.now() * 0.001;
      const p = this.theme.palette;

      if (this.gunRecoil > 0) this.gunRecoil = Math.max(0, this.gunRecoil - dt * 6);
      if (this.muzzleFlash > 0) this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // 震屏偏移
      if (this.shakeTrauma > 0) {
        this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.6);
        const amt = this.shakeTrauma * this.shakeTrauma * 12;
        ctx.translate((Math.random() - 0.5) * amt, (Math.random() - 0.5) * amt);
      }

      // 1. 街头球场与防线
      this._drawCourt(ctx, p);

      // 2. 持续地面区域（焦土/冰暴）
      for (const z of sim.zones) {
        const pt = this.worldToScreen(z.x, z.z);
        const rx = z.radius * 26 * pt.scale;
        const ry = rx * 0.52;
        ctx.save();
        ctx.globalAlpha = 0.42 * (z.life / z.maxLife);
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = z.kind === 'frost' ? '#38bdf8' : '#f97316';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = z.kind === 'frost' ? '#e0f2fe' : '#fef08a';
        ctx.stroke();
        ctx.restore();
      }

      // 3. 手动激光准星
      if (sim.phase === 'BATTLE' && sim.manualAim) {
        const aim = this.worldToScreen(sim.manualAim.x, sim.manualAim.z);
        ctx.save();
        ctx.translate(aim.x, aim.y);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.moveTo(-28, 0);
        ctx.lineTo(28, 0);
        ctx.moveTo(0, -28);
        ctx.lineTo(0, 28);
        ctx.stroke();
        ctx.restore();
      }

      // 4. 敌人按 z 排序（远处先画，近处遮挡远处，2.5D 立体感拉满）
      const sortedEnemies = sim.enemies.slice().sort((a, b) => a.z - b.z);
      for (const e of sortedEnemies) {
        this._drawEnemy(ctx, e, sim.runTime);
      }

      // 5. 装甲潮车
      for (const car of sim.cars) {
        this._drawCar(ctx, car);
      }

      // 6. 旋转篮球弹幕
      for (const proj of sim.projectiles) {
        this._drawProjectile(ctx, proj, sim.runTime);
      }

      // 7. 技能瞬时特效（爆炸/冰暴/激光/闪电/天降金球）
      for (let i = this.fxList.length - 1; i >= 0; i--) {
        const fx = this.fxList[i];
        fx.life -= dt;
        if (fx.life <= 0) {
          this.fxList.splice(i, 1);
          continue;
        }
        const prog = 1 - fx.life / fx.maxLife;
        ctx.save();
        ctx.globalAlpha = 1 - prog;

        if (fx.kind === 'explosion' || fx.kind === 'frost') {
          const pt = this.worldToScreen(fx.x, fx.z);
          const rad = (0.3 + prog * 1.1) * fx.radius * 28 * pt.scale;
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y, rad, rad * 0.58, 0, 0, Math.PI * 2);
          ctx.fillStyle = fx.kind === 'frost' ? 'rgba(56,189,248,0.45)' : 'rgba(249,115,22,0.5)';
          ctx.fill();
          ctx.lineWidth = 4;
          ctx.strokeStyle = fx.kind === 'frost' ? '#e0f2fe' : '#fef08a';
          ctx.stroke();
        } else if (fx.kind === 'laser') {
          const bot = this.worldToScreen(fx.x, 1.2);
          const top = this.worldToScreen(fx.x, -26);
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 28 * (1 - prog * 0.5);
          ctx.beginPath();
          ctx.moveTo(bot.x, bot.y);
          ctx.lineTo(top.x, top.y);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 10 * (1 - prog * 0.5);
          ctx.stroke();
        } else if (fx.kind === 'lightning' && fx.points && fx.points.length > 0) {
          const start = this.worldToScreen(0, 1.5);
          ctx.strokeStyle = '#60a5fa';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(start.x, start.y);
          for (const pt of fx.points) {
            const sp = this.worldToScreen(pt.x, pt.z);
            ctx.lineTo(sp.x + (Math.random() - 0.5) * 14, sp.y - 12);
          }
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (fx.kind === 'gold_ball_drop') {
          const pt = this.worldToScreen(fx.x, fx.z);
          const dropY = pt.y - (1 - Math.min(1, prog * 2.2)) * 260;
          ctx.beginPath();
          ctx.arc(pt.x, dropY, 34, 0, Math.PI * 2);
          ctx.fillStyle = '#facc15';
          ctx.fill();
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#7c2d12';
          ctx.stroke();
        }
        ctx.restore();
      }

      // 8. 粒子（羽毛/火花/冰屑）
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
        ctx.fillRect(sp.x, sp.y - pt.y * 16, pt.size, pt.size);
        ctx.globalAlpha = 1;
      }

      // 9. 前景主角「酷鸡炮手」
      this._drawHeroCoolChicken(ctx, now, sim.phase === 'HOME');

      ctx.restore();
    }
  }

  root.IronBastion.Scene3D = Scene3D;
})(window);
