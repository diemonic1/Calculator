# Calculator

A scientific calculator that runs entirely in the browser: exact arithmetic, equations, inequalities, systems, calculus and graphs. You type a problem the way it looks on paper and the answer appears as you type.

[![license](https://img.shields.io/github/license/diemonic1/Calculator.svg)](LICENSE)
[![latest](https://img.shields.io/github/v/release/diemonic1/Calculator.svg)](https://github.com/diemonic1/Calculator/releases/latest)
[![downloads](https://img.shields.io/github/downloads/diemonic1/Calculator/total)](https://github.com/diemonic1/Calculator/releases)

**[Open the calculator](https://bodaiot.github.io/Calculator/Calculator.html)** or [download the Android app](https://github.com/diemonic1/Calculator/releases/latest)

It is written in plain HTML, CSS and JavaScript. There is no build step, no framework, no server and nothing to install. The interface is inspired by Photomath, but there is no camera input and there are no step-by-step solutions.

## Screenshots

![Graphs with intersection points and the area between two curves](./screenshots/C2.png)

| ![Integral in the calculator](./screenshots/C1.png) | ![Graphs, light theme](./screenshots/C3.png) |
|---|---|
| ![System of equations](./screenshots/C4.png) | ![Price comparison](./screenshots/C5.png) |
| ![Unit converter](./screenshots/C6.png) | ![Currencies](./screenshots/C7.png) |

![Screen size comparison](./screenshots/C8.png)

| ![Equation on a phone](./screenshots/C9.png) | ![Graphs on a phone](./screenshots/C10.png) | ![History on a phone](./screenshots/C11.png) | ![Trigonometric equation on a phone](./screenshots/C12.png) |
|---|---|---|---|

## Contents

- [Screenshots](#screenshots)
- [Features](#features)
- [Examples](#examples)
- [What is not there yet](#what-is-not-there-yet)
- [Running it](#running-it)
- [How answers are checked](#how-answers-are-checked)
- [What it uses](#what-it-uses)
- [Project structure](#project-structure)
- [Tests](#tests)
- [Contributing](#contributing)
- [License](#license)

## Features

### Calculator

- **Arithmetic:** fractions, mixed numbers, powers, roots of any degree, percentages, absolute value, factorial. Results are exact, with a decimal form next to them.
- **Functions:** logarithms with any base, all trigonometric, inverse trigonometric and hyperbolic functions. Radians or degrees, including minutes and seconds.
- **Equations:** polynomial, rational, irrational, exponential, logarithmic and trigonometric. Periodic answers are written as series. If there are no real roots, complex ones are shown separately.
- **Inequalities and systems:** press Enter to add another line. Systems can mix equations and inequalities.
- **Equations with parameters:** when the answer depends on a letter, it is split into cases.
- **Calculus:** derivatives of any whole order, indefinite, definite and improper integrals, two-sided and one-sided limits. Divergent integrals and limits that do not exist are reported as such.
- **True or false:** a statement such as `2 + 2 = 4` is checked.

### Graphs

- Functions `y = f(x)`, equations such as `x² + y² = 9`, shaded inequalities and points you can drag. Up to 20 formulas at once.
- A slider with animation for every letter in a formula.
- Intersection points, zeros and turning points are found automatically, with exact values where the solver can find them.
- Tangent line at a point, area under a curve or between two curves.
- Export to PNG. Your graphs are still there the next time you open the page.

### Other tools

| Section | What it does |
|---|---|
| Price comparison | Finds the best deal among items with different package sizes |
| Converter | Length, mass, speed, time, temperature, area, volume, data, pressure, energy, power and angle |
| Currencies | Converts at the Bank of Russia rates and keeps the last loaded rates for offline use |
| Screens | Compares screen sizes and pixel density, fits an image into a frame, shows and tests your own screen |

### Interface

- On-screen keyboard with extra options on long press, and full support for a regular keyboard.
- Layouts for phones and desktops, portrait and landscape.
- Light and dark themes, a custom accent color.
- English and Russian, chosen from the browser language or in the settings.
- History of the last 100 problems. Tap one to bring it back.
- A tooltip for every key.
- Can be installed as an app from the browser menu. After the first visit it opens without an internet connection and updates together with the site.

History, settings and graphs are stored only in your browser (`localStorage`). The only network request, apart from loading the page itself, is for currency rates.

## Examples

| Problem | Answer |
|---|---|
| `d/dx xˣ` | `xˣ(ln x + 1)` |
| `∫ x·eˣ dx` | `x·eˣ − eˣ + C` |
| `∫ dx/x` from −1 to 1 | The integral diverges |
| `∫ xⁿ dx` from 0 to 1 | `1/(n + 1)` for `n > −1`, diverges for `n ≤ −1` |
| `lim (1 + 1/x)ˣ`, `x → ∞` | `e` |
| `lim 1/x`, `x → 0` | The limit does not exist: −∞ from the left, ∞ from the right |
| `y = x² − 3` | `x = −√(y + 3)`, `x = √(y + 3)` |

## What is not there yet

These keys are visible but greyed out:

- arrangements, permutations, combinations and the binomial coefficient
- sums `Σ`, sequences and lists
- entering complex numbers (complex roots do appear in answers)
- matrices and determinants
- user-defined functions `f(x)` and `f(x, y)`
- differential equations

Known gaps in what already works:

- some equations and inequalities with several letters, or with no closed formula for the roots, such as `x⁵ + ax + 1 = 0`
- some integrals, such as `∫ |sin x| dx`, and antiderivatives that are not elementary functions
- in graphs: geometric constructions with the mouse, parametric and polar curves, tangents to implicit curves

The calculator says that it could not solve the problem instead of guessing.

Not planned: camera input and step-by-step solutions.

The interface has been tested in desktop Chromium, including emulated phone sizes. Installation and offline mode work on iPhone and Android. The rest has not been tested systematically on real phones, in Safari or in Firefox yet. The full list is in [TODO.md](TODO.md) (in Russian).

## Running it

The service worker is off on `localhost`, so that it does not serve old files during development. To try it there, add `?pwa` to the address.

Clone the repository and serve the folder with any static server:

```sh
git clone https://github.com/diemonic1/Calculator.git
cd Calculator
python -m http.server 8123
```

Then open <http://localhost:8123/Calculator.html>.

The page is also designed to open directly from disk with a double click. In that case the browser may block Web Workers, so long calculations run on the main thread.

### Android app

`android/` is a small [Capacitor](https://capacitorjs.com) wrapper with all files inside the APK, so the app starts without the site. It does not update together with the site: build and install a new APK instead.

You need Node.js, any recent Java and the Android SDK with platform 36 and build tools 36.0.0 (Android Studio installs it). Put the SDK path in `android/local.properties` or `ANDROID_HOME`. Gradle and JDK 21 are downloaded automatically.

```sh
npm install --prefix android   # once, downloads Capacitor
node android/build.js --online # later runs work without --online
```

The result is `android/Calculator-<version>.apk`, signed with the local debug key. To sign with your own key, copy `android/keystore.properties.example` to `android/keystore.properties` (it is not in git). An APK signed with another key does not install over an existing app.

To publish your own copy, put the folder on any static hosting, such as GitHub Pages.

## How answers are checked

A wrong answer is considered worse than no answer. The computer algebra library is only one source of candidates. Results are checked against a separate numeric evaluator, which has its own implementation of every function. If double precision is not enough, the check is repeated with higher precision. An answer that fails the check is not shown.

Calculations run in a Web Worker with a time limit of four seconds, so the page stays responsive.

## What it uses

The libraries are already included in `vendor/`, so there is nothing to download.

| Component | Used for | License |
|---|---|---|
| [nerdamer](https://github.com/jiggzson/nerdamer) 2.1 | Symbolic algebra | Apache-2.0 |
| [decimal.js](https://github.com/MikeMcl/decimal.js) 10.6, bundled with nerdamer | Decimal arithmetic | MIT |
| [JSXGraph](https://jsxgraph.org) 1.14.4 | Graph area | MIT (dual-licensed, used here under MIT) |
| [Roboto](https://github.com/googlefonts/roboto-classic) | Font | SIL OFL 1.1 |

Exact fractions, roots and polynomials, equation and inequality solving, case analysis, limits, much of the integration, the formula editor and formula rendering (SVG) are the project's own code. Currency rates come from the Bank of Russia through [cbr-xml-daily.ru](https://www.cbr-xml-daily.ru/).

## Project structure

```
Calculator.html   the page and the list of scripts
sw.js             service worker: offline copy of the page
manifest.*        app name, icons and shortcuts in Russian and English
css/              styles
js/core/          expression tree, parser, printer, independent numeric evaluator
js/engine/        solvers: arithmetic, equations, inequalities, systems, calculus
js/editor/        formula input: cursor, templates, key commands
js/tools/         logic of the other sections: graphs, prices, units, currencies, screens
js/ui/            everything that draws on the screen
js/i18n/          interface texts in Russian and English
js/worker.js      runs the solver in a Web Worker
vendor/           third-party libraries and fonts
tests/            tests
docs/             architecture, interface and acceptance notes (in Russian)
android/          Capacitor wrapper that builds the Android app
screenshots/      pictures for this file
tools/            helper scripts: cache-busting versions and screenshots
```

`js/core`, `js/engine`, `js/editor` and `js/tools` do not touch the DOM, so they run in Node as they are. Scripts are ordinary `<script>` files sharing one `Calc` namespace. ES modules are avoided because they do not work when the page is opened from disk.

## Tests

You need Node.js 22 or newer. There are no packages to install.

```sh
npm test
```

The suite has more than 400 tests and takes about a minute. It includes problems with known answers and generated problems whose answers are known by construction. To run ten times as many generated problems, set `CALC_CASES=10`.

After changing anything in `css/`, `js/` or `vendor/`, run `npm run version`. It updates the `?v=` marks in `Calculator.html` and `sw.js`, so browsers do not mix old and new files. A test checks that you did.

## Updating the screenshots

On Windows run `tools\screenshots\make-screenshots.bat`, on other systems `node tools/screenshots/shoot.js`. The script starts Edge or Chrome without a window and with a temporary profile, fills every section with demo data and overwrites `screenshots/C1.png` to `C12.png`. What each picture shows is described in `tools/screenshots/demo.js`.

## Contributing

- Code comments and internal documents are in Russian, identifiers are in English.
- Start with [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- When you find a bug, add a failing test first, then fix it.
- Interface texts live in `js/i18n/ru.js` and `js/i18n/en.js`, and both files must have the same keys.

## License

[MIT](LICENSE) © 2026 diemonic1

Third-party components in `vendor/` keep their own licenses, listed [above](#what-it-uses).
