import { Noto_Sans, Roboto_Flex } from 'next/font/google';

/**
 * The two faces, through next/font. They're fetched from Google when the
 * app is built and served from our own address, so a visitor's phone never
 * asks Google for anything (as with @fontsource before). What next/font adds:
 * the Latin files are preloaded from the page's head, so text doesn't wait
 * for the stylesheet to say which file it needs, and the fallback font is
 * sized to match, so the page doesn't jump when the real one arrives. Every
 * other script (accented, Cyrillic, Vietnamese) is still there, fetched only
 * when a page has a letter from it.
 *
 * Roboto Flex with its wdth axis: the typescale sets font-stretch, and only
 * a build with that axis carries it (see globals.css).
 */
export const brandFont = Roboto_Flex({ subsets: ['latin'], axes: ['wdth'], display: 'swap', variable: '--font-brand' });
export const plainFont = Noto_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-plain' });

/** On <html>: defines --font-brand and --font-plain for globals.css. */
export const fontVars = `${brandFont.variable} ${plainFont.variable}`;
