'use strict';
// Номер версии в Calculator.html: у каждого подключённого файла ?v=…, это отпечаток содержимого всех файлов страницы.
// GitHub Pages разрешает браузеру хранить файлы 10 минут; с новым номером страница после обновления не возьмёт старые.
//
// Здесь же ставятся обе константы sw.js: по ним браузер узнаёт, что запас для работы без интернета пора обновить.
//
//   npm run version     записать новый номер после любой правки css/, js/ или vendor/. Забыли — упадёт tests/version.test.js
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.join(__dirname, '..');
const page = path.join(root, 'Calculator.html');
const LINK = /((?:src|href)=")((?:css|js|vendor)\/[^"?]+)(?:\?v=([^"]*))?(")/g;

const read = () => fs.readFileSync(page, 'utf8');
const links = (html = read()) => [...html.matchAll(LINK)].map(([, , file, version]) => ({ file, version }));
function version(html = read()) {
  const hash = crypto.createHash('sha256');
  for (const file of [...links(html).map((l) => l.file), 'js/worker.js', 'vendor/jsxgraph/jsxgraphcore.js']) { // этих двух нет в разметке, их загружают скрипты
    // git меняет концы строк, на отпечаток это влиять не должно
    hash.update(file).update(fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n'));
  }
  return hash.digest('hex').slice(0, 8);
}
const stamp = (html = read()) => { const v = version(html); return html.replace(LINK, `$1$2?v=${v}$4`); };

// sw.js: номер файлов страницы и отпечаток всего запаса, включая саму страницу и файлы без ?v=…
const worker = path.join(root, 'sw.js');
const readWorker = () => fs.readFileSync(worker, 'utf8');
const plain = (code) => [...code.match(/const EXTRA = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(([, file]) => file);
function stampWorker(code = readWorker(), html = read()) {
  const hash = crypto.createHash('sha256').update(stamp(html).replace(/\r\n/g, '\n'));
  for (const file of plain(code)) {
    const data = fs.readFileSync(path.join(root, file));
    hash.update(file).update(file.endsWith('.webmanifest') ? data.toString().replace(/\r\n/g, '\n') : data);
  }
  return code.replace(/(const FILES = ')[^']*/, `$1${version(html)}`).replace(/(const PAGE = ')[^']*/, `$1${hash.digest('hex').slice(0, 8)}`);
}

module.exports = { links, version, stamp, stampWorker, readWorker };
if (require.main === module) {
  fs.writeFileSync(page, stamp());
  fs.writeFileSync(worker, stampWorker());
  console.log('Версия', version());
}
