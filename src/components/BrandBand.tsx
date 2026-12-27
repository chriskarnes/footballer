import { getBranding } from '@/lib/branding-server';
import { Wordmark } from './Wordmark';

/**
 * The academy's colours, edge to edge, at the top of a player page. Solid,
 * with a rounded foot, where the page is about one thing to do (Train, an
 * invite); `pale` for a place to look around in (Library, Speed, Me). The
 * wordmark sits in it; whatever follows can overlap its lower edge
 * (`overlap`), half in the colour and half out.
 */
export async function BrandBand({ right, overlap = false, compact = false, pale = false, name, children }: {
  right?: React.ReactNode; overlap?: boolean;
  /** The name in the header, where it isn't this academy's branding yet (claiming it). */
  name?: string;
  /** Less air above and below: Train's band, which has to leave room for the week under it. */
  compact?: boolean;
  /** The quiet one. What's inside keeps its classes: .on-pale points them at the pale pair. */
  pale?: boolean;
  children: React.ReactNode;
}) {
  const brand = await getBranding();
  return (
    <section className={`relative isolate -mx-5 px-5 pt-4 text-on-surface-brand ${pale ? 'on-pale' : ''} ${overlap ? 'pb-20' : compact ? 'pb-6' : pale ? 'pb-7' : 'pb-9'}`}>
      <div aria-hidden className={`absolute bottom-0 left-[calc(50%_-_50dvw)] right-[calc(50%_-_50dvw)] -top-24 -z-10 bg-surface-brand ${pale ? '' : 'rounded-b-[28px] border-b border-brand-edge'}`} />
      <header className="flex min-h-11 items-center justify-between gap-3">
        <Wordmark name={name ?? brand?.name ?? 'Train.futbol'} logo={name ? null : brand?.logo} onBrand />
        {right && <span className="text-body-sm font-semibold text-on-surface-brand-variant">{right}</span>}
      </header>
      <div className={compact || pale ? 'mt-4' : 'mt-8'}>{children}</div>
    </section>
  );
}

// Plain markup, in their own file so client components can use them too.
export { BandTag, BandTitle } from './BandText';
