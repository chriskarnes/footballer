import { Wordmark } from './Wordmark';
import { BandTag } from './BandText';

/** Shrinks real parts of the app, so the preview is them and not a drawing of them. */
const small = (zoom: number) => ({ zoom });

/** A row with nothing to read in it: a mark, and a bar where the words go. */
function Row({ done = false, wide = false }: { done?: boolean; wide?: boolean }) {
  return (
    <span className="flex items-center gap-2 px-2.5 py-2">
      <span className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 border-primary ${done ? 'bg-primary' : ''}`} />
      <span className={`h-1.5 rounded-full bg-surface-container-highest ${wide ? 'w-4/5' : 'w-3/5'}`} />
    </span>
  );
}

/**
 * The two places a trainer's colours show, side by side: their own area on a
 * laptop (the sidebar, the pale header, the block) and Train on a player's
 * phone. Built from the app's own classes, so it changes with the brand
 * tokens the page is previewing.
 */
export function BrandPreview({ name, logo }: { name: string; logo: string | null }) {
  return (
    <div role="img" aria-label={`Preview: the trainer area and a player’s phone in these colors, named ${name}`}>
      <div aria-hidden="true" className="flex flex-col gap-3 min-[380px]:flex-row min-[380px]:items-end">
        <div className="min-w-0 flex-1">
          <div className="flex h-[232px] overflow-hidden rounded-[18px] border border-hairline bg-[var(--app-paper)]">
            <div className="chrome w-[44%] max-w-[128px] shrink-0 px-2 py-3">
              <div className="px-1" style={small(0.5)}><Wordmark name={name} logo={logo} loud /></div>
              <div className="mt-3 flex flex-col gap-0.5">
                {['Players', 'Groups', 'Library', 'Settings'].map((l, i) => (
                  <span key={l} className={`loud rounded-full px-2.5 py-1.5 text-[11px] leading-none ${i ? '' : 'chrome-on'}`}>{l}</span>
                ))}
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="bg-pale px-3 pb-2.5 pt-3"><span className="loud text-[17px] text-on-pale">Players</span></div>
              <div className="p-2.5">
                <div className="brand-card !rounded-[12px] px-3 py-2.5">
                  <span className="loud block text-[19px]">8 of 12</span>
                  <span className="mt-0.5 block text-[9px] font-medium leading-tight text-on-surface-brand-variant">trained this week</span>
                </div>
                <div className="card mt-2 divide-y divide-hairline !rounded-[12px]"><Row done wide /><Row done /><Row wide /></div>
              </div>
            </div>
          </div>
          <p className="mt-2 text-body-sm text-on-surface-variant">Your trainer area</p>
        </div>
        <div className="w-[150px] shrink-0 min-[380px]:w-[132px] sm:w-[150px]">
          <div className="relative h-[316px] overflow-hidden rounded-[22px] border border-hairline bg-[var(--app-paper)]">
            <div className="rounded-b-[18px] border-b border-brand-edge bg-surface-brand px-3 pb-3.5 pt-3.5 text-on-surface-brand">
              <div style={small(0.6)}><Wordmark name={name} logo={logo} onBrand /></div>
              <div className="mt-3" style={small(0.75)}><BandTag>Today</BandTag></div>
              <span className="loud mt-1.5 block text-[21px]">Touch and pass</span>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-brand-track"><div className="h-full w-[62%] rounded-full bg-accent-fill" /></div>
              <div className="mt-3 flex" style={small(0.62)}><span className="btn-primary btn-on-brand flex-1">Start</span></div>
            </div>
            <div className="p-2.5"><div className="card divide-y divide-hairline !rounded-[12px]"><Row done wide /><Row /></div></div>
            <div className="chrome absolute bottom-2.5 left-1/2 flex -translate-x-1/2 gap-0.5 rounded-full p-1">
              {['Train', 'Library', 'Me'].map((l, i) => (
                <span key={l} className={`rounded-full px-1.5 py-1.5 text-[8px] font-semibold leading-none ${i ? '' : 'chrome-on'}`}>{l}</span>
              ))}
            </div>
          </div>
          <p className="mt-2 text-body-sm text-on-surface-variant">A player&rsquo;s phone</p>
        </div>
      </div>
    </div>
  );
}
