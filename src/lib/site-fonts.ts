import { Anton, Inter } from 'next/font/google';
import { brandFont } from './fonts';

/**
 * The marketing site's two faces; the app keeps its own (fonts.ts). Anton,
 * tall and condensed, for every headline, always in capitals and always big.
 * Inter for everything else, in place of the app's Noto Sans: it takes the
 * same variable, so the shared fields and buttons follow.
 */
const loud = Anton({ subsets: ['latin'], weight: '400', display: 'swap', variable: '--font-loud' });
const plain = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-plain' });

export const siteFontVars = `${brandFont.variable} ${plain.variable} ${loud.variable}`;
