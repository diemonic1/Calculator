'use strict';
// Обёртка для Android (android/): что попадает в приложение и чем app.js заменяет возможности браузера
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('в страницу приложения добавлен только app.js, сразу после темы', () => {
  const html = read('Calculator.html'), out = require('../android/build.js').page(html);
  assert.equal(out.replace('\n  <script src="app.js"></script>', ''), html);
  assert.match(out, /js\/ui\/theme\.js[^\n]*\n {2}<script src="app\.js">/);
});

function shell(color = '#1b1b1e') {
  const calls = [], watchers = [], meta = { content: color };
  let clicked = 0;
  class HTMLAnchorElement { click() { clicked++; } }
  class Element {}
  vm.runInNewContext(read('android/app.js'), {
    window: { Capacitor: { nativePromise: async (plugin, method, options) => { calls.push([plugin, method, { ...options }]); } } },
    document: { querySelector: () => meta, body: {} }, console, HTMLAnchorElement, Element,
    MutationObserver: class { constructor(run) { this.run = run; } observe() { watchers.push(this); } disconnect() { this.run = () => {}; } },
    fetch: async (url) => ({ blob: async () => ({ type: 'image/png', url }) }),
    FileReader: class { readAsDataURL() { this.result = 'data:image/png;base64,QUJD'; this.onload(); } },
  });
  return { calls, watchers, meta, HTMLAnchorElement, Element, clicked: () => clicked };
}
const rest = () => new Promise((done) => { setTimeout(done, 5); });

test('полосы системы повторяют цвет шапки и меняются с темой', async () => {
  const s = shell();
  await rest();
  s.meta.content = '#ffffff';
  s.watchers[0].run();
  await rest();
  assert.deepEqual(s.calls, [['SystemBars', 'setStyle', { style: 'DARK' }], ['Shell', 'paint', { color: '#1b1b1e' }], ['SystemBars', 'setStyle', { style: 'LIGHT' }], ['Shell', 'paint', { color: '#ffffff' }]]);
});

test('картинка графика сохраняется через приложение, обычные ссылки работают как раньше', async () => {
  const s = shell(), a = new s.HTMLAnchorElement();
  Object.assign(a, { href: 'https://example.com/', download: '' });
  a.click();
  assert.equal(s.clicked(), 1);
  Object.assign(a, { href: 'blob:https://localhost/1', download: 'График.png' });
  a.click();
  await rest();
  assert.equal(s.clicked(), 1);
  assert.deepEqual(s.calls.at(-1), ['Shell', 'save', { name: 'График.png', type: 'image/png', data: 'QUJD' }]);
});

test('полный экран прячет полосы системы, пока элемент на странице', async () => {
  const s = shell(), el = new s.Element();
  await rest(); // запуск уже закрасил полосы
  el.isConnected = true;
  await el.requestFullscreen();
  assert.deepEqual(s.calls.at(-1), ['SystemBars', 'hide', {}]);
  s.watchers.at(-1).run();
  assert.equal(s.calls.at(-1)[1], 'hide');
  el.isConnected = false;
  s.watchers.at(-1).run();
  assert.equal(s.calls.at(-1)[1], 'show');
});

test('цвета шапки в обеих темах записаны как #rrggbb: другую запись app.js пропустит', () => {
  const colors = [...read('css/theme.css').matchAll(/--header:\s*([^;]+);/g)].map(([, c]) => c.trim());
  assert.ok(colors.length >= 2);
  for (const c of colors) assert.match(c, /^#[0-9a-f]{6}$/i);
});
