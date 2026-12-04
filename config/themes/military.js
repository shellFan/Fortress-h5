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
    name: '酷鸡开炮',
    shortName: '街头球场',
    subtitle: '潮酷篮球防线 · 满屏技能割草',
    palette: {
      bgTop: '#1d4ed8',
      bgBottom: '#1e3a8a',
      courtMain: '#e09f5a',
      courtAlt: '#d48d46',
      courtPaint: '#2563eb',
      courtLine: '#fffbeb',
      sideGrass: '#15803d',
      wallMain: '#1e293b',
      wallStripe: '#facc15',
      uiAccent: '#f97316',
      uiAccent2: '#22c55e'
    }
  };
});
