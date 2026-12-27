import { Trail } from '@/components/BackLink';

/**
 * The top of every trainer page, in one order: a way back (on pages under
 * another), the page's name with its buttons on the right of the same line,
 * a line under it saying where things stand, and last, when the page has two
 * views, the tabs between them. List pages and detail pages alike, so the
 * title and the "+ Add" button sit in the same place wherever you are; and
 * nothing sits above the title, where a row of tabs left the button floating.
 * It stands on a pale band of the academy's colour, from the sidebar to the
 * edge of the screen.
 */
export function PageHead({ title, eyebrow, action, actionRow, back, tabs, children }: {
  title: React.ReactNode; eyebrow?: React.ReactNode; action?: React.ReactNode;
  /** More actions than fit beside a title on a phone: there they get the
   *  full width under it, to lay themselves out in. A laptop is unchanged. */
  actionRow?: boolean;
  /** The page this one is under. */
  back?: { href: string; label: string };
  /** <ViewTabs>: the header's last line. */
  tabs?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className={`page-band pt-5 lg:pt-7 ${tabs ? '' : 'pb-5 lg:pb-7'}`}>
      {back && <Trail href={back.href} label={back.label} here={typeof title === 'string' ? title : undefined} />}
      {eyebrow && <p className="mb-1.5 text-body font-semibold text-on-pale-variant">{eyebrow}</p>}
      {/* One wrapping row, so a phone can reorder it: there a row of
          buttons goes under the line it would otherwise split from its title. */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="h-page min-w-0 text-on-pale">{title}</h1>
        {action && <div className={`flex flex-wrap gap-2 ${actionRow ? 'order-last mt-2 w-full lg:order-none lg:mt-0 lg:w-auto lg:shrink-0' : 'shrink-0'}`}>{action}</div>}
        {children && (
          <div className="w-full lg:order-last">
            <div className="max-w-2xl text-body leading-relaxed text-on-pale-variant">{children}</div>
          </div>
        )}
      </div>
      {tabs}
    </header>
  );
}
