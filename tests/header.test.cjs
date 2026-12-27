const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');

function loadPicker() {
  const start = source.indexOf('  function pickActiveSection(');
  const end = source.indexOf('  /* ---------- هدر کپسولی');
  assert.ok(start > 0 && end > start, 'pickActiveSection should stay a standalone helper');
  const context = vm.createContext({});
  vm.runInContext(source.slice(start, end) + '\nthis.pick = pickActiveSection;', context);
  return context.pick;
}

const pick = loadPicker();
const tops = [
  { id: 'hero', top: 0 },
  { id: 'about', top: 1200 },
  { id: 'services', top: 2600 },
  { id: 'contact', top: 9000 },
];

test('the active nav section follows the scroll probe', () => {
  assert.equal(pick(tops, 300, false, 'hero'), 'hero');
  assert.equal(pick(tops, 1300, false, 'hero'), 'about');
  assert.equal(pick(tops, 2650, false, 'hero'), 'services');
  assert.equal(pick(tops, 100, false, 'hero'), 'hero');
});

test('section boundaries are inclusive, so the pill never lags one section behind', () => {
  assert.equal(pick(tops, 1200, false, 'hero'), 'about');
  assert.equal(pick(tops, 2599, false, 'hero'), 'about');
  assert.equal(pick(tops, 8999, false, 'hero'), 'services');
  assert.equal(pick(tops, 9000, false, 'hero'), 'contact');
});

test('scrolling to the very bottom always highlights the last section', () => {
  assert.equal(pick(tops, 9100, true, 'hero'), 'contact');
  assert.equal(pick([{ id: 'hero', top: 0 }, { id: 'works', top: 500 }], 600, true, 'hero'), 'works');
});

test('sections that are missing from the page are skipped instead of breaking the spy', () => {
  const withHoles = [
    { id: 'hero', top: 0 },
    { id: 'services', top: null },
    { id: 'works', top: 800 },
    { id: 'contact', top: undefined },
  ];
  assert.equal(pick(withHoles, 900, false, 'hero'), 'works');
  assert.equal(pick(withHoles, 900, true, 'hero'), 'works');
  assert.equal(pick([], 900, false, 'hero'), 'hero');
});

test('the fixed header is the exact RASSA liquid-glass bar', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const nav = css.match(/\.navbar \{[^}]*\}/);
  assert.ok(nav, '.navbar block should exist');
  assert.match(nav[0], /height:\s*68px/);
  assert.match(nav[0], /border-radius:\s*16px/);
  assert.match(nav[0], /width:\s*97%/);                                // real RASSA width ladder base
  assert.match(css, /@media \(min-width: 1152px\) \{ \.navbar \{ width: 83%; \} \}/); // xll rung
  assert.match(css, /\.navbar \.navbar-bg \{[^}]*#11151BCC/);        // real glass layer tint
  assert.match(css, /backdrop-filter:\s*blur\(3\.5px\)/);           // fallback tint blur
  assert.match(css, /backdrop-filter:\s*url\(#miim-nav-glass\)/);    // SVG refraction layer
  assert.match(html, /--hole-r:43px/);                                  // real hole vars from the source header
  assert.match(html, /--item-hole-r:20px/);
  assert.match(html, /class="navbar-bg absolute inset-0/);              // verbatim RASSA layer markup
  assert.match(html, /Image\/Navbar-light\.webp/);                    // real caret glow asset
  assert.match(css, /font-family: "Peyda"/);                            // real header fonts
  assert.match(css, /font-family: "Rokh"/);
  const pill = css.match(/\.navbar \.nav__pill \{[^}]*\}/);
  assert.ok(pill, '.nav__pill block should exist');
  assert.match(pill[0], /display:\s*none/);                            // RASSA shows no pill background
  assert.doesNotMatch(pill[0], /ease-spring/);
  assert.match(css, /\.navbar \.nav__link:hover \{ color: #EFF2F8; \}/);
  assert.match(css, /\.nav__link\.is-active \{[^}]*background-clip: text/); // gradient active text
});

test('anchor targets keep the floating header from covering section titles', () => {
  assert.match(css, /scroll-margin-top:\s*var\(--header-offset/);
  assert.match(source, /--header-offset/, 'script.js should measure the live header height');
});

test('the header spies on scroll once per animation frame and never reads layout there', () => {
  const spy = source.slice(source.indexOf('const spy = () => {'), source.indexOf('const queueSpy ='));
  assert.ok(spy.length > 0);
  assert.doesNotMatch(spy, /getBoundingClientRect|scrollHeight|offsetWidth|offsetTop/);
  assert.match(source, /function requestAnimationFrame|requestAnimationFrame\(spy\)/);
});

test('narrow screens get the RASSA hamburger bar with a centered logo badge', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /nav__toggle/);                                     // real RASSA mobile button
  assert.match(html, /id="nav-toggle"[^>]*aria-expanded="false"/);
  assert.match(html, /id="nav-mobile-menu"/);
  assert.equal((html.match(/class="nav__mlink/g) || []).length, 6); // drawer mirrors the six links
  assert.match(css, /\.navbar \.hidden \{ display: none; \}/);        // menu hidden below xll
  assert.match(css, /\.xll\\:hidden \{ display: none; \}/);          // real toggle hides at xll
  assert.match(css, /\.navbar \.size-\\\[85px\\\] \{ width: 85px/); // centered 85px logo badge (mobile)
  assert.match(css, /\.navbar \.nav__brand \{/);                       // badge disc
  assert.match(html, /size-\[85px\] md:size-\[100px\]/); // real badge size classes
  assert.match(source, /nav-toggle/);                                    // drawer wiring in the spy init
  assert.doesNotMatch(css, /--open/);
});

test('the sliding pill follows a link onto a second row', () => {
  assert.match(source, /y: link\.offsetTop/);
  assert.match(source, /translate\(\$\{box\.x\}px, \$\{box\.y\}px\)/);
});

test('backdrop blur stays confined to the header glass material', () => {
  const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /backdrop-filter:\s*blur/.test(m[2]));
  assert.ok(blocks.length >= 3 && blocks.length <= 8, `expected only header glass blocks, found ${blocks.length}`);
  for (const m of blocks) {
    const selector = m[1].replace(/\/\*[\s\S]*?\*\//g, '');
    for (const part of selector.split(',').map((p) => p.trim()).filter(Boolean)) {
      assert.match(part, /^(\.navbar \.[\w-]+|\.nav__mobile-menu)$/, `blur only on header glass, found: ${part}`);
    }
  }
});

test('decorative keyframes never animate layout properties', () => {
  const sheen = css.match(/@keyframes btn-sheen \{[^}]*\}[^}]*\}/);
  assert.ok(sheen);
  assert.doesNotMatch(sheen[0], /\bleft:/);
  assert.match(sheen[0], /transform/);
});

test('the scroll loop never measures the marquee during a frame', () => {
  const loop = source.slice(source.indexOf('const frame = () => {'), source.indexOf('const start = () => {'));
  const code = loop.replace(/\/\/.*$/gm, '');   // comments mention the old read on purpose
  assert.doesNotMatch(code, /scrollWidth/);
  assert.match(source, /measureMarquee/);
});

test('off-screen sections have their animation budget released', () => {
  assert.match(source, /data-motion-paused/);
  assert.match(source, /function initMotionBudget\(\)/);
  assert.match(css, /\[data-motion-paused\] \*[\s\S]*animation-play-state: paused/);
});
