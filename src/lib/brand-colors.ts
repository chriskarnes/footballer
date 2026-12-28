/**
 * Two colours in, a whole scheme out.
 *
 * globals.css names this as the missing piece: "two hardcoded values cannot
 * answer 'what is the hover tint of your green'". This is the answer, kept
 * deliberately small — no tonal-palette library, just mixing toward white or
 * black until a WCAG ratio is met. Every text pair it emits is checked here,
 * not eyeballed, so a club that picks a yellow primary gets black text on it
 * rather than an invisible label.
 *
 * Pure functions only: this runs on the server to write the <style> tag and in
 * the admin panel to preview a palette before it is saved.
 */

export type Hex = `#${string}`;

const HEX = /^#[0-9a-f]{6}$/i;
export const isHex = (s: unknown): s is Hex => typeof s === 'string' && HEX.test(s);

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) =>
  ('#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')).toUpperCase() as Hex;

/** `a` moved `t` of the way toward `b`. */
export const mix = (a: string, b: string, t: number): Hex => {
  const x = rgb(a), y = rgb(b);
  return hex(x.map((v, i) => v + (y[i] - v) * t));
};

const lum = (h: string) => {
  const [r, g, b] = rgb(h).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
};

const WHITE = '#FFFFFF', INK = '#111111';

/** White or ink, whichever reads better on `bg`. */
export const onColor = (bg: string): Hex => (contrast(WHITE, bg) >= contrast(INK, bg) ? WHITE : INK);

/**
 * `fg`, pushed toward white or black (whichever is further from `bg`) in 5%
 * steps until it reaches `ratio` against `bg`. Keeps as much of the hue as the
 * ratio allows, which is the point: a gold that has to darken stays a gold.
 */
export function ensure(fg: string, bg: string, ratio = 4.5): Hex {
  const toward = lum(bg) > 0.18 ? '#000000' : WHITE;
  for (let t = 0; t <= 1; t += 0.05) {
    const c = mix(fg, toward, t);
    if (contrast(c, bg) >= ratio) return c;
  }
  return toward as Hex;
}

/*
 * OKLCH, for one job: lightening a brand colour for the dark scheme without
 * washing it out. Mixing toward white in sRGB drains the colour as it goes
 * (a claret mixed 55% with white is a dusty mauve, and black is a mid grey),
 * and a filled button that has lost its colour reads as switched off. OKLCH
 * moves lightness alone and keeps the hue and as much of the chroma as sRGB
 * can show at that lightness.
 */
const toLin = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const fromLin = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055);

/** [lightness 0–1, chroma, hue in radians]. */
export function oklch(h: string): [number, number, number] {
  const [r, g, b] = rgb(h).map(toLin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(a, bb), Math.atan2(bb, a)];
}

const linear = (L: number, C: number, H: number) => {
  const a = C * Math.cos(H), b = C * Math.sin(H);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
};

/** `h` at OKLCH lightness `L`: same hue, and all the chroma sRGB can hold there. */
export function atLightness(h: string, L: number): Hex {
  const [, C, H] = oklch(h);
  const fits = (c: number) => linear(L, c, H).every((v) => v >= -1e-4 && v <= 1 + 1e-4);
  let lo = 0, hi = C;
  if (fits(C)) lo = C;
  else for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
  return hex(linear(L, lo, H).map(fromLin));
}

const PAGE_LIGHT = '#FFFFFF';
/** The dark page and the dark card, as globals.css sets them. Kept in step by hand. */
export const PAGE_DARK = '#1F1F1F', CARD_DARK = '#292929';
/** Where the monochrome dark scheme puts its filled things (#E3E3E3). */
const MONO_TINT_L = 0.916;

/**
 * The custom properties a brand overrides. Anything not listed keeps its
 * monochrome value from globals.css, so the neutral surfaces stay neutral and
 * only the things that were already "the brand" take the colour.
 */
export function brandTokens(primary: string, accent: string) {
  const P = primary.toUpperCase();
  const onP = onColor(P);
  // The block can be any colour, but links and focus rings sit on the white
  // page, so they get a version of the primary that clears 4.5:1 there.
  // White has no hue to keep: darkened, it was the grey of a disabled button,
  // so a white kit works in ink.
  const white = contrast(P, WHITE) < 1.6 && oklch(P)[1] < 0.02;
  const ink = white ? INK as Hex : ensure(P, PAGE_LIGHT);
  const ring = white ? INK as Hex : ensure(P, PAGE_LIGHT, 3);
  const quiet = ensure(mix(onP, P, 0.25), P);
  // The trim is spent sparingly — a label, the progress fill — and never on
  // secondary text: a card where every second line is gold has no second
  // line. It is held to 4.5:1 because the one label it colours is small.
  const accentOnBlock = contrast(accent, P) >= 3 ? ensure(accent, P) : quiet;
  const subtext = quiet;
  // The second colour as a fill: the done tick, a progress segment. Exactly
  // the trainer's colour, not the text-safe version above, which can go grey.
  // One too close to the block to see on it gives way to the block's ink.
  const accentFill = contrast(accent, P) >= 3 ? accent.toUpperCase() : onP;
  // A pale tint for page headers and the open drill, and a paler one for the
  // page. White has no tint: neutral greys, or the header vanishes.
  const tintOf = (t: number, grey: Hex) => { const m = mix(P, WHITE, t); return contrast(m, WHITE) < 1.04 ? grey : m; };
  const pale = tintOf(0.86, '#EEEEEE');
  const onPale = white ? INK as Hex : ensure(mix(P, '#000000', 0.5), pale, 7);
  // White or cream on a near-white page has no edge of its own.
  const edge = contrast(P, WHITE) < 1.6 ? ensure(P, WHITE, 3) : 'transparent';

  // Library category cards: three depths of the brand, white text on all of
  // them, darkest first so the stack still reads as three distinct cards.
  const cat = (t: number) => ensure(mix(ink, '#000000', t), WHITE, 4.5);
  const finishing = cat(0), finishingDim = mix(finishing, '#000000', 0.35);

  const light: Record<string, string> = {
    '--app-brand-primary': P,
    '--app-brand-secondary': onP,
    '--app-brand-accent': accentOnBlock,

    '--md-sys-color-primary': ink,
    '--md-sys-color-on-primary': onColor(ink),
    // The selection ring on chips and tiles, and the filled segment. The kit
    // colour itself, unless it's too light to see on white: a ring needs 3:1.
    '--md-sys-color-secondary-container': ring,
    '--md-sys-color-on-secondary-container': onColor(ring),
    '--md-sys-color-primary-container': pale,
    '--md-sys-color-on-primary-container': onPale,

    // The filled button: ink too, where the block's own white is the page's.
    ...(white && {
      '--md-sys-color-inverse-surface': INK,
      '--md-sys-color-inverse-primary': WHITE,
    }),

    '--app-accent-fill': accentFill,
    '--app-on-accent-fill': onColor(accentFill),
    '--app-pale': pale,
    '--app-on-pale': onPale,
    '--app-on-pale-variant': ensure(mix(onPale, pale, 0.25), pale, 4.5),
    '--app-paper': contrast(P, WHITE) < 1.04 ? '#F5F5F5' : mix(P, WHITE, 0.95),
    '--app-brand-edge': edge,
    '--app-chrome': P,
    '--app-on-chrome': onP,
    '--app-chrome-on': onP,
    '--app-on-chrome-on': P,
    '--app-chrome-edge': edge,

    '--app-on-surface-brand-variant': subtext,
    '--app-brand-track': mix(P, onP, 0.22),
    '--md-sys-color-inverse-on-surface': white ? WHITE : onP,
    '--app-inverse-on-surface-variant': quiet,
    '--app-inverse-outline-variant': mix(P, onP, 0.3),

    '--app-category-technical': cat(0.45),
    '--app-category-technical-dim': mix(cat(0.45), '#000000', 0.5),
    '--app-category-physical': cat(0.22),
    '--app-category-physical-dim': mix(cat(0.22), '#000000', 0.45),
    '--app-category-finishing': finishing,
    '--app-category-finishing-dim': finishingDim,
    '--app-on-category': WHITE,
    '--app-on-category-variant': ensure(mix(WHITE, finishing, 0.15), finishing),
  };

  // Dark: the emphasised thing is a light tone of the brand, with a deep tone
  // of it on top — the same swap the monochrome scheme makes with #E3E3E3.
  //
  // It was a sRGB mix with white held to 7:1 against the page, and both
  // halves of that drained it: black came out #9F9F9F and claret a dusty
  // mauve, and a mid-grey filled button is what a disabled one looks like.
  // Now a grey brand (black, charcoal) goes to the monochrome scheme's own
  // #E3E3E3, and a coloured one to a lighter tone that keeps its colour — a
  // claret becomes a clear rose, a navy a clear blue. A brand that is already
  // light keeps its own lightness.
  const [Lp, Cp] = oklch(P);
  const coloured = Math.min(1, Cp / 0.06);
  const Lt = Math.max(MONO_TINT_L - 0.096 * coloured, Math.min(Lp, MONO_TINT_L));
  // Also links and the focus ring, so it has to read as text on a card.
  const tint = ensure(atLightness(P, Lt), CARD_DARK, 4.5);
  const deep = ensure(atLightness(P, 0.27), tint, 7);
  // M3's tone-30 container: a deep, coloured block (the accent tag). It was
  // a mix toward the page, which for a black brand was the page itself.
  const container = atLightness(P, 0.36);
  // Page headers, the sidebar and the tab bar: a fifth of that container in
  // the page. The whole of it was a slab of claret beside the page.
  const wash = mix(PAGE_DARK, container, 0.2);
  const dark: Record<string, string> = {
    '--app-pale': wash,
    '--app-on-pale': ensure(atLightness(P, 0.93), wash, 7),
    '--app-on-pale-variant': '#C7C7C7',
    '--app-paper': PAGE_DARK,
    '--app-chrome': wash,
    '--app-on-chrome': '#C7C7C7',
    '--app-chrome-on': tint,
    '--app-on-chrome-on': deep,
    '--app-chrome-edge': '#3A3A3A',
    '--md-sys-color-primary': tint,
    '--md-sys-color-on-primary': deep,
    '--md-sys-color-primary-container': container,
    '--md-sys-color-on-primary-container': ensure(atLightness(P, 0.93), container, 7),
    '--md-sys-color-secondary-container': tint,
    '--md-sys-color-on-secondary-container': deep,
    '--md-sys-color-inverse-surface': tint,
    '--md-sys-color-inverse-on-surface': deep,
    '--md-sys-color-inverse-primary': deep,
    '--app-inverse-on-surface-variant': ensure(mix(deep, tint, 0.3), tint),
    '--app-inverse-outline-variant': mix(deep, tint, 0.5),
    '--app-brand-edge': mix(P, contrast(P, WHITE) < 1.6 ? '#000000' : WHITE, 0.25),
  };

  return { light, dark };
}

const decls = (t: Record<string, string>) => Object.entries(t).map(([k, v]) => `${k}:${v};`).join('');

/**
 * The stylesheet. Selectors mirror globals.css exactly — same specificity,
 * later in the document — so each block overrides its counterpart and nothing
 * else. Light goes on bare :root, which the dark blocks still beat in dark mode.
 */
export function brandCss(primary: string, accent: string) {
  const { light, dark } = brandTokens(primary, accent);
  return `:root{${decls(light)}}`
    + `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){${decls(dark)}}}`;
}

/** What's at the very top of a page: the solid block, a pale header, or the trainer's bar. */
export type PageTop = 'solid' | 'pale' | 'chrome';

/**
 * The browser's own bar over the page (Safari, Android), the same colour as
 * what the page starts with, so there's no seam. A meta tag can't read a
 * custom property, so these are the values themselves: the academy's, or the
 * unbranded ones in globals.css. The block doesn't flip in the dark; the pale
 * header and the trainer's bar do.
 */
export function barColors(top: PageTop, brand?: { primary: string | null; accent: string | null } | null) {
  const t = brand?.primary && brand.accent ? brandTokens(brand.primary, brand.accent) : null;
  const solid = brand?.primary ?? '#1B1B1B';
  const [light, dark] = top === 'solid' ? [solid, solid]
    : top === 'pale' ? [t?.light['--app-pale'] ?? '#E6E6E6', t?.dark['--app-pale'] ?? '#282828']
    : [solid, t?.dark['--app-chrome'] ?? '#282828'];
  return [
    { media: '(prefers-color-scheme: light)', color: light },
    { media: '(prefers-color-scheme: dark)', color: dark },
  ];
}
