import { brandTokens } from '@/lib/brand-colors';
import { Check } from './blocks';

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * A player's Train screen in a trainer's two colours, drawn the way the app
 * draws it (TodayCard, TrainerWeek, TabBar) and coloured by the same code, so
 * it can't promise a look the app doesn't have. The player's side only: the
 * trainer's is kept for when they're in it. Decoration: the words beside it
 * say what it shows.
 */
export function PhoneScreen({ primary, accent, session, drills, done, missed = [], today, rows, className = '' }: {
  primary: string; accent: string; session: string; drills: number;
  /** Days of the week, from 0 for Monday. */
  done: number[]; missed?: number[]; today: number;
  rows: { name: string; day: string; done: boolean }[];
  className?: string;
}) {
  const t = brandTokens(primary, accent).light;
  const block = t['--app-brand-primary'], on = t['--app-chrome-on'], soft = t['--app-on-surface-brand-variant'];
  const fill = t['--app-accent-fill'], onFill = t['--app-on-accent-fill'];
  const strong = t['--md-sys-color-primary'], onStrong = t['--md-sys-color-on-primary'];
  return (
    <div aria-hidden className={`overflow-hidden rounded-[40px] border-[8px] border-site-ink text-left ${className}`} style={{ background: t['--app-paper'] }}>
      <div className="rounded-b-[24px] px-5 pb-5 pt-7" style={{ background: block, color: on }}>
        <p className="flex items-center gap-2 text-[14px] font-bold">
          <span className="flex size-6 items-center justify-center rounded-[7px]" style={{ background: fill, color: onFill }}>
            <svg viewBox="0 0 24 24" fill="currentColor" className="size-3.5"><path d="M12 2l8 3v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5z" /></svg>
          </span>
          Your name
        </p>
        <p className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-current px-2.5 py-1 text-[11px] font-semibold"><i className="size-1.5 rounded-full bg-current" />Today</p>
        <p className="site-loud mt-2.5 text-[34px]">{session}</p>
        <p className="mt-1 text-[13px] font-medium" style={{ color: soft }}>{drills} drills</p>
        <p className="mt-4 flex h-11 items-center justify-center rounded-full text-[14.5px] font-bold" style={{ background: on, color: block }}>Start</p>
        <div className="mt-4 grid grid-cols-7 justify-items-center text-[10.5px] font-semibold">
          {LETTERS.map((d, i) => (
            <span key={i} className="flex flex-col items-center gap-1.5 rounded-[10px] px-[5px] py-1.5"
                  style={i === today ? { background: `color-mix(in srgb, ${on} 18%, transparent)` } : undefined}>
              {d}
              {done.includes(i)
                ? <i className="flex size-[22px] items-center justify-center rounded-full" style={{ background: fill, color: onFill }}><Check /></i>
                : missed.includes(i) ? <i className="size-[22px] rounded-full border-2 border-dashed border-current" />
                : <i className="size-[22px] rounded-full" style={{ background: `color-mix(in srgb, ${on} 16%, transparent)` }} />}
            </span>
          ))}
        </div>
      </div>
      <div className="px-4 pb-4 pt-5 text-[#1B1B1B]">
        <p className="site-loud px-1 text-[20px]">Your week</p>
        <ul className="mt-2.5 divide-y divide-black/10 rounded-[18px] bg-white px-3.5">
          {rows.map((r) => (
            <li key={r.name} className="flex items-center gap-3 py-3">
              {r.done
                ? <i className="flex size-6 shrink-0 items-center justify-center rounded-full" style={{ background: strong, color: onStrong }}><Check /></i>
                : <i className="size-6 shrink-0 rounded-full border-2" style={{ borderColor: strong }} />}
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[13.5px] font-semibold">{r.name}</span>
                <span className="text-[12px] text-black/60">{r.day}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-between rounded-full p-1 text-[10px] font-semibold" style={{ background: block, color: on }}>
          {['Train', 'Library', 'Speed', 'Me'].map((p, i) => (
            <span key={p} className="flex h-8 items-center rounded-full px-2.5" style={i === 0 ? { background: on, color: block } : undefined}>{p}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
