'use strict';
// Публикует собранный APK релизом на GitHub: node android/publish.js описание.md [--dry-run]
//
// Устроено как publish-release.ps1 в SourceGit. Вход в GitHub тот же, что у git push (git credential fill), сайт и GitHub CLI не нужны;
// другой токен можно задать в GH_TOKEN. Релиз создаётся черновиком и открывается только после загрузки и сверки файла.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const REPO = 'diemonic1/Calculator', API = `https://api.github.com/repos/${REPO}`;

const sha = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
function git(args, options = {}) {
  const run = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', ...options });
  if (run.status !== 0) throw new Error(`Ошибка команды: git ${args.join(' ')}\n${run.stderr}`);
  return run.stdout.trim();
}
function token() {
  if (process.env.GH_TOKEN) return process.env.GH_TOKEN;
  // без окон входа: если входа нет, лучше остановиться с понятной ошибкой
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' };
  const run = spawnSync('git', ['-C', root, 'credential', 'fill'], { input: 'protocol=https\nhost=github.com\n\n', encoding: 'utf8', env });
  const line = (run.stdout || '').split(/\r?\n/).find((l) => l.startsWith('password='));
  if (!line) throw new Error('Нет входа в GitHub. Выполни один раз git push или задай токен в переменной GH_TOKEN.');
  return line.slice(9);
}

async function main() {
  const dry = process.argv.includes('--dry-run'), notes = process.argv.slice(2).find((a) => !a.startsWith('--'));
  if (!notes) throw new Error('Укажи файл с описанием: node android/publish.js описание.md [--dry-run]');
  const body = fs.readFileSync(notes, 'utf8').trim();
  if (!body) throw new Error('Описание пустое.');

  // ---- APK: собран из текущих файлов и нужной версии ----
  const { version } = require('../package.json'), tag = `v${version}`, name = `Calculator-${version}.apk`, apk = path.join(__dirname, name);
  const output = path.join(__dirname, 'app/build/outputs/apk/release'), web = path.join(__dirname, 'app/src/main/assets/public');
  if (!fs.existsSync(apk)) throw new Error(`Нет android/${name}. Сначала собери: node android/build.js`);
  const built = JSON.parse(fs.readFileSync(path.join(output, 'output-metadata.json'), 'utf8')).elements[0].versionName;
  if (built !== version || sha(apk) !== sha(path.join(output, 'app-release.apk'))) throw new Error('APK не от последней сборки. Собери заново: node android/build.js');
  for (const file of git(['ls-files', 'css', 'js', 'vendor', 'icons']).split('\n')) {
    if (!fs.existsSync(path.join(web, file)) || sha(path.join(web, file)) !== sha(path.join(root, file))) throw new Error(`После сборки изменился ${file}. Собери заново: node android/build.js`);
  }

  // ---- Git: тег ставится на запушенный коммит ----
  if (git(['status', '--porcelain'])) throw new Error('Есть незакоммиченные изменения. Сначала закоммить и запушь их.');
  git(['fetch', '--quiet', 'origin', 'main']);
  const commit = git(['rev-parse', 'HEAD']);
  if (commit !== git(['rev-parse', 'origin/main'])) throw new Error('HEAD не совпадает с origin/main. Сначала запушь.');

  // ---- GitHub ----
  const headers = { Authorization: `Bearer ${token()}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'Calculator' };
  async function call(method, url, data, type = 'application/json') {
    const r = await fetch(url, { method, headers: data ? { ...headers, 'Content-Type': type } : headers, body: data && (Buffer.isBuffer(data) ? data : JSON.stringify(data)) });
    if (r.status === 404 && method === 'GET') return null;
    if (!r.ok) throw new Error(`GitHub: ${method} ${url} → ${r.status} ${await r.text()}`);
    return r.status === 204 ? null : r.json();
  }
  if (!(await call('GET', API))?.permissions?.push) throw new Error(`У этого входа нет права публиковать в ${REPO}.`);
  if (await call('GET', `${API}/git/ref/tags/${tag}`)) throw new Error(`Тег ${tag} на GitHub уже есть.`);
  console.log(`Релиз:   ${tag} (${REPO})\nФайл:    ${name}, ${(fs.statSync(apk).size / 1e6).toFixed(1)} МБ\nКоммит:  ${git(['log', '-1', '--format=%h %s'])}\nОписание:\n${body}\n`);
  if (dry) return console.log('Проверка пройдена, ничего не опубликовано.');

  const release = await call('POST', `${API}/releases`, { tag_name: tag, target_commitish: commit, name: `Calculator ${version}`, body, draft: true });
  try {
    const asset = await call('POST', `${release.upload_url.replace(/\{.*$/, '')}?name=${name}`, fs.readFileSync(apk), 'application/vnd.android.package-archive');
    if (asset.digest !== `sha256:${sha(apk)}`) throw new Error('Файл загрузился с ошибкой: не совпала контрольная сумма.');
    console.log('Опубликовано:', (await call('PATCH', release.url, { draft: false, make_latest: 'true' })).html_url);
  } catch (error) {
    // публикация могла пройти, даже если ответ не дошёл: удаляем только свой черновик
    const state = await call('GET', release.url).catch(() => null);
    if (state?.draft) { await call('DELETE', release.url); console.error('Релиз не опубликован, черновик удалён.'); }
    else console.error(`Проверь релиз вручную: https://github.com/${REPO}/releases`);
    throw error;
  }
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; });
