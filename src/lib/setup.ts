import type { AcademyContent } from './academy-data';

export type Setup = {
  /** Migration 0020 has run. Before it, nothing here is saved, and the dashboard doesn't nag. */
  ready: boolean;
  you: boolean;
  done: boolean;
  timeZone: string;
  /** Shown in Find your trainer. Finishing setup turns it on, unless the owner chose not to. */
  listed: boolean;
};

/**
 * Where an academy is in its setup checklist: the two steps its owner marks
 * (academies.setup, from 0020), and its time zone, which the first step sets.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function readSetup(db: any, academyId: string): Promise<Setup> {
  const { data, error } = await db.from('academies').select('setup, time_zone, listed').eq('id', academyId).maybeSingle();
  const marks = (data?.setup ?? {}) as Record<string, string>;
  return { ready: !error, you: !!marks.you, done: !!marks.done, timeZone: data?.time_zone ?? 'America/New_York', listed: data?.listed !== false };
}

/** An owner part-way through setup: the editors lead back to the checklist. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function inSetup(db: any, academyId: string, role: string | null): Promise<boolean> {
  if (role !== 'owner') return false;
  const s = await readSetup(db, academyId);
  return s.ready && !s.done;
}

/**
 * The three steps, done or not: you, your first session, then your players.
 * The middle one is read from what the academy has in it, so it can't
 * disagree with the pages that make it: a session with three drills or more
 * (drills deleted since don't count). The drills are written in the session
 * editor, so there's no step of their own, and no program is needed: a
 * player with nothing set gets built weeks from the trainer's drills.
 */
export function setupSteps(s: Setup, c: Pick<AcademyContent, 'drills' | 'library' | 'sessions'>): boolean[] {
  return [s.you, !!firstSession(c), s.done];
}

/** The first session with three drills or more, from the Library (or, before 0017, a program week). */
export function firstSession(c: Pick<AcademyContent, 'drills' | 'library' | 'sessions'>): { name: string; drills: number } | null {
  const have = new Set(c.drills.map((d) => d.id));
  for (const x of [...c.library, ...c.sessions]) {
    const n = x.drill_ids.filter((id) => have.has(id)).length;
    if (n >= 3) return { name: x.name, drills: n };
  }
  return null;
}

/** How many of the steps have to be done before Finish setup: all but the last. */
export const STEPS_BEFORE_FINISH = 2;
