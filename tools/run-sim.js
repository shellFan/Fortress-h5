const CombatSim = require('../src/core/combat-sim.js');

function runOneGame(stage, seed, options) {
  const sim = new CombatSim({ seed });
  sim.resetRun(stage, options.metaBonuses || {});
  let guard = 0;

  while (sim.phase !== 'VICTORY' && sim.phase !== 'DEFEAT' && guard < 15000) {
    guard++;
    if (sim.phase === 'BATTLE') {
      if (sim.ultCharge >= 100) sim.triggerAirstrikeUlt();
      sim.step(0.05);
      sim.drainEvents();
    } else if (sim.phase === 'LEVEL_UP') {
      sim.chooseLevelUp(0, !!options.useAdTakeAll);
    }
  }

  return {
    victory: sim.phase === 'VICTORY',
    kills: sim.kills,
    level: sim.level,
    wave: sim.waveIndex + 1
  };
}

function benchmark(label, stage, runs, options) {
  let wins = 0;
  let avgWave = 0;
  let avgLv = 0;
  for (let i = 0; i < runs; i++) {
    const r = runOneGame(stage, 3000 + stage * 100 + i, options);
    if (r.victory) wins++;
    avgWave += r.wave;
    avgLv += r.level;
  }
  const winRate = ((wins / runs) * 100).toFixed(1);
  console.log(
    `${label.padEnd(36)} | 胜率: ${winRate.padStart(5)}% | 平均波次: ${(avgWave / runs).toFixed(2)} | 平均等级: ${(avgLv / runs).toFixed(1)}`
  );
  return wins / runs;
}

console.log('=== 绝地防线（爽感割草守城）商业化数值门控仿真 (每组 30 局) ===');
const r1 = benchmark('第1关 · 新手0氪0广告(需必爽过)', 1, 30, {});
const r2 = benchmark('第2关 · 轻度养成(攻Lv1/血Lv1)', 2, 30, {
  metaBonuses: { atkMult: 1.15, hpMult: 1.2, critBonus: 0.05, cdMult: 0.95 }
});
const r3Bare = benchmark('第3关 · 无养成无广告(商业化卡点)', 3, 30, {});
const r3Ad = benchmark('第3关 · 养成Lv3 + 激励视频全选', 3, 30, {
  metaBonuses: { atkMult: 1.45, hpMult: 1.6, critBonus: 0.15, cdMult: 0.85 },
  useAdTakeAll: true
});
const r5Paid = benchmark('第5关 · 混变养成Lv6 + 激励视频', 5, 30, {
  metaBonuses: { atkMult: 2.1, hpMult: 2.2, critBonus: 0.25, cdMult: 0.7 },
  useAdTakeAll: true
});

console.log('-------------------------------------------------------------------');
if (r1 < 0.75) {
  console.error('[FAIL] 第1关新手胜率偏低，需要调优首局爽感！');
  process.exit(1);
}
if (r3Ad <= r3Bare) {
  console.error('[FAIL] 第3关养成+激励视频未产生明显胜率跃升！');
  process.exit(1);
}
console.log('[PASS] 商业化数值门控校验全部通过！');
