(function (root) {
  const IB = root.IronBastion;

  function boot() {
    const canvas = document.getElementById('game-canvas');
    const meta = new IB.MetaSave();
    const sim = new IB.CombatSim();
    sim.phase = 'HOME';
    const theme = IB.Themes[meta.data.themeId] || IB.Themes.military;
    const scene3d = new IB.Scene3D(canvas, theme);
    const ui = new IB.UIController(sim, meta, scene3d);

    window.addEventListener('resize', () => scene3d.resize());
    IB.app = { meta, sim, scene3d, ui };

    let lastTime = performance.now();
    let hudTimer = 0;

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
        hudTimer += dt;
        if (hudTimer >= 0.1) {
          hudTimer = 0;
          ui.renderBattleHUD();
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
