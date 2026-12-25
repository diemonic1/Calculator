'use strict';
// Снимает скриншоты калькулятора на демо-данных и перезаписывает C1.png … в папке назначения.
//
//   node tools/screenshots/shoot.js [--out папка] [--only C1,C5]
//
// Браузер (Edge или Chrome; другой — в переменной BROWSER) запускается без окна и со своим временным профилем: настройки и
// вкладки пользователя не затрагиваются. Зависимостей нет: браузером управляем напрямую, протоколом DevTools.
// Язык всегда английский. Что на кадрах — в demo.js. Старые файлы заменяются, только когда сняты все кадры.
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const root = path.join(__dirname, '..', '..');
const shots = require('./demo.js');

const option = (name) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? undefined : process.argv[i + 1]; };
const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });
const TOGETHER = 3, LIMIT = 15000; // кадров сразу; мс на один шаг

function browserPath() {
  const { ProgramFiles: a = '', 'ProgramFiles(x86)': b = '', LOCALAPPDATA: c = '' } = process.env;
  const known = [process.env.BROWSER, ...[b, a].map((d) => path.join(d, 'Microsoft/Edge/Application/msedge.exe')), ...[a, b, c].map((d) => path.join(d, 'Google/Chrome/Application/chrome.exe')),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'];
  const found = known.find((file) => file && fs.existsSync(file));
  if (!found) throw new Error('Не найден Edge или Chrome. Путь к браузеру можно задать в переменной BROWSER.');
  return found;
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
function serve() {
  const server = http.createServer((request, answer) => {
    const file = path.join(root, decodeURIComponent(new URL(request.url, 'http://x').pathname));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { answer.writeHead(404).end(); return; }
    answer.writeHead(200, { 'Content-Type': `${TYPES[path.extname(file)] ?? 'text/plain'}; charset=utf-8` });
    fs.createReadStream(file).pipe(answer);
  });
  return new Promise((done) => { server.listen(0, '127.0.0.1', () => done(server)); });
}

// Протокол DevTools: send(метод, параметры, вкладка)
async function connect(address) {
  const socket = new WebSocket(address), waiting = new Map();
  let last = 0;
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = () => fail(new Error('Браузер не отвечает')); });
  socket.onmessage = ({ data }) => {
    const { id, result, error } = JSON.parse(data), w = waiting.get(id);
    if (!w) return;
    waiting.delete(id);
    if (error) w.fail(new Error(error.message)); else w.done(result);
  };
  socket.onclose = () => { for (const w of waiting.values()) w.fail(new Error('Браузер закрылся')); waiting.clear(); };
  return (method, params = {}, sessionId) => new Promise((done, fail) => {
    waiting.set(++last, { done, fail });
    socket.send(JSON.stringify({ id: last, method, params, sessionId }));
  });
}

// ---- Выполняется в странице ----
function before(saved) { // до скриптов калькулятора
  for (const [key, value] of Object.entries(saved)) localStorage.setItem(`calculator.${key}`, JSON.stringify(value));
  document.addEventListener('DOMContentLoaded', () => { // мигающий курсор и движение на кадр не попадают
    const style = document.createElement('style');
    style.textContent = '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }';
    document.head.append(style);
  });
}
const ACTS = {
  async history() { document.querySelector('#keyboard button[aria-label="History"]').click(); },
  async open() {
    document.querySelector('#keyboard button[aria-label="History"]').click();
    await new Promise((done) => { setTimeout(done, 300); });
    document.querySelector('.past').click();
  },
  async prices({ prices }) {
    for (let i = 0; i < prices.length; i++) {
      if (document.querySelectorAll('.product').length <= i) document.querySelector('.add').click();
      const inputs = document.querySelectorAll('.product')[i].querySelectorAll('input');
      prices[i].forEach((text, k) => { inputs[k].value = text; inputs[k].dispatchEvent(new Event('input', { bubbles: true })); });
    }
    document.activeElement.blur();
  },
};

async function shoot(send, base, name) {
  const { width, height, scale, phone = false, section = '', store = {}, theme = 'dark', act, prices } = shots[name];
  const saved = { settings: { theme, accent: '#eb1e77', angle: 'rad', language: 'en' }, ...store };
  if (saved.rates) saved.rates = { ...saved.rates, loaded: Date.now() }; // свежие: в сеть страница не пойдёт
  // У каждого кадра своё хранилище, как у отдельного пользователя
  const { browserContextId } = await send('Target.createBrowserContext');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const page = (method, params) => send(method, params, sessionId);
  async function run(expression) {
    const { result, exceptionDetails } = await page('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(`${name}: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
    return result.value;
  }
  await page('Page.enable');
  await page('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: phone });
  if (phone) await page('Emulation.setTouchEmulationEnabled', { enabled: true });
  await page('Emulation.setLocaleOverride', { locale: 'en-US' });
  await page('Emulation.setFocusEmulationEnabled', { enabled: true });
  await page('Page.addScriptToEvaluateOnNewDocument', { source: `(${before})(${JSON.stringify(saved)})` });
  await page('Page.navigate', { url: `${base}/Calculator.html${section && `#${section}`}` });
  for (const stop = Date.now() + LIMIT; !await run('location.protocol === "http:" && document.readyState === "complete" && !!document.querySelector("#keyboard button")'); await sleep(100)) {
    if (Date.now() > stop) throw new Error(`${name}: страница не открылась`);
  }
  await run('document.fonts.ready.then(() => 0)');
  if (act) await run(`(${ACTS[act].toString().replace(/^async \w+/, 'async function')})(${JSON.stringify({ prices })})`);
  // Ждём, пока картинка перестанет меняться: ответ и точки на графике считаются в фоне
  let last = '', since = Date.now();
  for (const stop = Date.now() + LIMIT; ; await sleep(250)) {
    const { data } = await page('Page.captureScreenshot', { format: 'png' });
    if (data !== last) { last = data; since = Date.now(); } else if (Date.now() - since > 1500) break;
    if (Date.now() > stop) throw new Error(`${name}: картинка всё время меняется`);
  }
  await send('Target.disposeBrowserContext', { browserContextId });
  return Buffer.from(last, 'base64');
}

async function main() {
  const out = path.resolve(option('out') ?? path.join(root, 'screenshots'));
  const names = option('only')?.split(',') ?? Object.keys(shots);
  for (const name of names) if (!shots[name]) throw new Error(`Нет такого кадра: ${name}`);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'calculator-shots-')), server = await serve();
  const browser = spawn(browserPath(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore', windowsHide: true });
  const gone = new Promise((done) => { browser.once('exit', done); browser.once('error', done); });
  let send = null;
  try {
    const file = path.join(profile, 'DevToolsActivePort');
    for (const stop = Date.now() + LIMIT; !fs.existsSync(file) || !fs.readFileSync(file, 'utf8').includes('\n'); await sleep(100)) if (Date.now() > stop) throw new Error('Браузер не запустился');
    const [port, address] = fs.readFileSync(file, 'utf8').split('\n');
    send = await connect(`ws://127.0.0.1:${port}${address.trim()}`);
    const images = new Map(), queue = [...names], base = `http://127.0.0.1:${server.address().port}`;
    await Promise.all(Array.from({ length: TOGETHER }, async () => { while (queue.length) { const name = queue.shift(); images.set(name, await shoot(send, base, name)); } }));
    fs.mkdirSync(out, { recursive: true });
    for (const name of names) {
      fs.writeFileSync(path.join(out, `${name}.png`), images.get(name));
      console.log(`${name}.png ${Math.round(images.get(name).length / 1024)} КБ`);
    }
  } finally {
    server.close();
    server.closeAllConnections();
    if (send) await send('Browser.close').catch(() => {}); else browser.kill();
    await Promise.race([gone, sleep(5000)]);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
