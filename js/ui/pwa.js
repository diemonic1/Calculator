'use strict';
// Установка как приложения: манифест на языке страницы и подключение sw.js.
//
//   Calc.ui.pwa(register)   вызвать register, когда можно и пора; сама регистрация написана в Calculator.html
//
// С диска (file://) service worker не бывает. На localhost он мешал бы разработке, отдавая прежние файлы: там он
// включается, только если в адресе есть ?pwa.
(function () {
  const manifest = document.querySelector('link[rel="manifest"]');
  const speak = () => { const file = Calc.i18n.lang === 'ru' ? 'manifest.webmanifest' : 'manifest.en.webmanifest'; if (manifest.getAttribute('href') !== file) manifest.setAttribute('href', file); };
  speak();
  Calc.ui.prefs.watch(speak);

  Calc.ui.pwa = function pwa(register) {
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http') || (local && !new URLSearchParams(location.search).has('pwa'))) return;
    // После загрузки: запас качается, когда страница уже готова. Не вышло — калькулятор работает как обычный сайт
    const start = () => register().catch((e) => console.warn(e));
    if (document.readyState === 'complete') start(); else window.addEventListener('load', start, { once: true });
  };
})();
