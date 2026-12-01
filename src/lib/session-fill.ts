/**
 * Fills one session from the trainer's own drills, by rules alone: drills
 * that work on what was picked, toward a length, in an order that makes sense
 * to run. The same idea as the week builder's picking, for a session the
 * trainer then edits. No AI: it's instant, free, and only ever picks drills
 * that exist.
 *
 *   - Tags take turns, so a session for Passing and Speed gets both.
 *   - With tags picked, only drills tagged with one of them go in. Short of
 *     the length, it says so rather than padding with drills that don't fit.
 *   - Drills already in the session stay where they are. New ones go in by
 *     kind: loosening up, ball work, finishing, speed, fitness, strength.
 *   - `avoid`: drills from earlier mixes, so Another mix tries different ones
 *     while there are any.
 */
import { drillTags, type DrillRow } from './academy-week';
import { hash } from './week-builder';
import { FOCUS_LABELS, type FocusArea } from './types';

export type Fill = {
  /** The whole session, in order: what it had, with the new drills in place. */
  drill_ids: string[];
  /** The drills this fill put in. */
  added: string[];
  minutes: number;
  /** Tags picked that none of the drills have. */
  missing: string[];
  /** A name from what it works on; empty when there's nothing to go on. */
  name: string;
};

/** Where a drill sits in a session, by its main tag. Untagged reads as ball work. */
const PHASE: Partial<Record<FocusArea, number>> = {
  mobility: 0,
  first_touch: 1, ball_mastery: 1, juggling: 1, dribbling: 1, passing: 1, weak_foot: 1,
  finishing: 2, crossing: 2,
  speed: 3, agility: 3, power: 3,
  conditioning: 4,
  strength: 5, core: 5,
};
const phase = (d: DrillRow | undefined) => (d ? PHASE[drillTags(d)[0] as FocusArea] : undefined) ?? 1;

const label = (t: string) => FOCUS_LABELS[t as FocusArea] ?? t;

/** "Passing", "Passing & Speed", "Passing, Speed & Core". */
export function joinTags(tags: string[]) {
  const l = tags.map(label);
  return l.length < 2 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} & ${l[l.length - 1]}`;
}

export function fillSession(input: {
  drills: DrillRow[];
  minutes: number;
  /** Tags to work on, in the order picked. None: any drill. */
  focus: string[];
  /** What's in the session already. It stays, in its order. */
  have?: string[];
  avoid?: string[];
  seed?: string;
}): Fill {
  const { minutes } = input;
  const pool = input.drills.filter((d) => d.minutes > 0);
  const byId = new Map(input.drills.map((d) => [d.id, d]));
  const have = input.have ?? [];
  const seed = input.seed ?? '';
  const avoid = new Set(input.avoid ?? []);
  const missing = input.focus.filter((t) => !pool.some((d) => drillTags(d).includes(t)));
  const leans = input.focus.filter((t) => !missing.includes(t));
  // Every tag picked is missing: nothing can match, so nothing goes in.
  const matches = (d: DrillRow) => !input.focus.length || drillTags(d).some((t) => leans.includes(t));

  const taken = new Set(have);
  const added: string[] = [];
  let total = have.reduce((a, id) => a + (byId.get(id)?.minutes ?? 0), 0);

  const score = (d: DrillRow, lean: string | null) => {
    const tags = drillTags(d);
    let s = 0;
    if (lean && tags.includes(lean)) s += 6;
    // Its main focus, over a drill that only touches on it.
    if (lean && tags[0] === lean) s += 1;
    s += tags.filter((t) => leans.includes(t)).length * 2;
    if (!tags.length) s -= 1;
    if (avoid.has(d.id)) s -= 5;
    return s + hash(`${seed}:${d.id}`);
  };

  // Tags take turns until the time is used, or none of them has a drill left that fits.
  let turn = 0, stuck = 0;
  const turns = Math.max(leans.length, 1);
  while (total < minutes - 2 && stuck < turns) {
    const lean = leans.length ? leans[turn++ % leans.length] : null;
    const best = pool
      .filter((d) => !taken.has(d.id) && matches(d) && (!lean || drillTags(d).includes(lean)) && total + d.minutes <= minutes + 3)
      .sort((a, b) => score(b, lean) - score(a, lean))[0];
    if (!best) { stuck++; continue; }
    stuck = 0;
    taken.add(best.id); added.push(best.id); total += best.minutes;
  }

  // In by kind, without moving what was there: each new drill goes before
  // the first drill of a later kind.
  const order = [...have];
  for (const id of [...added].sort((a, b) => phase(byId.get(a)) - phase(byId.get(b)))) {
    const p = phase(byId.get(id));
    const at = order.findIndex((x) => phase(byId.get(x)) > p);
    order.splice(at < 0 ? order.length : at, 0, id);
  }

  return { drill_ids: order, added, minutes: total, missing, name: leans.length ? joinTags(leans) : commonest(order.map((id) => byId.get(id))) };
}

/** With no tags picked: named for the tag most of its drills share, if any. */
function commonest(drills: (DrillRow | undefined)[]) {
  const count = new Map<string, number>();
  for (const d of drills) if (d) for (const t of drillTags(d)) count.set(t, (count.get(t) ?? 0) + 1);
  const top = [...count].sort((a, b) => b[1] - a[1])[0];
  return top && top[1] > 1 ? label(top[0]) : '';
}
