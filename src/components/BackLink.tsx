import Link from 'next/link';
import { BackToList } from './coach/ListPlace';

/**
 * The one back control, shared by every screen you can reach from somewhere.
 *
 * It is a ghost button with a chevron rather than a line of text behind one:
 * this is the only way out of a page that covers the whole screen, so it has
 * to be reliably hittable with a thumb, not merely findable. btn-ghost rather
 * than its own pill, because it had become a third 44px outlined pill that
 * agreed with neither the chip nor the button it sat between.
 *
 * `label` names the destination, not the action — "Ball Mastery" tells you where
 * you land, where "Back" only tells you that you leave.
 */
/** `onBrand`: at the top of a block in the academy's colour, a plain line in its ink. */
const look = (onBrand: boolean) => (onBrand
  ? 'pressable -ml-2 mb-2 inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full pl-1 pr-3 text-body-lg font-semibold text-on-surface-brand'
  : 'btn-ghost pressable mb-6 max-w-full gap-1.5 pl-3 pr-4');

export function BackLink({ href, label, onBrand = false }: { href: string; label: string; onBrand?: boolean }) {
  return (
    <Link href={href} aria-label={`Back to ${label}`}
      className={look(onBrand)}>
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor"
           strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
      <span className="truncate">{label}</span>
    </Link>
  );
}

/**
 * The same control for a step within a screen, where there is no route to link
 * to. `label` is what it says; `destination` is what it's called to anything
 * reading the page out, which keeps the "Back to …" naming above.
 */
export function BackButton({
  onClick, label, destination, onBrand = false,
}: { onClick: () => void; label: string; destination: string; onBrand?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label={`Back to ${destination}`}
      className={look(onBrand)}>
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor"
           strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
      <span className="truncate">{label}</span>
    </button>
  );
}

/** The way back on a trainer's page: "Players / Caleb M.", the way the site's own pages say it.
 *  To a list, it goes back to it as it was left: still filtered, still searched. */
export function Trail({ href, label, here }: { href: string; label: string; here?: string }) {
  return (
    <nav aria-label="Breadcrumb" className="-mt-2 mb-1">
      <ol className="flex items-center gap-2 text-body font-semibold text-on-pale">
        <li className="min-w-0 shrink-0">
          <BackToList href={href} className="inline-flex min-h-11 items-center gap-1.5 underline-offset-4 hover:underline">
            <svg viewBox="0 0 24 24" className="-ml-1 h-4 w-4 shrink-0" fill="none" stroke="currentColor"
                 strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
            {label}
          </BackToList>
        </li>
        {here && <>
          <li aria-hidden="true" className="hidden text-on-pale-variant lg:block">/</li>
          <li aria-current="page" className="hidden min-w-0 truncate text-on-pale-variant lg:block">{here}</li>
        </>}
      </ol>
    </nav>
  );
}
