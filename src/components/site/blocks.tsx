import Link from 'next/link';
import { SITE_HOME } from '@/lib/site-home';

/**
 * What the marketing pages are built from: blocks of navy, gold, white and
 * paper, rounded tiles, and small pictures of the app drawn here rather than
 * photographed. Everything in those pictures is made up.
 */

/** Runs a box from screen edge to screen edge, whatever column it sits in. */
export const FULL = 'mx-[calc(50%_-_50dvw)]';
/** And brings what's inside it back to the page's column. */
export const COLUMN = 'mx-auto w-full max-w-7xl px-5 sm:px-8';
/** A section's headline. */
export const H2 = 'site-loud text-balance text-[clamp(35px,4.3vw,56px)]';
export const TILE = 'relative isolate flex min-h-[390px] sm:min-h-[320px] flex-col overflow-hidden rounded-[28px] p-7 sm:p-8 lg:min-h-[520px]';


const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** Made-up players, and the days each one finished a session. */
const WEEK: [string, number[]][] = [['Leo', [0, 2, 5]], ['Maya', [1, 3]], ['Sam', [2, 4, 6]]];

/** A made-up session, for the picture of one. */
const SESSION = [
  { name: 'Toe taps', amount: '3 × 50 touches' },
  { name: 'Wall passes, two touch', amount: '3 × 20 each foot' },
  { name: 'Turn and go', amount: '3 × 8 each way' },
];


/** Reaches up under the floating bar (SiteNav: 12 + 64 px), so the colour starts at the top of the screen. */
const UNDER_BAR = '-mt-[76px]';

/** The homepage's navy top: words on the left, a clip on the right. The homepage's only; other pages open with PageTop. */
export function Hero({ children, aside }: { children: React.ReactNode; aside: React.ReactNode }) {
  return (
    <section className={`${FULL} ${UNDER_BAR} bg-site-ink pt-[76px]`}>
      <div className={`${COLUMN} grid items-center gap-x-10 gap-y-10 pb-16 pt-12 sm:pb-20 md:grid-cols-[1fr_1.12fr] lg:gap-x-14 lg:pb-24 lg:pt-16`}>
        <div className="site-dark">{children}</div>
        {aside}
      </div>
    </section>
  );
}

/**
 * How every page but the homepage opens: a short pale band with the way back
 * home, the page's name and a line or two about it. No clip and smaller type,
 * so it's plain at a glance that this is a page inside the site.
 */
export function PageTop({ page, title, lead, children }: {
  page: string; title: React.ReactNode;
  /** Words right under the title, when the right side has something to use. */
  lead?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className={`${FULL} ${UNDER_BAR} bg-site-pale pt-[76px] text-site-ink`}>
      <div className={`${COLUMN} pb-12 pt-9 sm:pb-14 sm:pt-12`}>
        <nav aria-label="Breadcrumb">
          <ol className="flex items-center gap-2.5 text-[14.5px] font-semibold">
            <li><Link href={SITE_HOME} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Home</Link></li>
            <li aria-hidden className="text-site-mid">/</li>
            <li aria-current="page" className="text-site-mid">{page}</li>
          </ol>
        </nav>
        <div className={`mt-3 grid gap-x-14 gap-y-5 lg:grid-cols-[1.15fr_1fr] ${lead ? 'lg:items-start' : 'lg:items-end'}`}>
          <div>
            <h1 className="site-loud text-balance text-[clamp(40px,5vw,64px)]">{title}</h1>
            {lead && <div className="mt-4 max-w-[32rem] text-[17px] leading-relaxed">{lead}</div>}
          </div>
          {children && <div className="max-w-[34rem] text-[17px] leading-relaxed lg:pb-1.5">{children}</div>}
        </div>
      </div>
    </section>
  );
}

/** A section's label and headline. */
export function SectionTop({ tag, title }: { tag: string; title: string }) {
  return (
    <div>
      <span className="site-tag text-site-ink">{tag}</span>
      <h2 className={`${H2} mt-5 text-site-ink`}>{title}</h2>
    </div>
  );
}

/** What it costs, once, so the homepage and /trainers can't disagree. */
export function PriceSection({ onWhite }: { onWhite?: boolean }) {
  return (
    <section id="pricing" className={`${FULL} scroll-mt-0 py-20 sm:py-28 ${onWhite ? '' : 'bg-site-paper'}`}>
      <div className={`${COLUMN} grid gap-10 lg:grid-cols-[1fr_1.7fr] lg:gap-16`}>
        <div>
          <span className="site-tag text-site-ink">Pricing</span>
          <h2 className={`${H2} mt-5 text-site-ink`}>Pick who pays</h2>
          <p className="mt-5 max-w-[26rem] text-[17px] leading-relaxed text-on-surface-variant">
            Every player&rsquo;s first 7 days are free. There&rsquo;s no setup fee and no contract.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Price dark onWhite={onWhite} who="Families pay" price="$10" lines={['You pay nothing', 'Each family pays us by card', 'A player who leaves stops being charged']} />
          <Price onWhite={onWhite} who="You pay" price="$5" lines={['Charge your players what you like', 'We send you one bill', 'Families never get one from us']} />
        </div>
      </div>
    </section>
  );
}

/** The closing ask. */
export function GoldAsk({ title = 'Tell us how you train', href = '/start', cta = 'Get started', children }: {
  title?: string; href?: string; cta?: string; children?: React.ReactNode;
}) {
  return (
    <section className="pt-20 sm:pt-28">
      <div className="relative rounded-[28px] bg-site-accent px-7 py-10 text-site-ink sm:px-12 sm:py-14">
        <div>
          <h2 className={H2}>{title}</h2>
          <p className="mt-4 max-w-[30rem] text-[17px] font-medium leading-relaxed">
            {children ?? <>We&rsquo;re new, and we set up every trainer by hand. Send us a few lines and we&rsquo;ll email you within a day or two.</>}
          </p>
          <Link href={href} className="site-pill mt-7 bg-site-ink text-white hover:bg-site-deep">{cta}</Link>
        </div>
      </div>
    </section>
  );
}

export function TileWords({ title, ink, children }: { title: string; ink?: boolean; children: React.ReactNode }) {
  return (
    <div className="relative pt-8">
      <h3 className="site-loud text-[27px] sm:text-[31px]">{title}</h3>
      <p className={`mt-2.5 max-w-[24rem] text-[16px] leading-relaxed ${ink ? 'font-medium' : 'text-site-pale'}`}>{children}</p>
    </div>
  );
}

/** The week at a glance: a check on each day a player finished a session, and nothing more. The app's own marks (WeekDots). */
export function WeekReport({ title = 'This week', rows = WEEK }: { title?: string; rows?: [string, number[]][] }) {
  return (
    <div className="rounded-[24px] bg-white p-5 text-site-ink sm:p-6">
      <p className="site-loud text-[26px]">{title}</p>
      <div aria-hidden className="mt-4 grid grid-cols-7 text-center text-[13px] font-semibold text-site-ink/65">
        {DAYS.map((d) => <span key={d}>{d[0]}</span>)}
      </div>
      <ul className="mt-1 divide-y divide-site-ink/10">
        {rows.map(([name, done]) => (
          <li key={name} className="py-2.5">
            <p className="text-[14.5px] font-semibold">{name}<span className="sr-only"> trained on {done.map((i) => DAYS[i]).join(', ')}</span></p>
            <div aria-hidden className="mt-1.5 grid grid-cols-7 justify-items-center">
              {DAYS.map((d, i) => done.includes(i)
                ? <span key={d} className="flex size-7 items-center justify-center rounded-full bg-site-ink text-white"><Check /></span>
                : <span key={d} className="size-7 rounded-full border-2 border-site-ink/15" />)}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * A session as a player sees it (Runner): its name on a solid block with a
 * segment for each drill, then the drills to tick. Part way through unless
 * told how many are done.
 */
export function SessionCard({ done = 2 }: { done?: number }) {
  return (
    <div className="overflow-hidden rounded-[24px] bg-white text-site-ink">
      <div className="rounded-b-[20px] bg-site-deep px-5 pb-5 pt-5 text-white sm:px-6">
        <p className="site-loud text-[30px]">First touch</p>
        <div aria-hidden className="mt-3 flex gap-1.5">
          {SESSION.map((d, i) => <span key={d.name} className={`h-2 flex-1 rounded-full ${i < done ? 'bg-site-accent' : 'bg-white/25'}`} />)}
        </div>
        <p className="mt-2.5 text-[14px] font-semibold">{done} of {SESSION.length} done</p>
      </div>
      <ul className="divide-y divide-site-ink/10 px-5 py-1 sm:px-6">
        {SESSION.map((d, i) => (
          <li key={d.name} className="flex items-center gap-3.5 py-3">
            {i < done
              ? <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-site-deep text-white"><Check /></span>
              : <span aria-hidden className="size-8 shrink-0 rounded-full border-2 border-site-deep" />}
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold leading-snug">{d.name}</span>
              <span className="block text-[13.5px] text-site-ink/65">{d.amount}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One drill, open: the video, then how much in the tall type, then how. */
export function DrillCard() {
  return (
    <div className="overflow-hidden rounded-[24px] bg-site-pale p-5 text-site-ink sm:p-6">
      <span aria-hidden className="flex h-[118px] items-center justify-center rounded-[16px] bg-site-deep">
        <span className="flex size-14 items-center justify-center rounded-full bg-site-accent">
          <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 size-6"><path d="M7 4l13 8-13 8z" /></svg>
        </span>
      </span>
      <p className="mt-4 text-[17px] font-semibold">Wall passes, two touch</p>
      <p className="site-loud mt-1 text-[28px]">3 × 20 each foot</p>
      <ol className="mt-3 space-y-1.5 text-[14.5px] leading-snug">
        {['Stand five steps from the wall.', 'One touch to set it, one to pass.'].map((step, i) => (
          <li key={step} className="flex gap-3"><b aria-hidden>{i + 1}</b>{step}</li>
        ))}
      </ol>
    </div>
  );
}

/** What a player sees after the last drill: well done, and the week so far. */
export function FinishCard() {
  const done = [0, 2, 5];
  return (
    <div className="rounded-[24px] bg-site-deep px-5 py-7 text-center text-white sm:px-6">
      <span aria-hidden className="mx-auto flex size-14 items-center justify-center rounded-full bg-site-accent text-site-ink [&_svg]:size-7"><Check /></span>
      <p className="site-loud mt-4 text-[40px]">Nice work!</p>
      <p className="mt-1 text-[15px] font-medium text-site-pale">All 3 drills done</p>
      <div aria-hidden className="mt-5 grid grid-cols-7 justify-items-center gap-y-2 text-[12.5px] font-semibold">
        {DAYS.map((d) => <span key={d}>{d[0]}</span>)}
        {DAYS.map((d, i) => done.includes(i)
          ? <span key={d} className="flex size-7 items-center justify-center rounded-full bg-site-accent text-site-ink"><Check /></span>
          : <span key={d} className="size-7 rounded-full bg-white/15" />)}
      </div>
    </div>
  );
}

export function Tick({ small }: { small?: boolean }) {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full bg-site-accent text-site-ink ${small ? 'size-6' : 'size-7'}`}>
      <Check />
    </span>
  );
}

export function Check() {
  return <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5"><path d="M20 6L9 17l-5-5" /></svg>;
}

function Price({ who, price, lines, dark, onWhite }: {
  who: string; price: string; lines: string[]; dark?: boolean; onWhite?: boolean;
}) {
  return (
    <div className={`rounded-[28px] p-7 sm:p-9 ${dark ? 'bg-site-ink text-white' : onWhite ? 'bg-site-paper text-site-ink' : 'bg-white text-site-ink'}`}>
      <h3 className={`text-[16px] font-semibold ${dark ? 'text-site-accent' : ''}`}>{who}</h3>
      <p className="mt-3 flex items-end gap-3">
        <span className="site-loud text-[66px] !leading-[.95]">{price}</span>
        <span className={`pb-1 text-[14.5px] leading-snug ${dark ? 'text-site-pale' : 'text-on-surface-variant'}`}>a month<br />per player</span>
      </p>
      <ul className={`mt-7 space-y-3.5 border-t pt-7 text-[15.5px] ${dark ? 'border-white/15' : 'border-site-ink/10'}`}>
        {lines.map((l) => <li key={l} className="flex items-center gap-3"><Tick small />{l}</li>)}
      </ul>
    </div>
  );
}
