import { test } from 'node:test';
import assert from 'node:assert/strict';
import { brandTokens, contrast, oklch, PAGE_DARK, CARD_DARK } from '../src/lib/brand-colors';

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
