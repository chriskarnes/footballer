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

type Row = { id: string; href: string; name: string; mark?: React.ReactNode; madeOf: string; size: string; used: string };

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
                <span className="mt-0.5 block truncate text-body-sm text-on-surface-variant">{r.size} · {r.used}</span>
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
                <td className="truncate px-5 py-3 text-on-surface-variant" title={r.madeOf}>{r.madeOf}</td>
                <td className="truncate px-5 py-3 text-on-surface-variant">{r.size}</td>
                <td className="truncate px-5 py-3 text-on-surface-variant" title={r.used}>{r.used}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/**
 * The drill's video as a picture: YouTube's own thumbnail, a link mark for a
 * video somewhere else, an empty frame for none. So a list shows at a glance
 * which drills still need filming.
 */
export function Thumb({ url }: { url: string | null }) {
  const yt = youtubeId(url);
  const box = 'flex h-10 w-[4.5rem] shrink-0 items-center justify-center overflow-hidden rounded-small bg-surface-container-high text-on-surface-variant';
  if (yt) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`https://i.ytimg.com/vi/${yt}/mqdefault.jpg`} alt="" loading="lazy" referrerPolicy="no-referrer" className={`${box} object-cover`} />
    );
  }
  return (
    <span className={box} title={url ? 'A video link' : 'No video yet'}>
      {url
        ? <svg viewBox="0 0 24 24" className="size-4.5" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        : <span className="text-caption font-semibold">No video</span>}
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
