(function (root) {
  root.IronBastion = root.IronBastion || {};

  class Scene3D {
    constructor(canvas, theme) {
      this.canvas = canvas;
      this.theme = theme;
      this.shakeTrauma = 0;
      this.gunRecoil = 0;
      this.muzzleFlashTimer = 0;
      this.enemyMeshes = new Map();
      this.projMeshes = new Map();
      this.carMeshes = new Map();
      this.zoneMeshes = new Map();
      this.particles = [];
      this.tempFx = [];

      this._initRenderer();
      this._initScene();
      this._initEnvironment();
      this._initWallAndTurret();
      this._initAimReticle();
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
      this.camera = new THREE.PerspectiveCamera(45, 9 / 16, 0.5, 120);
      this.baseCamPos = new THREE.Vector3(0, 17.8, 14.5);
      this.camera.position.copy(this.baseCamPos);
      this.camera.lookAt(0, 0, -7.5);

      this.hemiLight = new THREE.HemisphereLight(0xdceeff, 0x6b6052, 1.05);
      this.scene.add(this.hemiLight);

      this.sunLight = new THREE.DirectionalLight(0xfff5e0, 1.35);
      this.sunLight.position.set(12, 24, 10);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.width = 1024;
      this.sunLight.shadow.mapSize.height = 1024;
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 70;
      this.sunLight.shadow.camera.left = -16;
      this.sunLight.shadow.camera.right = 16;
      this.sunLight.shadow.camera.top = 26;
      this.sunLight.shadow.camera.bottom = -26;
      this.scene.add(this.sunLight);
    }

    _initEnvironment() {
      this.envGroup = new THREE.Group();
      this.scene.add(this.envGroup);

      // 荒漠/城市外围大地
      this.groundMat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.05 });
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(70, 80), this.groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, -0.06, -12);
      ground.receiveShadow = true;
      this.envGroup.add(ground);

      // 主公路战场
      this.roadMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.08 });
      const road = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 48), this.roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0.01, -13);
      road.receiveShadow = true;
      this.envGroup.add(road);

      // 公路边缘警示黄线 + 中间虚线
      this.edgeMat = new THREE.MeshBasicMaterial({ color: 0xd9a036 });
      for (const x of [-6.2, 6.2]) {
        const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 42), this.edgeMat);
        edge.rotation.x = -Math.PI / 2;
        edge.position.set(x, 0.025, -16);
        this.envGroup.add(edge);
      }
      const dashMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1 });
      for (let z = -26; z <= 0; z += 3.2) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 1.4), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(0, 0.025, z);
        this.envGroup.add(dash);
      }

      // 路边废弃混凝土掩体、集装箱与路灯柱（营造空间纵深）
      const concreteMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 });
      const crateMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65, metalness: 0.25 });
      for (let z = -24; z <= -2; z += 6.5) {
        for (const side of [-1, 1]) {
          const wall = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.9, 2.8), concreteMat);
          wall.position.set(side * 8.1, 0.95, z);
          wall.castShadow = true;
          wall.receiveShadow = true;
          this.envGroup.add(wall);

          if (Math.abs(z) % 13 < 7) {
            const crate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.3, 1.4), crateMat);
            crate.position.set(side * 7.6, 2.55, z + 0.3);
            crate.castShadow = true;
            this.envGroup.add(crate);
          }
        }
      }
    }

    _initWallAndTurret() {
      this.wallGroup = new THREE.Group();
      this.scene.add(this.wallGroup);

      this.wallBodyMat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.4 });
      this.wallTrimMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.65 });
      this.wallGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

      // 宏伟混凝土防线城墙
      const mainWall = new THREE.Mesh(new THREE.BoxGeometry(14.4, 2.2, 3.0), this.wallBodyMat);
      mainWall.position.set(0, 1.1, 2.3);
      mainWall.castShadow = true;
      mainWall.receiveShadow = true;
      this.wallGroup.add(mainWall);

      // 城墙前排防撞斜坡与黄黑警戒梁
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.75, 0.75), this.wallTrimMat);
      bumper.position.set(0, 0.4, 0.85);
      bumper.castShadow = true;
      this.wallGroup.add(bumper);

      // 护盾能量条
      const shieldBar = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.16, 0.2), this.wallGlowMat);
      shieldBar.position.set(0, 2.24, 0.92);
      this.wallGroup.add(shieldBar);

      // 城墙左右哨塔
      for (const side of [-1, 1]) {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.2, 2.8), this.wallBodyMat);
        tower.position.set(side * 6.2, 1.6, 2.4);
        tower.castShadow = true;
        this.wallGroup.add(tower);
      }

      // 中央主炮台底座
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45, 1.75, 0.65, 14),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 })
      );
      base.position.set(0, 2.45, 2.2);
      base.castShadow = true;
      this.wallGroup.add(base);

      // 可旋转双管重装主炮
      this.turretHead = new THREE.Group();
      this.turretHead.position.set(0, 2.95, 2.2);
      this.wallGroup.add(this.turretHead);

      const turretBody = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 1.7), this.wallTrimMat);
      turretBody.castShadow = true;
      this.turretHead.add(turretBody);

      const barrelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.25 });
      for (const ox of [-0.32, 0.32]) {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.2, 10), barrelMat);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(ox, 0.08, -1.35);
        barrel.castShadow = true;
        this.turretHead.add(barrel);
      }

      // 枪口焰
      this.muzzleFlash = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      this.muzzleFlash.position.set(0, 0.08, -2.55);
      this.muzzleFlash.visible = false;
      this.turretHead.add(this.muzzleFlash);

      this.enemiesRoot = new THREE.Group();
      this.projRoot = new THREE.Group();
      this.carsRoot = new THREE.Group();
      this.zonesRoot = new THREE.Group();
      this.fxRoot = new THREE.Group();
      this.scene.add(this.enemiesRoot, this.projRoot, this.carsRoot, this.zonesRoot, this.fxRoot);
    }

    _initAimReticle() {
      const geo = new THREE.RingGeometry(0.8, 1.08, 24);
      const mat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
      this.aimReticle = new THREE.Mesh(geo, mat);
      this.aimReticle.rotation.x = -Math.PI / 2;
      this.aimReticle.position.y = 0.08;
      this.aimReticle.visible = false;
      this.scene.add(this.aimReticle);
      this._raycaster = new THREE.Raycaster();
      this._groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    }

    screenToGround(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      this._raycaster.setFromCamera(ndc, this.camera);
      const hit = new THREE.Vector3();
      if (this._raycaster.ray.intersectPlane(this._groundPlane, hit)) {
        return {
          x: Math.max(-6, Math.min(6, hit.x)),
          z: Math.max(-25, Math.min(-0.5, hit.z))
        };
      }
      return null;
    }

    projectToScreen(x, y, z) {
      const v = new THREE.Vector3(x, y, z);
      v.project(this.camera);
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: (v.x * 0.5 + 0.5) * rect.width,
        y: (-v.y * 0.5 + 0.5) * rect.height
      };
    }

    applyTheme(theme) {
      if (!theme) return;
      this.theme = theme;
      const p = theme.palette;
      this.scene.background = new THREE.Color(p.sky);
      this.scene.fog = new THREE.Fog(p.fog, 24, 62);
      this.groundMat.color.setHex(p.ground);
      this.roadMat.color.setHex(p.road);
      this.edgeMat.color.setHex(p.roadEdge);
      this.wallBodyMat.color.setHex(p.wallBody);
      this.wallTrimMat.color.setHex(p.wallTrim);
      this.wallGlowMat.color.setHex(p.wallGlow);
      this.hemiLight.color.setHex(p.ambientSky);
      this.hemiLight.groundColor.setHex(p.ambientGround);
      this.sunLight.color.setHex(p.sunColor);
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

    _buildEnemyMesh(e) {
      const g = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: e.color,
        roughness: 0.65,
        metalness: e.typeId === 'brute' || e.isBoss ? 0.35 : 0.08
      });
      const h = 1.2 * e.scale;

      // 躯干
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.72 * e.scale, h, 0.58 * e.scale), bodyMat);
      body.position.y = h * 0.5;
      body.castShadow = true;
      g.add(body);

      // 头部 + 发光双目
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.52 * e.scale, 0.48 * e.scale, 0.52 * e.scale), bodyMat);
      head.position.y = h + 0.24 * e.scale;
      head.castShadow = true;
      g.add(head);

      const eyeMat = new THREE.MeshBasicMaterial({ color: e.isBoss ? 0xfef08a : 0xef4444 });
      const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.36 * e.scale, 0.1 * e.scale, 0.08), eyeMat);
      eyes.position.set(0, h + 0.26 * e.scale, 0.26 * e.scale);
      g.add(eyes);

      // 双臂前伸
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2 * e.scale, 0.22 * e.scale, 0.62 * e.scale), bodyMat);
        arm.position.set(side * 0.44 * e.scale, h * 0.72, 0.34 * e.scale);
        g.add(arm);
      }

      // 血条
      const barW = e.isBoss ? 2.6 : 0.95;
      const barBg = new THREE.Mesh(new THREE.PlaneGeometry(barW, 0.14), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
      barBg.position.set(0, h + 0.78 * e.scale, 0);
      g.add(barBg);

      const barFill = new THREE.Mesh(
        new THREE.PlaneGeometry(barW, 0.11),
        new THREE.MeshBasicMaterial({ color: e.isBoss ? 0xef4444 : 0x22c55e })
      );
      barFill.position.set(0, h + 0.78 * e.scale, 0.02);
      g.add(barFill);

      return { group: g, bodyMat, baseColor: e.color, barFill, barW };
    }

    _buildCarMesh() {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 1.0, 3.2),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, metalness: 0.55, roughness: 0.35 })
      );
      body.position.y = 0.65;
      body.castShadow = true;
      g.add(body);

      const plow = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.55, 0.45),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6, roughness: 0.3 })
      );
      plow.position.set(0, 0.35, -1.7);
      g.add(plow);
      return g;
    }

    _spawnParticles(x, z, color, count, power) {
      const geo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
      const mat = new THREE.MeshBasicMaterial({ color });
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, 0.8, z);
        const a = Math.random() * Math.PI * 2;
        const sp = (2.5 + Math.random() * 5.2) * (power || 1);
        this.fxRoot.add(m);
        this.particles.push({
          mesh: m,
          vx: Math.cos(a) * sp,
          vy: 3.5 + Math.random() * 4.5,
          vz: Math.sin(a) * sp,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6
        });
      }
    }

    _spawnRing(x, z, radius, color, duration) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.25, 0.55, 24),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.12, z);
      this.fxRoot.add(ring);
      this.tempFx.push({ mesh: ring, kind: 'ring', targetScale: radius * 2.0, life: duration || 0.3, maxLife: duration || 0.3 });
    }

    _spawnLaserBeam(x, color) {
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 32, 10),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })
      );
      beam.rotation.x = Math.PI / 2;
      beam.position.set(x, 1.3, -12);
      this.fxRoot.add(beam);
      this.tempFx.push({ mesh: beam, kind: 'fade', life: 0.26, maxLife: 0.26 });
    }

    _spawnLightning(points, color) {
      if (!points || points.length === 0) return;
      const verts = [new THREE.Vector3(0, 3.0, 1.8)];
      for (const pt of points) {
        verts.push(new THREE.Vector3(pt.x, 1.1, pt.z));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(verts);
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color }));
      this.fxRoot.add(line);
      this.tempFx.push({ mesh: line, kind: 'fade', life: 0.16, maxLife: 0.16 });
    }

    handleEvents(events) {
      const SFX = root.IronBastion.SFX;
      for (const ev of events) {
        if (ev.type === 'gun_fire') {
          this.turretHead.rotation.y = ev.payload.angle + Math.PI;
          this.gunRecoil = 0.28;
          this.muzzleFlashTimer = 0.045;
          if (SFX) SFX.playShoot();
        } else if (ev.type === 'explosion') {
          this._spawnRing(ev.payload.x, ev.payload.z, ev.payload.radius, ev.payload.color, 0.32);
          this._spawnParticles(ev.payload.x, ev.payload.z, ev.payload.color, 9, 1.3);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.22);
          if (SFX) SFX.playExplosion(ev.payload.radius > 2.2);
        } else if (ev.type === 'frost_nova') {
          this._spawnRing(ev.payload.x, ev.payload.z, ev.payload.radius, 0x38bdf8, 0.42);
          this._spawnParticles(ev.payload.x, ev.payload.z, 0x7dd3fc, 12, 1.1);
          if (SFX) SFX.playFrost();
        } else if (ev.type === 'laser_beam') {
          this._spawnLaserBeam(ev.payload.x, ev.payload.color);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.18);
          if (SFX) SFX.playLaser();
        } else if (ev.type === 'lightning_chain') {
          this._spawnLightning(ev.payload.points, ev.payload.color);
          if (SFX) SFX.playFrost();
        } else if (ev.type === 'kill') {
          this._spawnParticles(
            ev.payload.x,
            ev.payload.z,
            ev.payload.color,
            ev.payload.isBoss ? 26 : 5,
            ev.payload.isBoss ? 1.9 : 0.95
          );
          if (ev.payload.isBoss) {
            this.shakeTrauma = 0.9;
            if (SFX) SFX.playExplosion(true);
          }
        } else if (ev.type === 'wall_hit') {
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.35);
        } else if (ev.type === 'airstrike') {
          for (const x of [-3.5, 0, 3.5]) {
            this._spawnRing(x, -9, 5.5, 0xf97316, 0.5);
            this._spawnParticles(x, -9, 0xfef08a, 14, 1.8);
          }
          this.shakeTrauma = 1.0;
          if (SFX) SFX.playExplosion(true);
        } else if (ev.type === 'level_up') {
          if (SFX) SFX.playLevelUp();
        }
      }
    }

    render(sim, dt) {
      // 大厅待机时主炮缓慢警戒巡逻，让首页 3D 实景有生命力
      if (sim.phase === 'HOME') {
        this.turretHead.rotation.y = Math.sin(performance.now() * 0.0009) * 0.48;
      }

      // 准星显示
      if (sim.phase === 'BATTLE' && sim.manualAim) {
        this.aimReticle.visible = true;
        this.aimReticle.position.set(sim.manualAim.x, 0.09, sim.manualAim.z);
        this.aimReticle.rotation.z += dt * 3;
      } else {
        this.aimReticle.visible = false;
      }

      // 枪口焰 & 后坐力
      if (this.muzzleFlashTimer > 0) {
        this.muzzleFlashTimer -= dt;
        this.muzzleFlash.visible = true;
      } else {
        this.muzzleFlash.visible = false;
      }
      if (this.gunRecoil > 0) {
        this.gunRecoil = Math.max(0, this.gunRecoil - dt * 2.2);
        this.turretHead.position.z = 2.2 + this.gunRecoil;
      }

      // 同步敌人
      const aliveEnemies = new Set();
      for (const e of sim.enemies) {
        aliveEnemies.add(e.uid);
        let obj = this.enemyMeshes.get(e.uid);
        if (!obj) {
          obj = this._buildEnemyMesh(e);
          this.enemiesRoot.add(obj.group);
          this.enemyMeshes.set(e.uid, obj);
        }
        const bob = e.freezeTimer > 0 ? 0 : Math.abs(Math.sin(sim.runTime * 7.5 + e.uid)) * 0.13;
        obj.group.position.set(e.x, bob, e.z);

        if (e.hitFlash > 0) obj.bodyMat.color.setHex(0xffffff);
        else if (e.freezeTimer > 0) obj.bodyMat.color.setHex(0x38bdf8);
        else if (e.slowTimer > 0) obj.bodyMat.color.setHex(0x7dd3fc);
        else obj.bodyMat.color.setHex(obj.baseColor);

        const ratio = Math.max(0.01, e.hp / e.maxHp);
        obj.barFill.scale.x = ratio;
        obj.barFill.position.x = -(1 - ratio) * obj.barW * 0.5;
      }
      for (const [uid, obj] of this.enemyMeshes.entries()) {
        if (!aliveEnemies.has(uid)) {
          this.enemiesRoot.remove(obj.group);
          this.enemyMeshes.delete(uid);
        }
      }

      // 同步弹道
      const aliveProj = new Set();
      for (const p of sim.projectiles) {
        aliveProj.add(p.uid);
        let m = this.projMeshes.get(p.uid);
        if (!m) {
          const geo =
            p.kind === 'thermo'
              ? new THREE.SphereGeometry(0.42, 10, 10)
              : p.kind === 'shrapnel'
              ? new THREE.SphereGeometry(0.15, 6, 6)
              : new THREE.BoxGeometry(0.16, 0.16, 0.72);
          m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: p.color }));
          this.projRoot.add(m);
          this.projMeshes.set(p.uid, m);
        }
        m.position.set(p.x, 1.55, p.z);
        if (p.kind === 'bullet') {
          m.rotation.y = Math.atan2(p.vx, p.vz);
        }
      }
      for (const [uid, m] of this.projMeshes.entries()) {
        if (!aliveProj.has(uid)) {
          this.projRoot.remove(m);
          this.projMeshes.delete(uid);
        }
      }

      // 同步装甲战车
      const aliveCars = new Set();
      for (const c of sim.cars) {
        aliveCars.add(c.uid);
        let m = this.carMeshes.get(c.uid);
        if (!m) {
          m = this._buildCarMesh();
          this.carsRoot.add(m);
          this.carMeshes.set(c.uid, m);
        }
        m.position.set(c.x, 0, c.z);
      }
      for (const [uid, m] of this.carMeshes.entries()) {
        if (!aliveCars.has(uid)) {
          this.carsRoot.remove(m);
          this.carMeshes.delete(uid);
        }
      }

      // 同步焦土/冰暴持续区域
      const aliveZones = new Set();
      for (const z of sim.zones) {
        aliveZones.add(z.uid);
        let m = this.zoneMeshes.get(z.uid);
        if (!m) {
          m = new THREE.Mesh(
            new THREE.CircleGeometry(z.radius, 22),
            new THREE.MeshBasicMaterial({
              color: z.kind === 'frost' ? 0x38bdf8 : 0xf97316,
              transparent: true,
              opacity: 0.38
            })
          );
          m.rotation.x = -Math.PI / 2;
          m.position.set(z.x, 0.06, z.z);
          this.zonesRoot.add(m);
          this.zoneMeshes.set(z.uid, m);
        }
        m.material.opacity = 0.42 * (z.life / z.maxLife);
      }
      for (const [uid, m] of this.zoneMeshes.entries()) {
        if (!aliveZones.has(uid)) {
          this.zonesRoot.remove(m);
          this.zoneMeshes.delete(uid);
        }
      }

      // 更新粒子与临时特效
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

      for (let i = this.tempFx.length - 1; i >= 0; i--) {
        const fx = this.tempFx[i];
        fx.life -= dt;
        if (fx.life <= 0) {
          this.fxRoot.remove(fx.mesh);
          this.tempFx.splice(i, 1);
          continue;
        }
        const prog = 1 - fx.life / fx.maxLife;
        if (fx.kind === 'ring') {
          fx.mesh.scale.setScalar(1 + prog * fx.targetScale);
          fx.mesh.material.opacity = (1 - prog) * 0.9;
        } else {
          fx.mesh.material.opacity = (1 - prog) * 0.9;
        }
      }

      // 震屏
      if (this.shakeTrauma > 0) {
        this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.5);
        const amt = this.shakeTrauma * this.shakeTrauma * 0.5;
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
