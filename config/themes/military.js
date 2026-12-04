(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.IronBastion = root.IronBastion || {};
    root.IronBastion.Themes = root.IronBastion.Themes || {};
    root.IronBastion.Themes.military = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  return {
    id: 'military',
    name: '钢铁堡垒 · 末日防线',
    shortName: '军事末日',
    subtitle: '3D 战车拼装 · 肉鸽割草守城',
    palette: {
      sky: 0x161d24,
      fog: 0x1b242c,
      ground: 0x2a3138,
      road: 0x39414a,
      laneLine: 0x5c6670,
      fortressBody: 0x3f5143,
      fortressTrim: 0xd99b26,
      fortressGlow: 0x38bdf8,
      ambientLight: 0x9bb3c9,
      dirLight: 0xfff1d6,
      uiAccent: '#f59e0b',
      uiAccent2: '#22c55e',
      uiBg: '#0f1419'
    },
    weaponNames: {
      gatling: '加特林机炮',
      rocket: '蜂巢火箭炮',
      tesla: '特斯拉电弧塔',
      frost: '液氮冰霜炮',
      laser: '轨道脉冲激光',
      ammo: '高爆弹药箱'
    },
    enemyNames: {
      grunt: '感染行尸',
      runner: '狂暴猎手',
      shield: '防暴重装尸',
      spitter: '酸液喷吐者',
      boss: '暴君装甲巨兽'
    }
  };
});
