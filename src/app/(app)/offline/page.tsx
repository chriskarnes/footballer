import { BandTitle, BrandBand } from '@/components/BrandBand';

/**
 * Served by the service worker when a navigation fails with no connection.
 * Kept static and dependency-free so it is always in the cache.
 */
export default function Offline() {
  return (
    <div>
      <BrandBand>
        <BandTitle tagged={false}>You&rsquo;re offline</BandTitle>
        <p className="mt-3 text-title-sm font-semibold text-on-surface-brand-variant">
          A new session needs a connection. Anything already open keeps working, even the drill
          you&rsquo;re in the middle of.
        </p>
      </BrandBand>
      {/* A plain link to this same address, not a script: this page is served
          from the cache, and its scripts may not be, so a button that needed
          them did nothing. */}
      <a href="" className="btn-primary btn-big pressable mt-6 w-full">Try again</a>
    </div>
  );
}
