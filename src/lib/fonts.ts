import { Anton, Inter } from 'next/font/google';

/**
 * The two faces, the app's and the marketing site's alike, through
 * next/font. They're fetched from Google when the app is built and served
 * from our own address, so a visitor's phone never asks Google for anything.
 * The Latin files are preloaded from the page's head, and the fallback font
 * is sized to match, so the page doesn't jump when the real one arrives.
 *
 * Anton, tall and condensed, for names and numbers only (.loud): always in
 * capitals, always big. Inter for everything else. Anton has no Cyrillic, so
 * a name in it falls back to the phone's own condensed face.
 */
const loud = Anton({ subsets: ['latin'], weight: '400', display: 'swap', variable: '--font-loud' });
const plain = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-plain' });

/** On <html>: defines --font-loud and --font-plain for globals.css. */
export const fontVars = `${plain.variable} ${loud.variable}`;
