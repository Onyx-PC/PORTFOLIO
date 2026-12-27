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
  const nav = css.match(/\.nav \{[^}]*\}/);
  assert.ok(nav, '.nav block should exist');
  assert.match(nav[0], /height:\s*68px/);
  assert.match(nav[0], /border-radius:\s*16px/);
  assert.match(nav[0], /backdrop-filter:\s*blur\(3\.5px\)/);       // fallback tint blur
  assert.match(css, /backdrop-filter:\s*url\(#miim-nav-glass\)/); // SVG refraction layer
  assert.match(css, /\.nav::before \{[^}]*#11151BCC/);
  const pill = css.match(/\.nav__pill \{[^}]*\}/);
  assert.ok(pill, '.nav__pill block should exist');
  assert.match(pill[0], /opacity:\s*0\s*!important/); // RASSA shows no pill background
  // An overshooting spring on width+transform made the pill wobble between links.
  assert.doesNotMatch(pill[0], /ease-spring/);
  assert.match(css, /\.nav__link:hover \{ color: #45D5C6; \}/);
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
  assert.match(html, /class="nav__tool nav__toggle"/);       // hamburger button (mobile only)
  assert.match(html, /id="nav-toggle"[^>]*aria-expanded="false"/);
  assert.match(html, /id="nav-mobile-menu"/);
  assert.equal((html.match(/class="nav__mlink/g) || []).length, 6); // drawer mirrors the six links
  const mobile = css.slice(css.indexOf('@media (max-width: 1151px)'));
  assert.match(mobile, /\.nav__toggle \{[^}]*display:\s*inline-flex/);
  assert.match(mobile, /\.nav__menu \{[^}]*display:\s*none/);
  assert.match(mobile, /\.nav__brand \{[^}]*position:\s*absolute/); // logo badge centered, overlapping
  assert.match(css, /\.nav__link \{[\s\S]*?font-size: clamp\(/);   // sizes scale with the viewport
  assert.match(css, /\.nav__brand \{\s*width: clamp\(/);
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
      assert.match(part, /^\.nav(__[\w-]+)?( li)?(::before|::after)?$/, `blur only on header glass, found: ${part}`);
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
