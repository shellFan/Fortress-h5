(function (root) {
  const IB = root.IronBastion;

  function boot() {
    const canvas = document.getElementById('game-canvas');
    const meta = new IB.MetaSave();
    const sim = new IB.CombatSim();
    const theme = IB.Themes[meta.data.themeId] || IB.Themes.military;
    const scene3d = new IB.Scene3D(canvas, theme);
    const ui = new IB.UIController(sim, meta, scene3d);

    window.addEventListener('resize', () => scene3d.resize());

    // 暴露调试句柄，方便自动化测试脚本与控制台检查
    IB.app = { meta, sim, scene3d, ui };

    let lastTime = performance.now();
    let hudTick = 0;

    function loop(now) {
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.1);
      lastTime = now;

      if (sim.phase === 'BATTLE') {
        sim.step(dt);
        const events = sim.drainEvents();
        if (events.length > 0) {
          scene3d.handleEvents(events);
          ui.handleSimEvents(events);
        }
        hudTick += dt;
        if (hudTick >= 0.12) {
          hudTick = 0;
          ui.renderHUD();
        }
      }

      scene3d.render(sim, dt);
      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
