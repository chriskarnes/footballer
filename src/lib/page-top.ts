import type { Viewport } from 'next';
import { barColors, type PageTop } from './brand-colors';
import { getAcademy } from './branding-server';
import { getViewer } from './viewer';

/** A section's viewport: the browser's bar in the colour its pages start with. The rest comes from the root layout. */
export async function topViewport(top: PageTop): Promise<Viewport> {
  return { themeColor: barColors(top, (await getAcademy()).academy?.branding) };
}

/** Library and Me are pale once you're in; signed out, they open on the solid block. */
export async function tabViewport(): Promise<Viewport> {
  return topViewport((await getViewer()).user ? 'pale' : 'solid');
}
