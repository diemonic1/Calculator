'use strict';
// Собирает APK: node android/build.js [--online]
//
// Кладёт файлы калькулятора внутрь приложения, запускает Gradle и копирует результат в android/Calculator-<версия>.apk.
// Без --online Gradle ничего не скачивает и берёт только то, что уже есть на компьютере.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const assets = path.join(__dirname, 'app/src/main/assets');

const ANCHOR = /(<script src="js\/ui\/theme\.js[^>]*><\/script>)/;
function page(html) {
  if (!ANCHOR.test(html)) throw new Error('В Calculator.html не найден js/ui/theme.js: некуда подключить app.js');
  return html.replace(ANCHOR, '$1\n  <script src="app.js"></script>');
}
function fill() {
  const web = path.join(assets, 'public');
  fs.rmSync(assets, { recursive: true, force: true });
  for (const name of ['css', 'js', 'vendor', 'icons', 'manifest.webmanifest', 'manifest.en.webmanifest', 'LICENSE']) fs.cpSync(path.join(root, name), path.join(web, name), { recursive: true });
  fs.copyFileSync(path.join(__dirname, 'app.js'), path.join(web, 'app.js'));
  fs.writeFileSync(path.join(web, 'index.html'), page(fs.readFileSync(path.join(root, 'Calculator.html'), 'utf8')));
  fs.writeFileSync(path.join(assets, 'capacitor.config.json'), JSON.stringify({ appId: 'com.github.diemonic1.calculator', appName: 'Calculator', webDir: 'www', backgroundColor: '#121214' }));
  fs.writeFileSync(path.join(assets, 'capacitor.plugins.json'), '[]');
}
function build(online) {
  fill();
  const args = ['assembleRelease', '--no-daemon', '--max-workers=4', '--console=plain', ...(online ? [] : ['--offline'])];
  const run = process.platform === 'win32' ? spawnSync('cmd', ['/c', '.\\gradlew.bat', ...args], { cwd: __dirname, stdio: 'inherit' }) : spawnSync('sh', ['gradlew', ...args], { cwd: __dirname, stdio: 'inherit' });
  if (run.status) process.exit(run.status);
  const apk = path.join(__dirname, `Calculator-${require('../package.json').version}.apk`);
  fs.copyFileSync(path.join(__dirname, 'app/build/outputs/apk/release/app-release.apk'), apk);
  console.log(apk, `${(fs.statSync(apk).size / 1e6).toFixed(1)} МБ`);
}

module.exports = { page };
if (require.main === module) build(process.argv.includes('--online'));
