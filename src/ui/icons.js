(function (root) {
  root.IronBastion = root.IronBastion || {};

  // 纯定制 SVG 矢量硬核军事图标，彻底替代 Emoji
  const ICONS = {
    gold: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" fill="#f59e0b" stroke="#fef08a" stroke-width="1.8"/><circle cx="12" cy="12" r="6" stroke="#b45309" stroke-width="1.4"/><path d="M12 7.5v9M9.5 10h4.2a1.3 1.3 0 0 1 0 2.6H10.3a1.3 1.3 0 0 0 0 2.6H14.5" stroke="#fffbeb" stroke-width="1.6" stroke-linecap="round"/></svg>`,
    gem: `<svg viewBox="0 0 24 24" fill="none"><path d="M6 4h12l4 5-10 12L2 9l4-5z" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.6" stroke-linejoin="round"/><path d="M2 9h20M7 4l2 5 3 12 3-12 2-5" stroke="#0284c7" stroke-width="1.2"/></svg>`,
    gun: `<svg viewBox="0 0 24 24" fill="none"><path d="M3 10h14l3-2v5l-3-1H9l-1 5H5l1-5H3v-2z" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.4" stroke-linejoin="round"/><path d="M17 9.5h4" stroke="#fde047" stroke-width="2" stroke-linecap="round"/></svg>`,
    thermo: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 2c2 3.5 5 5.2 5 9.5a5 5 0 0 1-10 0c0-2.4 1.2-4.3 2.5-6 .2 1.8 1.2 2.5 2.5 2.5 0-2.2-.6-4 0-6z" fill="#ef4444" stroke="#fecaca" stroke-width="1.4"/><circle cx="12" cy="13.5" r="2.2" fill="#fef08a"/></svg>`,
    frost: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="3" fill="#e0f2fe"/></svg>`,
    laser: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 20L20 4" stroke="#c084fc" stroke-width="3.2" stroke-linecap="round"/><path d="M4 20L20 4" stroke="#faf5ff" stroke-width="1.2" stroke-linecap="round"/><circle cx="18" cy="6" r="3" fill="#e879f9"/></svg>`,
    car: `<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="9" width="18" height="7" rx="2" fill="#22c55e" stroke="#dcfce7" stroke-width="1.4"/><path d="M6 9l2-3h8l2 3" fill="#15803d" stroke="#dcfce7" stroke-width="1.4"/><circle cx="7.5" cy="17.5" r="2.2" fill="#1e293b" stroke="#94a3b8" stroke-width="1.4"/><circle cx="16.5" cy="17.5" r="2.2" fill="#1e293b" stroke="#94a3b8" stroke-width="1.4"/></svg>`,
    lightning: `<svg viewBox="0 0 24 24" fill="none"><path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z" fill="#60a5fa" stroke="#eff6ff" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
    airstrike: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8" stroke="#fef08a" stroke-width="1.8"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5" stroke="#f97316" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="2.5" fill="#ef4444"/></svg>`,
    tech: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3l7.5 4.3v8.6L12 20.2l-7.5-4.3V7.3L12 3z" stroke="#38bdf8" stroke-width="1.8" fill="rgba(56,189,248,0.2)"/><circle cx="12" cy="11.6" r="3" fill="#38bdf8"/></svg>`,
    shop: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 9h16l-1.5 11h-13L4 9z" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 9V6.5a4 4 0 0 1 8 0V9" stroke="#fef3c7" stroke-width="1.6"/></svg>`,
    theme: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" stroke="#a855f7" stroke-width="1.8"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17V3.5z" fill="#a855f7"/></svg>`,
    play: `<svg viewBox="0 0 24 24" fill="none"><path d="M6 4l14 8-14 8V4z" fill="#ffffff"/></svg>`,
    ad: `<svg viewBox="0 0 24 24" fill="none"><rect x="2.5" y="5" width="19" height="14" rx="3" stroke="#ffffff" stroke-width="1.8"/><path d="M10 9l5.5 3-5.5 3V9z" fill="#ffffff"/></svg>`,
    home: `<svg viewBox="0 0 24 24" fill="none"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9z" stroke="#f8fafc" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
    sound: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 9h4l5-4v14l-5-4H4V9z" fill="#e2e8f0"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" stroke="#e2e8f0" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    turret: `<svg viewBox="0 0 24 24" fill="none"><rect x="6" y="10" width="12" height="9" rx="3" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.5"/><path d="M9 10V4M15 10V4" stroke="#facc15" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="14.5" r="2.2" fill="#fef08a"/></svg>`,
    wall: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3l8 3.5v5.5c0 4.8-3.3 8.2-8 9.5-4.7-1.3-8-4.7-8-9.5V6.5L12 3z" fill="#22c55e" stroke="#dcfce7" stroke-width="1.6"/><path d="M12 7v10M8 11h8" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/></svg>`,
    crit: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="7.5" stroke="#f43f5e" stroke-width="2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke="#fda4af" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="2.5" fill="#fef08a"/></svg>`,
    cd: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" fill="rgba(168,85,247,0.22)" stroke="#c084fc" stroke-width="1.8"/><path d="M12 7v5l3.5 2.5" stroke="#fef08a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    ball: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" fill="#f97316" stroke="#fef08a" stroke-width="1.8"/><path d="M3.5 12h17M12 3.5v17M6 6c3 3 3 9 0 12M18 6c-3 3-3 9 0 12" stroke="#431407" stroke-width="1.4"/></svg>`
  };

  root.IronBastion.Icons = ICONS;
})(window);
