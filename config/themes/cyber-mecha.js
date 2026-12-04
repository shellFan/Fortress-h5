(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.IronBastion = root.IronBastion || {};
    root.IronBastion.Themes = root.IronBastion.Themes || {};
    root.IronBastion.Themes['cyber-mecha'] = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  return {
    id: 'cyber-mecha',
    name: '赛博机甲 · 霓虹防线',
    shortName: '赛博机甲',
    subtitle: '3D 机甲模块拼装 · 霓虹弹幕割草',
    palette: {
      sky: 0x0b0a1a,
      fog: 0x14102b,
      ground: 0x181533,
      road: 0x221c47,
      laneLine: 0x00f0ff,
      fortressBody: 0x26294a,
      fortressTrim: 0x00f0ff,
      fortressGlow: 0xff2e93,
      ambientLight: 0x8b7dff,
      dirLight: 0xd8f3ff,
      uiAccent: '#00e5ff',
      uiAccent2: '#ff2e93',
      uiBg: '#090816'
    },
    weaponNames: {
      gatling: '脉冲粒子枪',
      rocket: '量子集束导弹',
      tesla: '等离子链刃塔',
      frost: '零度相位场',
      laser: '超新星射线炮',
      ammo: '超频能源核心'
    },
    enemyNames: {
      grunt: '失控巡逻机',
      runner: '幽灵突袭无人机',
      shield: '泰坦护盾机甲',
      spitter: '电磁干扰蜂',
      boss: '天网核心母舰'
    }
  };
});
