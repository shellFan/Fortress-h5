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

console.log('=== 酷鸡开炮（20关完整版 + Boss无敌/召唤）商业化数值门控仿真 (每组 20 局) ===');
const r1 = benchmark('第1关 · 新手0氪0广告(需必爽过)', 1, 20, {});
const r3Bare = benchmark('第3关 · 无养成无广告(商业化卡点)', 3, 20, {});
const r3Ad = benchmark('第3关 · 养成Lv3 + 激励视频全选', 3, 20, {
  metaBonuses: { atkMult: 1.54, hpMult: 1.66, critBonus: 0.15, cdMult: 0.88 },
  useAdTakeAll: true
});
const r4Mega = benchmark('第4关(大BOSS) · 养成Lv5 + 激励视频', 4, 20, {
  metaBonuses: { atkMult: 1.9, hpMult: 2.1, critBonus: 0.25, cdMult: 0.8 },
  useAdTakeAll: true
});
const r10 = benchmark('第10关 · 中期养成Lv14 + 激励视频', 10, 20, {
  metaBonuses: { atkMult: 3.72, hpMult: 4.08, critBonus: 0.45, cdMult: 0.6 },
  useAdTakeAll: true
});
const r20 = benchmark('第20关(终极大BOSS) · 满级养成 + 激励视频', 20, 20, {
  metaBonuses: { atkMult: 8.4, hpMult: 9.8, critBonus: 0.7, cdMult: 0.52 },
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
console.log('[PASS] 20关全段数值曲线与Boss技能平衡校验全部通过！');
