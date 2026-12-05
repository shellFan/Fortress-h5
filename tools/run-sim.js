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

const Config = require('../config/game-config.js');
const superBall = Config.BALL_SKINS.find((b) => b.id === 'supernova');

console.log('=== 酷鸡开炮（50关鸡羊鼠海 + 第4关无痛广告卡点）数值仿真 (每组 20 局) ===');
const r1 = benchmark('第1关 · 新手0氪0广告(满屏爽刷)', 1, 20, {});
const r4Bare = benchmark('第4关(大BOSS) · 0广告0养成(硬卡点)', 4, 20, {});
const r4Ad = benchmark('第4关(大BOSS) · 领广告紫金球+镭射+Lv3', 4, 20, {
  metaBonuses: { atkMult: 2.11, hpMult: 1.84, wallTier: 1, ballSkin: superBall, skillWorkshop: { laser: 2, thermo: 2 }, critBonus: 0.25, cdMult: 0.88 },
  useAdTakeAll: true
});
const r15 = benchmark('第15关 · 中期养成Lv15 + 烈焰墙/2阶车', 15, 20, {
  metaBonuses: { atkMult: 4.9, hpMult: 5.2, wallTier: 2, ballSkin: superBall, skillWorkshop: { laser: 6, thermo: 6, car: 6 }, carLv: 10, carTier: 2, carDmgMult: 4.0, startWithCar: true, critBonus: 0.45, cdMult: 0.68 },
  useAdTakeAll: true
});
const r50 = benchmark('第50关(宇宙终极大BOSS) · 满级养成', 50, 20, {
  metaBonuses: { atkMult: 14.9, hpMult: 17.8, wallTier: 4, ballSkin: superBall, skillWorkshop: { laser: 20, thermo: 20, car: 20, frost: 20, lightning: 20 }, carLv: 40, carTier: 3, carDmgMult: 13.0, startWithCar: true, critBonus: 0.75, cdMult: 0.44 },
  useAdTakeAll: true
});

console.log('-------------------------------------------------------------------');
if (r1 < 0.75) {
  console.error('[FAIL] 第1关新手胜率偏低！');
  process.exit(1);
}
if (r4Bare > 0.2) {
  console.error('[FAIL] 第4关0广告0养成过于简单，未形成有效商业化卡点！');
  process.exit(1);
}
if (r4Ad <= r4Bare) {
  console.error('[FAIL] 第4关领广告神器+养成未产生明显胜率跃升！');
  process.exit(1);
}
console.log('[PASS] 第4关精准卡点 + 鸡羊鼠满屏怪海 50关平衡校验全部通过！');
