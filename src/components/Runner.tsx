'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { Exercise } from '@/lib/types';
import { haptic } from '@/lib/haptics';
import { useWakeLock } from '@/lib/use-wake-lock';
import { useNow } from '@/lib/use-now';
import { relativeDay } from '@/lib/training-stats';
import { pastCount, pastDrills, type PastSession } from '@/lib/past-session';
import { PENDING_FLUSH, PENDING_SENT, pendingFinish, pendingWorkout } from '@/lib/pending';
import { lastUser, ownerOf, whoIsHere } from '@/lib/phone-session';
import { newId } from '@/lib/new-id';
import { EFFORT } from '@/lib/speed-guide';
import { isYoutubeShort, youtubeId, youtubeStart } from '@/lib/video';
import { amountLabel, plainAmount } from '@/lib/drill-copy';
import { Avatar } from './Avatar';
import { BackButton, BackLink } from './BackLink';
import { Tick, TickMark } from './TickMark';
import { loudSize } from './BandText';

type Phase = 'running' | 'confirm-end' | 'finished';
/** What became of the finished session. `signin` means it's waiting in this
 *  browser for an account — see pending.ts. */
type Save = 'saving' | 'saved' | 'signin' | 'queued' | 'error';
type Trainer = { name: string | null; photo: string | null };
type Feel = 'easy' | 'right' | 'hard';

// How the session felt, onto the saved session. Nothing to say if it fails:
// it's a nice-to-have on top of a session that's already kept.
function sendFeel(id: string, feel: Feel) {
  fetch('/api/workouts', {
    method: 'PATCH', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id, feel }), keepalive: true,
  }).catch(() => {});
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * The minutes a session counts for: the planned length of the drills ticked.
 * It used to be the time between ticks, and players train with the phone in
 * a bag and tick the lot at the end, so a 20-minute session went down as
 * one. A drill done counts for its length, however fast the ticks were.
 */
function tickedMinutes(drills: Exercise[], done: Set<string>, rounds: number): number {
  const seconds = drills.filter((d) => done.has(d.id)).reduce((a, d) => a + d.total_seconds, 0) * rounds;
  return seconds ? Math.max(1, Math.round(seconds / 60)) : 0;
}

/** Whether a drill opens to show how: steps, or a video that plays here. */
const showable = (d: Exercise | undefined) => !!d && (!!d.how?.length || !!youtubeId(d.video_url));

/** The weekday (Monday 0) of the first of these in the player's own week, or null. */
function firstThisWeek(at: string[], now = new Date()): number | null {
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const times = at.map((a) => new Date(a)).filter((t) => t >= monday && t <= now).sort((a, b) => +a - +b);
  return times.length ? (times[0].getDay() + 6) % 7 : null;
}

/** Scrolls to an element once React has drawn it; no glide for anyone who asked for less motion. */
function glide(el: () => Element | null | undefined, block: ScrollLogicalPosition = 'start') {
  requestAnimationFrame(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el()?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block });
  });
}

export function Runner({
  title, note, drills, workoutId, sessionRef, back, doneHref, rounds = 1, source,
  completedDay = null, completedAt, past: opened = null, trainer, spec, owner, preview = false, onBack, week,
}: {
  /** How the player's week stood when they opened this, for the finish:
   *  what was set and done, whether this one adds to it, and what's next
   *  (with its day, when that's still to come). */
  week?: { done: number; planned: number; counts: boolean; next: { title: string; day: string | null } | null } | null;
  /** A trainer looking at their own session as a player would: nothing is saved. */
  preview?: boolean;
  /** Shown in a dialog over the page it came from: every way out closes it
   *  (this) instead of going to `back` or `doneHref`. */
  onBack?: () => void;
  title: string; drills: Exercise[];
  /** One line under the title, when there's something to say: the trainer's
   *  note on this session or on a drill set just for them, or how many rounds.
   *  With a trainer, it's in their words, beside their face. */
  note?: string | null;
  workoutId?: string; sessionRef?: string;
  /** Where the drills came from. Defaults to library when there's a sessionRef,
   *  coach otherwise. 'speed' drills aren't library rows, so history keeps the
   *  session but not per-drill ticks — see /api/workouts. */
  source?: 'library' | 'coach' | 'speed' | 'academy' | 'addon';
  /** A short coach circuit is done more than once. A drill is ticked when every
   *  round of it is done, so only the totals need to know. */
  rounds?: number;
  /** Where this session was opened from. The runner fills the screen and the tab
   *  bar does not lead back to the program, so without this it is a dead end. */
  back?: { href: string; label: string };
  /** Where Done goes once the session is over. Defaults to `back` — a library
   *  session returns to its program, where the next session is. */
  doneHref?: string;
  /** Done already this week: the weekday it was finished (Monday 0), from the
   *  same week Train reads. It opens as done, with Do it again. */
  completedDay?: number | null;
  /** The same for Speed: when it was finished lately. Whether that's this week
   *  is the player's own week, so it's worked out here, once on the phone. */
  completedAt?: string[];
  /** Opened from Your training: the time it was done. It opens as that, with
   *  the drills ticked then, and Do it again. */
  past?: PastSession | null;
  /** The trainer, when the drills are theirs and a player is looking: their
   *  face once, under the title, and their name on the finish. */
  trainer?: Trainer;
  /** What the session was built from (focus, length, rounds), for a session
   *  built on Train. Saved with it, so Plan can learn what they actually train. */
  spec?: Record<string, unknown>;
  /** Who's signed in, as the server saw it. A finish that can't go now is
   *  kept as theirs: offline, or with the sign-in lapsed, the phone's own
   *  session can be gone (an expired one can't refresh without signal), and
   *  a saved-for-later session can't be kept with nobody to say whose. */
  owner?: string | null;
}) {
  const [done, setDone] = useState<Set<string>>(new Set());
  const [phase, setPhase] = useState<Phase>('running');
  const [save, setSave] = useState<Save>('saving');
  const router = useRouter();
  const [played, setPlayed] = useState(0);
  // A trainer's session asks how it felt: that's what steps the next week up.
  const [savedId, setSavedId] = useState<string | null>(workoutId ?? null);
  const [feel, setFeel] = useState<Feel | null>(null);
  // The feel can be picked while the save is still on its way: it rides along
  // as soon as there's a session to put it on, even if they've left by then.
  const feelRef = useRef<Feel | null>(null);
  const asksFeel = source === 'academy' || source === 'addon';
  // Done already this week: shown done, every drill ticked and nothing to
  // change, until they choose to go again. A redo is a new session of its
  // own: it counts for This week and their trainer sees it, and the week's
  // tick stays where it was.
  const [doneDay, setDoneDay] = useState<number | null>(completedDay);
  const [checked, setChecked] = useState(!completedAt?.length);
  // The one from their training being looked at, until they go again.
  const [old, setOld] = useState<PastSession | null>(opened);
  const review = doneDay !== null || !!old;
  const then = old ? pastDrills(old, drills.map((d) => d.id)) : null;
  const now = useNow();
  // Which drill is open to show how. One at a time: the list is the
  // thing being worked through. A run starts with the first one open.
  const [howOpen, setHowOpen] = useState<string | null>(
    () => (completedDay === null && !opened && showable(drills[0]) ? drills[0].id : null));
  const rows = useRef(new Map<string, HTMLLIElement>());
  const finishRef = useRef<HTMLButtonElement>(null);
  // Finish and "Do it again" swap the whole screen: focus goes with it, so a
  // keyboard or screen reader isn't left on nothing.
  const finishedHeading = useRef<HTMLHeadingElement>(null);
  const focusFirst = useRef(false);

  // Ticks outlive a refresh, the phone dropping the app in a bag, or a trip
  // to another tab and back: kept on the phone until Finish, for half a day.
  const tickKey = `forge.ticks:${workoutId ?? sessionRef ?? title}:${drills.map((d) => d.id).join(',')}`;
  // Done this week already: it opens as done, not half-ticked. A Speed
  // session done last week (same id, next week of the block) still restores.
  const rerunRef = useRef(false);
  const doneBefore = !!opened || completedDay !== null || !!(completedAt?.length && firstThisWeek(completedAt) !== null);
  useEffect(() => {
    // A trainer's look at it starts clean each time.
    if (preview) return;
    try {
      const raw = localStorage.getItem(tickKey);
      if (!raw) return;
      const { at, ids, again: rerun } = JSON.parse(raw) as { at: number; ids: string[]; again?: boolean };
      if (Date.now() - at > 12 * 3600_000) { localStorage.removeItem(tickKey); return; }
      // Done before, and these ticks are from that run: it opens as done.
      // Ticks from "Do it again" open the second run where it was.
      if (doneBefore && !rerun) return;
      const keep = ids.filter((id) => drills.some((d) => d.id === id));
      if (keep.length) { if (doneBefore) { rerunRef.current = true; setDoneDay(null); setOld(null); } setDone(new Set(keep)); }
    } catch { /* nothing kept */ }
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickKey]);
  const keepTicks = (next: Set<string>) => {
    if (preview) return;
    try {
      if (next.size) localStorage.setItem(tickKey, JSON.stringify({ at: Date.now(), ids: [...next], again: doneBefore }));
      else localStorage.removeItem(tickKey);
    } catch { /* storage blocked: they live in memory only */ }
  };

  const doneKey = completedAt?.join() ?? '';
  useEffect(() => {
    if (!doneKey) return;
    const day = firstThisWeek(doneKey.split(','));
    // A second run restored from its ticks stays running.
    if (day !== null && !rerunRef.current) { setDoneDay(day); setHowOpen(null); }
    setChecked(true);
  }, [doneKey]);

  const total = drills.reduce((a, d) => a + d.total_seconds, 0) * rounds;
  const totalTouches = drills.reduce((a, d) => a + d.touches, 0) * rounds;
  const doneTouches = drills.filter((d) => done.has(d.id)).reduce((a, d) => a + d.touches, 0) * rounds;
  const allDone = drills.length > 0 && done.size === drills.length;
  const finished = phase === 'finished';
  useEffect(() => { if (finished) finishedHeading.current?.focus(); }, [finished]);
  useEffect(() => {
    if (!focusFirst.current || done.size) return;
    focusFirst.current = false;
    rows.current.get(drills[0]?.id)?.querySelector<HTMLElement>('button, [role="checkbox"]')?.focus();
  });
  // Once the block at the top has scrolled away, a slim bar keeps the count in view.
  const count = useRef<HTMLDivElement>(null);
  const [past, setPast] = useState(false);
  useEffect(() => {
    // The whole block, not the count in it: sooner, the bar sat over its foot.
    const el = count.current?.closest('section');
    if (!el) return;
    const o = new IntersectionObserver(([e]) => setPast(!e.isIntersecting));
    o.observe(el);
    return () => o.disconnect();
  }, [checked, review, finished]);
  // The drill to tick next: its circle breathes.
  const current = review ? null : drills.find((d) => !done.has(d.id))?.id ?? null;

  // Hold the screen open while they train. The phone is on the ground against
  // a cone for most of this; on the summary, or a session already done, it
  // can sleep.
  useWakeLock(!finished && !review);

  const toggle = (id: string) => {
    if (finished || review) return;
    const next = new Set(done);
    const ticking = !next.has(id);
    if (ticking) { next.add(id); haptic('select'); } else { next.delete(id); haptic('tap'); }
    setDone(next);
    keepTicks(next);
    // Unticking the last drill takes back an "end early" that was about to
    // become "end with nothing done".
    if (phase === 'confirm-end') setPhase('running');
    // Unticking moves nothing. A tick moves on to the next drill still to
    // do, after this one: it opens, just under the progress bar. After the
    // last, everything closes and Finish comes up.
    if (!ticking) return;
    const i = drills.findIndex((x) => x.id === id);
    const after = [...drills.slice(i + 1), ...drills.slice(0, i)].find((x) => !next.has(x.id));
    if (!after) { setHowOpen(null); glide(() => finishRef.current, 'center'); return; }
    setHowOpen(showable(after) ? after.id : null);
    glide(() => rows.current.get(after.id));
  };

  const again = () => {
    haptic('tap');
    setDoneDay(null);
    setOld(null);
    setDone(new Set());
    setHowOpen(showable(drills[0]) ? drills[0].id : null);
    focusFirst.current = true;
    window.scrollTo({ top: 0 });
  };

  // One finish, one body: "Try again" resends the same one (same client_id,
  // same time), so a save whose answer was lost isn't made twice.
  // The server turned it down. Stays set while it's tried again, so the screen
  // doesn't go back to cheering until it's kept.
  const [failed, setFailed] = useState(false);
  /** What became of it. Turned down, the ticks go back on the phone, so
   *  leaving doesn't lose the session: it opens where it was, ready to finish. */
  const settle = (s: Exclude<Save, 'saving'>) => {
    setSave(s);
    setFailed(s === 'error');
    keepTicks(s === 'error' ? done : new Set());
  };
  const attempt = useRef<{ fresh: Record<string, unknown>; patch: Record<string, unknown> | null } | null>(null);

  async function send(minutes: number, retry = false) {
    setSave('saving');
    if (!retry || !attempt.current) attempt.current = build(minutes);
    const { fresh } = attempt.current;
    await deliver(fresh, attempt.current.patch ?? fresh);
  }

  function build(minutes: number) {
    const completed_at = new Date().toISOString();
    const doneIds = drills.filter((d) => done.has(d.id)).map((d) => d.id);
    // The whole session as a new one: a fresh finish, or a saved-for-later one
    // that was removed in the meantime. client_id makes a resend (the answer
    // lost to the signal) count once.
    const fresh = { title, source: source ?? (sessionRef ? 'library' : 'coach'), source_ref: sessionRef,
          exercise_ids: drills.map((d) => d.id), done_ids: doneIds,
          planned_minutes: Math.round(total / 60), planned_touches: totalTouches,
          ...(spec ? { spec } : {}),
          actual_minutes: minutes, actual_touches: doneTouches,
          status: 'completed', completed_at, client_id: newId() };
    const patch = workoutId
      ? { id: workoutId, doneIds, actual_minutes: minutes, actual_touches: doneTouches, completed_at }
      : null;
    return { fresh, patch };
  }

  // Whose a finish is that can't go now: the session on the phone, or failing
  // that the player the page was opened for, or (the phone's sign-in only out
  // of reach) the account last signed in here. Only with none is it nobody's.
  async function whose(): Promise<string | null> {
    return ownerOf(await whoIsHere(), owner, lastUser());
  }

  async function deliver(fresh: Record<string, unknown>, first: Record<string, unknown>) {
    let body = first;
    const post = (b: Record<string, unknown>, method: 'POST' | 'PATCH') =>
      fetch('/api/workouts', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
    let patched = body !== fresh;
    const q = patched ? pendingFinish : pendingWorkout;
    // What waits on the phone. A saved-for-later session may be deleted
    // (on another phone) before it goes: then it's sent whole, rather than
    // a 404 that drops it.
    const waiting = patched ? { ...first, fallback: fresh } : fresh;
    const withFeel = () => (feelRef.current ? { ...waiting, feel: feelRef.current } : waiting);
    // Kept on the phone first, and only then sent. On a weak signal the send
    // can hang for a long while with the phone back in a bag; kept only once
    // it had failed, a finish was lost if the page was closed before then.
    // This runs before the first await, so it's done by the time Finish
    // returns. (A saved-for-later session with nobody to say whose isn't
    // kept yet: it could go to whoever signs in next. See below.)
    let w = queued.current && queued.current.q === q && q.has(queued.current.id) ? queued.current : null;
    if (!w && (owner || !patched)) {
      w = { q, id: q.stash(withFeel(), owner ?? null), body: waiting };
      queued.current = w;
    }
    // It couldn't go now. Still on the phone, it waits for signal or a
    // sign-in; if PendingSaves got it through meanwhile, it's saved.
    const wait = async (lapsed: boolean) => {
      if (w && !w.q.has(w.id)) {
        const r = w.q.result(w.id);
        if (r?.id) setSavedId(r.id);
        queued.current = null;
        settle(r && !r.ok ? 'error' : 'saved');
        return;
      }
      const uid = await whose();
      // A saved-for-later session is someone's row: with nobody to say whose,
      // marking it done could go to whoever signs in next. Not kept.
      if (!uid && patched) { w?.q.drop(w.id); queued.current = null; settle('error'); return; }
      if (!w) { w = { q, id: q.stash(withFeel(), uid), body: waiting }; queued.current = w; }
      else if (uid !== (owner ?? null)) w.q.reown(w.id, uid);
      // Signed out, or the sign-in has lapsed: it waits for a sign-in, and says so.
      settle(lapsed || !uid ? 'signin' : 'queued');
    };
    try {
      let res = await post(body, patched ? 'PATCH' : 'POST');
      if (res.status === 404 && patched) { body = fresh; patched = false; res = await post(body, 'POST'); }
      // This used to say "Saved to your history" whatever came back, and Train
      // needs no account — so most first sessions were reported saved and
      // weren't. A signed-out finish (or one whose sign-in has lapsed) is kept
      // in this browser until sign-in.
      if (res.status === 401) await wait(true);
      // The server or the host failing (5xx) is like no signal: keep it and send later.
      else if (res.status >= 500) throw new Error(String(res.status));
      else {
        // Answered: saved, or turned down for good. Either way it's no longer waiting.
        w?.q.drop(w.id);
        queued.current = null;
        settle(res.ok ? 'saved' : 'error');
        if (res.ok && !patched) {
          const j = await res.json().catch(() => null);
          if (j?.id) { setSavedId(j.id); if (feelRef.current) sendFeel(j.id, feelRef.current); }
        }
        // Train and Me, behind this screen, show it done when you go back.
        if (res.ok) router.refresh();
      }
    } catch {
      // No signal (a field, a basement gym): it's on the phone, marked as
      // this account's, and goes when the signal's back.
      await wait(false);
    }
  }

  // A finish waiting on the phone: the feel rides with it, and the screen
  // says "saved" once PendingSaves has sent it.
  const queued = useRef<{ q: typeof pendingWorkout; id: string; body: Record<string, unknown> } | null>(null);
  useEffect(() => {
    if (save !== 'queued') return;
    const sent = () => {
      const w = queued.current;
      if (!w || w.q.has(w.id)) return;
      const r = w.q.result(w.id);
      // Turned down by the server: not "saved", whatever the queue did with it.
      if (r && !r.ok) { settle('error'); return; }
      settle('saved');
      // A feel picked once it had gone goes straight to the saved row.
      // And one picked while it was on its way (too late to ride along).
      if (r?.id) { setSavedId(r.id); queued.current = null; if (feelRef.current) sendFeel(r.id, feelRef.current); }
    };
    window.addEventListener(PENDING_SENT, sent);
    return () => window.removeEventListener(PENDING_SENT, sent);
    // settle reads the ticks, which don't change once it's finished.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [save]);

  const pickFeel = (k: Feel) => {
    setFeel(k); feelRef.current = k; haptic('tap');
    if (savedId) sendFeel(savedId, k);
    else if (queued.current) queued.current.q.update(queued.current.id, { ...queued.current.body, feel: k });
  };

  function finish() {
    const minutes = tickedMinutes(drills, done, rounds);
    setPlayed(minutes);
    setPhase('finished');
    // The success buzz moved here from the last tick: Finish is the moment, and
    // marking the tick before it left the button itself feeling like an
    // afterthought.
    haptic('success');
    window.scrollTo({ top: 0 });
    // A trainer's look at their own session: it isn't training, and isn't kept.
    if (preview) { setSave('saved'); keepTicks(new Set()); return; }
    // Kept before the ticks go: send() puts the finish on the phone before
    // its first await, so there's no moment with neither.
    send(minutes);
    keepTicks(new Set());
  }

  // The way back at the top: a link to where it came from, or, in a dialog, closing it.
  const backControl = (onBrand = false) => back && (onBack
    ? <BackButton onClick={onBack} label={back.label} destination={back.label} onBrand={onBrand} />
    : <BackLink href={back.href} label={back.label} onBrand={onBrand} />);

  // Their trainer, by name where it's known: "Mike will see this".
  const face = !!trainer && (!!trainer.name || !!trainer.photo);
  const who = trainer?.name ?? 'your trainer';

  if (finished) {
    const ask = feel ? 'Thanks!' : trainer ? `Tell ${who} how it was` : 'How was it?';
    return (
      <div className="animate-pop">
        {/* Ended early is still a session: the headline cheers either way, and
            the count underneath carries the difference. */}
        <div className="celebrate mt-4 brand-card px-6 py-11 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full accent-badge">
            {failed ? <span aria-hidden="true" className="loud text-[32px] leading-none">!</span> : <Tick className="h-8 w-8" draw />}
          </span>
          <h1 ref={finishedHeading} tabIndex={-1} className="loud mt-5 text-loud-xl text-on-surface-brand outline-none">
            {failed ? 'Not saved yet' : allDone ? 'Nice work!' : 'Good effort!'}
          </h1>
          <p className="mt-3 text-title font-semibold text-on-surface-brand-variant">
            {allDone ? (drills.length === 1 ? 'Drill done' : `All ${drills.length} drills done`) : `${done.size} of ${drills.length} drills done`}
            {doneTouches > 0 && <span className="block">{doneTouches.toLocaleString('en-US')} touches on the ball</span>}
          </p>

          {/* How the week stands, once this one's kept: not over a save that failed. */}
          {week && (save === 'saved' || save === 'queued') && (() => {
            const n = week.done + (week.counts ? 1 : 0);
            return (
              <>
              {/* A mark for each session set this week: this one fills in as they look. */}
              {week.planned > 1 && week.planned <= 7 && (
                <div aria-hidden="true" className="mt-6 flex justify-center gap-2">
                  {Array.from({ length: week.planned }, (_, i) => i < n
                    ? <span key={i} className="flex h-8 w-8 items-center justify-center rounded-full accent-badge"><Tick className="h-4 w-4" draw={week.counts && i === n - 1} /></span>
                    : <span key={i} className="h-8 w-8 rounded-full border-2 border-on-surface-brand" />)}
                </div>
              )}
              <p className="mt-4 text-title-sm font-semibold text-on-surface-brand">
                {n >= week.planned ? 'That’s your whole week done.' : `${n} of ${week.planned} this week.`}
                {n < week.planned && week.next && <> Next up{week.next.day ? ` ${week.next.day}` : ''}: {week.next.title}.</>}
              </p>
              </>
            );
          })()}
          {preview && <p className="mt-4 text-body font-semibold text-on-surface-brand-variant">This was a preview. Nothing was saved.</p>}
          {/* A trainer's session goes to the trainer: say so, while it's on its
              way or there. If it didn't save, the line below says that instead. */}
          {trainer && asksFeel && !failed && (save === 'saving' || save === 'saved' || save === 'queued') && (
            <div className="mt-5 flex items-center justify-center gap-2.5">
              {face && <Avatar name={trainer.name} src={trainer.photo} className="h-9 w-9 text-body" onBrand />}
              <p className="text-title-sm font-bold text-on-surface-brand">
                {trainer.name ?? 'Your trainer'} will see this
              </p>
            </div>
          )}

          {/* Said only when there's something to do about it. The live region
              is always there, so a change in it is read out; one that arrives
              already filled often isn't. */}
          <div role="status">
          {(save === 'signin' || save === 'error' || save === 'queued') && (
            <p className="mt-4 text-body font-medium text-on-surface-brand-variant">
              {save === 'queued' ? (
                <>No signal. It&rsquo;s kept on this phone and saves when you&rsquo;re back online.{' '}
                  <button type="button" onClick={() => window.dispatchEvent(new Event(PENDING_FLUSH))}
                          className="font-bold text-on-surface-brand underline underline-offset-4">Try now</button>
                </>
              ) : save === 'signin' ? (
                <><Link href="/me" className="font-bold text-on-surface-brand underline underline-offset-4">Sign in</Link> to keep this session.</>
              ) : (
                <>We couldn&rsquo;t save this one. Try again now, or come back to it later today: your ticks are kept on this phone.</>
              )}
            </p>
          )}
          </div>
        </div>

        {/* Asked straight away, above the button: not after the save is back. */}
        {asksFeel && save !== 'signin' && !failed && (
          <div className="mt-7">
            <h2 className="h-sec text-center">{ask}</h2>
            <div className="mt-3 grid grid-cols-3 gap-2.5" role="group" aria-label={ask}>
              {([['easy', 'Easy'], ['right', 'Just right'], ['hard', 'Hard']] as const).map(([k, l]) => (
                <button key={k} type="button" aria-pressed={feel === k}
                        className={`pressable min-h-[60px] rounded-large border-2 text-body-lg font-bold
                                    ${feel === k ? 'border-primary bg-primary text-on-primary' : 'border-outline text-on-surface'}`}
                        onClick={() => pickFeel(k)}>{l}</button>
              ))}
            </div>
          </div>
        )}

        {/* Held while it saves: leaving straight away showed Train without it,
            and the player did the session again. */}
        {failed ? (
          <>
            <button type="button" disabled={save === 'saving'} onClick={() => send(played, true)} className="btn-primary btn-big pressable mt-7 w-full">
              {save === 'saving' ? 'Trying…' : 'Try again'}
            </button>
            {save !== 'saving' && (
              <Link href={doneHref ?? back?.href ?? '/'} className="btn-ghost pressable mt-2.5 min-h-13 w-full text-body-lg font-bold">Leave it for now</Link>
            )}
          </>
        ) : onBack ? (
          <button type="button" onClick={() => { if (save !== 'saving') onBack(); }} aria-disabled={save === 'saving' || undefined}
                  className={`btn-primary btn-big pressable mt-7 w-full ${save === 'saving' ? 'opacity-60' : ''}`}>
            {save === 'saving' ? 'Saving…' : 'Done'}
          </button>
        ) : (
        <Link href={doneHref ?? back?.href ?? '/'} aria-disabled={save === 'saving' || undefined}
              onClick={(e) => { if (save === 'saving') e.preventDefault(); }}
              className={`btn-primary btn-big pressable mt-7 w-full ${save === 'saving' ? 'opacity-60' : ''}`}>
          {save === 'saving' ? 'Saving…' : !doneHref && back?.label ? `Back to ${back.label}` : 'Done'}
        </Link>
        )}
      </div>
    );
  }

  // Every drill in it has since been deleted: say so, rather than a list of
  // nothing with no way to finish.
  if (!drills.length) {
    return (
      <div className="animate-pop">
        {backControl()}
        <h1 className="h-page">{title}</h1>
        <p className="mt-3 text-body-lg leading-relaxed text-on-surface-variant">
          The drills in this session aren&rsquo;t there any more{trainer ? `. ${who.replace(/^your/, 'Your')} may be changing it` : ''}.
          Pick another session for now.
        </p>
        {onBack ? (
          <button type="button" onClick={onBack} className="btn-primary btn-big pressable mt-6 w-full">Close</button>
        ) : (
        <Link href={back?.href ?? '/'} className="btn-primary btn-big pressable mt-6 w-full">
          {back?.label ? `Back to ${back.label}` : 'Back to Train'}
        </Link>
        )}
      </div>
    );
  }

  return (
    <div className="animate-pop">
      {/* The session's own block: what it is, and how far through. In a
          dialog it's a card; on its own page it's the top of the screen. */}
      <section className={onBack || preview ? 'brand-card px-5 py-5' : 'relative isolate -mx-5 px-5 pb-6 text-on-surface-brand'}>
        {!onBack && !preview && <div aria-hidden="true" className="absolute -top-24 bottom-0 left-[calc(50%_-_50dvw)] right-[calc(50%_-_50dvw)] -z-10 rounded-b-[28px] border-b border-brand-edge bg-surface-brand" />}
        {backControl(true)}
        <h1 className={`loud ${loudSize(title, 'text-loud-md')}`}>{title}</h1>
        <p className="mt-2 text-title-sm font-medium text-on-surface-brand-variant">
          {drills.length} {drills.length === 1 ? 'drill' : 'drills'}{total > 0 && ` · ${Math.round(total / 60)} min`}
        </p>
        {/* The trainer once, here, with what they said about it; not on every drill. */}
        {face ? (
          <div className="mt-3.5 flex items-center gap-3">
            <Avatar name={trainer!.name} src={trainer!.photo} className="h-10 w-10 text-body-lg" onBrand />
            <p className="min-w-0 leading-snug">
              <span className="block text-title-sm font-semibold">
                {note ? trainer!.name ?? 'Your trainer' : `From ${who}`}
              </span>
              {note && <span className="block text-title-sm font-medium text-on-surface-brand-variant">&ldquo;{note}&rdquo;</span>}
            </p>
          </div>
        ) : note && <p className="mt-2 text-title-sm font-medium leading-snug text-on-surface-brand-variant">{note}</p>}

        {/* Speed works out "this week" on the phone; until it has, nothing. */}
        {checked && (review ? (
          // Done already: when, and the one thing to do about it.
          <>
            <p className="mt-5 flex items-center gap-3 text-title font-semibold">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full accent-badge"><Tick className="h-4.5 w-4.5" /></span>
              Completed {old ? now && relativeDay(old.at, now).replace(/^(Today|Yesterday)$/, (d) => d.toLowerCase()) : DAYS[doneDay!]}
            </p>
            {old && pastCount(old) && <p className="mt-2 text-title-sm font-medium text-on-surface-brand-variant">{pastCount(old)}</p>}
            <button type="button" onClick={again} className="btn-primary btn-on-brand btn-big pressable mt-5 w-full">
              Do it again
            </button>
          </>
        ) : (
          <div ref={count} className="mt-5">
            <Progress drills={drills} done={done} />
            <p className="mt-2.5 text-body-lg font-semibold">{allDone ? 'All done!' : `${done.size} of ${drills.length} done`}</p>
          </div>
        ))}
      </section>

      {/* How much is left is never a scroll away. No height of its own, so
          nothing moves when it comes and goes. */}
      {checked && !review && (
        <div aria-hidden="true" className={`pointer-events-none sticky top-[calc(env(safe-area-inset-top)+8px)] z-20 h-0 transition-opacity duration-200 ${past ? 'opacity-100' : 'opacity-0'}`}>
          <div className="chrome flex h-11 items-center gap-4 rounded-full px-5 shadow-level2">
            <span className="shrink-0 text-body-lg font-bold">{allDone ? 'All done!' : `${done.size} of ${drills.length}`}</span>
            <span className="min-w-0 flex-1"><Progress drills={drills} done={done} /></span>
          </div>
        </div>
      )}

      {checked && (!then || then.shown.size > 0) && (
        <ol className="card mt-5 divide-y divide-hairline overflow-hidden">
          {(then ? drills.filter((d) => then.shown.has(d.id)) : drills).map((d) => {
            const on = then ? then.done.has(d.id) : review || done.has(d.id);
            // Ticked in this run: faded back. Done last time: shown at full strength.
            const dim = on && !review;
            const open = howOpen === d.id;
            const steps = !!d.how?.length;
            // A YouTube video plays here, in the session. Any other link still
            // opens on its own: there's no player to put it in.
            const yt = youtubeId(d.video_url);
            const more = steps || !!yt;
            const away = !!d.video_url && !yt;
            // Ticked or not: the steps are there to check again.
            const opens = more;
            const shown = open && opens;
            const amount = d.amount ?? amountLabel(d.sets, d.reps_time);
            // "rest 1 min", but just "walk back": a rest that's an
            // instruction rather than a time doesn't take "rest".
            const rest = [
              !d.amount && d.rest && d.rest !== '-' ? (/^\d/.test(d.rest) ? `rest ${plainAmount(d.rest)}` : d.rest) : null,
              d.effort ? EFFORT[d.effort].label : null,
            ].filter(Boolean).join(' · ');
            const body = (
              <>
                <span className={`block leading-snug ${shown ? 'text-[20px] font-bold' : 'text-title font-semibold'} ${dim ? 'text-on-surface-variant' : 'text-on-surface'}`}>{d.name}</span>
                {/* The open drill's amount is read from the grass, so it's big.
                    Ticked, one that opens is only its name until it's opened. */}
                {shown ? (
                  <>
                    <span className="loud mt-1.5 block text-[28px] text-on-surface">{amount}</span>
                    {rest && <span className="mt-1 block text-title-sm font-medium text-on-surface-variant">{rest}</span>}
                  </>
                ) : (!dim || !more) && (
                  <span className="mt-0.5 block text-title-sm font-medium text-on-surface-variant">{[amount, rest].filter(Boolean).join(' · ')}</span>
                )}
                {/* The one thing to think about at speed. */}
                {d.cue && (!dim || shown) && <span className="mt-1.5 block text-body-lg font-semibold leading-snug text-on-surface">&ldquo;{d.cue}&rdquo;</span>}
              </>
            );
            return (
              <li key={d.id} ref={(el) => { if (el) rows.current.set(d.id, el); else rows.current.delete(d.id); }}
                  className={`scroll-mt-[calc(env(safe-area-inset-top)+64px)] ${opens ? 'card-press' : ''} ${shown ? 'on-pale bg-pale' : ''}`}>
                <div className={`flex gap-1.5 px-3 ${shown ? 'items-start pb-2 pt-3' : 'items-center py-1.5'}`}>
                  <Circle on={on} here={d.id === current} locked={review} name={d.name} onTick={() => toggle(d.id)} />
                  {/* Two parts, one job each: the circle ticks, the drill opens.
                      A chevron marks a drill with steps or a video behind it;
                      one with nothing is just its name and amount, and doesn't
                      pretend to be a button. Hover, press and focus show on the
                      whole card (card-press), not as a box inside it. */}
                  {opens ? (
                    <button type="button" aria-expanded={open} onClick={() => setHowOpen(open ? null : d.id)}
                            className="card-hit flex min-w-0 flex-1 items-center gap-2.5 py-2 pl-1.5 pr-1 text-left">
                      <span className="min-w-0 flex-1">{body}</span>
                      <svg viewBox="0 0 24 24" aria-hidden="true"
                           className={`h-6 w-6 shrink-0 text-on-surface-variant transition-transform duration-200 ${shown ? 'self-start' : ''} ${open ? 'rotate-180' : ''}`}
                           fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </button>
                  ) : (
                    <div className={`min-w-0 flex-1 py-2 pl-1.5 pr-2`}>{body}</div>
                  )}
                </div>

                {/* A link that can't play here, and nothing else to show. */}
                {away && !more && !dim && (
                  <div className="border-t border-hairline">
                    <Watch href={d.video_url!} className="pressable flex min-h-12 w-full items-center gap-2 px-4 text-body-lg font-bold text-on-surface" />
                  </div>
                )}

                {/* How to do it, inside the drill: a video across the card,
                    then the steps under the drill's name. No header and no
                    second way to tick; the circle is the tick. */}
                {shown && (
                  <div className="hint-in pb-4">
                    {yt && <div className="px-4"><Video id={yt} start={youtubeStart(d.video_url)} upright={isYoutubeShort(d.video_url)} title={d.name} href={d.video_url!} /></div>}
                    <div className="pl-[76px] pr-4">
                      {steps && (
                        <ol className="space-y-2.5">
                          {d.how!.map((step, n) => (
                            <li key={n} className="flex gap-2.5 text-title leading-snug text-on-surface">
                              <span className="w-4 shrink-0 font-bold">{n + 1}</span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                      )}
                      {d.effort && (
                        <p className="mt-3 text-body-lg text-on-surface-variant">
                          <span className="font-bold text-on-surface">{EFFORT[d.effort].label}:</span>{' '}
                          {EFFORT[d.effort].means}
                        </p>
                      )}
                      {away && <Watch href={d.video_url!} className="btn-ghost pressable mt-4 gap-2" />}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {/* The way out is where the list ends, which is where the last tick was. */}
      {!review && allDone && (
        <button ref={finishRef} onClick={finish} className="btn-primary btn-big pressable animate-pop mt-6 w-full">
          Finish
        </button>
      )}
      {!review && !allDone && done.size > 0 && phase === 'running' && (
        <button onClick={() => setPhase('confirm-end')}
                className="btn-ghost pressable mt-6 min-h-13 w-full text-body-lg font-bold">
          Stop early
        </button>
      )}
      {!review && !allDone && done.size > 0 && phase === 'confirm-end' && (
        <div className="hint-in card mt-6 p-5">
          <p className="h-sec">Stop now?</p>
          <div className="mt-4 flex gap-2.5">
            <button onClick={() => setPhase('running')} className="btn-ghost pressable min-h-13 flex-1 font-bold">
              Keep going
            </button>
            <button onClick={finish} className="btn-primary pressable flex-1">
              Stop
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** How far through: a segment a drill, or past ten of them one bar. */
function Progress({ drills, done }: { drills: Exercise[]; done: Set<string> }) {
  if (drills.length > 10) return (
    <span className="block h-2.5 overflow-hidden rounded-full bg-brand-track">
      <span className="block h-full rounded-full bg-accent-fill transition-all duration-500" style={{ width: `${Math.round((done.size / drills.length) * 100)}%` }} />
    </span>
  );
  return (
    <span className="flex gap-1.5">
      {drills.map((d) => <span key={d.id} className={`h-2.5 flex-1 rounded-full transition-colors duration-300 ${done.has(d.id) ? 'bg-accent-fill' : 'bg-brand-track'}`} />)}
    </span>
  );
}

/**
 * The drill's own tick button, 52px to tap, around the shared tick mark: the
 * next one to do breathes, and a tap fills it and draws the tick in. On a
 * session already done it's only a mark.
 */
function Circle({ on, here, locked, name, onTick }: {
  on: boolean; here: boolean; locked: boolean; name: string; onTick: () => void;
}) {
  const mark = <TickMark on={on} here={here} draw={!locked} />;
  if (locked) return <span className="flex size-13 shrink-0 items-center justify-center">{mark}</span>;
  return (
    <button type="button" aria-pressed={on} aria-label={`Mark ${name} done`} onClick={onTick}
            className="pressable flex size-13 shrink-0 items-center justify-center rounded-full">
      {mark}
    </button>
  );
}

/**
 * A YouTube video, played in the session rather than on YouTube: no leaving
 * mid-session, and no recommendations queued up after it. The privacy-
 * enhanced host, since the players are children. Shorts were filmed upright
 * and get an upright frame. Some videos can't be embedded, so the way out to
 * YouTube stays underneath, small. A start time in the link carries over, so
 * a drill can point at its part of a longer video.
 */
function Video({ id, start, upright, title, href }: { id: string; start: number | null; upright: boolean; title: string; href: string }) {
  // The video's own picture and a play button until it's asked for: an empty
  // black box was what a drill opened on, and it loaded YouTube's player for
  // every drill whether or not it was watched.
  const [playing, setPlaying] = useState(false);
  return (
    <div className="mb-4">
      <div className={`relative overflow-hidden rounded-medium bg-black ${upright ? 'mx-auto max-w-full' : 'w-full'}`}
           style={upright ? { aspectRatio: '9 / 16', height: 'min(56dvh, 460px)' } : { aspectRatio: '16 / 9' }}>
        {playing ? (
          <iframe src={`https://www.youtube-nocookie.com/embed/${id}?playsinline=1&rel=0&autoplay=1${start ? `&start=${start}` : ''}`}
                  title={`${title}: video`} className="h-full w-full"
                  allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        ) : (
          <button type="button" onClick={() => setPlaying(true)} aria-label={`Play the video: ${title}`}
                  className="group absolute inset-0 flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" referrerPolicy="no-referrer"
                 className="absolute inset-0 h-full w-full object-cover opacity-90" />
            <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-white/95 text-black shadow-level3 transition-transform group-active:scale-95">
              <svg viewBox="0 0 24 24" className="ml-1 h-7 w-7" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
            </span>
          </button>
        )}
      </div>
      {playing && (
        <a href={href} target="_blank" rel="noopener"
           className="mt-2 block text-center text-body-sm font-semibold text-on-surface-variant underline underline-offset-4">
          Not playing? Open it on YouTube
        </a>
      )}
    </div>
  );
}

function Watch({ href, className }: { href: string; className: string }) {
  return (
    <a href={href} target="_blank" rel="noopener" className={className}>
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
      Watch the video
    </a>
  );
}
