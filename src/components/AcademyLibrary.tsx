import { getViewer } from '@/lib/viewer';
import { loadMyContent } from '@/lib/academy-data';
import { drillTags, programWeek, sessionsForWeek, type SessionRow } from '@/lib/academy-week';
import { localDate } from '@/lib/progress';
import { LibraryField, LibraryFinder, LibraryLink, LibraryResults, type LibraryRow } from './LibrarySearch';
import { DrillTopics } from './DrillTopics';
import { FOCUS_LABELS, type FocusArea } from '@/lib/types';
import { BandTitle, BrandBand } from './BrandBand';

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
 * The program they're on is the one block, open at this week's sessions, with
 * its other weeks a tap away. The other programs share a tile, and the drill
 * topics are a grid, two across: it was nineteen rows that all looked the
 * same. Past eight drills there's a search, in the band.
 */
export async function AcademyLibrary() {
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
  // One with no sessions in it yet has nothing to open.
  const programs = c.programs.filter((p) => c.sessions.some((s) => s.program_id === p.id))
    .sort((a, b) => Number(onWeek.has(b.id)) - Number(onWeek.has(a.id)));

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

  const sessionRow = (s: SessionRow): LibraryRow => ({ href: `/train/session/${s.id}?from=library`, name: s.name, detail: size(s) });
  // Theirs, further along first where they're on two; it gets the block.
  const current = programs[0] && onWeek.has(programs[0].id) ? programs[0] : null;
  const week = current ? onWeek.get(current.id)! : 0;
  // What their week is made of: a week with nothing of its own repeats the last.
  const thisWeek = current ? sessionsForWeek(c.sessions, current.id, week) : [];
  const others = programs.filter((p) => p !== current);

  /** A program's sessions, week by week. */
  const weeksOf = (programId: string, here?: number) => {
    const all = c.sessions.filter((s) => s.program_id === programId).sort((a, b) => a.week - b.week || a.position - b.position);
    return [...new Set(all.map((s) => s.week))].map((w) => (
      <div key={w} className="border-t border-hairline">
        <h3 className="px-4 pb-1 pt-3.5 text-body-sm font-bold text-on-surface-variant">Week {w}{w === here ? ' · This week' : ''}</h3>
        <ul className="divide-y divide-hairline">{all.filter((s) => s.week === w).map((s) => <LibraryLink key={s.id} row={sessionRow(s)} />)}</ul>
      </div>
    ));
  };

  const sections = (
    <>
      {current && (
        <section className="mt-6">
          <div className="brand-card p-5">
            <p className="text-body font-semibold text-on-surface-brand-variant">Your program</p>
            <h2 className="loud mt-1.5 text-[28px]">{current.name}</h2>
            <p className="mt-2 text-body-lg font-semibold text-on-surface-brand-variant">
              Week {week} of {current.weeks}
            </p>
          </div>
          <div className="card mt-2.5 overflow-hidden">
            <h3 className="px-4 pb-1 pt-4 text-body-sm font-bold text-on-surface-variant">This week</h3>
            <ul className="divide-y divide-hairline">{thisWeek.map((s) => <LibraryLink key={s.id} row={sessionRow(s)} />)}</ul>
            <details className="group border-t border-hairline">
              <summary className="pressable flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 [&::-webkit-details-marker]:hidden">
                <span className="text-body-lg font-bold text-on-surface">Every week</span>
                <span className="transition-transform group-open:rotate-90"><Chevron /></span>
              </summary>
              {weeksOf(current.id, thisWeek[0]?.week)}
            </details>
          </div>
        </section>
      )}

      {!!others.length && (
        <section className="mt-9">
          <h2 className="h-sec mb-3">{current ? 'More programs' : 'Programs'}</h2>
          <div className="card divide-y divide-hairline overflow-hidden">
            {others.map((p) => {
              const n = c.sessions.filter((s) => s.program_id === p.id).length;
              return (
                <details key={p.id} className="group">
                  <summary className="pressable flex min-h-16 cursor-pointer list-none items-center gap-4 px-4 py-3 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1">
                      <span className="block text-title-sm font-bold leading-snug text-on-surface">{p.name}</span>
                      <span className="mt-0.5 block text-body font-semibold text-on-surface-variant">{onWeek.has(p.id) ? `You’re on week ${onWeek.get(p.id)}` : `${n} ${n === 1 ? 'session' : 'sessions'}`}</span>
                    </span>
                    <span className="transition-transform group-open:rotate-90"><Chevron /></span>
                  </summary>
                  {weeksOf(p.id)}
                </details>
              );
            })}
          </div>
        </section>
      )}

      {!!groups.length && (
        <section className="mt-9">
          <h2 className="h-sec mb-3">Drills</h2>
          <DrillTopics topics={groups.map((g) => ({
            key: g.key, title: g.title,
            rows: g.drills.map((d) => ({ href: `/train/drill/${d.id}?from=library`, name: d.name, detail: d.amount ?? `${d.minutes} min` })),
          }))} />
        </section>
      )}
    </>
  );

  return (
    <LibraryFinder>
      <BrandBand pale>
        <BandTitle tagged={false}>Library</BandTitle>
        {c.drills.length > 8 && <LibraryField />}
      </BrandBand>
      <LibraryResults rows={rows}>{sections}</LibraryResults>
    </LibraryFinder>
  );
}
