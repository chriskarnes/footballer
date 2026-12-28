import type { Metadata, Viewport } from 'next';
import '../globals.css';
import { fontVars } from '@/lib/fonts';
import { SiteChrome } from '@/components/site/SiteChrome';
import { baseMetadata } from '@/lib/site-metadata';
import { ROOT_DOMAIN } from '@/lib/tenant';

/**
 * The marketing site's own root layout (proxy.ts serves it on train.futbol's
 * `/`, `/trainers`, `/players`, `/start`, `/privacy` and `/terms`). Its own
 * header and footer, wider, and none of the app's tab bar, install prompts,
 * academy or sign-in.
 *
 * Nothing here reads the request, so Next builds these pages once at deploy
 * and Vercel serves them from its CDN: no server, no database, no cold start.
 * The app's layout (app/(app)) asks who you are and which academy this is on
 * every page; keep that out of here, or the whole site goes back to being
 * built per visit. Going between the two is a full page load, as it is
 * between train.futbol and an academy's address anyway.
 */
export const metadata: Metadata = {
  ...baseMetadata,
  metadataBase: new URL(`https://${ROOT_DOMAIN}`),
  // What a link to the site shows in a text or a post. Made from
  // scripts/share-image.html. Each page's own title and description go with it.
  openGraph: { type: 'website', siteName: 'Train.futbol', images: [{ url: '/site/share.png', width: 1200, height: 630, alt: 'Train.futbol. One session a week. Training all week.' }] },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  // Always light: the site sets its own dark parts (.site-dark).
  colorScheme: 'light',
  // The pale band every page but the homepage opens on.
  themeColor: '#D5E5F7',
};

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    // Always the light scheme at the root: the site sets its own dark parts
    // (.site-dark), so a dark-mode phone sees the same navy-to-paper page.
    <html lang="en" data-theme="light" className={fontVars}>
      <body className="min-h-dvh bg-white antialiased"><SiteChrome>{children}</SiteChrome></body>
    </html>
  );
}
