'use strict';
// Приложение без интернета: sw.js запускается с поддельными сетью и хранилищем.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { links, stampWorker, readWorker } = require('../tools/version.js');
const root = path.join(__dirname, '..'), SCOPE = 'https://site.test/Calculator/';
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

// Сеть отдаёт файлы проекта; answer(адрес внутри папки) может подменить ответ или бросить ошибку
function world({ answer = () => undefined, saved = new Map(), online = true } = {}) {
  const on = {}, asked = [];
  const net = async (request) => {
    const url = new URL(request.url ?? request), file = url.pathname.replace('/Calculator/', '');
    asked.push(file);
    const other = await answer(file);
    if (other) return other;
    return fs.existsSync(path.join(root, file)) ? new Response(fs.readFileSync(path.join(root, file))) : new Response('', { status: 404 });
  };
  const caches = {
    keys: async () => [...saved.keys()], delete: async (name) => saved.delete(name),
    open: async (name) => {
      if (!saved.has(name)) saved.set(name, new Map());
      const box = saved.get(name);
      return { put: async (url, r) => { box.set(url, r); }, match: async (url) => box.get(url)?.clone() };
    },
  };
  const timers = [];
  vm.runInNewContext(readWorker(), {
    self: { registration: { scope: SCOPE }, location: new URL(SCOPE), navigator: { onLine: online }, addEventListener: (name, run) => { on[name] = run; } },
    caches, fetch: net, URL, Response, setTimeout: (run, ms, ...all) => { const t = setTimeout(run, Math.min(ms, 20), ...all); timers.push(t); return t; }, clearTimeout,
  });
  const wait = (name) => new Promise((done, fail) => { on[name]({ waitUntil: (p) => p.then(done, fail) }); });
  const get = (url, more = {}) => { let out = null; on.fetch({ request: { url: new URL(url, SCOPE).href, method: 'GET', mode: 'no-cors', ...more }, respondWith: (p) => { out = p; } }); return out; };
  return { saved, asked, install: () => wait('install'), activate: () => wait('activate'), get, open: (url = 'Calculator.html') => get(url, { mode: 'navigate' }) };
}
const down = () => { throw new TypeError('нет сети'); };

test('номера в sw.js соответствуют содержимому', () => {
  assert.equal(readWorker(), stampWorker(), 'файлы изменились, запусти npm run version');
});

test('в запасе всё, что нужно странице: разметка, стили и скрипты', async () => {
  const w = world();
  await w.install();
  const [box] = w.saved.values(), have = new Set([...box.keys()].map((u) => new URL(u).pathname.replace('/Calculator/', '')));
  for (const { file } of links()) assert.ok(have.has(file), file);
  for (const css of fs.readdirSync(path.join(root, 'css'))) for (const [, file] of read(`css/${css}`).matchAll(/url\("\.\.\/([^"]+)"\)/g)) assert.ok(have.has(file), file);
  for (const [, file] of read('Calculator.html').matchAll(/href="((?:icons|manifest)[^"]+)"/g)) assert.ok(have.has(file), file);
  for (const file of ['Calculator.html', 'js/worker.js', 'vendor/jsxgraph/jsxgraphcore.js', 'manifest.en.webmanifest']) assert.ok(have.has(file), file);
});

test('без сети страница и файлы берутся из запаса, с любым ?… в адресе', async () => {
  const saved = new Map();
  await world({ saved }).install();
  const w = world({ saved, answer: down }), html = read('Calculator.html');
  for (const url of ['Calculator.html', 'Calculator.html?pwa', 'Calculator.html#graphs']) assert.equal(await (await w.open(url)).text(), html);
  for (const [, file] of html.matchAll(/src="([^"]+)"/g)) assert.equal((await w.get(file)).status, 200);
});

test('с сетью страница свежая, а не из запаса', async () => {
  const saved = new Map();
  await world({ saved }).install();
  const w = world({ saved, answer: (f) => f === 'Calculator.html' && new Response('новая') });
  assert.equal(await (await w.open()).text(), 'новая');
  assert.equal(await (await w.open()).text(), 'новая');
});

test('устройство без сети: запас сразу, без запроса; запаса нет — всё же пробуем сеть', async () => {
  const saved = new Map();
  await world({ saved }).install();
  const w = world({ saved, online: false, answer: () => new Promise(() => {}) });
  assert.equal(await (await w.open()).text(), read('Calculator.html'));
  assert.deepEqual(w.asked, []);
  assert.equal((await world({ online: false }).open()).status, 200);
});

test('сервер сломан или молчит — страница из запаса; запаса нет — ответа ждём', async () => {
  const saved = new Map(), html = read('Calculator.html');
  await world({ saved }).install();
  assert.equal(await (await world({ saved, answer: () => new Response('', { status: 503 }) }).open()).text(), html);
  assert.equal(await (await world({ saved, answer: () => new Promise(() => {}) }).open()).text(), html);
  const slow = () => new Promise((done) => { setTimeout(done, 60, new Response('дошла')); });
  assert.equal(await (await world({ answer: slow }).open()).text(), 'дошла');
  assert.equal((await world({ answer: down }).open()).type, 'error');
});

test('хранилище недоступно — страница и файлы идут по сети', async () => {
  const w = world({ saved: { keys: () => [], has() { throw new Error('хранилище'); } } });
  assert.equal((await w.open()).status, 200);
  assert.equal((await w.get('css/app.css')).status, 200);
});

test('случайный сбой сервера или сети не срывает запас, загрузок сразу немного', async () => {
  const seen = new Set();
  let now = 0, most = 0;
  const w = world({ answer: async (f) => {
    most = Math.max(most, ++now);
    await new Promise((done) => { setTimeout(done, 1); });
    now--;
    if (seen.has(f)) return undefined;
    seen.add(f);
    if (f === 'js/ui/layout.js') return new Response('', { status: 503 });
    return f === 'css/app.css' ? down() : undefined;
  } });
  await w.install();
  assert.equal(w.saved.size, 1);
  assert.ok(most <= 6, `сразу ${most}`);
});

test('не скачалось или пришло от другой версии — запас не меняется', async () => {
  for (const answer of [(f) => f.endsWith('.woff2') && new Response('', { status: 500 }), (f) => f === 'js/worker.js' && down(), (f) => f === 'Calculator.html' && new Response('<script src="js/ui/app.js?v=другая">')]) {
    const w = world({ answer });
    await assert.rejects(w.install());
    assert.equal(w.saved.size, 0);
  }
});

test('прежние запасы удаляются, чужие остаются', async () => {
  const w = world({ saved: new Map([['calculator-old', new Map()], ['другая страница домена', new Map()]]) });
  await w.install();
  await w.activate();
  const names = [...w.saved.keys()];
  assert.ok(!names.includes('calculator-old') && names.includes('другая страница домена') && names.length === 2);
});

test('чужие адреса, другие страницы и не GET идут мимо', () => {
  const w = world();
  assert.equal(w.get('https://www.cbr-xml-daily.ru/daily_utf8.xml'), null);
  assert.equal(w.open('tests/gallery.html'), null);
  assert.equal(w.get('Calculator.html', { method: 'POST' }), null);
});

test('регистрация видна в разметке: так её ищет PWABuilder', () => {
  const [, , file] = read('Calculator.html').match(/navigator\.serviceWorker\.register\(\s*(['"])(.*?)\1/); // выражение из их ServiceWorkerDetector.cs
  assert.ok(fs.existsSync(path.join(root, file)));
});

// pwa.js с поддельной страницей: сколько раз она зарегистрировала service worker
function registered(address, { ready = 'complete', worker = {} } = {}) {
  let count = 0, load = null;
  const link = { href: '', getAttribute: () => link.href, setAttribute: (_, v) => { link.href = v; } };
  const Calc = { i18n: { lang: 'en' }, ui: { prefs: { watch() {} } } };
  vm.runInNewContext(read('js/ui/pwa.js'), {
    Calc, location: new URL(address), navigator: worker ? { serviceWorker: worker } : {}, URLSearchParams, console,
    document: { readyState: ready, querySelector: () => link }, window: { addEventListener: (_, run) => { load = run; } },
  });
  Calc.ui.pwa(async () => { count++; });
  const early = count;
  load?.();
  return { early, count, manifest: link.href };
}
test('регистрация на сайте после загрузки, на localhost только с ?pwa, с диска никогда', () => {
  assert.deepEqual(registered(`${SCOPE}Calculator.html`, { ready: 'loading' }), { early: 0, count: 1, manifest: 'manifest.en.webmanifest' });
  assert.equal(registered(`${SCOPE}Calculator.html`).count, 1);
  assert.equal(registered('http://127.0.0.1:8123/Calculator.html').count, 0);
  assert.equal(registered('http://127.0.0.1:8123/Calculator.html?pwa').count, 1);
  assert.equal(registered('file:///C:/Calculator/Calculator.html').count, 0);
  assert.equal(registered(`${SCOPE}Calculator.html`, { worker: null }).count, 0);
});

test('манифесты: одно приложение на двух языках, значки и разделы существуют', () => {
  const [ru, en] = ['manifest.webmanifest', 'manifest.en.webmanifest'].map((f) => JSON.parse(read(f)));
  for (const key of ['id', 'start_url', 'scope', 'display', 'icons']) assert.deepEqual(ru[key], en[key]);
  assert.deepEqual([ru.lang, en.lang], ['ru', 'en']);
  for (const { src, sizes } of ru.icons) {
    const png = fs.readFileSync(path.join(root, src)); // ширина и высота в заголовке PNG
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes, src);
  }
  const Calc = require('./load.js');
  for (const { url } of [...ru.shortcuts, ...en.shortcuts]) assert.equal(Calc.ui.sectionOf(url.split('#')[1]), url.split('#')[1]);
});
