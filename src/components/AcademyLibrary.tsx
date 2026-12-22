import Link from 'next/link';
import { getViewer } from '@/lib/viewer';
import { loadMyContent } from '@/lib/academy-data';
import { drillTags, programWeek, type SessionRow } from '@/lib/academy-week';
import { localDate } from '@/lib/progress';
import { LibrarySearch, type LibraryRow } from './LibrarySearch';
import { FOCUS_LABELS, type FocusArea } from '@/lib/types';
import { BandTag, BandTitle, BrandBand } from './BrandBand';

const label = (t: string) => FOCUS_LABELS[t as FocusArea] ?? t;
const Chevron = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0 text-on-surface-variant" fill="none"
       stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M9 6l6 6-6 6" /></svg>
);

/**
 * The order the drill categories are listed in: ball work first, then the
 * body. They came out in whatever order the first drills happened to be
 * tagged. Anything not named here (Power, a tag of the trainer's own) follows,
 * in the order it's met.
 */
const ORDER: string[] = [
  'ball_mastery', 'first_touch', 'passing', 'dribbling', 'finishing', 'crossing', 'juggling', 'weak_foot',
  'speed', 'agility', 'strength', 'core', 'conditioning', 'mobility',
] satisfies FocusArea[];
const rank = (t: string) => { const i = ORDER.indexOf(t); return i < 0 ? ORDER.length : i; };

/**
 * The academy's own programs and drills, for players, when their trainer
 * lets them browse (0015). Any session or drill runs and is recorded like
 * one their trainer set. Null when it's off or there's nothing in it.
 *
 * Programs, then one closed row per drill category that opens in place, as a
 * program does. Every drill used to be listed under its category's heading:
 * fifty drills and sixteen headings to scroll through on a phone. The
 * programs they're on come first; past eight drills, there's a search.
 */
export async function AcademyLibrary({ heading = true }: { heading?: boolean }) {
  const v = await getViewer();
  if (!v.academy || !v.user || !v.role) return null;
  // The same read as their week, so the page asks once.
  const c = await loadMyContent(v.db, v.academy.id, v.user.id);
  if (!c.defaults.playerLibrary) return null;
  if (!c.programs.length && !c.drills.length) return null;

  // A stable sort, so tags outside ORDER keep the order they were met in.
  const tags = [...new Set(c.drills.flatMap(drillTags))].sort((a, b) => rank(a) - rank(b));
  const groups = [
    ...tags.map((t) => ({ key: t, title: label(t), drills: c.drills.filter((d) => drillTags(d)[0] === t) })),
    { key: 'other', title: 'More drills', drills: c.drills.filter((d) => !drillTags(d).length) },
  ].filter((g) => g.drills.length);

  // Which week they're on of each program that's theirs, and those first.
  const today = localDate(new Date(), v.academy.timeZone ?? 'UTC');
  const starts = [
    ...c.groups.filter((g) => !g.archived && c.memberships.some((m) => m.group_id === g.id && m.user_id === v.user!.id)),
    ...c.playerPrograms.filter((p) => p.user_id === v.user!.id),
  ];
  const onWeek = new Map<string, number>();
  for (const s of starts) {
    const p = c.programs.find((x) => x.id === s.program_id);
    const n = p && s.starts_on ? programWeek(s.starts_on, p.weeks, today) : null;
    // Two groups on one program at different weeks: the further one.
    if (p && n) onWeek.set(p.id, Math.max(n, onWeek.get(p.id) ?? 0));
  }
  const programs = [...c.programs].sort((a, b) => Number(onWeek.has(b.id)) - Number(onWeek.has(a.id)));

  const byId = new Map(c.drills.map((d) => [d.id, d]));
  const size = (s: SessionRow) => {
    const ds = s.drill_ids.flatMap((id) => byId.get(id) ?? []);
    return `${ds.reduce((a, d) => a + d.minutes, 0)} min · ${ds.length} ${ds.length === 1 ? 'drill' : 'drills'}`;
  };
  // A session placed in several weeks is found once.
  const once = new Map(c.sessions.map((s) => [s.library_id ?? s.id, s] as const).reverse());
  const rows: LibraryRow[] = [
    ...[...once.values()].map((s) => ({ href: `/train/session/${s.id}?from=library`, name: s.name, detail: size(s) })),
    ...c.drills.map((d) => ({ href: `/train/drill/${d.id}?from=library`, name: d.name, detail: d.amount ?? `${d.minutes} min` })),
  ].sort((a, b) => a.name.localeCompare(b.name));

  const sections = (
    <>
      {!!c.programs.length && (
        <section className="mt-8">
          <h2 className="h-sec mb-3">Programs</h2>
          <div className="stagger space-y-2.5">
            {programs.map((p) => {
              const sessions = c.sessions.filter((s) => s.program_id === p.id).sort((a, b) => a.week - b.week || a.position - b.position);
              if (!sessions.length) return null;
              const weeks = [...new Set(sessions.map((s) => s.week))];
              return (
                <details key={p.id} className="card group overflow-hidden">
                  <summary className="pressable flex cursor-pointer list-none items-center gap-4 p-4">
                    <span className="min-w-0 flex-1">
                      <span className="block text-title-sm font-bold leading-snug text-on-surface">{p.name}</span>
                      <span className="mt-0.5 block text-body font-semibold text-on-surface-variant">{onWeek.has(p.id) ? `You’re on week ${onWeek.get(p.id)}` : `${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'}`}</span>
                    </span>
                    <span className="transition-transform group-open:rotate-90"><Chevron /></span>
                  </summary>
                  {weeks.map((w) => (
                    <div key={w} className="border-t border-outline-variant">
                      <h3 className="px-4 pb-1 pt-3.5 text-body-sm font-bold text-on-surface-variant">Week {w}</h3>
                      <ul className="divide-y divide-outline-variant">
                        {sessions.filter((s) => s.week === w).map((s) => (
                          <li key={s.id}>
                            <Link href={`/train/session/${s.id}?from=library`} className="flex min-h-14 items-center gap-3 px-4 py-3">
                              <span className="min-w-0 flex-1">
                                <span className="block text-body-lg font-bold text-on-surface">{s.name}</span>
                                <span className="block text-body font-medium text-on-surface-variant">{size(s)}</span>
                              </span>
                              <Chevron />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </details>
              );
            })}
          </div>
        </section>
      )}

      {!!groups.length && (
        <section className="mt-8">
          <h2 className="h-sec mb-3">Drills</h2>
          <div className="space-y-2.5">
            {groups.map((g) => (
              <details key={g.key} className="card group overflow-hidden">
                <summary className="pressable flex cursor-pointer list-none items-center gap-4 p-4">
                  <span className="min-w-0 flex-1">
                    <span className="block text-title-sm font-bold leading-snug text-on-surface">{g.title}</span>
                    <span className="mt-0.5 block text-body font-semibold text-on-surface-variant">{g.drills.length} {g.drills.length === 1 ? 'drill' : 'drills'}</span>
                  </span>
                  <span className="transition-transform group-open:rotate-90"><Chevron /></span>
                </summary>
                <ul className="divide-y divide-outline-variant border-t border-outline-variant">
                  {g.drills.map((d) => (
                    <li key={d.id}>
                      <Link href={`/train/drill/${d.id}?from=library`} className="flex min-h-14 items-center gap-3 px-4 py-3">
                        <span className="min-w-0 flex-1">
                          <span className="block text-body-lg font-bold text-on-surface">{d.name}</span>
                          <span className="block truncate text-body font-medium text-on-surface-variant">{d.amount ?? `${d.minutes} min`}</span>
                        </span>
                        <Chevron />
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </section>
      )}
    </>
  );

  return (
    <div>
      {heading && (
        <BrandBand>
          <BandTag>Library</BandTag>
          <BandTitle>Pick one and go</BandTitle>
        </BrandBand>
      )}

      {c.drills.length > 8 ? <LibrarySearch rows={rows}>{sections}</LibrarySearch> : sections}
    </div>
  );
}
