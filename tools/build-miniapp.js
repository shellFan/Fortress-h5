/**
 * 生成 H5 / 微信小游戏 / 抖音小游戏发布目录结构
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIST_H5 = path.join(ROOT, 'dist', 'h5');
const DIST_MINI = path.join(ROOT, 'dist', 'miniapp-shell');

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const item of fs.readdirSync(src)) {
      copyRecursive(path.join(src, item), path.join(dest, item));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

fs.rmSync(path.join(ROOT, 'dist'), { recursive: true, force: true });
fs.mkdirSync(DIST_H5, { recursive: true });

for (const entry of ['index.html', 'assets', 'config', 'src', 'styles']) {
  copyRecursive(path.join(ROOT, entry), path.join(DIST_H5, entry));
}

// 生成微信 / 抖音小游戏基础配置壳
fs.mkdirSync(DIST_MINI, { recursive: true });
fs.writeFileSync(
  path.join(DIST_MINI, 'game.json'),
  JSON.stringify(
    {
      deviceOrientation: 'portrait',
      showStatusBar: false,
      networkTimeout: { request: 10000 }
    },
    null,
    2
  )
);
fs.writeFileSync(
  path.join(DIST_MINI, 'project.config.json'),
  JSON.stringify(
    {
      appid: 'REPLACE_WITH_YOUR_APPID',
      projectname: 'iron-bastion',
      compileType: 'game',
      setting: { es6: true, minified: true }
    },
    null,
    2
  )
);

console.log('[Build] H5 bundle ->', DIST_H5);
console.log('[Build] MiniApp config shell ->', DIST_MINI);
