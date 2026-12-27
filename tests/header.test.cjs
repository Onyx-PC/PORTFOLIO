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

test('the fixed header uses a liquid-glass material', () => {
  const nav = css.match(/\.nav \{[^}]*\}/);
  assert.ok(nav, '.nav block should exist');
  assert.match(nav[0], /backdrop-filter:\s*blur\([^)]*\)\s*saturate/);
  assert.match(nav[0], /var\(--glass-bg\)/);
  assert.match(nav[0], /blur\(22px\) saturate\(180%\)/);  // balanced frosted blur, site-tinted
  const pill = css.match(/\.nav__pill \{[^}]*\}/);
  assert.ok(pill, '.nav__pill block should exist');
  assert.match(pill[0], /backdrop-filter:\s*blur/);
  assert.match(pill[0], /rgba\(250, 224, 162, 0\.34\)/);  // gold glass tint from the site palette
  // An overshooting spring on width+transform made the pill wobble between links.
  assert.doesNotMatch(pill[0], /ease-spring/);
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

test('the header strip wraps on narrow screens instead of scrolling sideways', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /nav__toggle/);                 // no hamburger, the real header stays
  const menu = css.match(/\.nav__menu \{[^}]*\}/)[0];
  assert.match(menu, /flex-wrap: wrap/);
  assert.doesNotMatch(menu, /overflow-x: auto/);
  assert.match(css, /\.nav__link \{[\s\S]*?font-size: clamp\(/);   // sizes scale with the viewport
  assert.match(css, /\.nav__brand \{\s*width: clamp\(/);
  // phones: the links always get a row of their own, so nothing can spill out of the capsule
  const phone = css.slice(css.indexOf('@media (max-width: 640px)'));
  assert.match(phone, /\.nav \{[^}]*width: 100%[^}]*flex-wrap: wrap/);
  assert.match(phone, /\.nav__menu \{[^}]*flex: 1 0 100%/);
  assert.match(css, /\.nav__tool \{\s*width: clamp\(/);
  assert.doesNotMatch(css, /--open/);
});

test('the sliding pill follows a link onto a second row', () => {
  assert.match(source, /y: link\.offsetTop/);
  assert.match(source, /translate\(\$\{box\.x\}px, \$\{box\.y\}px\)/);
});

test('backdrop blur stays confined to the liquid-glass design system', () => {
  const allowed = ['nav', 'nav__pill', 'nav__brand', 'nav__tool', 'btn', 'eyebrow-pill', 'bento-card', 'srv-card', 'step-card', 'testi-card', 'direct-card', 'social-box', 'order-panel', 'stage-bar', 'stat-card', 'filter-tab', 'view-switch', 'marquee', 'stage-nav', 'float-tool', 'portrait-badge', 'scroll-cue__mouse', 'case-modal__backdrop', 'case-modal__dialog', 'case-modal__nav', 'site-toast', 'footer'];
  const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /backdrop-filter:\s*blur/.test(m[2]));
  assert.ok(blocks.length >= 8, `expected the glass system blocks, found ${blocks.length}`);
  for (const m of blocks) {
    const rawSelector = m[1];
    const selector = rawSelector.replace(/\/\*[\s\S]*?\*\//g, '');
    for (const part of selector.split(',').map((p) => p.trim()).filter(Boolean)) {
      const base = part.split(':')[0].trim();
      assert.ok(allowed.some((name) => base === '.' + name || base.startsWith('.' + name + ' ') || base.startsWith('.' + name + '.')),
        `blur is only allowed on glass-system components, found: ${part}`);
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
