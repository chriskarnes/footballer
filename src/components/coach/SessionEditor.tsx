'use client';
import { offline } from '@/lib/plain-error';
import { useMemo, useState, useTransition } from 'react';
import { saveSession, deleteSession, saveLibrarySession, deleteLibrarySession } from '@/app/(app)/coach/content-actions';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { useRouter } from 'next/navigation';
import { useToast } from './Toast';
import { drillTags, type DrillRow } from '@/lib/academy-week';
import { fillSession, joinTags } from '@/lib/session-fill';
import { DEFAULT_TARGET, MINUTE_CHOICES } from '@/lib/week-builder';
import { FOCUS_LABELS, type FocusArea } from '@/lib/types';
import { Chip } from '@/components/Chip';
import { Field } from './Field';
import { SaveBar } from './SaveBar';
import { DrillForm } from './DrillForm';
import { Disclose } from './Disclose';
import { Trail } from '@/components/BackLink';

/**
 * A session: a name and drills in order. Tap a drill to add it, use the
 * arrows to reorder. The total time is the sum of the drills.
 *
 * A drill that doesn't exist yet is written right here: the form opens in
 * place of the drill list, and saving puts the new drill at the end of the
 * session. Nothing typed so far is lost, because the page never changes.
 *
 * `target` is where the session lives, which decides what Save does:
 *   library  a session in the trainer's library, from the Sessions tab.
 *   placed   a session in a program week. With a library session behind it,
 *            Save changes it everywhere it's used, and the line above the
 *            button says where; when that's more than this one place there
 *            is a second button to save a copy for this week alone.
 *   legacy   a program week before migration 0017: the session is the week's own.
 */
export type SessionTarget =
  | { kind: 'library'; id?: string; usedIn: string[]; back?: string }
  | { kind: 'placed'; programId: string; week: number; placementId?: string; libraryId?: string | null; alsoIn: string[] }
  | { kind: 'legacy'; programId: string; week: number; id?: string };

/** The title as the name's own field, as on a drill's page: a fill on hover
 *  and a pencil say it can be typed into. `font: inherit` with `!` beats the
 *  iOS 16px floor in globals.css, which is there for small fields. */
const TITLE_FIELD = 'col-start-1 row-start-1 w-full min-w-0 rounded-small bg-transparent px-1.5 py-1.5 ![font:inherit] text-on-surface '
  + 'placeholder:text-on-surface-variant hover:bg-surface-container-low focus-visible:bg-surface-container-low '
  + 'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-1 focus-visible:outline-primary';

/** The drill rows' arrows and remove: borderless, so six drills aren't eighteen circles. 44px to the thumb, as .icon-btn is. */
const ROW_BTN = 'icon-btn bg-transparent text-on-surface-variant hover:text-on-surface disabled:invisible';

/** Where the bar, and what's under it, sit from xl (see the grid below). */
const BAR = 'xl:col-start-1 xl:row-start-2 xl:self-end';
const REST = 'space-y-6 empty:hidden xl:col-start-1 xl:row-start-3 xl:!mt-6';

export function SessionEditor({ target, session, drills: given, lastNote, head }: {
  target: SessionTarget;
  /** Said when removing it: it's the week's last session (see the page). */
  lastNote?: string;
  /** Editing one that has a name: the name is the page's title, typed into in
   *  place. A title over a "Session name" field said it twice. Without this
   *  (a new session) the page has its own title and the field stays. */
  head?: { back: { href: string; label: string }; eyebrow?: string; action?: React.ReactNode };
  session?: { name: string; drill_ids: string[] };
  drills: DrillRow[];
}) {
  // Drills written here, until the page's own list catches up.
  const [made, setMade] = useState<DrillRow[]>([]);
  // No drills at all yet (a first session, from setup): writing one is the
  // only way on, so the form starts open.
  const [writing, setWriting] = useState(!given.length && !session);
  const drills = useMemo(() => [...given, ...made.filter((m) => !given.some((g) => g.id === m.id))]
    .sort((a, b) => a.name.localeCompare(b.name)), [given, made]);
  const [name, setName] = useState(session?.name ?? '');
  const [ids, setIds] = useState<string[]>(session?.drill_ids ?? []);
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [busy, start] = useTransition();
  const byId = useMemo(() => new Map(drills.map((d) => [d.id, d])), [drills]);
  const minutes = ids.reduce((a, id) => a + (byId.get(id)?.minutes ?? 0), 0);
  const shown = drills.filter((d) => !q || d.name.toLowerCase().includes(q.toLowerCase()));

  // Said aloud: the drill lands in a list away from the button that added it.
  const [told, setTold] = useState('');
  const put = (d: DrillRow) => {
    setIds((xs) => [...xs, d.id]);
    setTold(`${d.name} added. ${ids.length + 1} ${ids.length ? 'drills' : 'drill'}, ${minutes + d.minutes} minutes.`);
  };

  const move = (i: number, by: number) => setIds((xs) => {
    const j = i + by; if (j < 0 || j >= xs.length) return xs;
    const next = [...xs]; [next[i], next[j]] = [next[j], next[i]]; return next;
  });

  return (
    // From xl, two columns: the session and its Save on the left, the drills
    // to put in it on the right, with their own scroll. Below that, one
    // column in the same order. The bar shares the session's cell, since
    // sticky floats only within that; the cell's padding is its room.
    <div className="max-w-2xl space-y-6 xl:grid xl:max-w-none xl:grid-cols-2 xl:grid-rows-[auto_auto_1fr] xl:gap-x-10 xl:space-y-0">
      <p role="status" className="sr-only">{told}</p>
      <div className="!mt-0 xl:col-span-2 xl:!mb-6">
      {head ? (
        // PageHead's order, with the name field as the title.
        <header className="page-band pb-5 pt-5 lg:pb-7 lg:pt-7">
          <Trail href={head.back.href} label={head.back.label} />
          {head.eyebrow && <p className="mb-1.5 text-body font-semibold text-on-pale-variant">{head.eyebrow}</p>}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h1 className="h-edit min-w-0 flex-1 basis-64">
              <label className="-my-1.5 -ml-1.5 inline-flex max-w-full items-center gap-1.5">
                {/* An invisible copy sizes the field to the name, so the pencil sits beside it. */}
                <span className="inline-grid min-w-0">
                  <span aria-hidden="true" className="invisible col-start-1 row-start-1 min-w-0 overflow-hidden whitespace-pre px-1.5 py-1.5">{name || 'Name this session'}</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label="Session name"
                         placeholder="Name this session" autoComplete="off" size={1} className={TITLE_FIELD} />
                </span>
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                     className="h-5 w-5 shrink-0 cursor-text text-on-surface-variant">
                  <path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              </label>
            </h1>
            {head.action && <div className="flex shrink-0 flex-wrap gap-2">{head.action}</div>}
          </div>
        </header>
      ) : <Field label="Session name"><input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Wall work" /></Field>}
      </div>

      <div className="space-y-6 xl:col-start-1 xl:row-start-2 xl:pb-24">
      {drills.length > 1 && (
        <Disclose label="Fill it for me" startOpen={!session?.drill_ids.length}>
          <FillPanel drills={drills} ids={ids} name={name}
                     onFill={(next, nextName) => { setIds(next); if (nextName !== null) setName(nextName); }} />
        </Disclose>
      )}

      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <p className="eyebrow">In this session</p>
          <span className="text-body text-on-surface-variant">{ids.length} {ids.length === 1 ? 'drill' : 'drills'} · {minutes} min</span>
        </div>
        {ids.length ? (
          <ol className="card divide-y divide-hairline">
            {ids.map((id, i) => {
              const d = byId.get(id);
              return (
                <li key={`${id}-${i}`} className="flex items-center gap-2 py-2.5 pl-4 pr-2">
                  <span className="w-5 shrink-0 text-body font-bold text-on-surface-variant">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block leading-snug text-body-lg font-semibold text-on-surface">{d?.name ?? 'Deleted drill'}</span>
                    {d && <span className="mt-0.5 block text-body-sm text-on-surface-variant">{[d.amount, `${d.minutes} min`].filter(Boolean).join(' · ')}</span>}
                  </span>
                  {/* The end ones' arrows go, rather than sit there greyed. */}
                  <button type="button" className={ROW_BTN} aria-label={`Move ${d?.name ?? 'drill'} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                    <RowIcon d="M12 19V5M6 11l6-6 6 6" />
                  </button>
                  <button type="button" className={ROW_BTN} aria-label={`Move ${d?.name ?? 'drill'} down`} disabled={i === ids.length - 1} onClick={() => move(i, 1)}>
                    <RowIcon d="M12 5v14M6 13l6 6 6-6" />
                  </button>
                  {/* Set off from the arrows, so a reorder doesn't land on it. */}
                  <button type="button" className={`${ROW_BTN} ml-2`} aria-label={`Remove ${d?.name ?? 'drill'}`} onClick={() => setIds((xs) => xs.filter((_, k) => k !== i))}>
                    <RowIcon d="M6 6l12 12M18 6L6 18" />
                  </button>
                </li>
              );
            })}
          </ol>
        ) : <p className="card-flat px-4 py-3 text-body text-on-surface-variant">No drills in it yet. Add them from the list.</p>}
      </section>
      </div>

      <section className="xl:col-start-2 xl:row-span-2 xl:row-start-2">
        {/* A drawer of parts, set apart from the session above it: a tinted
            panel and small rows with a plus, so a drill doesn't read as
            another session. -high, since plain surface-container barely
            showed on the trainer area's grey page. */}
        <div className="rounded-large-increased bg-surface-container-low p-4 xl:sticky xl:top-6 xl:flex xl:max-h-[calc(100dvh-3rem)] xl:flex-col">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <div>
            <p className="h-card">Add drills</p>
            {!writing && !!drills.length && <p className="mt-0.5 text-body-sm text-on-surface-variant">Tap a drill to put it in the session.</p>}
          </div>
          {!writing && <button type="button" onClick={() => setWriting(true)} className="shrink-0 text-body font-semibold text-on-surface underline underline-offset-4">New drill</button>}
        </div>
        {writing ? (
          <div className="card p-5 xl:min-h-0 xl:overflow-y-auto">
            <div className="h-card mb-4">New drill</div>
            <DrillForm back="" onCancel={() => setWriting(false)}
                       onSaved={(d) => { setMade((m) => [...m, d]); setIds((xs) => [...xs, d.id]); setWriting(false); }} />
          </div>
        ) : <>
        {drills.length > 6 && (
          <label className="text-field mb-2"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a drill" aria-label="Find a drill" /></label>
        )}
        {drills.length ? (
          <ul className="space-y-1 xl:min-h-0 xl:flex-1 xl:overflow-y-auto">
            {shown.map((d) => {
              const times = ids.filter((x) => x === d.id).length;
              return (
                <li key={d.id}>
                  <button type="button" onClick={() => put(d)} aria-label={`Add ${d.name} to the session`}
                          className="pressable flex w-full items-center gap-3 rounded-medium px-2 py-2 text-left">
                    <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-outline text-title font-semibold leading-none text-on-surface">+</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body font-semibold text-on-surface">{d.name}</span>
                      <span className="block truncate text-body-sm text-on-surface-variant">{[d.amount, `${d.minutes} min`].filter(Boolean).join(' · ')}</span>
                    </span>
                    {times > 0 && <span className="shrink-0 text-body-sm font-semibold text-on-surface-variant">In it{times > 1 ? ` ×${times}` : ''}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="card-flat px-4 py-3 text-body text-on-surface-variant">
            No drills yet. <button type="button" onClick={() => setWriting(true)} className="font-semibold text-on-surface underline underline-offset-4">Add your first</button>.
          </p>
        )}
        </>}
        </div>
      </section>

      {(() => {
        const run = (fn: () => Promise<{ ok: boolean; error?: string } | void>) => start(async () => {
          setErr('');
          const r = await fn().catch(offline);
          if (r && !r.ok) setErr(r.error ?? 'Couldn’t save.');
        });
        const body = { name, drillIds: ids };
        // Save stays in view while the drill list runs on under it (SaveBar).
        const summary = `${ids.length} ${ids.length === 1 ? 'drill' : 'drills'} · ${minutes} min`;
        const elsewhere = (places: string[]) => !places.length ? undefined
          : places.length === 1 ? `Also changes ${places[0]}` : `Also changes it in ${places.length} programs`;
        const save = (onClick: () => void) => (
          <button type="button" disabled={busy} className="btn-primary btn-sm pressable shrink-0 px-7" onClick={onClick}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        );
        if (target.kind === 'legacy') {
          const { programId, week, id } = target;
          return (
            <>
              <SaveBar className={BAR} summary={summary} error={err}>
                {save(() => run(() => saveSession({ id, programId, week, ...body })))}
              </SaveBar>
              <div className={REST}>{id && <Remove label="Delete this session" title="Delete this session?" confirm="Delete"
                             body={`It comes out of week ${week}. The drills stay.${lastNote ? ` ${lastNote}` : ''}`}
                             run={() => deleteSession(id)} then={`/coach/programs/${programId}#week-${week}`} />}</div>
            </>
          );
        }
        if (target.kind === 'library') {
          const { id, usedIn } = target;
          return (
            <>
              <SaveBar className={BAR} summary={summary} note={elsewhere(usedIn)} error={err}>
                {save(() => run(() => saveLibrarySession({ libraryId: id, ...body, back: target.back ?? '/coach/sessions' })))}
              </SaveBar>
              <div className={REST}>
              {!!usedIn.length && (
                <p className="text-body leading-snug text-on-surface-variant">
                  Used in <b className="font-semibold text-on-surface">{usedIn.join(', ')}</b>. Saving changes it there too.
                </p>
              )}
              {id && (usedIn.length
                ? <p className="text-center text-body text-on-surface-variant">To delete it, take it out of those weeks first.</p>
                : <Remove label="Delete this session" title="Delete this session?" confirm="Delete"
                          body="It isn’t in any program. The drills stay."
                          run={() => deleteLibrarySession(id)} then="/coach/sessions" />)}
              </div>
            </>
          );
        }
        const { programId, week, placementId, libraryId, alsoIn } = target;
        const back = `/coach/programs/${programId}#week-${week}`;
        const shared = !!libraryId && alsoIn.length > 0;
        return (
          <>
            <SaveBar className={BAR} summary={summary} note={shared ? elsewhere(alsoIn) : undefined} error={err}>
              {save(() => run(() => saveLibrarySession(
                !placementId ? { ...body, place: { programId, week }, back }
                  : libraryId ? { libraryId, ...body, back }
                  : { relink: placementId, ...body, back })))}
            </SaveBar>
            <div className={REST}>
            {shared && (
              <p className="text-body leading-snug text-on-surface-variant">
                Also used in <b className="font-semibold text-on-surface">{alsoIn.join(', ')}</b>.
              </p>
            )}
            {shared && placementId && (
              <button type="button" disabled={busy} className="btn-ghost pressable w-full"
                      onClick={() => run(() => saveLibrarySession({ relink: placementId, ...body, back }))}>
                Save a copy just for week {week}
              </button>
            )}
            {placementId && <Remove label={`Remove from week ${week}`} title={`Remove from week ${week}?`} confirm="Remove"
                                    body={`It stays in your sessions, and anywhere else it’s used.${lastNote ? ` ${lastNote}` : ''}`}
                                    run={() => deleteSession(placementId)} then={back} />}
            </div>
          </>
        );
      })()}
    </div>
  );
}

function RowIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true"
         stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
  );
}

/** `xs` without one of each of `drop`: a drill put in twice by hand keeps its other copy. */
function without(xs: string[], drop: string[]) {
  const left = [...drop];
  return xs.filter((x) => { const k = left.indexOf(x); if (k < 0) return true; left.splice(k, 1); return false; });
}

/**
 * Fill it for me: a length and what it works on, and the session fills from
 * the trainer's own drills by rules (lib/session-fill.ts). Drills put in by
 * hand stay; filling again, or Another mix, swaps only what the last fill put
 * in. After that it's the same editor: reorder, remove, add.
 */
function FillPanel({ drills, ids, name, onFill }: {
  drills: DrillRow[]; ids: string[]; name: string;
  /** The session's drills, and its name when the fill names it (null: leave it). */
  onFill: (ids: string[], name: string | null) => void;
}) {
  const [minutes, setMinutes] = useState(DEFAULT_TARGET.minutes);
  const [focus, setFocus] = useState<FocusArea[]>([]);
  // The last fill: what it put in, what it named the session, every drill
  // mixed in since the last plain Fill, and how many mixes.
  const [last, setLast] = useState<{ added: string[]; name: string; tried: string[]; mix: number } | null>(null);
  const [said, setSaid] = useState('');
  // Only tags some drill has: picking one with no drills would fill nothing.
  const inUse = useMemo(() => (Object.keys(FOCUS_LABELS) as FocusArea[])
    .filter((t) => drills.some((d) => drillTags(d).includes(t))), [drills]);
  const base = last ? without(ids, last.added) : ids;
  const stillIn = !!last && last.added.some((id) => ids.includes(id));
  const toggle = (t: FocusArea) => {
    setSaid('');
    setFocus((ts) => (ts.includes(t) ? ts.filter((x) => x !== t) : ts.length < 3 ? [...ts, t] : ts));
  };

  const fill = (again: boolean) => {
    const mix = again && last ? last.mix + 1 : 0;
    const tried = again && last ? [...new Set([...last.tried, ...last.added])] : [];
    const r = fillSession({ drills, minutes, focus, have: base, avoid: tried, seed: `mix:${mix}` });
    const named = !!r.name && (!name.trim() || name === last?.name);
    onFill(r.drill_ids, named ? r.name : null);
    setLast({ added: r.added, name: named ? r.name : (last?.name ?? ''), tried, mix });
    const leans = focus.filter((t) => !r.missing.includes(t));
    const from = leans.length ? `your ${joinTags(leans)} drills` : 'your drills';
    setSaid([
      r.missing.length ? `None of your drills work on ${joinTags(r.missing)} yet.` : '',
      !r.added.length
        ? (r.minutes >= minutes - 2 ? `It’s already ${r.minutes} min.` : leans.length || !focus.length ? `None of ${from} fit the time left.` : '')
        : r.minutes < minutes - 5
          ? `That’s all of ${from} that fit: ${r.minutes} of ${minutes} min. ${focus.length ? 'Tag more drills with what they work on, or add some below.' : 'Write a new drill below for the rest.'}`
          : `Put in ${r.added.length} ${r.added.length === 1 ? 'drill' : 'drills'}. Change anything below.`,
    ].filter(Boolean).join(' '));
  };

  return (
    <div className="rounded-large-increased bg-surface-container-low p-4">
      <p className="text-body-sm text-on-surface-variant">Picks from your drills by what they work on. Change anything after.</p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Length">
        {MINUTE_CHOICES.map((m) => <Chip key={m} on={minutes === m} onClick={() => { setMinutes(m); setSaid(''); }}>{m} min</Chip>)}
      </div>
      {inUse.length ? (
        <fieldset className="mt-4">
          <legend className="mb-1.5 text-body font-semibold text-on-surface-variant">Works on</legend>
          <div className="flex flex-wrap gap-2">
            {inUse.map((t) => (
              <span key={t} className={!focus.includes(t) && focus.length >= 3 ? 'opacity-40' : ''}>
                <Chip on={focus.includes(t)} onClick={() => toggle(t)}>{FOCUS_LABELS[t]}</Chip>
              </span>
            ))}
          </div>
          <p className="mt-1.5 text-body-sm text-on-surface-variant">Up to three. None picked: any of your drills.</p>
        </fieldset>
      ) : (
        <p className="mt-4 text-body-sm leading-snug text-on-surface-variant">
          None of your drills say what they work on yet, so it picks from all of them. Set Works on in each drill to fill by focus.
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2.5">
        <button type="button" onClick={() => fill(false)} className="btn-primary btn-sm pressable">{base.length ? 'Fill the rest' : 'Fill it'}</button>
        {stillIn && <button type="button" onClick={() => fill(true)} className="btn-ghost btn-sm pressable">Another mix</button>}
      </div>
      <div aria-live="polite">{said && <p className="mt-2.5 text-body-sm leading-snug text-on-surface">{said}</p>}</div>
    </div>
  );
}

/** The quiet way out at the bottom of the editor, behind a second tap. */
function Remove({ label, title, body, confirm, run, then }: {
  label: string; title: string; body: string; confirm: string;
  run: () => Promise<{ ok: boolean; error?: string }>; then: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const router = useRouter();
  const toast = useToast();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
              className="w-full text-center text-body font-semibold text-on-surface-variant underline underline-offset-4">{label}</button>
      {err && <p role="alert" className="text-center text-body font-semibold text-on-surface">{err}</p>}
      <ConfirmSheet open={open} busy={busy} title={title} confirmLabel={confirm} body={body}
        onCancel={() => setOpen(false)}
        onConfirm={async () => {
          setBusy(true);
          const r = await run().catch(offline);
          setBusy(false); setOpen(false);
          if (r.ok) { toast(confirm === 'Delete' ? 'Session deleted.' : 'Removed.'); router.push(then); }
          else setErr(r.error ?? 'Couldn’t do that.');
        }} />
    </>
  );
}
