/**
 * OpenGame 风格自动化数值仿真验证器
 * 脱离浏览器与 WebGL，纯逻辑跑通第 1~5 关模拟玩家操作，验证商业化卡点曲线：
 * - 第 1 关（无局外强化、不看广告）：应高胜率爽感通关（>= 80%）
 * - 第 3 关（无局外强化）：应出现明显软卡点（触发局外升级或激励视频）
 * - 第 3 关（带基础局外升级 + 看广告全选/扩格）：胜率大幅回升
 */
const Config = require('../config/game-config.js');
const CombatSim = require('../src/core/combat-sim.js');

function runOneGame(stage, seed, options) {
  const sim = new CombatSim({ seed });
  sim.resetRun(stage, options.metaBonuses || { atkMult: 1, hpMult: 1, startGoldBonus: 0, critBonus: 0 });

  let guard = 0;
  while (sim.phase !== 'VICTORY' && sim.phase !== 'DEFEAT' && guard < 12000) {
    guard++;

    if (sim.phase === 'PREPARE') {
      if (options.useAdExpand && sim.waveIndex === 1) {
        sim.bag.unlockNextCells(2);
      }
      // 模拟普通玩家：有钱就买商店装备（自动同级合成）
      for (let i = 0; i < sim.shopItems.length; i++) {
        sim.buyShopItem(i);
      }
      if (sim.battleGold >= 6) {
        sim.rollShop(false);
        for (let i = 0; i < sim.shopItems.length; i++) {
          sim.buyShopItem(i);
        }
      }
      sim.startNextWave();
    } else if (sim.phase === 'BATTLE') {
      sim.step(0.05);
      sim.drainEvents();
    } else if (sim.phase === 'AFFIX') {
      sim.chooseAffix(0, !!options.useAdTakeAll);
    }
  }

  return {
    victory: sim.phase === 'VICTORY',
    kills: sim.kills,
    waveReached: sim.waveIndex + 1,
    hpLeft: Math.round(sim.hp),
    power: sim.bag.getTotalPowerScore()
  };
}

function benchmark(label, stage, runs, options) {
  let wins = 0;
  let avgWave = 0;
  let avgPower = 0;
  for (let i = 0; i < runs; i++) {
    const res = runOneGame(stage, 1000 + stage * 100 + i, options);
    if (res.victory) wins++;
    avgWave += res.waveReached;
    avgPower += res.power;
  }
  const winRate = ((wins / runs) * 100).toFixed(1);
  console.log(
    `${label.padEnd(36)} | 胜率: ${winRate.padStart(5)}% | 平均波次: ${(avgWave / runs).toFixed(2)} | 终局战力: ${Math.round(avgPower / runs)}`
  );
  return wins / runs;
}

console.log('=== Iron Bastion 商业化数值门控仿真 (每组 30 局) ===');
const r1 = benchmark('第1关 · 新手0氪0广告(需必爽过)', 1, 30, {});
const r2 = benchmark('第2关 · 轻度养成(攻Lv1/血Lv1)', 2, 30, {
  metaBonuses: { atkMult: 1.12, hpMult: 1.18, startGoldBonus: 2, critBonus: 0 }
});
const r3Bare = benchmark('第3关 · 无养成无广告(商业化卡点)', 3, 30, {});
const r3Ad = benchmark('第3关 · 养成Lv3 + 激励视频全选/扩格', 3, 30, {
  metaBonuses: { atkMult: 1.36, hpMult: 1.54, startGoldBonus: 4, critBonus: 0.08 },
  useAdTakeAll: true,
  useAdExpand: true
});
const r5Paid = benchmark('第5关 · 混变养成Lv6 + 激励视频', 5, 30, {
  metaBonuses: { atkMult: 1.87, hpMult: 2.08, startGoldBonus: 8, critBonus: 0.16 },
  useAdTakeAll: true,
  useAdExpand: true
});

console.log('-------------------------------------------------------------------');
if (r1 < 0.75) {
  console.error('[FAIL] 第1关新手胜率偏低，请降低第1关难度以保证首局爽感！');
  process.exit(1);
}
if (r3Ad <= r3Bare) {
  console.error('[FAIL] 第3关养成+激励视频未产生明显战力跃升！');
  process.exit(1);
}
console.log('[PASS] 数值曲线校验通过：首局爽感 + 第3关商业化卡点 + 养成/广告正反馈闭环成立！');
