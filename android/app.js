'use strict';
// Подключается только в приложении для Android (android/build.js), сразу после js/ui/theme.js.
// Заменяет то, чего встроенный браузер приложения не умеет: скачивание, полный экран, цвет полос системы.
(function () {
  const native = (plugin, method, options) => window.Capacitor.nativePromise(plugin, method, options).catch((e) => console.error(e));

  // Полосы системы того же цвета, что шапка; значки на них видны и в светлой, и в тёмной теме
  const meta = document.querySelector('meta[name="theme-color"]');
  function paint() {
    const color = meta.content;
    if (!/^#[0-9a-f]{6}$/i.test(color)) return;
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    native('SystemBars', 'setStyle', { style: r * 0.3 + g * 0.59 + b * 0.11 < 128 ? 'DARK' : 'LIGHT' }).then(() => native('Shell', 'paint', { color }));
  }
  new MutationObserver(paint).observe(meta, { attributes: true, attributeFilter: ['content'] });
  paint();

  // Скачивание картинки: страница нажимает ссылку blob:, а браузер приложения такие не скачивает
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!this.download || !this.href.startsWith('blob:')) { click.call(this); return; }
    const name = this.download;
    fetch(this.href).then((r) => r.blob()).then((blob) => {
      const reader = new FileReader();
      reader.onload = () => native('Shell', 'save', { name, type: blob.type, data: reader.result.split(',')[1] });
      reader.readAsDataURL(blob);
    }).catch((e) => console.error(e));
  };

  // Полный экран: достаточно убрать полосы системы, пока элемент на странице
  Element.prototype.requestFullscreen = async function () {
    native('SystemBars', 'hide', {});
    const watch = new MutationObserver(() => { if (!this.isConnected) { watch.disconnect(); native('SystemBars', 'show', {}); } });
    watch.observe(document.body, { childList: true, subtree: true });
  };
})();
