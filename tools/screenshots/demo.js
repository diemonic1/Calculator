'use strict';
// Что показано на скриншотах: содержимое разделов и список кадров. Снимает shoot.js.
//
// Содержимое кладётся в хранилище страницы до её открытия, в том же виде, в каком его пишет сам калькулятор: формулы
// разбирает и решает его же код. Разделы, которые ничего не хранят, заполняются в открытой странице (act).
const Calc = require('../../tests/load.js');
const { formula } = Calc.editor, { parse } = Calc.core;
const rows = (text) => formula.fromAst(parse(text));

// Задачи истории, последняя решённая сверху
function history(...tasks) {
  const area = new Map(), store = Calc.ui.storage(() => ({ getItem: (k) => area.get(k) ?? null, setItem: (k, v) => area.set(k, v), removeItem: (k) => area.delete(k) }));
  const list = Calc.ui.history(store);
  for (const text of tasks.reverse()) {
    const ast = parse(text);
    if (!list.add(rows(text), ast, Calc.engine.solve(ast, { angle: 'rad' }), 'rad')) throw new Error(`Не решено: ${text}`);
  }
  return list.list();
}
const graphs = (formulas, more = {}) => ({ items: formulas.map((text, i) => ({ id: i + 1, rows: rows(text).slice(0, 1), color: i, hidden: false })), sliders: {}, view: null, tangent: null, area: null, ...more });

// Настоящие курсы Банка России на 26.12.2026. Записаны здесь, чтобы кадр не зависел от сети и дня съёмки
const RATES = {
  date: '2026-12-26',
  list: Object.entries({ USD: [1, '81,904'], EUR: [1, '87,5963'], CNY: [1, '12,2364'], GBP: [1, '104,3211'], JPY: [100, '50,5893'], CHF: [1, '94,6539'], TRY: [10, '15,9158'], KZT: [100, '17,8351'], BYN: [1, '27,2387'], AED: [1, '22,302'], AUD: [1, '53,3932'], CAD: [1, '57,1197'], INR: [100, '88,2291'], PLN: [1, '19,716'], SEK: [10, '77,9232'], SGD: [1, '63,0516'] })
    .map(([code, [nominal, value]]) => ({ code, name: code, nominal, value })),
};

const TASKS = ['x^2-5x+6=0', 'sin(x)=1/2', 'int(x^2, x, 0, 3)', 'x+y=5; x*y=6', '(x-1)/(x+2)>=0', 'lim((1+1/x)^x, x, inf)', 'sqrt(12)+sqrt(27)', 'log(2, x)=5'];
const task = (text) => ({ store: { history: history(text) }, act: 'open' }); // задача из истории, нажатая как пользователем
const CURVES = graphs(['y=x^2-3', 'y=2sin(x)', 'x^2+y^2=9'], { area: { id: 1, from: -1, to: 2, other: 2 } });
const PRICES = [['249', '500'], ['429', '1000'], ['399', '900'], ['179', '330']];

const DESKTOP = { width: 1440, height: 900, scale: 1.5 }, PHONE = { width: 390, height: 844, scale: 2, phone: true };
module.exports = {
  C1: { ...DESKTOP, ...task('int(x*e^x, x)') },
  C2: { ...DESKTOP, section: 'graphs', store: { graphs: CURVES } },
  C3: { ...DESKTOP, section: 'graphs', store: { graphs: CURVES }, theme: 'light' },
  C4: { ...DESKTOP, ...task('x+y=5; x*y=6') },
  C5: { ...DESKTOP, section: 'prices', act: 'prices', prices: PRICES },
  C6: { ...DESKTOP, section: 'converter', store: { converter: { kind: 'length', pairs: { length: { a: 'mi', b: 'km', text: '26.2' } } } } },
  C7: { ...DESKTOP, section: 'currency', store: { rates: RATES, currency: { a: 'USD', b: 'EUR', text: '100' } } },
  C8: { ...DESKTOP, section: 'screens' },
  C9: { ...PHONE, ...task('x^2-5x+6=0') },
  C10: { ...PHONE, section: 'graphs', store: { graphs: CURVES } },
  C11: { ...PHONE, store: { history: history(...TASKS) }, act: 'history' },
  C12: { ...PHONE, ...task('sin(x)=1/2') },
};
