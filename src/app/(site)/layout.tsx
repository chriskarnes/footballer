import type { Viewport } from 'next';
import '../globals.css';
import { siteFontVars } from '@/lib/site-fonts';
import { SiteChrome } from '@/components/site/SiteChrome';
import { baseMetadata } from '@/lib/site-metadata';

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
export const metadata = baseMetadata;

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  // Always light: the site sets its own dark parts (.site-dark).
  colorScheme: 'light',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#121212' },
  ],
};

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    // Always the light scheme at the root: the site sets its own dark parts
    // (.site-dark), so a dark-mode phone sees the same navy-to-paper page.
    <html lang="en" data-theme="light" className={siteFontVars}>
      <body className="min-h-dvh bg-white antialiased"><SiteChrome>{children}</SiteChrome></body>
    </html>
  );
}
