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
    name: '霓虹防线',
    shortName: '赛博机甲都市',
    subtitle: '量子炮台矩阵 · 霓虹弹幕割草',
    palette: {
      sky: 0x1a2242,
      fog: 0x222c52,
      ground: 0x242a44,
      road: 0x1d233a,
      roadEdge: 0x00e5ff,
      wallBody: 0x2f3b5c,
      wallTrim: 0x00e5ff,
      wallGlow: 0xff2e93,
      ambientSky: 0x99d6ff,
      ambientGround: 0x2a1f45,
      sunColor: 0xd6f4ff,
      uiAccent: '#06b6d4',
      uiAccent2: '#ec4899'
    }
  };
});
