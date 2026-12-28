import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barColors, brandTokens, contrast, oklch, PAGE_DARK, CARD_DARK } from '../src/lib/brand-colors';
import { PALETTES } from '../src/lib/branding';

// The academies' own colours and a spread of the usual club ones.
const BRANDS = ['#6E1A37', '#111111', '#1B1B1B', '#1D4ED8', '#0B1F44', '#166534', '#B91C1C',
  '#EA580C', '#6B21A8', '#0F766E', '#F2B705', '#8EC5EC', '#FFFFFF', '#6B7280'];

test('dark: every brand pair is readable', () => {
  for (const p of BRANDS) {
    const d = brandTokens(p, '#FFFFFF').dark;
    const tint = d['--md-sys-color-primary'];
    assert.ok(contrast(tint, PAGE_DARK) >= 4.5, `${p}: tint on the page`);
    assert.ok(contrast(tint, CARD_DARK) >= 4.5, `${p}: tint on a card`);
    assert.ok(contrast(d['--md-sys-color-on-primary'], tint) >= 7, `${p}: label on the button`);
    assert.ok(contrast(d['--md-sys-color-on-primary-container'], d['--md-sys-color-primary-container']) >= 7, `${p}: accent tag`);
    assert.ok(contrast(d['--app-inverse-on-surface-variant'], tint) >= 4.5, `${p}: quiet text on the pill`);
  }
});

// A filled button that has lost its colour, or sits at mid grey, reads as
// switched off: the dark tint keeps the brand's colour and stays light.
test('dark: a filled button is light, and keeps a coloured brand coloured', () => {
  for (const p of BRANDS) {
    const tint = brandTokens(p, '#FFFFFF').dark['--md-sys-color-primary'];
    const [L, C] = oklch(tint);
    assert.ok(L >= 0.8, `${p}: ${tint} is too dark to read as a filled button`);
    if (oklch(p)[1] >= 0.06) assert.ok(C >= 0.06, `${p}: ${tint} has lost the brand's colour`);
  }
  // A black brand lands on the unbranded scheme's own fill.
  assert.equal(brandTokens('#111111', '#F2B705').dark['--md-sys-color-primary'], '#E3E3E3');
});

// The palettes a trainer can pick, and the awkward ones they can type in.
const PAIRS: [string, string][] = [
  ...PALETTES.map((p): [string, string] => [p.primary, p.accent]),
  ['#FFFFFF', '#111111'], ['#FFFFFF', '#FFFFFF'], ['#F2B705', '#111111'], ['#F2B705', '#FFFFFF'],
  ['#111111', '#111111'], ['#6B7280', '#6B7280'], ...BRANDS.map((p): [string, string] => [p, '#FFFFFF']),
];

test('page headers, the sidebar and the tab bar are readable in every colour', () => {
  for (const [p, a] of PAIRS) {
    const both = brandTokens(p, a);
    for (const scheme of ['light', 'dark'] as const) {
      const t = both[scheme], at = `${p} + ${a}, ${scheme}`;
      assert.ok(contrast(t['--app-on-pale'], t['--app-pale']) >= 7, `${at}: title on the pale header`);
      assert.ok(contrast(t['--app-on-pale-variant'], t['--app-pale']) >= 4.5, `${at}: line under the title`);
      // Royal, orange and mid grey can't reach 4.5 with either ink; these are
      // bold labels, held to the 3:1 that white and ink always reach.
      assert.ok(contrast(t['--app-on-chrome'], t['--app-chrome']) >= 3, `${at}: a place in the sidebar`);
      assert.ok(contrast(t['--app-on-chrome-on'], t['--app-chrome-on']) >= 3, `${at}: the place you're on`);
      assert.ok(contrast(t['--app-chrome-on'], t['--app-chrome']) >= 3, `${at}: its pill on the sidebar`);
    }
  }
});

test('the done tick shows on the brand block, and keeps the second colour where it can', () => {
  for (const [p, a] of PAIRS) {
    const t = brandTokens(p, a).light;
    assert.ok(contrast(t['--app-accent-fill'], p) >= 3, `${p} + ${a}: the filled day on the block`);
    assert.ok(contrast(t['--app-on-accent-fill'], t['--app-accent-fill']) >= 4.5, `${p} + ${a}: the tick in it`);
  }
  assert.equal(brandTokens('#6E1A37', '#8EC5EC').light['--app-accent-fill'], '#8EC5EC');
});

// The browser's bar is the colour the page starts with: the same token the page draws.
test('the browser bar matches the top of the page', () => {
  const at = (top: 'solid' | 'pale' | 'chrome', b?: { primary: string; accent: string }) => barColors(top, b).map((x) => x.color);
  for (const [primary, accent] of PAIRS) {
    const { light, dark } = brandTokens(primary, accent);
    assert.deepEqual(at('solid', { primary, accent }), [primary, primary]);
    assert.deepEqual(at('pale', { primary, accent }), [light['--app-pale'], dark['--app-pale']]);
    assert.deepEqual(at('chrome', { primary, accent }), [light['--app-chrome'], dark['--app-chrome']]);
  }
  assert.deepEqual(at('solid'), ['#1B1B1B', '#1B1B1B']);
  assert.deepEqual(at('pale'), ['#E6E6E6', '#282828']);
  assert.deepEqual(at('chrome'), ['#1B1B1B', '#282828']);
});
