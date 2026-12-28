import { BackLink } from './BackLink';
import { loudSize } from './BandText';

/**
 * The top of a page inside the app, edge to edge: the way back, what the page
 * is, and a line about it. Pale, a step quieter than the tabs' own band
 * (BrandBand), which also carries the academy's name. `solid` is the full
 * colour, for the one screen that is about one thing: what training costs.
 *
 * No server code, so the paywall and the agreement screens can use it.
 */
export function PageBand({ title, back, solid = false, above, children }: {
  title: string; back?: { href: string; label: string }; solid?: boolean;
  /** Over the title: whose training it is. */
  above?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className={`relative isolate -mx-5 px-5 pb-7 text-on-surface-brand ${back ? 'pt-2' : 'pt-7'} ${solid ? '' : 'on-pale'}`}>
      <div aria-hidden className={`absolute bottom-0 left-[calc(50%_-_50dvw)] right-[calc(50%_-_50dvw)] -top-24 -z-10 bg-surface-brand ${solid ? 'rounded-b-[28px] border-b border-brand-edge' : ''}`} />
      {back && <BackLink href={back.href} label={back.label} onBrand />}
      {above}
      <h1 className={`loud ${loudSize(title, solid ? 'text-loud-lg' : 'text-[36px]')}`}>{title}</h1>
      {children && <div className="mt-2.5 text-body-lg font-medium leading-relaxed text-on-surface-brand-variant">{children}</div>}
    </header>
  );
}
