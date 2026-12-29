'use strict';
// Service worker: калькулятор открывается без интернета, а с интернетом всегда берётся свежая страница.
// Подключает js/ui/pwa.js. Обе константы ставит npm run version: новый PAGE — браузер видит новый файл и обновляет запас.
//
// - Запас скачивается целиком при установке. Не скачалось что-то одно — остаётся прежний запас, целый.
// - Страница: сначала сеть. Сервер сломан или молчит WAIT мс — страница из запаса, а новая придёт к следующему запуску.
//   Устройство само говорит, что сети нет, — запас сразу: Android иначе держит запрос, и запуск ждал бы весь WAIT.
// - Файлы страницы: из запаса, если адрес совпал вместе с ?v=…, иначе из сети. В запас по ходу работы ничего не пишется,
//   поэтому страница и файлы в нём всегда одной версии.
// - Новый service worker не выгоняет прежний, а ждёт, пока закроют открытые страницы: их запас ещё нужен.
// - Курсы валют и всё с чужих адресов идёт мимо: у раздела «Валюты» своё хранение.
const FILES = '33428355'; // ?v=… файлов страницы
const PAGE = '57e97ebf'; // отпечаток страницы, шрифтов, значков и манифестов
const PREFIX = 'calculator-', NAME = PREFIX + PAGE, WAIT = 1000;
const LINES = 6, TRIES = 4, REST = 1000; // одновременных загрузок; попыток на файл; мс перед второй попыткой, дальше дольше
const HTML = 'Calculator.html';
const EXTRA = [ // этих файлов нет в разметке или они без номера
  `js/worker.js?v=${FILES}`, `vendor/jsxgraph/jsxgraphcore.js?v=${FILES}`,
  'vendor/fonts/roboto-cyrillic-wght-normal.woff2', 'vendor/fonts/roboto-latin-wght-italic.woff2', 'vendor/fonts/roboto-latin-wght-normal.woff2',
  'vendor/fonts/roboto-math-wght-normal.woff2', 'vendor/fonts/roboto-symbols-wght-normal.woff2',
  'icons/favicon.ico', 'icons/icon-32.png', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
  'manifest.webmanifest', 'manifest.en.webmanifest',
];
const at = (file) => new URL(file, self.registration.scope).href;
async function fresh(file) {
  for (let left = TRIES - 1; ; left--) {
    // no-cache: спросить сервер, не изменился ли файл, а не верить кешу браузера
    const answer = await fetch(at(file), { cache: 'no-cache' }).catch((e) => { if (!left) throw e; return null; });
    if (answer?.ok) return answer;
    if (!left) throw new Error(`${file}: ${answer.status}`);
    await new Promise((done) => { setTimeout(done, REST * (TRIES - left)); });
  }
}
// Файлов около сотни: на все сразу GitHub Pages иногда отвечает 503, поэтому берём понемногу
async function each(files, run) {
  const queue = [...files];
  await Promise.all(Array.from({ length: LINES }, async () => { while (queue.length) await run(queue.shift()); }));
}

async function store() {
  const page = await fresh(HTML), html = await page.clone().text();
  const linked = [...html.matchAll(/(?:src|href)="([^"?]+\?v=([^"]*))"/g)];
  // Сайт обновляется не мгновенно: страница могла прийти от другой версии. Тогда попробуем в следующий раз
  if (!linked.length || linked.some(([, , v]) => v !== FILES)) throw new Error('страница другой версии');
  const files = [...linked.map(([, file]) => file), ...EXTRA], answers = new Map();
  await each(files, async (file) => { answers.set(file, await fresh(file)); });
  const cache = await caches.open(NAME);
  await Promise.all([cache.put(at(HTML), page), ...files.map((file) => cache.put(at(file), answers.get(file)))]);
}
async function forget() {
  for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== NAME) await caches.delete(name); // чужие запасы на том же домене не трогаем
}
const stored = async (url) => { try { return await (await caches.open(NAME)).match(url); } catch { return undefined; } }; // хранилище сломано — работаем по сети

async function page(request) {
  if (self.navigator.onLine === false) { const saved = await stored(at(HTML)); if (saved) return saved; }
  let timer = 0;
  // По адресу, а не самим запросом: запрос перехода браузеры повторяют по-разному
  const net = fetch(request.url, { cache: 'no-cache' }).then((answer) => (answer.status < 500 ? answer : null), () => null);
  const late = new Promise((done) => { timer = setTimeout(done, WAIT, null); });
  const answer = await Promise.race([net, late]);
  clearTimeout(timer);
  return answer ?? await stored(at(HTML)) ?? await net ?? Response.error();
}

self.addEventListener('install', (e) => e.waitUntil(store()));
self.addEventListener('activate', (e) => e.waitUntil(forget()));
self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') { if (url.origin + url.pathname === at(HTML)) e.respondWith(page(request)); return; }
  e.respondWith(stored(request.url).then((found) => found ?? fetch(request)));
});
