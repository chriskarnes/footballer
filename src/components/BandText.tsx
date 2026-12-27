/**
 * The words in a brand band (see BrandBand). No server code here, so the
 * band's contents can be a client component, as Speed's is.
 */

/** Past this many letters a name is set smaller: three lines, not five. */
const LONG = 42;
/** Loud type for a session's or a page's name, a step down when it's a long one. */
export const loudSize = (text: unknown, usual: string) => (typeof text === 'string' && text.length > LONG ? 'text-loud-sm' : usual);

/** Where things stand, over a headline: "Today", "Missed Friday". Never the page's own name. */
export function BandTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-current px-3 py-1 text-body-sm font-semibold text-on-surface-brand">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />{children}
    </span>
  );
}

/** A band's headline, set like the marketing pages. */
export function BandTitle({ children, tagged = true }: { children: React.ReactNode; /** Under a <BandTag>. */ tagged?: boolean }) {
  return <h1 className={`loud ${tagged ? 'mt-3' : ''} ${loudSize(children, 'text-loud-lg')}`}>{children}</h1>;
}
