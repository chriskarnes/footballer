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
