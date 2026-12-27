import type { Metadata, Viewport } from 'next';
import '../globals.css';
import { fontVars } from '@/lib/fonts';
import { speedAllowed } from '@/lib/speed-gate';
import { AreaFrame } from '@/components/AreaFrame';
import { ServiceWorker } from '@/components/ServiceWorker';
import { PendingSaves } from '@/components/PendingSaves';
import { DayTurn } from '@/components/DayTurn';
import { getAcademy } from '@/lib/branding-server';
import { appOf } from '@/lib/app-identity';
import { libraryFor } from '@/lib/library-gate';
import { ROOT_DOMAIN } from '@/lib/tenant';
import { brandCss } from '@/lib/brand-colors';
import { headers } from 'next/headers';
import { Unclaimed } from '@/components/site/Unclaimed';
import { Brand } from '@/components/Brand';
import { myMembership } from '@/lib/membership-server';
import { getTrainer } from '@/lib/player-week';
import { membershipLine } from '@/lib/membership';
import { dollars } from '@/lib/billing';
import { myConsentGate } from '@/lib/consent-server';
import { rootHref } from '@/lib/root-link';
import { baseMetadata as metadata } from '@/lib/site-metadata';

export async function generateMetadata(): Promise<Metadata> {
  // The academy's own icon (brand/icon), versioned so a new upload is a new URL.
  const { academy } = await getAcademy();
  const { name, own, v } = appOf(academy);
  // A closed self-serve space (0030) is unlisted: kept out of search too.
  // So is an academy whose owner keeps it to their invite link (0036), and
  // any academy holding the licensed library (0005): demo shows it to
  // visitors, and it mustn't turn up in search results.
  const robots = academy && ((academy.selfServe && !academy.open) || !academy.listed || academy.libraryAccess)
    ? { index: false, follow: false } : undefined;
  // The drill count is the licensed library's: only where that is.
  const description = !academy || academy.libraryAccess ? metadata.description
    : `Training from ${name}: sessions to do between practices.`;
  const icons = own ? {
    icon: [{ url: `/brand/icon?size=32&v=${v}`, type: 'image/png', sizes: '32x32' },
           { url: `/brand/icon?size=192&v=${v}`, type: 'image/png', sizes: '192x192' }],
    apple: [{ url: `/brand/icon?size=180&v=${v}`, sizes: '180x180' }],
  } : metadata.icons;
  // "Week · Forge Training": a tab, a bookmark or the app switcher says whose.
  return { ...metadata, description, title: { default: name, template: `%s · ${name}` }, applicationName: name, icons,
           appleWebApp: { ...metadata.appleWebApp, title: name }, ...(robots ? { robots } : {}) };
}

/**
 * themeColor is the browser's bar above the page (Safari, Android). It's the
 * brand band's colour, since the band is what sits at the top: a white bar
 * over a black or royal-blue band read as a gap. (The marketing site has
 * its own layout, app/(site).) A meta tag can't read a custom property, so the value is
 * the academy's own hex (#1B1B1B is the unbranded band, --app-brand-primary).
 */
export async function generateViewport(): Promise<Viewport> {
  const band = (await getAcademy()).academy?.branding.primary ?? '#1B1B1B';
  return {
    width: 'device-width',
    initialScale: 1,
    // Deliberately no maximumScale / userScalable:false. Blocking pinch zoom fails
    // WCAG 1.4.4, and iOS ignores it regardless. Double-tap zoom is handled instead
    // by `touch-action: manipulation` in globals.css, which is the accessible fix.
    viewportFit: 'cover',                  // let content reach under the notch
    interactiveWidget: 'resizes-content',  // keyboard pushes the layout, not covers it
    // Said in the head, before the stylesheet arrives, so a dark-mode phone
    // starts on a dark canvas, not a white one.
    colorScheme: 'light dark',
    themeColor: band,
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { slug, academy } = await getAcademy();
  const brand = academy?.branding;
  // A subdomain nobody has claimed: say so, rather than serve an unbranded
  // app at an address that looks like someone's.
  if (slug && academy === null) {
    const h = await headers();
    const host = (h.get('x-forwarded-host') ?? h.get('host') ?? '').toLowerCase();
    const local = /(^|\.)localhost(:\d+)?$/.test(host);
    const port = host.match(/:(\d+)$/)?.[1];
    const root = local ? `http://localhost${port ? `:${port}` : ''}` : `https://${ROOT_DOMAIN}`;
    return (
      <html lang="en" className={fontVars}>
        <body className="app-page min-h-dvh antialiased">
          <Unclaimed slug={slug} root={root} rootLabel={local ? 'localhost' : ROOT_DOMAIN} />
        </body>
      </html>
    );
  }
  // The player tabs' settings, read on the trainer area too: this layout is
  // kept across client-side navigations, so a trainer who goes to Player
  // view gets the tab bar drawn from these.
  //
  // Families pay (0038): a player whose free days are over sees the way to
  // pay in place of their training. Read here, once per full page load; the
  // page they come back to from Stripe is one.
  //
  // A player under 13 with no parent's or guardian's agreement yet (0043):
  // that comes first, in place of training and of any paywall.
  //
  // None of the four needs another's answer, so they're asked together: one
  // after another, each waited on the database in turn, on every page.
  const [lib, speed, m, gate] = await Promise.all([
    libraryFor().catch(() => ({ drills: true, own: false })),
    speedAllowed().catch(() => true),
    myMembership(),
    myConsentGate(),
  ]);
  const membership = !m ? null : {
    lock: m.access.state === 'locked' || m.access.state === 'paused'
      ? { academy: m.academyName, price: dollars(m.terms.priceCents), line: membershipLine(m.terms, m.access, m.row), paused: m.access.state === 'paused',
          trainer: await getTrainer().catch(() => null) } : null,
    note: m.access.state === 'past_due' ? 'Your last payment didn’t go through. Update your card.'
      : m.access.state === 'trial' && m.access.daysLeft <= 5
        ? `${m.access.daysLeft} free ${m.access.daysLeft === 1 ? 'day' : 'days'} left, then ${dollars(m.terms.priceCents)} a month. Add a card.`
        : null,
  };
  const consent = gate && { ...gate, privacy: await rootHref('/privacy') };
  return (
    <html lang="en" className={fontVars}>
      <body className="app-page min-h-dvh antialiased">
        {/* The admin's colours, as overrides of the brand tokens in
            globals.css. In the body so it lands after the stylesheet and wins
            at equal specificity. Values are validated #RRGGBB, never raw input. */}
        {brand?.primary && brand.accent && <style id="brand-tokens" dangerouslySetInnerHTML={{ __html: brandCss(brand.primary, brand.accent) }} />}
        {/* The player app, or the trainer area's own frame under /coach. */}
        <AreaFrame brand={<Brand small />} rail={<Brand rail />} app={appOf(academy)} academyId={academy?.id ?? null}
                   library={lib.drills || lib.own} plan={lib.drills} speed={speed} membership={membership} consent={consent}>{children}</AreaFrame>
        <ServiceWorker />
        <PendingSaves />
        <DayTurn />
      </body>
    </html>
  );
}
