import { AddLink } from './AddLink';

/**
 * A trainer list with nothing in it yet: what the thing is, in a line, and
 * the + button that makes the first one. Every list page uses this one, so an
 * empty Programs, Groups, Sessions or Drills looks the same: a pale tile of
 * the academy's colour, with the page's own + still the one filled button.
 */
export function Empty({ title, href, cta, extra, children }: {
  title: string; children: React.ReactNode;
  /** The + button. Left out where the page's header already has it (every
   *  list page now), so the page has one filled button, not two. */
  href?: string; cta?: string;
  /** A second way to start, beside the first: example sessions to copy. */
  extra?: React.ReactNode;
}) {
  const add = href && cta ? <AddLink href={href}>{cta}</AddLink> : null;
  return (
    <div className="on-pale rounded-[28px] bg-pale p-6 lg:max-w-2xl">
      <h2 className="loud text-[26px]">{title}</h2>
      <p className="mt-2 text-body leading-relaxed text-on-surface-variant">{children}</p>
      {(add || extra) && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {add}
          {extra}
        </div>
      )}
    </div>
  );
}
