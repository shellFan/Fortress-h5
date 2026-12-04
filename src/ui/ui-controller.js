(function (root) {
  root.IronBastion = root.IronBastion || {};

  class UIController {
    constructor(sim, meta, scene3d) {
      this.sim = sim;
      this.meta = meta;
      this.scene3d = scene3d;
      this.selectedCellIndex = null;
      this.pendingSummary = null;
      this._toastTimer = null;

      this._bindElements();
      this._bindEvents();
      this._setupMockAdOverlay();
      this.applyTheme(this.getCurrentTheme());
      this.renderAll();
    }

    getCurrentTheme() {
      const themes = root.IronBastion.Themes;
      return themes[this.meta.data.themeId] || themes.military;
    }

    _bindElements() {
      const $ = (id) => document.getElementById(id);
      this.el = {
        hudStage: $('hud-stage'),
        hudWave: $('hud-wave'),
        hudPower: $('hud-power'),
        hpFill: $('hp-fill'),
        hpText: $('hp-text'),
        hudBattleGold: $('hud-battle-gold'),
        bagGrid: $('bag-grid'),
        shopRow: $('shop-row'),
        btnRefresh: $('btn-refresh'),
        btnAdExpand: $('btn-ad-expand'),
        btnStartWave: $('btn-start-wave'),
        btnSellSelected: $('btn-sell-selected'),
        btnHome: $('btn-home'),
        homeOverlay: $('home-overlay'),
        homeTitle: $('home-title'),
        homeSub: $('home-sub'),
        metaGold: $('meta-gold'),
        metaGems: $('meta-gems'),
        metaAdFree: $('meta-adfree'),
        homeStageName: $('home-stage-name'),
        homeStageTip: $('home-stage-tip'),
        btnStagePrev: $('btn-stage-prev'),
        btnStageNext: $('btn-stage-next'),
        btnPlay: $('btn-play'),
        btnOpenTech: $('btn-open-tech'),
        btnOpenIap: $('btn-open-iap'),
        btnSwitchTheme: $('btn-switch-theme'),
        affixOverlay: $('affix-overlay'),
        affixList: $('affix-list'),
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
        btnReviveNuke: $('btn-revive-nuke'),
        btnDoubleReward: $('btn-double-reward'),
        btnResultHome: $('btn-result-home'),
        toast: $('toast'),
        mockAdOverlay: $('mock-ad-overlay'),
        mockAdDesc: $('mock-ad-desc'),
        mockAdTimer: $('mock-ad-timer'),
        btnMockAdCancel: $('btn-mock-ad-cancel')
      };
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
        }, 700);
      };
    }

    toast(msg) {
      this.el.toast.textContent = msg;
      this.el.toast.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        this.el.toast.classList.remove('show');
      }, 1800);
    }

    applyTheme(theme) {
      document.documentElement.style.setProperty('--accent', theme.palette.uiAccent);
      document.documentElement.style.setProperty('--accent-2', theme.palette.uiAccent2);
      document.documentElement.style.setProperty('--bg', theme.palette.uiBg);
      this.el.homeTitle.textContent = theme.name;
      this.el.homeSub.textContent = theme.subtitle;
      this.scene3d.applyTheme(theme);
    }

    _bindEvents() {
      const Config = root.IronBastion.Config;
      const Bridge = root.IronBastion.Bridge;

      this.el.btnStagePrev.onclick = () => {
        if (this.meta.data.selectedStage > 1) {
          this.meta.data.selectedStage -= 1;
          this.meta.save();
          this.renderHome();
        }
      };

      this.el.btnStageNext.onclick = () => {
        if (this.meta.data.selectedStage < this.meta.data.highestStage) {
          this.meta.data.selectedStage += 1;
          this.meta.save();
          this.renderHome();
        } else {
          this.toast('通关当前关卡后解锁下一关');
        }
      };

      this.el.btnPlay.onclick = () => {
        Bridge.vibrate('light');
        this.selectedCellIndex = null;
        this.pendingSummary = null;
        this.sim.resetRun(this.meta.data.selectedStage, this.meta.getBonuses());
        this.el.homeOverlay.classList.remove('show');
        this.el.resultOverlay.classList.remove('show');
        this.renderAll();
      };

      this.el.btnHome.onclick = () => {
        this.sim.phase = 'HOME';
        this.el.homeOverlay.classList.add('show');
        this.el.affixOverlay.classList.remove('show');
        this.el.resultOverlay.classList.remove('show');
        this.renderHome();
      };

      this.el.btnRefresh.onclick = () => {
        if (this.sim.phase !== 'PREPARE') return;
        if (this.sim.rollShop(false)) {
          Bridge.vibrate('light');
          this.renderShop();
          this.renderHUD();
        } else {
          // 军费不足时无缝引导激励视频免费刷新
          Bridge.showRewardedAd('refresh_shop', this.meta.data.adFree, () => {
            this.sim.rollShop(true);
            this.toast('商店已免费刷新！');
            this.renderShop();
          });
        }
      };

      this.el.btnAdExpand.onclick = () => {
        if (this.sim.bag.getLockedCells().length === 0) {
          this.toast('战车格位已全部解锁！');
          return;
        }
        Bridge.showRewardedAd('unlock_cell', this.meta.data.adFree, () => {
          const n = this.sim.bag.unlockNextCells(2);
          this.toast(`成功扩容 ${n} 个战车格位！`);
          this.renderBag();
        });
      };

      this.el.btnSellSelected.onclick = () => {
        if (this.selectedCellIndex === null || this.sim.phase !== 'PREPARE') return;
        const res = this.sim.bag.sellItem(this.selectedCellIndex);
        if (res.ok) {
          this.sim.battleGold += res.refund;
          this.selectedCellIndex = null;
          this.toast(`已回收武器 +${res.refund} 军费`);
          this.renderAll();
        }
      };

      this.el.btnStartWave.onclick = () => {
        if (this.sim.phase !== 'PREPARE') return;
        if (this.sim.bag.getActiveTurrets().length === 0) {
          this.toast('请先在战车上至少放置 1 座武器！');
          return;
        }
        this.selectedCellIndex = null;
        Bridge.vibrate('medium');
        this.sim.startNextWave();
        this.renderAll();
      };

      this.el.btnAdTakeAll.onclick = () => {
        Bridge.showRewardedAd('take_all_affix', this.meta.data.adFree, () => {
          this.sim.chooseAffix(0, true);
          this.el.affixOverlay.classList.remove('show');
          this.toast('已一次性获得全部 3 项强化！');
          this.renderAll();
        });
      };

      // 局外科技树
      this.el.btnOpenTech.onclick = () => {
        this.renderTechModal();
        this.el.techOverlay.classList.add('show');
      };
      this.el.btnCloseTech.onclick = () => {
        this.el.techOverlay.classList.remove('show');
        this.renderHome();
      };

      // IAP 商城
      this.el.btnOpenIap.onclick = () => {
        this.renderIapModal();
        this.el.iapOverlay.classList.add('show');
      };
      this.el.btnCloseIap.onclick = () => {
        this.el.iapOverlay.classList.remove('show');
        this.renderHome();
      };

      // 一键题材换皮（展示 OpenGame Game-as-Code 能力）
      this.el.btnSwitchTheme.onclick = () => {
        const nextId = this.meta.data.themeId === 'military' ? 'cyber-mecha' : 'military';
        this.meta.data.themeId = nextId;
        this.meta.save();
        const theme = this.getCurrentTheme();
        this.applyTheme(theme);
        this.toast(`已切换题材：${theme.shortName}`);
        this.renderAll();
      };

      // 核弹清屏复活
      this.el.btnReviveNuke.onclick = () => {
        Bridge.showRewardedAd('revive_nuke', this.meta.data.adFree, () => {
          if (this.sim.triggerReviveNuke()) {
            this.pendingSummary = null;
            this.el.resultOverlay.classList.remove('show');
            this.toast('☢️ 核弹清屏！继续战斗！');
            this.renderAll();
          }
        });
      };

      // 双倍结算奖励
      this.el.btnDoubleReward.onclick = () => {
        if (!this.pendingSummary || this.sim.doubleRewardClaimed) return;
        Bridge.showRewardedAd('double_reward', this.meta.data.adFree, () => {
          this.sim.doubleRewardClaimed = true;
          this.pendingSummary.rewardGold *= 2;
          this.pendingSummary.rewardGems *= 2;
          this.el.resultReward.textContent = `🪙 +${this.pendingSummary.rewardGold} 金币 · 💎 +${this.pendingSummary.rewardGems} 钻石 (已翻倍!)`;
          this.el.btnDoubleReward.style.display = 'none';
          this.toast('奖励已翻倍！');
        });
      };

      // 领取并返回基地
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
        this.el.homeOverlay.classList.add('show');
        this.renderHome();
      };
    }

    handleSimEvents(events) {
      for (const ev of events) {
        if (ev.type === 'affix_offer') {
          this.renderAffixModal();
          this.el.affixOverlay.classList.add('show');
        } else if (ev.type === 'victory' || ev.type === 'defeat') {
          this.pendingSummary = ev.payload;
          this.renderResultModal(ev.payload);
          this.el.resultOverlay.classList.add('show');
        } else if (ev.type === 'merge') {
          this.toast(`✨ 合成成功！升至 ${ev.payload.item.tier} 星`);
        }
      }
    }

    renderHome() {
      const Config = root.IronBastion.Config;
      const stageDef = Config.STAGES[this.meta.data.selectedStage - 1] || Config.STAGES[0];
      this.el.metaGold.textContent = `🪙 金币 ${this.meta.data.gold}`;
      this.el.metaGems.textContent = `💎 钻石 ${this.meta.data.gems}`;
      this.el.metaAdFree.style.display = this.meta.data.adFree ? 'inline-flex' : 'none';
      this.el.homeStageName.textContent = `第 ${stageDef.stage} 关 · ${stageDef.name}`;
      this.el.homeStageTip.textContent = `最高解锁：第 ${this.meta.data.highestStage} 关 / 共 ${Config.STAGES.length} 关`;
    }

    renderHUD() {
      const stage = this.sim.stageConfig;
      this.el.hudStage.textContent = `第${stage.stage}关 · ${stage.name}`;
      this.el.hudWave.textContent = `波次 ${Math.min(this.sim.waveIndex + 1, stage.waves.length)}/${stage.waves.length}`;
      this.el.hudPower.textContent = `⚔️ 战力 ${this.sim.bag.getTotalPowerScore()}`;
      this.el.hudBattleGold.textContent = `💰 局内军费: ${this.sim.battleGold}`;

      const hpPct = Math.max(0, Math.min(100, (this.sim.hp / Math.max(1, this.sim.maxHp)) * 100));
      this.el.hpFill.style.width = `${hpPct}%`;
      this.el.hpFill.style.background =
        hpPct > 45
          ? 'linear-gradient(90deg, #22c55e, #84cc16)'
          : 'linear-gradient(90deg, #ef4444, #f97316)';
      this.el.hpText.textContent = `堡垒装甲 ${Math.ceil(this.sim.hp)} / ${this.sim.maxHp}`;

      const isPrep = this.sim.phase === 'PREPARE';
      this.el.btnStartWave.disabled = !isPrep;
      this.el.btnStartWave.style.opacity = isPrep ? '1' : '0.55';
      this.el.btnStartWave.textContent = isPrep
        ? `🔥 开始第 ${this.sim.waveIndex + 1} 波`
        : '⚔️ 战斗进行中...';

      const canRefreshFree = this.sim.battleGold < root.IronBastion.Config.SHOP_REFRESH_COST;
      this.el.btnRefresh.textContent = canRefreshFree ? '📺 免费刷新' : '🔄 刷新 (2)';
      this.el.btnSellSelected.style.display =
        isPrep && this.selectedCellIndex !== null ? 'inline-flex' : 'none';
    }

    renderBag() {
      const Config = root.IronBastion.Config;
      const Bridge = root.IronBastion.Bridge;
      const container = this.el.bagGrid;
      container.innerHTML = '';

      const selectedCell =
        this.selectedCellIndex !== null ? this.sim.bag.getCell(this.selectedCellIndex) : null;

      for (const cell of this.sim.bag.cells) {
        const div = document.createElement('div');
        div.className = 'bag-cell';
        if (!cell.unlocked) {
          div.classList.add('locked');
          div.innerHTML = `<div>🔒</div><div style="font-size:9px;">${Config.CELL_UNLOCK_GOLD_COST}费</div>`;
          div.onclick = () => {
            if (this.sim.phase !== 'PREPARE') return;
            const res = this.sim.unlockCellWithGold(cell.index);
            if (res.ok) {
              Bridge.vibrate('light');
              this.toast('解锁新战车格位！');
              this.renderAll();
            } else {
              this.toast('军费不足，可点下方免费扩2格');
            }
          };
        } else {
          if (this.selectedCellIndex === cell.index) div.classList.add('selected');

          if (cell.item) {
            const def = Config.WEAPONS[cell.item.weaponId];
            const synergy = this.sim.bag.getSynergyBonuses(cell.index);
            if (synergy.dmgBonus > 0 && def.role !== 'support') {
              div.classList.add('buffed');
            }
            if (
              selectedCell &&
              selectedCell.item &&
              selectedCell.index !== cell.index &&
              selectedCell.item.weaponId === cell.item.weaponId &&
              selectedCell.item.tier === cell.item.tier &&
              cell.item.tier < 4
            ) {
              div.classList.add('merge-hint');
            }
            div.style.borderColor = def.badgeColor;
            div.innerHTML = `
              <div class="cell-icon">${def.icon}</div>
              <div class="cell-tier">${'★'.repeat(cell.item.tier)}</div>
            `;
          } else {
            div.innerHTML = '<div style="opacity:0.25;font-size:16px;">+</div>';
          }

          div.onclick = () => {
            if (this.sim.phase !== 'PREPARE') {
              this.toast('波次间隙可调整战车拼装');
              return;
            }
            if (this.selectedCellIndex === null) {
              if (cell.item) {
                this.selectedCellIndex = cell.index;
                this.renderBag();
                this.renderHUD();
              }
            } else if (this.selectedCellIndex === cell.index) {
              this.selectedCellIndex = null;
              this.renderBag();
              this.renderHUD();
            } else {
              const res = this.sim.bag.moveOrMerge(this.selectedCellIndex, cell.index);
              this.selectedCellIndex = null;
              if (res.ok && res.action === 'merged') {
                Bridge.vibrate('heavy');
                this.toast(`✨ 合成升星：${res.item.tier}★`);
              } else if (res.ok) {
                Bridge.vibrate('light');
              }
              this.renderAll();
            }
          };
        }
        container.appendChild(div);
      }
    }

    renderShop() {
      const Config = root.IronBastion.Config;
      const Bridge = root.IronBastion.Bridge;
      const theme = this.getCurrentTheme();
      const row = this.el.shopRow;
      row.innerHTML = '';

      for (const offer of this.sim.shopItems) {
        const def = Config.WEAPONS[offer.weaponId];
        const card = document.createElement('div');
        card.className = 'shop-card' + (offer.bought ? ' bought' : '');
        const label = theme.weaponNames[offer.weaponId] || offer.weaponId;
        card.innerHTML = `
          <div style="font-size:20px;">${def.icon}</div>
          <div class="shop-card-name">${label} ${offer.tier > 1 ? '★★' : ''}</div>
          <div class="shop-card-cost">💰 ${offer.cost}</div>
        `;
        card.onclick = () => {
          if (this.sim.phase !== 'PREPARE') {
            this.toast('波次结束后即可购买拼装');
            return;
          }
          const res = this.sim.buyShopItem(offer.slot);
          if (res.ok) {
            Bridge.vibrate(res.action === 'merged' ? 'heavy' : 'light');
            if (res.action === 'merged') {
              this.toast(`✨ 自动合成升级为 ${res.item.tier}★！`);
            }
            this.renderAll();
          } else if (res.reason === 'no_gold') {
            this.toast('军费不足');
          } else if (res.reason === 'grid_full') {
            this.toast('战车格位已满！可合成同级或免费扩格');
          }
        };
        row.appendChild(card);
      }
    }

    renderAffixModal() {
      const list = this.el.affixList;
      list.innerHTML = '';
      this.sim.affixChoices.forEach((affix, idx) => {
        const card = document.createElement('div');
        card.className = `choice-card ${affix.rarity}`;
        card.innerHTML = `
          <div class="choice-icon">${affix.icon}</div>
          <div class="choice-info">
            <div class="choice-name">${affix.name}</div>
            <div class="choice-desc">${affix.desc}</div>
          </div>
        `;
        card.onclick = () => {
          this.sim.chooseAffix(idx, false);
          this.el.affixOverlay.classList.remove('show');
          this.toast(`已装备：${affix.name}`);
          this.renderAll();
        };
        list.appendChild(card);
      });
    }

    renderTechModal() {
      const Config = root.IronBastion.Config;
      this.el.techGoldLabel.textContent = `当前金币：🪙 ${this.meta.data.gold}`;
      this.el.techList.innerHTML = '';

      for (const up of Config.META_UPGRADES) {
        const lv = this.meta.data.upgrades[up.id] || 0;
        const cost = this.meta.getUpgradeCost(up.id);
        const card = document.createElement('div');
        card.className = 'choice-card';
        card.innerHTML = `
          <div class="choice-icon">${up.icon}</div>
          <div class="choice-info">
            <div class="choice-name">${up.name} <span style="color:#facc15;font-size:12px;">Lv.${lv}/${up.maxLevel}</span></div>
            <div class="choice-desc">${up.desc}</div>
          </div>
          <button class="btn btn-primary" style="padding:6px 10px;">${lv >= up.maxLevel ? '满级' : '🪙 ' + cost}</button>
        `;
        card.querySelector('button').onclick = () => {
          const res = this.meta.buyUpgrade(up.id);
          if (res.ok) {
            this.toast(`升级成功：${up.name} Lv.${res.level}`);
            this.renderTechModal();
          } else {
            this.toast(res.reason === 'max_level' ? '已满级' : '金币不足，通关可获大量金币');
          }
        };
        this.el.techList.appendChild(card);
      }
    }

    renderIapModal() {
      const Config = root.IronBastion.Config;
      const Bridge = root.IronBastion.Bridge;
      this.el.iapList.innerHTML = '';

      for (const pack of Config.MONETIZATION.iapPacks) {
        const bought = pack.id === 'ad_free_card' && this.meta.data.adFree;
        const card = document.createElement('div');
        card.className = 'choice-card epic';
        card.innerHTML = `
          <div class="choice-info">
            <div class="choice-name">${pack.name} <span style="font-size:10px;background:#ef4444;padding:1px 6px;border-radius:99px;">${pack.badge}</span></div>
            <div class="choice-desc">${pack.desc}</div>
          </div>
          <button class="btn btn-ad" style="padding:8px 12px;">${bought ? '已拥有' : '¥' + pack.priceCNY}</button>
        `;
        card.querySelector('button').onclick = () => {
          if (bought) return;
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
      this.el.resultTitle.textContent = summary.victory ? '🎉 防线守卫成功！' : '💥 堡垒防线被突破';
      this.el.resultStats.textContent = `第 ${summary.stage} 关 · 击杀 ${summary.kills} · 总输出 ${summary.totalDamage}`;
      this.el.resultReward.textContent = `🪙 +${summary.rewardGold} 金币 · 💎 +${summary.rewardGems} 钻石`;
      this.el.btnReviveNuke.style.display =
        !summary.victory && !this.sim.reviveUsed ? 'inline-flex' : 'none';
      this.el.btnDoubleReward.style.display = 'inline-flex';
    }

    renderAll() {
      this.renderHome();
      this.renderHUD();
      this.renderBag();
      this.renderShop();
    }
  }

  root.IronBastion.UIController = UIController;
})(window);
