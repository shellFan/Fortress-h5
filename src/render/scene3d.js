(function (root) {
  root.IronBastion = root.IronBastion || {};

  class Scene3D {
    constructor(canvas, theme) {
      this.canvas = canvas;
      this.theme = theme;
      this.shakeTrauma = 0;
      this.turretMeshes = new Map(); // cellIndex -> { group, head, recoil, weaponId, tier }
      this.enemyMeshes = new Map(); // uid -> { group, bodyMat, baseColor, hpBarFill }
      this.projMeshes = new Map(); // uid -> mesh
      this.particles = [];
      this.lightningLines = [];
      this.shockwaves = [];

      this._initRenderer();
      this._initScene();
      this._initEnvironment();
      this._initFortress();
      this.applyTheme(theme);
    }

    _initRenderer() {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.resize();
    }

    _initScene() {
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(46, 9 / 16, 0.5, 120);
      this.baseCamPos = new THREE.Vector3(0, 17.5, 16.5);
      this.camera.position.copy(this.baseCamPos);
      this.camera.lookAt(0, 0, -5.5);

      this.ambientLight = new THREE.HemisphereLight(0xaec6df, 0x1b222a, 0.95);
      this.scene.add(this.ambientLight);

      this.dirLight = new THREE.DirectionalLight(0xfff1d6, 1.25);
      this.dirLight.position.set(10, 22, 12);
      this.dirLight.castShadow = true;
      this.dirLight.shadow.mapSize.width = 1024;
      this.dirLight.shadow.mapSize.height = 1024;
      this.dirLight.shadow.camera.near = 2;
      this.dirLight.shadow.camera.far = 65;
      this.dirLight.shadow.camera.left = -16;
      this.dirLight.shadow.camera.right = 16;
      this.dirLight.shadow.camera.top = 24;
      this.dirLight.shadow.camera.bottom = -24;
      this.scene.add(this.dirLight);
    }

    _initEnvironment() {
      this.envGroup = new THREE.Group();
      this.scene.add(this.envGroup);

      // 宽阔地面
      this.groundMat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.08 });
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 70), this.groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, -0.05, -10);
      ground.receiveShadow = true;
      this.envGroup.add(ground);

      // 战场主干道
      this.roadMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.12 });
      const road = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 42), this.roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0.01, -11);
      road.receiveShadow = true;
      this.envGroup.add(road);

      // 车道线与防线警戒条
      this.laneMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
      for (const x of [-5.8, -2.0, 2.0, 5.8]) {
        const line = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 34), this.laneMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(x, 0.025, -15);
        this.envGroup.add(line);
      }

      // 警戒线 (z = 1.2)
      const warnBar = new THREE.Mesh(
        new THREE.BoxGeometry(12.4, 0.08, 0.35),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b })
      );
      warnBar.position.set(0, 0.05, 1.2);
      this.envGroup.add(warnBar);

      // 两侧工业掩体/路障装饰
      const propMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75, metalness: 0.3 });
      for (let z = -24; z <= 0; z += 6) {
        for (const side of [-1, 1]) {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.8 + ((Math.abs(z) % 4) * 0.4), 1.8), propMat);
          pillar.position.set(side * 7.6, 0.9, z);
          pillar.castShadow = true;
          pillar.receiveShadow = true;
          this.envGroup.add(pillar);
        }
      }
    }

    _initFortress() {
      this.fortressGroup = new THREE.Group();
      this.scene.add(this.fortressGroup);

      this.fortressBodyMat = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.55 });
      this.fortressTrimMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.7 });
      this.fortressGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

      // 主战车装甲底盘
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.2, 5.4), this.fortressBodyMat);
      chassis.position.set(0, 0.6, 3.9);
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      this.fortressGroup.add(chassis);

      // 前置撞角/防撞铲
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.7, 0.8), this.fortressTrimMat);
      bumper.position.set(0, 0.45, 1.25);
      bumper.castShadow = true;
      this.fortressGroup.add(bumper);

      // 能量护盾灯条
      const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.14, 0.16), this.fortressGlowMat);
      glowStrip.position.set(0, 1.22, 1.35);
      this.fortressGroup.add(glowStrip);

      // 两侧履带
      const trackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
      for (const side of [-1, 1]) {
        const track = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.0, 5.8), trackMat);
        track.position.set(side * 6.05, 0.5, 3.9);
        track.castShadow = true;
        this.fortressGroup.add(track);
      }

      // 甲板 5x3 炮塔槽位底座
      this.slotPads = [];
      const padGeo = new THREE.BoxGeometry(1.7, 0.12, 1.15);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 5; c++) {
          const mat = new THREE.MeshStandardMaterial({ color: 0x26323d, roughness: 0.65, metalness: 0.3 });
          const pad = new THREE.Mesh(padGeo, mat);
          pad.position.set((c - 2) * 2.05, 1.24, 2.6 + r * 1.35);
          pad.receiveShadow = true;
          this.fortressGroup.add(pad);
          this.slotPads.push(pad);
        }
      }

      this.turretsRoot = new THREE.Group();
      this.scene.add(this.turretsRoot);

      this.enemiesRoot = new THREE.Group();
      this.scene.add(this.enemiesRoot);

      this.projectilesRoot = new THREE.Group();
      this.scene.add(this.projectilesRoot);

      this.fxRoot = new THREE.Group();
      this.scene.add(this.fxRoot);
    }

    applyTheme(theme) {
      if (!theme) return;
      this.theme = theme;
      const p = theme.palette;
      this.scene.background = new THREE.Color(p.sky);
      this.scene.fog = new THREE.Fog(p.fog, 22, 56);
      this.groundMat.color.setHex(p.ground);
      this.roadMat.color.setHex(p.road);
      this.laneMat.color.setHex(p.laneLine);
      this.fortressBodyMat.color.setHex(p.fortressBody);
      this.fortressTrimMat.color.setHex(p.fortressTrim);
      this.fortressGlowMat.color.setHex(p.fortressGlow);
      this.ambientLight.color.setHex(p.ambientLight);
      this.dirLight.color.setHex(p.dirLight);
    }

    resize() {
      const parent = this.canvas.parentElement;
      const w = parent ? parent.clientWidth : window.innerWidth;
      const h = parent ? parent.clientHeight : window.innerHeight;
      if (w <= 0 || h <= 0) return;
      this.renderer.setSize(w, h, false);
      if (this.camera) {
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
      }
    }

    _buildTurretMesh(weaponId, tier) {
      const Config = root.IronBastion.Config;
      const def = Config.WEAPONS[weaponId];
      const group = new THREE.Group();

      const scale = 0.86 + (tier - 1) * 0.14;
      group.scale.setScalar(scale);

      const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 });
      const accentMat = new THREE.MeshStandardMaterial({
        color: def.color,
        emissive: def.color,
        emissiveIntensity: 0.22 + (tier - 1) * 0.12,
        metalness: 0.45,
        roughness: 0.35
      });

      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.68, 0.35, 10), baseMat);
      pedestal.position.y = 0.18;
      pedestal.castShadow = true;
      group.add(pedestal);

      // 星级底环
      if (tier >= 2) {
        const ringColor = tier >= 4 ? 0xf43f5e : tier === 3 ? 0xa855f7 : 0xfacc15;
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.65, 0.82, 16),
          new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.04;
        group.add(ring);
      }

      const head = new THREE.Group();
      head.position.y = 0.55;
      group.add(head);

      if (weaponId === 'ammo') {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 0.85), accentMat);
        box.castShadow = true;
        head.add(box);
      } else if (weaponId === 'gatling') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.72), baseMat);
        head.add(body);
        for (const ox of [-0.14, 0.14]) {
          const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.95, 8), accentMat);
          barrel.rotation.x = Math.PI / 2;
          barrel.position.set(ox, 0.05, -0.58);
          head.add(barrel);
        }
      } else if (weaponId === 'rocket') {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.55, 0.82), accentMat);
        pod.position.y = 0.1;
        head.add(pod);
      } else if (weaponId === 'tesla') {
        const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 0.95, 10), baseMat);
        coil.position.y = 0.32;
        head.add(coil);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), accentMat);
        orb.position.y = 0.88;
        head.add(orb);
      } else if (weaponId === 'frost') {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.65, 10), accentMat);
        head.add(tank);
        const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.7, 8), baseMat);
        nozzle.rotation.x = -Math.PI / 2;
        nozzle.position.set(0, 0.05, -0.52);
        head.add(nozzle);
      } else {
        // laser
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), accentMat);
        head.add(core);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 1.05), baseMat);
        rail.position.set(0, 0, -0.52);
        head.add(rail);
      }

      return { group, head, recoil: 0, weaponId, tier };
    }

    syncBag(bag) {
      const activeIndices = new Set();
      for (const cell of bag.cells) {
        const pad = this.slotPads[cell.index];
        if (pad) {
          pad.material.color.setHex(cell.unlocked ? 0x334155 : 0x171d24);
          pad.material.opacity = cell.unlocked ? 1 : 0.4;
        }
        if (cell.unlocked && cell.item) {
          activeIndices.add(cell.index);
          const existing = this.turretMeshes.get(cell.index);
          if (
            !existing ||
            existing.weaponId !== cell.item.weaponId ||
            existing.tier !== cell.item.tier
          ) {
            if (existing) this.turretsRoot.remove(existing.group);
            const built = this._buildTurretMesh(cell.item.weaponId, cell.item.tier);
            built.group.position.set((cell.col - 2) * 2.05, 1.3, 2.6 + cell.row * 1.35);
            this.turretsRoot.add(built.group);
            this.turretMeshes.set(cell.index, built);
          }
        }
      }
      for (const [idx, obj] of this.turretMeshes.entries()) {
        if (!activeIndices.has(idx)) {
          this.turretsRoot.remove(obj.group);
          this.turretMeshes.delete(idx);
        }
      }
    }

    _buildEnemyMesh(e) {
      const group = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: e.color,
        roughness: 0.65,
        metalness: e.typeId === 'shield' || e.isBoss ? 0.45 : 0.1
      });

      const h = 1.25 * e.scale;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.75 * e.scale, h, 0.65 * e.scale),
        bodyMat
      );
      body.position.y = h * 0.5;
      body.castShadow = true;
      group.add(body);

      // 头部
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.5 * e.scale, 0.45 * e.scale, 0.5 * e.scale),
        bodyMat
      );
      head.position.y = h + 0.22 * e.scale;
      group.add(head);

      // 盾兵加金属前盾 / Boss 加发光肩甲
      if (e.typeId === 'shield') {
        const shield = new THREE.Mesh(
          new THREE.BoxGeometry(0.95 * e.scale, 1.05 * e.scale, 0.18),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 })
        );
        shield.position.set(0, 0.6 * e.scale, 0.45 * e.scale);
        group.add(shield);
      } else if (e.isBoss) {
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.2, 0.15), eyeMat);
        visor.position.set(0, h + 0.28 * e.scale, 0.52);
        group.add(visor);
      }

      // 头顶血条
      const barW = e.isBoss ? 2.4 : 0.95;
      const barBg = new THREE.Mesh(
        new THREE.PlaneGeometry(barW, 0.14),
        new THREE.MeshBasicMaterial({ color: 0x0f172a })
      );
      barBg.position.set(0, h + 0.72 * e.scale, 0);
      group.add(barBg);

      const barFill = new THREE.Mesh(
        new THREE.PlaneGeometry(barW, 0.12),
        new THREE.MeshBasicMaterial({ color: e.isBoss ? 0xef4444 : 0x22c55e })
      );
      barFill.position.set(0, h + 0.72 * e.scale, 0.02);
      group.add(barFill);

      return { group, bodyMat, baseColor: e.color, barFill, barW };
    }

    _spawnParticles(x, z, color, count, speedScale) {
      const geo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
      const mat = new THREE.MeshBasicMaterial({ color });
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, 0.7, z);
        const angle = Math.random() * Math.PI * 2;
        const spd = (2.5 + Math.random() * 5.0) * (speedScale || 1);
        this.fxRoot.add(m);
        this.particles.push({
          mesh: m,
          vx: Math.cos(angle) * spd,
          vy: 3.0 + Math.random() * 4.5,
          vz: Math.sin(angle) * spd,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6
        });
      }
    }

    _spawnShockwave(x, z, radius, color) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.25, 0.45, 20),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.12, z);
      this.fxRoot.add(ring);
      this.shockwaves.push({ mesh: ring, targetScale: Math.max(1.5, radius * 2.1), life: 0.28, maxLife: 0.28 });
    }

    _spawnChainLine(from, points, color) {
      const verts = [new THREE.Vector3(from.x, 1.9, from.z)];
      for (const pt of points) {
        verts.push(new THREE.Vector3(pt.x, 1.1, pt.z));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(verts);
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color }));
      this.fxRoot.add(line);
      this.lightningLines.push({ mesh: line, life: 0.12 });
    }

    handleEvents(events) {
      for (const ev of events) {
        if (ev.type === 'shoot') {
          const t = this.turretMeshes.get(ev.payload.cellIndex);
          if (t) {
            t.head.rotation.y = ev.payload.angle + Math.PI;
            t.recoil = 0.22;
          }
        } else if (ev.type === 'explosion') {
          this._spawnShockwave(ev.payload.x, ev.payload.z, ev.payload.radius, ev.payload.color);
          this._spawnParticles(ev.payload.x, ev.payload.z, ev.payload.color, 7, 1.1);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.14);
        } else if (ev.type === 'chain') {
          this._spawnChainLine(ev.payload.from, ev.payload.points, ev.payload.color);
        } else if (ev.type === 'kill') {
          this._spawnParticles(
            ev.payload.x,
            ev.payload.z,
            ev.payload.color,
            ev.payload.isBoss ? 22 : 6,
            ev.payload.isBoss ? 1.8 : 1.0
          );
          if (ev.payload.isBoss) this.shakeTrauma = 0.85;
        } else if (ev.type === 'fortress_hit') {
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.4);
        } else if (ev.type === 'nuke') {
          this._spawnShockwave(0, -8, 12, 0xfef08a);
          this._spawnParticles(0, -8, 0xf97316, 28, 2.2);
          this.shakeTrauma = 1.0;
        }
      }
    }

    render(sim, dt) {
      this.syncBag(sim.bag);

      // 1. 同步敌人
      const aliveEnemyIds = new Set();
      for (const e of sim.enemies) {
        aliveEnemyIds.add(e.uid);
        let obj = this.enemyMeshes.get(e.uid);
        if (!obj) {
          obj = this._buildEnemyMesh(e);
          this.enemiesRoot.add(obj.group);
          this.enemyMeshes.set(e.uid, obj);
        }
        const bob = Math.abs(Math.sin(sim.runTime * 7 + e.uid)) * 0.12;
        obj.group.position.set(e.x, bob, e.z);

        // 受击闪白 / 减速变冰蓝
        if (e.hitFlash > 0) {
          obj.bodyMat.color.setHex(0xffffff);
        } else if (e.slowTimer > 0) {
          obj.bodyMat.color.setHex(0x67e8f9);
        } else {
          obj.bodyMat.color.setHex(obj.baseColor);
        }

        const ratio = Math.max(0.01, e.hp / e.maxHp);
        obj.barFill.scale.x = ratio;
        obj.barFill.position.x = -(1 - ratio) * obj.barW * 0.5;
      }
      for (const [uid, obj] of this.enemyMeshes.entries()) {
        if (!aliveEnemyIds.has(uid)) {
          this.enemiesRoot.remove(obj.group);
          this.enemyMeshes.delete(uid);
        }
      }

      // 2. 同步弹道
      const aliveProjIds = new Set();
      for (const p of sim.projectiles) {
        aliveProjIds.add(p.uid);
        let m = this.projMeshes.get(p.uid);
        if (!m) {
          const geo = p.weaponId === 'laser'
            ? new THREE.BoxGeometry(0.16, 0.16, 1.35)
            : new THREE.SphereGeometry(p.splash > 0 ? 0.28 : 0.18, 8, 8);
          m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: p.color }));
          this.projectilesRoot.add(m);
          this.projMeshes.set(p.uid, m);
        }
        m.position.set(p.x, 1.55, p.z);
      }
      for (const [uid, m] of this.projMeshes.entries()) {
        if (!aliveProjIds.has(uid)) {
          this.projectilesRoot.remove(m);
          this.projMeshes.delete(uid);
        }
      }

      // 3. 炮塔后坐力与能源核心旋转
      for (const t of this.turretMeshes.values()) {
        if (t.weaponId === 'ammo') {
          t.head.rotation.y += dt * 1.8;
        }
        if (t.recoil > 0) {
          t.recoil = Math.max(0, t.recoil - dt * 1.4);
          t.head.position.z = t.recoil;
        }
      }

      // 4. 粒子、电弧、冲击波更新
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          this.fxRoot.remove(pt.mesh);
          this.particles.splice(i, 1);
          continue;
        }
        pt.vy -= 14 * dt;
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y = Math.max(0.1, pt.mesh.position.y + pt.vy * dt);
        pt.mesh.position.z += pt.vz * dt;
        pt.mesh.scale.setScalar(Math.max(0.1, pt.life / pt.maxLife));
      }

      for (let i = this.lightningLines.length - 1; i >= 0; i--) {
        const l = this.lightningLines[i];
        l.life -= dt;
        if (l.life <= 0) {
          this.fxRoot.remove(l.mesh);
          l.mesh.geometry.dispose();
          this.lightningLines.splice(i, 1);
        }
      }

      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.life -= dt;
        if (sw.life <= 0) {
          this.fxRoot.remove(sw.mesh);
          this.shockwaves.splice(i, 1);
          continue;
        }
        const progress = 1 - sw.life / sw.maxLife;
        sw.mesh.scale.setScalar(1 + progress * sw.targetScale);
        sw.mesh.material.opacity = (1 - progress) * 0.85;
      }

      // 5. 屏幕震动（Trauma^2）
      if (this.shakeTrauma > 0) {
        this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.4);
        const amt = this.shakeTrauma * this.shakeTrauma * 0.45;
        this.camera.position.set(
          this.baseCamPos.x + (Math.random() - 0.5) * amt,
          this.baseCamPos.y + (Math.random() - 0.5) * amt,
          this.baseCamPos.z
        );
      } else {
        this.camera.position.copy(this.baseCamPos);
      }

      this.renderer.render(this.scene, this.camera);
    }
  }

  root.IronBastion.Scene3D = Scene3D;
})(window);
