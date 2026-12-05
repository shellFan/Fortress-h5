(function (root) {
  root.IronBastion = root.IronBastion || {};

  class UIController {
    constructor(sim, meta, scene3d) {
      this.sim = sim;
      this.meta = meta;
      this.scene3d = scene3d;
      this.pendingSummary = null;
      this._toastTimer = null;
      this._bossBannerTimer = null;
      this._dmgCount = 0;

      this._hydrateSvgIcons();
      this._bindElements();
      this._bindEvents();
      this._bindAimControls();
      this._setupMockAdOverlay();
      this.applyTheme(this.getCurrentTheme());
      this.renderHome();
    }

    _hydrateSvgIcons() {
      const Icons = root.IronBastion.Icons;
      document.querySelectorAll('[data-icon]').forEach((el) => {
        const key = el.getAttribute('data-icon');
        if (Icons[key]) el.innerHTML = Icons[key];
      });
    }

    getCurrentTheme() {
      const themes = root.IronBastion.Themes;
      return themes[this.meta.data.themeId] || themes.military;
    }

    _bindElements() {
      const $ = (id) => document.getElementById(id);
      this.el = {
        canvas: $('game-canvas'),
        damageLayer: $('damage-layer'),
        toast: $('toast'),
        homeLayer: $('home-layer'),
        homeTitle: $('home-title'),
        homeSub: $('home-sub'),
        metaGold: $('meta-gold'),
        metaGems: $('meta-gems'),
        metaAdFree: $('meta-adfree'),
        homeStageName: $('home-stage-name'),
        homeStageTip: $('home-stage-tip'),
        btnStagePrev: $('btn-stage-prev'),
        btnStageNext: $('btn-stage-next'),
        btnOpenStages: $('btn-open-stages'),
        stageOverlay: $('stage-overlay'),
        stageProgressPill: $('stage-progress-pill'),
        stageZoneTabs: $('stage-zone-tabs'),
        stageCardGrid: $('stage-card-grid'),
        btnCloseStages: $('btn-close-stages'),
        btnStageGo: $('btn-stage-go'),
        btnPlay: $('btn-play'),
        btnOpenTech: $('btn-open-tech'),
        btnOpenBalls: $('btn-open-balls'),
        btnOpenIap: $('btn-open-iap'),
        btnSwitchTheme: $('btn-switch-theme'),
        themeBtnLabel: $('theme-btn-label'),
        btnMute: $('btn-mute'),
        tabUpgrades: $('tab-upgrades'),
        tabBalls: $('tab-balls'),
        tabSkills: $('tab-skills'),
        ballList: $('ball-list'),
        skillWorkshopList: $('skill-workshop-list'),
        battleHud: $('battle-hud'),
        hudWave: $('hud-wave'),
        hudKills: $('hud-kills'),
        btnAutoCast: $('btn-auto-cast'),
        btnSpeed: $('btn-speed'),
        btnRetreat: $('btn-retreat'),
        xpFill: $('xp-fill'),
        xpLabel: $('xp-label'),
        bossHpHud: $('boss-hp-hud'),
        bossHpName: $('boss-hp-name'),
        bossStatusTag: $('boss-status-tag'),
        bossHpFill: $('boss-hp-fill'),
        bossHpVal: $('boss-hp-val'),
        comboBadge: $('combo-badge'),
        bossBanner: $('boss-banner'),
        wallHpFill: $('wall-hp-fill'),
        wallHpText: $('wall-hp-text'),
        skillSlots: $('skill-slots'),
        btnUlt: $('btn-ult'),
        ultText: $('ult-text'),
        levelupOverlay: $('levelup-overlay'),
        levelupLvBadge: $('levelup-lv-badge'),
        levelupTitle: $('levelup-title'),
        levelupCards: $('levelup-cards'),
        btnAdRefresh: $('btn-ad-refresh'),
        btnAdTakeAll: $('btn-ad-take-all'),
        techOverlay: $('tech-overlay'),
        techGoldLabel: $('tech-gold-label'),
        techList: $('tech-list'),
        btnCloseTech: $('btn-close-tech'),
        iapOverlay: $('iap-overlay'),
        iapList: $('iap-list'),
        btnCloseIap: $('btn-close-iap'),
        resultOverlay: $('result-overlay'),
        resultTitle: $('result-title'),
        resultStats: $('result-stats'),
        resultReward: $('result-reward'),
        btnDefeatBoost: $('btn-defeat-boost'),
        defeatBoostText: $('defeat-boost-text'),
        btnReviveNuke: $('btn-revive-nuke'),
        btnDoubleReward: $('btn-double-reward'),
        btnResultHome: $('btn-result-home'),
        mockAdOverlay: $('mock-ad-overlay'),
        mockAdDesc: $('mock-ad-desc'),
        mockAdTimer: $('mock-ad-timer'),
        btnMockAdCancel: $('btn-mock-ad-cancel')
      };
    }

    _bindAimControls() {
      const canvas = this.el.canvas;
      let dragging = false;
      const updateAim = (clientX, clientY) => {
        if (this.sim.phase !== 'BATTLE') return;
        const pt = this.scene3d.screenToGround(clientX, clientY);
        if (pt) this.sim.manualAim = pt;
      };

      canvas.addEventListener('pointerdown', (e) => {
        if (this.sim.phase !== 'BATTLE') return;
        dragging = true;
        updateAim(e.clientX, e.clientY);
      });
      window.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        updateAim(e.clientX, e.clientY);
      });
      window.addEventListener('pointerup', () => {
        dragging = false;
        this.sim.manualAim = null;
      });
    }

    _setupMockAdOverlay() {
      const Config = root.IronBastion.Config;
      root.IronBastion.showMockAdOverlay = (slotId, onReward, onCancel) => {
        const slot = Config.MONETIZATION.adSlots[slotId];
        this.el.mockAdDesc.textContent = slot
          ? `${slot.label}：${slot.rewardDesc}`
          : '观看完整视频后发放奖励';
        this.el.mockAdOverlay.classList.add('show');
        let left = 2;
        this.el.mockAdTimer.textContent = `${left}s`;

        const cleanup = () => {
          clearInterval(timer);
          this.el.mockAdOverlay.classList.remove('show');
        };
        this.el.btnMockAdCancel.onclick = () => {
          cleanup();
          if (onCancel) onCancel();
        };
        const timer = setInterval(() => {
          left -= 1;
          if (left <= 0) {
            cleanup();
            this.meta.data.stats.adsWatched += 1;
            this.meta.save();
            if (onReward) onReward({ mock: true, slotId });
          } else {
            this.el.mockAdTimer.textContent = `${left}s`;
          }
        }, 650);
      };
    }

    toast(msg) {
      this.el.toast.textContent = msg;
      this.el.toast.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => this.el.toast.classList.remove('show'), 1800);
    }

    applyTheme(theme) {
      document.documentElement.style.setProperty('--accent', theme.palette.uiAccent);
      document.documentElement.style.setProperty('--accent-2', theme.palette.uiAccent2);
      this.el.homeTitle.textContent = theme.name;
      this.el.homeSub.textContent = theme.subtitle;
      this.el.themeBtnLabel.textContent = theme.id === 'military' ? '夜场换肤' : '昼场换肤';
      this.scene3d.applyTheme(theme);
    }

    _bindEvents() {
      const Bridge = root.IronBastion.Bridge;
      const SFX = root.IronBastion.SFX;

      this.el.btnMute.onclick = () => {
        if (!SFX) return;
        SFX.muted = !SFX.muted;
        this.el.btnMute.style.opacity = SFX.muted ? '0.45' : '1';
        this.toast(SFX.muted ? '已静音' : '音效已开启');
      };

      this.el.btnStagePrev.onclick = () => {
        if (this.meta.data.selectedStage > 1) {
          this.meta.data.selectedStage -= 1;
        } else {
          this.meta.data.selectedStage = this.meta.data.highestStage;
        }
        this.meta.save();
        this.renderHome();
      };

      this.el.btnStageNext.onclick = () => {
        if (this.meta.data.selectedStage < this.meta.data.highestStage) {
          this.meta.data.selectedStage += 1;
          this.meta.save();
          this.renderHome();
        } else if (this.meta.data.highestStage === root.IronBastion.Config.STAGES.length) {
          this.meta.data.selectedStage = 1;
          this.meta.save();
          this.renderHome();
        } else {
          this.toast('通关当前关卡后解锁下一关');
        }
      };

      if (this.el.btnOpenStages) {
        this.el.btnOpenStages.onclick = () => {
          const zIdx = Math.floor((this.meta.data.selectedStage - 1) / 10);
          this.openStagePicker(zIdx);
        };
      }
      if (this.el.btnCloseStages) {
        this.el.btnCloseStages.onclick = () => {
          this.el.stageOverlay.classList.remove('show');
          this.renderHome();
        };
      }
      if (this.el.btnStageGo) {
        this.el.btnStageGo.onclick = () => {
          this.el.stageOverlay.classList.remove('show');
          this.el.btnPlay.onclick();
        };
      }

      this.el.btnPlay.onclick = () => {
        Bridge.vibrate('medium');
        this.pendingSummary = null;
        this.el.damageLayer.innerHTML = '';
        this.sim.resetRun(this.meta.data.selectedStage, this.meta.getBonuses());
        this.el.homeLayer.classList.add('hidden');
        this.el.battleHud.classList.add('show');
        this.el.resultOverlay.classList.remove('show');
        this.el.levelupOverlay.classList.remove('show');
        this.renderBattleHUD();
      };

      this.el.btnRetreat.onclick = () => {
        this.sim.phase = 'HOME';
        this.sim.manualAim = null;
        this.el.battleHud.classList.remove('show');
        this.el.levelupOverlay.classList.remove('show');
        this.el.resultOverlay.classList.remove('show');
        this.el.homeLayer.classList.remove('hidden');
        this.renderHome();
      };

      if (this.el.btnAutoCast) {
        this.el.btnAutoCast.onclick = () => {
          this.sim.autoCastActive = !this.sim.autoCastActive;
          this.el.btnAutoCast.textContent = this.sim.autoCastActive ? '托管中' : '手操';
          this.el.btnAutoCast.style.borderColor = this.sim.autoCastActive ? '#22c55e' : 'rgba(255,255,255,0.22)';
          this.el.btnAutoCast.style.color = this.sim.autoCastActive ? '#4ade80' : '#fff';
          this.toast(this.sim.autoCastActive ? '已开启全自动托管（主动技能与大招自动放）' : '已切回手动点击释放主动技能');
        };
      }

      this.el.btnSpeed.onclick = () => {
        this.sim.speedMult = this.sim.speedMult === 1 ? 2 : 1;
        this.el.btnSpeed.textContent = `${this.sim.speedMult}X`;
        this.el.btnSpeed.style.borderColor = this.sim.speedMult === 2 ? '#f59e0b' : 'rgba(255,255,255,0.22)';
      };

      this.el.btnUlt.onclick = () => {
        if (this.sim.triggerAirstrikeUlt()) {
          Bridge.vibrate('heavy');
          this.toast('全屏战略空袭轰炸已覆盖战场！');
          this.renderBattleHUD();
        } else {
          this.toast('击杀尸潮积攒空袭能量至 100% 即可释放');
        }
      };

      this.el.btnAdRefresh.onclick = () => {
        Bridge.showRewardedAd('refresh_skill', this.meta.data.adFree, () => {
          this.sim.refreshLevelUpChoices();
          this.renderLevelUpModal();
          this.toast('技能已刷新');
        });
      };

      this.el.btnAdTakeAll.onclick = () => {
        Bridge.showRewardedAd('take_all_skill', this.meta.data.adFree, () => {
          this.sim.chooseLevelUp(0, true);
          this.el.levelupOverlay.classList.remove('show');
          this.toast('全部 3 项火力强化已装备！');
          this.renderBattleHUD();
        });
      };

      this.el.btnOpenTech.onclick = () => {
        this.openArmoryTab('upgrades');
      };
      if (this.el.btnOpenBalls) {
        this.el.btnOpenBalls.onclick = () => {
          this.openArmoryTab('balls');
        };
      }
      if (this.el.tabUpgrades) {
        this.el.tabUpgrades.onclick = () => this.openArmoryTab('upgrades');
      }
      if (this.el.tabBalls) {
        this.el.tabBalls.onclick = () => this.openArmoryTab('balls');
      }
      if (this.el.tabSkills) {
        this.el.tabSkills.onclick = () => this.openArmoryTab('skills');
      }
      this.el.btnCloseTech.onclick = () => {
        this.el.techOverlay.classList.remove('show');
        this.renderHome();
      };

      this.el.btnOpenIap.onclick = () => {
        this.renderIapModal();
        this.el.iapOverlay.classList.add('show');
      };
      this.el.btnCloseIap.onclick = () => {
        this.el.iapOverlay.classList.remove('show');
        this.renderHome();
      };

      this.el.btnSwitchTheme.onclick = () => {
        this.meta.data.themeId = this.meta.data.themeId === 'military' ? 'cyber-mecha' : 'military';
        this.meta.save();
        const theme = this.getCurrentTheme();
        this.applyTheme(theme);
        this.toast(`已切换至：${theme.shortName}`);
      };

      // 战败一键无痛广告反杀：看1次广告直接永久领紫金超新星球或聚光镭射炮，并立刻重开本关反杀！
      this._commitPendingSummary = () => {
        if (this.pendingSummary) {
          this.meta.recordRunResult(
            this.pendingSummary.stage,
            this.pendingSummary.victory,
            this.pendingSummary.rewardGold,
            this.pendingSummary.rewardGems,
            this.pendingSummary.kills
          );
          this.pendingSummary = null;
        }
      };

      if (this.el.btnDefeatBoost) {
        this.el.btnDefeatBoost.onclick = () => {
          const mode = this._defeatBoostMode;
          if (mode === 'ball') {
            Bridge.showRewardedAd('unlock_supernova_ball', this.meta.data.adFree, () => {
              this.meta.unlockBall('supernova', true);
              this._commitPendingSummary();
              this.toast('已永久装备【紫金超新星霸主球】！火力暴涨立即反杀！');
              this.el.btnPlay.onclick();
            });
          } else if (mode === 'laser') {
            Bridge.showRewardedAd('unlock_laser_skill', this.meta.data.adFree, () => {
              this.meta.unlockOrUpgradeSkill('laser', true);
              this._commitPendingSummary();
              this.toast('已永久解锁【聚光镭射炮】！立即重开反杀！');
              this.el.btnPlay.onclick();
            });
          } else if (mode === 'upgrade') {
            this._commitPendingSummary();
            this.sim.phase = 'HOME';
            this.el.resultOverlay.classList.remove('show');
            this.el.battleHud.classList.remove('show');
            this.el.homeLayer.classList.remove('hidden');
            this.renderHome();
            this.openArmoryTab('upgrades');
          }
        };
      }

      this.el.btnReviveNuke.onclick = () => {
        Bridge.showRewardedAd('revive_nuke', this.meta.data.adFree, () => {
          if (this.sim.triggerReviveNuke()) {
            this.pendingSummary = null;
            this.el.resultOverlay.classList.remove('show');
            this.toast('核弹清屏复活成功！继续守卫防线！');
            this.renderBattleHUD();
          }
        });
      };

      this.el.btnDoubleReward.onclick = () => {
        if (!this.pendingSummary || this.sim.doubleRewardClaimed) return;
        Bridge.showRewardedAd('double_reward', this.meta.data.adFree, () => {
          this.sim.doubleRewardClaimed = true;
          this.pendingSummary.rewardGold *= 2;
          this.pendingSummary.rewardGems *= 2;
          this.el.resultReward.textContent = `+${this.pendingSummary.rewardGold} 金币 / +${this.pendingSummary.rewardGems} 钻石 (已翻倍)`;
          this.el.btnDoubleReward.style.display = 'none';
          this.toast('奖励已翻倍！');
        });
      };

      this.el.btnResultHome.onclick = () => {
        if (this.pendingSummary) {
          this.meta.recordRunResult(
            this.pendingSummary.stage,
            this.pendingSummary.victory,
            this.pendingSummary.rewardGold,
            this.pendingSummary.rewardGems,
            this.pendingSummary.kills
          );
          this.pendingSummary = null;
        }
        this.sim.phase = 'HOME';
        this.el.resultOverlay.classList.remove('show');
        this.el.battleHud.classList.remove('show');
        this.el.homeLayer.classList.remove('hidden');
        this.renderHome();
      };
    }

    _spawnDamageNumber(payload) {
      if (this._dmgCount > 26) return; // 性能上限保护
      const pos = this.scene3d.projectToScreen(payload.x, 1.8, payload.z);
      const node = document.createElement('div');
      node.className = 'dmg-pop' + (payload.isCrit ? ' crit' : '') + (payload.kind ? ' ' + payload.kind : '');
      node.textContent = payload.text ? payload.text : (payload.isCrit ? `${payload.amount}!` : `${payload.amount}`);
      node.style.left = `${pos.x + (Math.random() - 0.5) * 18}px`;
      node.style.top = `${pos.y}px`;
      this.el.damageLayer.appendChild(node);
      this._dmgCount++;
      setTimeout(() => {
        node.remove();
        this._dmgCount = Math.max(0, this._dmgCount - 1);
      }, 650);
    }

    handleSimEvents(events) {
      for (const ev of events) {
        if (ev.type === 'damage_number') {
          this._spawnDamageNumber(ev.payload);
        } else if (ev.type === 'boss_intro_start') {
          this.el.bossBanner.textContent =
            ev.payload.bannerText || '警告：巨无霸黑金鸡王登场！';
          this.el.bossBanner.classList.add('show');
          clearTimeout(this._bossBannerTimer);
          this._bossBannerTimer = setTimeout(() => this.el.bossBanner.classList.remove('show'), 2700);
        } else if (ev.type === 'level_up') {
          this.renderLevelUpModal();
          this.el.levelupOverlay.classList.add('show');
        } else if (ev.type === 'victory' || ev.type === 'defeat') {
          this.pendingSummary = ev.payload;
          this.renderResultModal(ev.payload);
          this.el.resultOverlay.classList.add('show');
        }
      }
    }

    renderHome() {
      const Config = root.IronBastion.Config;
      const stageDef = Config.STAGES[this.meta.data.selectedStage - 1] || Config.STAGES[0];
      this.el.metaGold.textContent = this.meta.data.gold;
      this.el.metaGems.textContent = this.meta.data.gems;
      this.el.metaAdFree.style.display = this.meta.data.adFree ? 'inline-block' : 'none';
      this.el.homeStageName.textContent = `第 ${stageDef.stage} 关 · ${stageDef.name}`;
      this.el.homeStageTip.textContent = `点击选关 · 已解锁 ${this.meta.data.highestStage}/${Config.STAGES.length} 关 ▾`;
      // 大厅实景同步城墙与左右炮塔预览外观
      if (this.sim.phase === 'HOME') {
        const b = this.meta.getBonuses();
        this.sim.wall = { tier: b.wallTier, reflectDmg: b.wallTier > 0 ? 70 : 0, shield: b.wallTier >= 3 ? 100 : 0 };
        this.sim.sideTurrets = [
          { side: -1, x: -4.1, z: 1.75, unlocked: b.turretTier >= 1, tier: b.turretTier, lv: b.turretLv, cd: 0, angle: Math.PI },
          { side: 1, x: 4.1, z: 1.75, unlocked: b.turretTier >= 2, tier: b.turretTier, lv: b.turretLv, cd: 0, angle: Math.PI }
        ];
      }
    }

    renderBattleHUD() {
      const Icons = root.IronBastion.Icons;
      const stage = this.sim.stageConfig;
      this.el.hudWave.textContent = `第 ${stage.stage} 关 · 波次 ${this.sim.waveIndex + 1}/${stage.waves.length}`;
      this.el.hudKills.textContent = `击退 ${this.sim.kills}`;

      const xpPct = Math.min(100, (this.sim.xp / Math.max(1, this.sim.xpToNext)) * 100);
      this.el.xpFill.style.width = `${xpPct}%`;
      this.el.xpLabel.textContent = `LV.${this.sim.level} 火力进化`;

      // 顶部 Boss 专属大血条 & 金身无敌状态徽章
      const activeBoss = this.sim.enemies.find((e) => e.isBoss && e.hp > 0);
      if (activeBoss && this.el.bossHpHud) {
        this.el.bossHpHud.classList.add('show');
        this.el.bossHpName.textContent = `${activeBoss.isMegaBoss ? '大BOSS' : '小BOSS'} · ${activeBoss.name}`;
        const bPct = Math.max(0, Math.min(100, (activeBoss.hp / Math.max(1, activeBoss.maxHp)) * 100));
        this.el.bossHpFill.style.width = `${bPct}%`;
        this.el.bossHpVal.textContent = `${Math.ceil(activeBoss.hp)} / ${activeBoss.maxHp}`;
        if (activeBoss.invulnTimer > 0) {
          this.el.bossStatusTag.textContent = `金身无敌 ${activeBoss.invulnTimer.toFixed(1)}s`;
          this.el.bossStatusTag.classList.add('show');
        } else if (activeBoss.rageTimer > 0) {
          this.el.bossStatusTag.textContent = '狂暴加速中';
          this.el.bossStatusTag.classList.add('show');
        } else {
          this.el.bossStatusTag.classList.remove('show');
        }
      } else if (this.el.bossHpHud) {
        this.el.bossHpHud.classList.remove('show');
      }

      if (this.sim.combo >= 5) {
        this.el.comboBadge.textContent = `${this.sim.combo} 连杀`;
        this.el.comboBadge.classList.add('show');
      } else {
        this.el.comboBadge.classList.remove('show');
      }

      const hpPct = Math.max(0, Math.min(100, (this.sim.hp / Math.max(1, this.sim.maxHp)) * 100));
      this.el.wallHpFill.style.width = `${hpPct}%`;
      this.el.wallHpFill.style.background =
        hpPct > 45 ? 'linear-gradient(90deg, #16a34a, #4ade80)' : 'linear-gradient(90deg, #dc2626, #f97316)';
      const shieldText = this.sim.wall && this.sim.wall.shield > 0 ? ` (+护盾 ${Math.ceil(this.sim.wall.shield)})` : '';
      this.el.wallHpText.textContent = `舞台耐久 ${Math.ceil(this.sim.hp)} / ${this.sim.maxHp}${shieldText}`;

      // 技能槽（主枪 + 最多 4 个已解锁协同技能，支持手动点击主动技能释放 + 实时冷却倒计时！）
      const activeKeys = ['gun', 'laser', 'car', 'thermo', 'frost', 'lightning'].filter(
        (k) => this.sim.skillLevels[k] > 0
      );
      this.el.skillSlots.innerHTML = '';
      for (let i = 0; i < 5; i++) {
        const key = activeKeys[i];
        const slot = document.createElement('div');
        if (key) {
          const isManual = key === 'laser' || key === 'car';
          const cd = key === 'gun' ? 0 : Math.max(0, this.sim.skillCooldowns[key] || 0);
          const readyManual = isManual && cd <= 0.05;
          slot.className = 'skill-slot active' + (readyManual ? ' manual-ready' : '');
          const tagText = key === 'gun' ? '主炮' : readyManual ? '点击' : isManual ? '主动' : '自动';
          slot.innerHTML = `
            <span class="svg-ico" style="width:24px;height:24px;">${Icons[key] || ''}</span>
            <span class="skill-slot-tag">${tagText}</span>
            <span class="skill-slot-lv">Lv.${this.sim.skillLevels[key]}</span>
            ${cd > 0.1 ? `<div class="skill-cd-mask">${cd.toFixed(1)}s</div>` : ''}
          `;
          if (key !== 'gun') {
            slot.onclick = () => {
              const res = this.sim.castActiveSkill(key);
              if (res.ok) {
                root.IronBastion.Bridge.vibrate('medium');
                this.renderBattleHUD();
              } else if (res.reason === 'cooldown') {
                this.toast('技能冷却中...');
              }
            };
          }
        } else {
          slot.className = 'skill-slot';
          slot.innerHTML = '<span style="font-size:10px;color:#64748b;">空槽</span>';
        }
        this.el.skillSlots.appendChild(slot);
      }

      // 空袭大招按钮
      const charge = Math.floor(this.sim.ultCharge);
      this.el.ultText.textContent = charge >= 100 ? '天降金球' : `金球 ${charge}%`;
      this.el.btnUlt.classList.toggle('ready', charge >= 100);
    }

    renderLevelUpModal() {
      const Icons = root.IronBastion.Icons;
      if (this.el.levelupLvBadge) {
        this.el.levelupLvBadge.textContent = `LV.${this.sim.level} 火力进化`;
      }
      this.el.levelupTitle.textContent = '选择一张强化卡牌';
      this.el.levelupCards.innerHTML = '';

      // 自动把最高品质卡牌放到中间 C 位展示
      const rank = { gold: 3, purple: 2, blue: 1 };
      const indexed = this.sim.levelUpChoices.map((card, origIdx) => ({ card, origIdx }));
      if (indexed.length === 3) {
        indexed.sort((a, b) => (rank[b.card.rarity] || 0) - (rank[a.card.rarity] || 0));
        // [最高, 次高, 最低] -> 重排为 [次高, 最高(C位), 最低]
        const arranged = [indexed[1], indexed[0], indexed[2]];
        indexed.splice(0, 3, ...arranged);
      }

      indexed.forEach(({ card, origIdx }, pos) => {
        const div = document.createElement('div');
        div.className = `tarot-card rarity-${card.rarity} pos-${pos}`;
        const tag = card.isUnlock
          ? '新技能'
          : card.rarity === 'gold'
          ? '传说 · 推荐'
          : card.skillId === 'gun'
          ? '枪线进化'
          : '技能强化';
        div.innerHTML = `
          <span class="tarot-tag">${tag}</span>
          <div class="tarot-art"><span class="svg-ico">${Icons[card.skillId] || Icons.gun}</span></div>
          <div class="tarot-name">${card.name}</div>
          <div class="tarot-stat">${card.stat || '火力强化'}</div>
          <div class="tarot-desc">${card.desc}</div>
          <div class="tarot-pick">点击选择</div>
        `;
        div.onclick = () => {
          this.sim.chooseLevelUp(origIdx, false);
          this.el.levelupOverlay.classList.remove('show');
          this.toast(`已装备：${card.name}`);
          this.renderBattleHUD();
        };
        this.el.levelupCards.appendChild(div);
      });
    }

    openStagePicker(zoneIdx) {
      this._stageZone = Math.max(0, Math.min(4, zoneIdx || 0));
      this.renderStagePicker();
      this.el.stageOverlay.classList.add('show');
    }

    renderStagePicker() {
      const Config = root.IronBastion.Config;
      const zoneLabels = ['1-10街头', '11-20电音', '21-30明星', '31-40巡演', '41-50宇宙'];
      const zoneTints = [
        'linear-gradient(135deg, rgba(249,115,22,0.28), rgba(15,23,42,0.62))',
        'linear-gradient(135deg, rgba(168,85,247,0.45), rgba(15,23,42,0.72))',
        'linear-gradient(135deg, rgba(234,179,8,0.38), rgba(15,23,42,0.68))',
        'linear-gradient(135deg, rgba(56,189,248,0.4), rgba(15,23,42,0.7))',
        'linear-gradient(135deg, rgba(99,102,241,0.5), rgba(9,9,26,0.78))'
      ];
      const spriteMap = {
        mini_baller: './assets/enemy_runner.png',
        mini_singer: './assets/enemy_hazmat.png',
        mini_dancer: './assets/enemy_runner.png',
        mini_suspender: './assets/enemy_brute.png',
        boss: './assets/enemy_boss.png'
      };

      if (this.el.stageProgressPill) {
        this.el.stageProgressPill.textContent = `已解锁 ${this.meta.data.highestStage}/${Config.STAGES.length}`;
      }
      if (this.el.btnStageGo) {
        this.el.btnStageGo.textContent = `立即出击 第 ${this.meta.data.selectedStage} 关`;
      }

      // 渲染 5 个赛区 Tab
      this.el.stageZoneTabs.innerHTML = '';
      zoneLabels.forEach((lbl, idx) => {
        const b = document.createElement('button');
        b.className = 'zone-tab' + (idx === this._stageZone ? ' active' : '');
        b.textContent = lbl;
        b.onclick = () => {
          this._stageZone = idx;
          this.renderStagePicker();
        };
        this.el.stageZoneTabs.appendChild(b);
      });

      // 渲染当前赛区的 10 张图文关卡卡片
      const grid = this.el.stageCardGrid;
      grid.innerHTML = '';
      const start = this._stageZone * 10;
      const slice = Config.STAGES.slice(start, start + 10);

      for (const st of slice) {
        const locked = st.stage > this.meta.data.highestStage;
        const selected = st.stage === this.meta.data.selectedStage;
        const lastWave = st.waves[st.waves.length - 1] || {};
        const bossImg = spriteMap[lastWave.bossType] || './assets/enemy_boss.png';
        const shortVenue = st.name.split(' · ')[1] || st.name;

        const card = document.createElement('div');
        card.className =
          'stage-card' +
          (st.isMegaStage ? ' mega' : '') +
          (selected ? ' selected' : '') +
          (locked ? ' locked' : '');

        card.innerHTML = `
          <div class="stage-cover">
            <div class="stage-cover-tint" style="background:${zoneTints[this._stageZone]};"></div>
            <img class="stage-cover-boss" src="${bossImg}" alt="boss" />
            <span class="stage-num-badge">第 ${st.stage} 关</span>
            ${st.isMegaStage ? '<span class="stage-boss-badge">大BOSS</span>' : ''}
          </div>
          <div class="stage-meta">
            <div class="stage-meta-title">${shortVenue.replace('（大BOSS）', '')}</div>
            <div class="stage-meta-reward">
              <span>+${st.clearRewardGold}金 · +${st.clearRewardGems}钻</span>
              <span style="color:${locked ? '#94a3b8' : selected ? '#4ade80' : '#38bdf8'};">${locked ? '未解锁' : selected ? '已选中' : '选择'}</span>
            </div>
          </div>
        `;

        card.onclick = () => {
          if (locked) {
            this.toast('通关前置关卡后解锁');
            return;
          }
          this.meta.data.selectedStage = st.stage;
          this.meta.save();
          this.renderStagePicker();
          this.renderHome();
        };
        grid.appendChild(card);
      }
    }

    openArmoryTab(tab) {
      this._armoryTab = tab || 'upgrades';
      const isUp = this._armoryTab === 'upgrades';
      const isBall = this._armoryTab === 'balls';
      const isSkill = this._armoryTab === 'skills';
      if (this.el.tabUpgrades) this.el.tabUpgrades.classList.toggle('active', isUp);
      if (this.el.tabBalls) this.el.tabBalls.classList.toggle('active', isBall);
      if (this.el.tabSkills) this.el.tabSkills.classList.toggle('active', isSkill);
      this.el.techList.style.display = isUp ? 'grid' : 'none';
      if (this.el.ballList) this.el.ballList.style.display = isBall ? 'flex' : 'none';
      if (this.el.skillWorkshopList) this.el.skillWorkshopList.style.display = isSkill ? 'flex' : 'none';
      if (isUp) this.renderTechModal();
      else if (isBall) this.renderBallWorkshop();
      else this.renderSkillWorkshop();
      this.el.techOverlay.classList.add('show');
    }

    renderSkillWorkshop() {
      const Config = root.IronBastion.Config;
      const Bridge = root.IronBastion.Bridge;
      const Icons = root.IronBastion.Icons;
      this.el.techGoldLabel.textContent = `${this.meta.data.gold}`;
      const list = this.el.skillWorkshopList;
      if (!list) return;
      list.innerHTML = '';

      const bonuses = this.meta.getBonuses();
      const curBallDmg = Math.round(30 * bonuses.atkMult);

      const sections = [
        { title: '主动技能（战斗底部点击释放，可切托管）', items: Config.SKILL_WORKSHOP.filter((s) => s.kind === 'active') },
        { title: '被动技能（自动周期触发 / 永久光环）', items: Config.SKILL_WORKSHOP.filter((s) => s.kind !== 'active') }
      ];

      for (const sec of sections) {
        const header = document.createElement('div');
        header.className = 'workshop-section-title';
        header.textContent = sec.title;
        list.appendChild(header);

        for (const sk of sec.items) {
          const lv = (this.meta.data.skillWorkshop && this.meta.data.skillWorkshop[sk.id]) || 0;
          const unlocked = lv > 0;
          const cost = this.meta.getSkillWorkshopCost(sk.id);
          let statText = '';
          if (sk.isAura) {
            if (sk.id === 'passive_frenzy') {
              const pct = Math.round((10 + Math.max(0, lv - 1) * 2.5) * 10) / 10;
              statText = unlocked ? `当前生效：全军射速 +${pct}%` : '解锁即享：全军射速 +10%起';
            } else {
              const pct = 20 + Math.max(0, lv - 1) * 6;
              statText = unlocked ? `当前生效：结算金币 +${pct}%` : '解锁即享：结算金币 +20%起';
            }
          } else {
            const coeff = sk.ballCoeffBase + Math.max(0, lv - 1) * sk.ballCoeffPerLv;
            const actualDmg = Math.round(curBallDmg * coeff);
            statText = `球伤(${curBallDmg}) × ${coeff.toFixed(2)} = ${actualDmg} 伤害`;
          }

          const card = document.createElement('div');
          card.className = `ball-card rarity-${sk.rarity}${unlocked ? ' equipped' : ''}`;

          let btnHtml = '';
          if (lv >= sk.maxLevel) {
            btnHtml = `<button class="g-btn secondary" style="height:36px;padding:0 12px;opacity:0.75;">已满级</button>`;
          } else if (!unlocked && sk.unlockType === 'ad') {
            btnHtml = `<button class="g-btn ad" style="height:36px;padding:0 10px;"><span class="svg-ico" style="width:15px;height:15px;">${Icons.ad}</span><span>看广告解锁</span></button>`;
          } else if (!unlocked) {
            btnHtml = `<button class="g-btn primary" style="height:36px;padding:0 12px;">${cost} 金解锁</button>`;
          } else {
            btnHtml = `<button class="g-btn primary" style="height:36px;padding:0 12px;">${cost} 金升级</button>`;
          }

          const iconKey = sk.id === 'passive_frenzy' ? 'crit' : sk.id === 'passive_greed' ? 'gold' : sk.id;
          card.innerHTML = `
            <div class="up-icon-box" style="width:50px;height:50px;border-radius:12px;"><span class="svg-ico" style="width:30px;height:30px;">${Icons[iconKey] || Icons.tech}</span></div>
            <div class="ball-info">
              <div class="ball-title-row">
                <span class="ball-name">${sk.name}</span>
                <span class="ball-badge">${unlocked ? 'Lv.' + lv + '/' + sk.maxLevel : sk.badge}</span>
              </div>
              <div class="ball-stat">${statText}</div>
              <div class="ball-desc">${sk.desc}</div>
            </div>
            ${btnHtml}
          `;

          card.querySelector('button').onclick = () => {
            if (lv >= sk.maxLevel) return;
            if (!unlocked && sk.unlockType === 'ad') {
              Bridge.showRewardedAd('unlock_laser_skill', this.meta.data.adFree, () => {
                this.meta.unlockOrUpgradeSkill(sk.id, true);
                this.toast(`已永久解锁主动技能：【${sk.name}】！战斗底部可点！`);
                this.renderSkillWorkshop();
              });
              return;
            }
            const res = this.meta.unlockOrUpgradeSkill(sk.id, false);
            if (res.ok) {
              this.toast(res.unlocked ? `已解锁技能：【${sk.name}】！` : `升级成功：${sk.name} Lv.${res.level}`);
              this.renderSkillWorkshop();
              this.renderHome();
            } else {
              this.toast(`金币不足，需要 ${cost} 金币`);
            }
          };
          list.appendChild(card);
        }
      }
    }

    renderTechModal() {
      const Config = root.IronBastion.Config;
      const Icons = root.IronBastion.Icons;
      this.el.techGoldLabel.textContent = `${this.meta.data.gold}`;
      this.el.techList.innerHTML = '';

      for (const up of Config.META_UPGRADES) {
        const lv = this.meta.data.upgrades[up.id] || 0;
        const cost = this.meta.getUpgradeCost(up.id);
        const pct = Math.min(100, (lv / up.maxLevel) * 100);
        const card = document.createElement('div');
        card.className = 'up-card';
        card.innerHTML = `
          <div class="up-card-head">
            <div class="up-icon-box"><span class="svg-ico">${Icons[up.icon] || Icons.tech}</span></div>
            <div style="min-width:0;flex:1;">
              <div class="up-name">${up.name}</div>
              <div class="up-lv">Lv.${lv} / ${up.maxLevel}</div>
            </div>
          </div>
          <div class="up-prog"><div class="up-prog-fill" style="width:${pct}%"></div></div>
          <div class="up-desc">${up.desc}</div>
          <button class="up-buy-btn">${lv >= up.maxLevel ? '已满级' : cost + ' 金币升级'}</button>
        `;
        card.querySelector('button').onclick = () => {
          const res = this.meta.buyUpgrade(up.id);
          if (res.ok) {
            this.toast(`升级成功：${up.name} Lv.${res.level}`);
            this.renderTechModal();
            this.renderHome();
          } else {
            this.toast(res.reason === 'max_level' ? '已达满级' : '金币不足，通关可获大量金币');
          }
        };
        this.el.techList.appendChild(card);
      }
    }

    renderBallWorkshop() {
      const Config = root.IronBastion.Config;
      const Bridge = root.IronBastion.Bridge;
      const Icons = root.IronBastion.Icons;
      this.el.techGoldLabel.textContent = `${this.meta.data.gold}`;
      const list = this.el.ballList;
      if (!list) return;
      list.innerHTML = '';

      for (const skin of Config.BALL_SKINS) {
        const unlocked = this.meta.data.unlockedBalls.includes(skin.id);
        const equipped = this.meta.data.equippedBall === skin.id;
        const card = document.createElement('div');
        card.className = `ball-card rarity-${skin.rarity}${equipped ? ' equipped' : ''}`;

        let btnHtml = '';
        if (equipped) {
          btnHtml = `<button class="g-btn secondary" style="height:36px;padding:0 12px;opacity:0.75;">已装备</button>`;
        } else if (unlocked) {
          btnHtml = `<button class="g-btn primary" style="height:36px;padding:0 12px;">装备</button>`;
        } else if (skin.unlockType === 'ad') {
          btnHtml = `<button class="g-btn ad" style="height:36px;padding:0 10px;"><span class="svg-ico" style="width:15px;height:15px;">${Icons.ad}</span><span>看广告解锁</span></button>`;
        } else {
          btnHtml = `<button class="g-btn primary" style="height:36px;padding:0 12px;">${skin.cost} 金</button>`;
        }

        const ballIcon = Icons['ball_' + skin.style] || Icons.ball_normal;
        card.innerHTML = `
          <div class="ball-orb-svg style-${skin.style}">${ballIcon}</div>
          <div class="ball-info">
            <div class="ball-title-row">
              <span class="ball-name">${skin.name}</span>
              <span class="ball-badge">${skin.badge}</span>
            </div>
            <div class="ball-stat">${skin.statLine}</div>
            <div class="ball-desc">${skin.desc}</div>
          </div>
          ${btnHtml}
        `;

        card.querySelector('button').onclick = () => {
          if (equipped) return;
          if (unlocked) {
            this.meta.equipBall(skin.id);
            this.toast(`已装备战球：【${skin.name}】`);
            this.renderBallWorkshop();
            return;
          }
          if (skin.unlockType === 'ad') {
            Bridge.showRewardedAd('unlock_supernova_ball', this.meta.data.adFree, () => {
              this.meta.unlockBall(skin.id, true);
              this.toast(`恭喜永久解锁并装备：【${skin.name}】！`);
              this.renderBallWorkshop();
            });
          } else {
            const res = this.meta.unlockBall(skin.id, false);
            if (res.ok) {
              this.toast(`已购买并装备：【${skin.name}】！`);
              this.renderBallWorkshop();
              this.renderHome();
            } else {
              this.toast(`金币不足，需要 ${skin.cost} 金币`);
            }
          }
        };
        list.appendChild(card);
      }
    }

    renderIapModal() {
      const Config = root.IronBastion.Config;
      const Bridge = root.IronBastion.Bridge;
      const Icons = root.IronBastion.Icons;
      this.el.iapList.innerHTML = '';

      for (const pack of Config.MONETIZATION.iapPacks) {
        const owned = pack.id === 'ad_free_card' && this.meta.data.adFree;
        const card = document.createElement('div');
        card.className = 'skill-card gold';
        card.innerHTML = `
          <div class="skill-card-icon"><span class="svg-ico">${Icons.gem}</span></div>
          <div class="skill-card-body">
            <div class="skill-card-top">
              <span class="skill-card-name">${pack.name}</span>
              <span class="rarity-pill">${pack.badge}</span>
            </div>
            <div class="skill-card-desc">${pack.desc}</div>
          </div>
          <button class="g-btn ad" style="height:36px;padding:0 12px;">${owned ? '已拥有' : '¥' + pack.priceCNY}</button>
        `;
        card.querySelector('button').onclick = () => {
          if (owned) return;
          Bridge.purchasePack(pack, () => {
            this.meta.applyIapPack(pack);
            this.toast(`已解锁：${pack.name}`);
            this.renderIapModal();
            this.renderHome();
          });
        };
        this.el.iapList.appendChild(card);
      }
    }

    renderResultModal(summary) {
      this.el.resultTitle.textContent = summary.victory ? '防线守卫成功' : '防线已被兽潮突破';
      this.el.resultStats.textContent = `第 ${summary.stage} 关 · 击退 ${summary.kills} · 达到 LV.${summary.level} · 输出 ${summary.totalDamage}`;
      this.el.resultReward.textContent = `+${summary.rewardGold} 金币 / +${summary.rewardGems} 钻石`;
      this.el.btnReviveNuke.style.display = !summary.victory && !this.sim.reviveUsed ? 'inline-flex' : 'none';
      this.el.btnDoubleReward.style.display = 'inline-flex';

      this._defeatBoostMode = null;
      if (!summary.victory && this.el.btnDefeatBoost) {
        const hasSuperBall = this.meta.data.unlockedBalls.includes('supernova');
        const hasLaser = ((this.meta.data.skillWorkshop && this.meta.data.skillWorkshop.laser) || 0) > 0;
        if (!hasSuperBall) {
          this._defeatBoostMode = 'ball';
          this.el.defeatBoostText.textContent = '看1次广告秒领【紫金超新星球】立即反杀';
          this.el.btnDefeatBoost.style.display = 'inline-flex';
        } else if (!hasLaser) {
          this._defeatBoostMode = 'laser';
          this.el.defeatBoostText.textContent = '看1次广告秒领【聚光镭射炮】立即反杀';
          this.el.btnDefeatBoost.style.display = 'inline-flex';
        } else {
          this._defeatBoostMode = 'upgrade';
          this.el.defeatBoostText.textContent = '火力稍弱 · 一键前往军械库升级武器';
          this.el.btnDefeatBoost.style.display = 'inline-flex';
        }
      } else if (this.el.btnDefeatBoost) {
        this.el.btnDefeatBoost.style.display = 'none';
      }
    }
  }

  root.IronBastion.UIController = UIController;
})(window);
