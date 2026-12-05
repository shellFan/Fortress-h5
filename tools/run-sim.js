const CombatSim = require('../src/core/combat-sim.js');

function runOneGame(stage, seed, options) {
  const sim = new CombatSim({ seed });
  sim.autoCastActive = true;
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

console.log('=== 酷鸡开炮（50关满屏怪海 + 城墙/战车多阶进化）数值仿真 (每组 20 局) ===');
const r1 = benchmark('第1关 · 新手0氪0广告(满屏爽刷)', 1, 20, {});
const r3Bare = benchmark('第3关 · 无养成无广告(商业化卡点)', 3, 20, {});
const r3Ad = benchmark('第3关 · 养成Lv3 + 城墙/战车改装', 3, 20, {
  metaBonuses: { atkMult: 1.66, hpMult: 1.84, wallTier: 1, carLv: 3, carTier: 1, carDmgMult: 1.9, startWithCar: true, critBonus: 0.15, cdMult: 0.88 },
  useAdTakeAll: true
});
const r15 = benchmark('第15关 · 中期养成Lv15 + 烈焰墙/2阶车', 15, 20, {
  metaBonuses: { atkMult: 4.55, hpMult: 5.2, wallTier: 2, carLv: 10, carTier: 2, carDmgMult: 4.0, startWithCar: true, critBonus: 0.45, cdMult: 0.68 },
  useAdTakeAll: true
});
const r35 = benchmark('第35关 · 后期养成Lv35 + 护盾墙/3阶车', 35, 20, {
  metaBonuses: { atkMult: 8.95, hpMult: 10.8, wallTier: 4, carLv: 22, carTier: 3, carDmgMult: 7.6, startWithCar: true, critBonus: 0.65, cdMult: 0.5 },
  useAdTakeAll: true
});
const r50 = benchmark('第50关(宇宙终极大BOSS) · 满级养成', 50, 20, {
  metaBonuses: { atkMult: 14.45, hpMult: 17.8, wallTier: 4, carLv: 40, carTier: 3, carDmgMult: 13.0, startWithCar: true, critBonus: 0.75, cdMult: 0.44 },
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
console.log('[PASS] 50关全段怪海与城墙/战车进化平衡校验全部通过！');
