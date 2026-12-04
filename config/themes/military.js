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
    name: '绝地防线',
    shortName: '昼间末日防线',
    subtitle: '重装火力防线 · 爽感技能割草',
    palette: {
      sky: 0x87a8c4,
      fog: 0x9cb4c8,
      ground: 0x8b8473,
      road: 0x565c63,
      roadEdge: 0xd9a036,
      wallBody: 0x626b73,
      wallTrim: 0xe59f28,
      wallGlow: 0x38bdf8,
      ambientSky: 0xdceeff,
      ambientGround: 0x6b6052,
      sunColor: 0xfff5e0,
      uiAccent: '#f97316',
      uiAccent2: '#22c55e'
    }
  };
});
