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
    name: '酷鸡开炮',
    shortName: '电音夜场',
    subtitle: '霓虹电音舞台 · 狂欢弹幕割草',
    palette: {
      bgTop: '#1e1b4b',
      bgBottom: '#311042',
      courtMain: '#2e2559',
      courtAlt: '#261e4a',
      courtPaint: '#db2777',
      courtLine: '#38bdf8',
      sideGrass: '#171333',
      wallMain: '#0f172a',
      wallStripe: '#00e5ff',
      uiAccent: '#ec4899',
      uiAccent2: '#06b6d4'
    }
  };
});
