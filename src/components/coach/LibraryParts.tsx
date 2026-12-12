import Link from 'next/link';
import { PageHead } from './PageHead';
import { LIBRARY_VIEWS, ViewTabs } from './ViewTabs';
import { youtubeId } from '@/lib/video';

/**
 * The Library's header, the same on Programs, Sessions and Drills, so
 * switching moves nothing but what's under the tabs: "Library", the page's
 * + Add on the right, a line on what this page's things are, and the three
 * pages as tabs with how many of each, in the order they fit together:
 * programs are made of sessions, sessions of drills.
 */
export function LibraryHead({ on, counts, action, children }: {
  on: '/coach/content' | '/coach/sessions' | '/coach/drills';
  /** Sessions is left out before migration 0017 (no library to count). */
  counts: { programs: number; sessions?: number; drills: number };
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const count = [counts.programs, counts.sessions, counts.drills];
  return (
    <PageHead title="Library" action={action}
              tabs={<ViewTabs tabs={LIBRARY_VIEWS.map((t, i) => ({ ...t, count: count[i] }))} on={on} />}>
      {children}
    </PageHead>
  );
}

type Row = { id: string; href: string; name: string; mark?: React.ReactNode; madeOf: string; size: string;
  /** Names (the sessions or programs it's in), or a line said as is. */
  used: string | string[] };

/**
 * Where a thing is used, in a line that fits: the first name and how many
 * more, "Foundations +2". The +2 stays when a long name is cut short, so a
 * row never passes for one place. The item's own page has the full list.
 */
function Used({ used, lead = '' }: { used: string | string[]; lead?: string }) {
  const [first, more] = typeof used === 'string' ? [used, 0] : [used[0], used.length - 1];
  return (
    <>
      <span className="truncate">{lead}{first}</span>
      {/* A real space, so it reads "Foundations +2" aloud too. */}
      {more > 0 && <span className="shrink-0">&nbsp;+{more}</span>}
    </>
  );
}

/**
 * A Library page's list. All three share their columns (the name, what it's
 * made of, how big, where it's used), so programs, sessions and drills read
 * alike, each pointing at the next. On a phone, a list with the same facts
 * under each name.
 */
export function LibraryTable({ cols, rows }: { cols: [string, string, string, string]; rows: Row[] }) {
  return (
    <>
      <ul className="card divide-y divide-outline-variant lg:hidden">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={r.href} className="flex items-center gap-3.5 px-4 py-3.5">
              {r.mark}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body-lg font-semibold text-on-surface">{r.name}</span>
                <span className="mt-0.5 block truncate text-body-sm text-on-surface">{r.madeOf}</span>
                <span className="mt-0.5 flex text-body-sm text-on-surface-variant"><Used used={r.used} lead={`${r.size} · `} /></span>
              </span>
              <span aria-hidden="true" className="text-on-surface-variant">›</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="card hidden overflow-hidden lg:block">
        <table className="w-full table-fixed text-left text-body">
          <colgroup><col className="w-[30%]" /><col /><col className="w-[17%]" /><col className="w-[23%]" /></colgroup>
          <thead className="border-b border-outline-variant eyebrow">
            <tr>{cols.map((c) => <th key={c} scope="col" className="px-5 py-3 font-semibold">{c}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {rows.map((r) => (
              <tr key={r.id} className="relative hover:bg-surface-container-low">
                <td className="px-5 py-3 font-semibold text-on-surface">
                  <span className="flex min-h-10 items-center gap-3.5">
                    {r.mark}
                    <Link href={r.href} className="truncate after:absolute after:inset-0">{r.name}</Link>
                  </span>
                </td>
                <td className="truncate px-5 py-3 text-on-surface-variant">{r.madeOf}</td>
                <td className="truncate px-5 py-3 text-on-surface-variant">{r.size}</td>
                <td className="px-5 py-3 text-on-surface-variant"><span className="flex"><Used used={r.used} /></span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/**
 * The drill's video as a picture: YouTube's own thumbnail, or a play mark for
 * a video somewhere else. Without one, an empty slot the same size: a grey
 * "No video" on every row was noise, the gap still shows which drills need
 * filming, and the names stay in line.
 */
export function Thumb({ url }: { url: string | null }) {
  const yt = youtubeId(url);
  const box = 'flex h-10 w-[4.5rem] shrink-0 items-center justify-center overflow-hidden rounded-small bg-surface-container-high text-on-surface-variant';
  if (!url) return <span aria-hidden="true" className="block h-10 w-[4.5rem] shrink-0" />;
  if (yt) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`https://i.ytimg.com/vi/${yt}/mqdefault.jpg`} alt="" loading="lazy" referrerPolicy="no-referrer" className={`${box} object-cover`} />
    );
  }
  return (
    <span className={box} title="A video link">
      <svg viewBox="0 0 24 24" className="size-4.5" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
    </span>
  );
}

/**
 * A program's first letter on a colour of its own, from its id: the same one
 * every time, so a program is known by sight in the list. Dark enough for
 * white type.
 */
export function ProgramTile({ id, name }: { id: string; name: string }) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return (
    <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-medium font-brand text-body-lg font-extrabold text-white"
          style={{ background: `hsl(${h} 45% 38%)` }}>{name.trim().charAt(0).toUpperCase()}</span>
  );
}
