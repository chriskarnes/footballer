'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getViewer } from '@/lib/viewer';
import { mondayOf, localDate } from '@/lib/progress';
import { FOCUS_LABELS } from '@/lib/types';
import { programWeek, type DrillRow } from '@/lib/academy-week';
import { plain, notReady, Said } from '@/lib/plain-error';
import { setMode } from './plan-actions';
import { loadGroups } from '@/lib/academy-data';
import { nextStart } from '@/lib/group-program';

/**
 * Writes for the trainer's own content (drills, programs, sessions), groups,
 * and what each player is given. RLS checks staff on every row; these check
 * it first so the error is a sentence, and always use the academy this
 * request came in on.
 */
async function staff() {
  const v = await getViewer();
  if (!v.academy || !v.user || !v.staff) throw new Said('Only trainers can do that.');
  return v as typeof v & { academy: NonNullable<typeof v.academy>; user: NonNullable<typeof v.user> };
}

type Result = { ok: true; id?: string; drill?: DrillRow } | { ok: false; error: string };

type Staff = Awaited<ReturnType<typeof staff>>;
/**
 * Ids that came from the browser and are written into another row: each must
 * be this academy's own. RLS checks the row being written belongs here, not
 * what it points at, so a program or drill from another academy could be
 * linked in.
 */
async function ownProgram(v: Staff, id: string, week?: number) {
  const { data, error } = await v.db.from('academy_programs').select('id, weeks').eq('id', id).eq('academy_id', v.academy.id).maybeSingle();
  if (error) throw error;
  if (!data) throw new Said('That program isn’t in your academy any more.');
  // A week the program doesn't have would save and never show.
  if (week !== undefined && !(Number.isInteger(week) && week >= 1 && week <= (data as { weeks: number }).weeks)) {
    throw new Said(`Pick a week from 1 to ${(data as { weeks: number }).weeks}.`);
  }
}
async function ownDrills(v: Staff, ids: string[]) {
  const unique = [...new Set(ids)];
  if (!unique.length) return;
  const { data, error } = await v.db.from('drills').select('id').eq('academy_id', v.academy.id).in('id', unique);
  if (error) throw error;
  if ((data ?? []).length !== unique.length) throw new Said('One of those drills isn’t in your academy any more. Reload and try again.');
}
const fail = (e: unknown): Result => ({ ok: false, error: plain(e) });
const str = (f: FormData, k: string, max: number) => String(f.get(k) ?? '').trim().slice(0, max);
const done = () => revalidatePath('/', 'layout');
/** The page a save lands on, marked so it says "Saved." (coach/Toast). Before any #hash. */
const withSaved = (url: string) => {
  const [path, hash] = url.split('#');
  return `${path}${path.includes('?') ? '&' : '?'}saved=1${hash ? `#${hash}` : ''}`;
};

/** YouTube and other links are kept as given, if they're https. */
function videoUrl(raw: string): string | null {
  if (!raw) return null;
  const url = raw.startsWith('http') ? raw : `https://${raw}`;
  try { const u = new URL(url); return u.protocol === 'https:' ? u.toString() : null; } catch { return null; }
}

// ------------------------------------------------------------------ DRILLS ---
export async function saveDrill(_: unknown, f: FormData): Promise<Result> {
  try {
    const v = await staff();
    const id = str(f, 'id', 40);
    // Known focus areas only, once each, in the order picked.
    const tags = [...new Set(f.getAll('focus').map(String))].filter((t) => t in FOCUS_LABELS).slice(0, 3);
    const row: {
      academy_id: string; name: string; amount: string | null; minutes: number; focus: string | null;
      focus_areas: string[]; video_url: string | null; how: string | null; harder_id?: string | null;
    } = {
      academy_id: v.academy.id,
      name: str(f, 'name', 80),
      amount: str(f, 'amount', 80) || null,
      minutes: Math.max(1, Math.min(120, Number(f.get('minutes')) || 5)),
      focus: tags[0] ?? null,
      focus_areas: tags,
      video_url: videoUrl(str(f, 'video_url', 300)),
      how: str(f, 'how', 1000) || null,
    };
    // Only from a form that offered the field, so other saves leave it be.
    if (f.get('has_harder')) {
      const h = str(f, 'harder_id', 40);
      row.harder_id = h && h !== id ? h : null;
      if (row.harder_id) await ownDrills(v, [row.harder_id]);
    }
    if (!row.name) return { ok: false, error: 'Give the drill a name.' };
    if (str(f, 'video_url', 300) && !row.video_url) return { ok: false, error: 'That video link doesn’t look right.' };
    const write = (r: Partial<typeof row>) => id
      ? v.db.from('drills').update(r).eq('id', id).eq('academy_id', v.academy.id).select('id').single()
      : v.db.from('drills').insert({ ...r, created_by: v.user.id }).select('id').single();
    let { data, error } = await write(row);
    // Before migration 0008 there's no focus_areas column: keep the main one.
    // Before 0012 there's no harder_id column.
    if (error && /harder_id/.test(error.message)) {
      delete row.harder_id;
      ({ data, error } = await write(row));
    }
    if (error && /focus_areas/.test(error.message)) {
      const { focus_areas: _tags, harder_id: _h, ...plain } = row;
      ({ data, error } = await write(plain));
    }
    if (error) return { ok: false, error: plain(error) };
    done();
    const back = str(f, 'back', 200);
    // A new drill from the Drills page goes to its own page, which offers to
    // put it in sessions.
    if (!id && /^\/coach\/(drills|content#drills)$/.test(back) && data?.id) redirect(withSaved(`/coach/drills/${data.id}?new=1`));
    if (back.startsWith('/coach')) redirect(withSaved(back));
    // No back: saved from inside another editor, which takes the drill as is.
    return { ok: true, id: data?.id, drill: data?.id ? {
      id: data.id, name: row.name, amount: row.amount, minutes: row.minutes, focus: row.focus,
      focus_areas: row.focus_areas, video_url: row.video_url, how: row.how,
    } : undefined };
  } catch (e) { if (isRedirect(e)) throw e; return fail(e); }
}

export async function deleteDrill(id: string): Promise<Result> {
  try {
    const v = await staff();
    // In one step on the database: out of every session, then gone (0023).
    const { error } = await v.db.rpc('delete_drill', { p_drill: id });
    if (error) {
      const only = /only drill in: (.+)/.exec(error.message)?.[1];
      if (only) return { ok: false, error: `It’s the only drill in ${only}. Add another drill there first, or delete that session.` };
      return { ok: false, error: /function .* does not exist|Could not find the function/i.test(error.message) ? notReady(error, '0023') : plain(error) };
    }
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

// ---------------------------------------------------------------- PROGRAMS ---
export async function saveProgram(_: unknown, f: FormData): Promise<Result> {
  try {
    const v = await staff();
    const id = str(f, 'id', 40);
    const row = {
      academy_id: v.academy.id,
      name: str(f, 'name', 60),
      description: str(f, 'description', 500) || null,
      weeks: Math.max(1, Math.min(52, Number(f.get('weeks')) || 8)),
    };
    if (!row.name) return { ok: false, error: 'Give the program a name.' };
    // Shorter than a week that has sessions would hide them: the page only
    // draws weeks 1 to `weeks`, so they couldn't be seen or removed.
    if (id) {
      const { data: last, error: le } = await v.db.from('academy_sessions').select('week')
        .eq('program_id', id).eq('academy_id', v.academy.id).order('week', { ascending: false }).limit(1).maybeSingle();
      if (le) return { ok: false, error: plain(le) };
      if (last && last.week > row.weeks) {
        return { ok: false, error: `Week ${last.week} has sessions. Clear weeks past ${row.weeks} first, or keep it at ${last.week} weeks.` };
      }
      // Nor shorter than the week someone is on now: the program would end
      // under them, without a word, and their homework with it.
      const [{ data: was }, { groups: gs }, { data: pps }] = await Promise.all([
        v.db.from('academy_programs').select('weeks').eq('id', id).eq('academy_id', v.academy.id).maybeSingle(),
        loadGroups(v.db, v.academy),
        v.db.from('player_programs').select('starts_on').eq('academy_id', v.academy.id).eq('program_id', id),
      ]);
      const before = (was as { weeks: number } | null)?.weeks ?? 0;
      if (before > row.weeks) {
        const today = localDate(new Date(), v.academy.timeZone);
        const past = (startsOn: string | null) => { const n = startsOn ? programWeek(startsOn, before, today) : null; return n !== null && n > row.weeks ? n : null; };
        const on = [
          ...gs.filter((g) => g.program_id === id && !g.archived && past(g.starts_on)).map((g) => `${g.name} is on week ${past(g.starts_on)}`),
          ...(() => { const k = ((pps ?? []) as { starts_on: string }[]).filter((x) => past(x.starts_on)).length; return k ? [`${k} ${k === 1 ? 'player is' : 'players are'} past week ${row.weeks}`] : []; })(),
        ];
        if (on.length) return { ok: false, error: `${on.join(', ')}. Shortening it would end the program for them now. Keep it longer, or move them first.` };
      }
    }
    const q = id
      ? v.db.from('academy_programs').update(row).eq('id', id).eq('academy_id', v.academy.id).select('id').single()
      : v.db.from('academy_programs').insert(row).select('id').single();
    const { data, error } = await q;
    if (error) return { ok: false, error: plain(error) };
    // A new length moves the Monday a group's next program starts (0049).
    if (id) {
      const today = localDate(new Date(), v.academy.timeZone);
      const { groups } = await loadGroups(v.db, v.academy);
      for (const g of groups) {
        if (g.program_id !== id || !g.starts_on || !g.next_program_id) continue;
        const start = nextStart(g.starts_on, row.weeks, today);
        if (start === g.next_starts_on) continue;
        const { error: ge } = await v.db.from('groups').update({ next_starts_on: start }).eq('id', g.id).eq('academy_id', v.academy.id);
        if (ge) return { ok: false, error: `The program is saved, but ${g.name}’s next one still starts on its old date. Save again to move it.` };
      }
    }
    done();
    redirect(withSaved(`/coach/programs/${data.id}`));
  } catch (e) { if (isRedirect(e)) throw e; return fail(e); }
}

export async function deleteProgram(id: string): Promise<Result> {
  try {
    const v = await staff();
    const { error } = await v.db.from('academy_programs').delete().eq('id', id).eq('academy_id', v.academy.id);
    if (error) return { ok: false, error: plain(error) };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

// ---------------------------------------------------------------- SESSIONS ---
export async function saveSession(input: { id?: string; programId: string; week: number; name: string; drillIds: string[] }): Promise<Result> {
  try {
    const v = await staff();
    const name = input.name.trim().slice(0, 60);
    if (!name) return { ok: false, error: 'Give the session a name.' };
    if (!input.drillIds.length) return { ok: false, error: 'Add at least one drill.' };
    await ownProgram(v, input.programId, input.week);
    await ownDrills(v, input.drillIds.slice(0, 30));
    const row = { academy_id: v.academy.id, program_id: input.programId, week: input.week, name, drill_ids: input.drillIds.slice(0, 30) };
    let error;
    if (input.id) {
      // Nothing matched (deleted in another tab): say so, rather than "Saved".
      const u = await v.db.from('academy_sessions').update(row).eq('id', input.id).eq('academy_id', v.academy.id).select('id');
      error = u.error;
      if (!error && !u.data?.length) return { ok: false, error: 'That session isn’t here any more. Reload and try again.' };
    } else {
      ({ error } = await v.db.from('academy_sessions').insert({ ...row, position: await nextPosition(v, input.programId, input.week) }));
    }
    if (error) return { ok: false, error: plain(error) };
    done();
    redirect(withSaved(`/coach/programs/${input.programId}#week-${input.week}`));
  } catch (e) { if (isRedirect(e)) throw e; return fail(e); }
}

/** Where saving a session may send you back to: our own pages only. */
const BACK = /^\/coach\/(content|sessions|setup|programs\/[\w-]+)(#[\w-]+)?$/;

/**
 * Save a session in the library (0017).
 *
 *   libraryId              change that session; every place it's used follows.
 *   place                  a new session, also put into that program week.
 *   relink                 a new session, taking over that one placement: "save
 *                          as new, just here", or a stand-alone session joining
 *                          the library.
 *   none of them           a new session, in the library only.
 */
export async function saveLibrarySession(input: {
  libraryId?: string; name: string; drillIds: string[];
  place?: { programId: string; week: number }; relink?: string; back: string;
}): Promise<Result> {
  try {
    const v = await staff();
    const name = input.name.trim().slice(0, 60);
    if (!name) return { ok: false, error: 'Give the session a name.' };
    if (!input.drillIds.length) return { ok: false, error: 'Add at least one drill.' };
    const drill_ids = input.drillIds.slice(0, 30);
    await ownDrills(v, drill_ids);
    // Checked before the session is made, so a bad week doesn't make one only to take it back.
    if (input.place) await ownProgram(v, input.place.programId, input.place.week);

    if (input.libraryId && !input.relink) {
      const { data: hit, error } = await v.db.from('library_sessions').update({ name, drill_ids })
        .eq('id', input.libraryId).eq('academy_id', v.academy.id).select('id');
      if (error) return { ok: false, error: plain(error) };
      if (!hit?.length) return { ok: false, error: 'That session isn’t here any more. Reload and try again.' };
    } else {
      const { data, error } = await v.db.from('library_sessions')
        .insert({ academy_id: v.academy.id, name, drill_ids }).select('id').single();
      if (error) return { ok: false, error: plain(error) };
      // The new session and where it goes are one save: if the second half
      // fails, take the first back, so a retry doesn't leave a duplicate.
      const undo = () => v.db.from('library_sessions').delete().eq('id', data.id).eq('academy_id', v.academy.id);
      if (input.relink) {
        const { data: hit, error: e } = await v.db.from('academy_sessions').update({ library_id: data.id, name, drill_ids })
          .eq('id', input.relink).eq('academy_id', v.academy.id).select('id');
        if (e) { await undo(); return { ok: false, error: plain(e) }; }
        if (!hit?.length) { await undo(); return { ok: false, error: 'That session isn’t here any more. Reload and try again.' }; }
      } else if (input.place) {
        const r = await place(v, { id: data.id, name, drill_ids }, input.place.programId, input.place.week)
          .catch(async (err: unknown) => { await undo(); throw err; });
        if (r) { await undo(); return { ok: false, error: r }; }
      }
    }
    done();
    redirect(withSaved(BACK.test(input.back) ? input.back : '/coach/sessions'));
  } catch (e) { if (isRedirect(e)) throw e; return fail(e); }
}

/**
 * Where a new session goes in its week: after the last one. It was the
 * number of sessions there, which after a delete is a position already
 * taken, and two sessions at one position have no fixed order.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function nextPosition(v: any, programId: string, week: number): Promise<number> {
  const { data } = await v.db.from('academy_sessions').select('position')
    .eq('academy_id', v.academy.id).eq('program_id', programId).eq('week', week)
    .order('position', { ascending: false }).limit(1);
  const last = (data as { position: number }[] | null)?.[0]?.position;
  return typeof last === 'number' ? last + 1 : 0;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function place(v: any, s: { id: string; name: string; drill_ids: string[] }, programId: string, week: number): Promise<string | null> {
  // With the week: one the program doesn't have would save and never show.
  await ownProgram(v, programId, week);
  const { error } = await v.db.from('academy_sessions').insert({
    academy_id: v.academy.id, program_id: programId, week, position: await nextPosition(v, programId, week),
    name: s.name, drill_ids: s.drill_ids, library_id: s.id,
  });
  return error ? plain(error) : null;
}

/** Put several sessions from the library into a program week, in the order picked, in one save. */
export async function placeSessions(libraryIds: string[], programId: string, week: number): Promise<Result> {
  try {
    const v = await staff();
    const ids = libraryIds.filter((x) => typeof x === 'string');
    if (!ids.length) return { ok: false, error: 'Tick at least one session.' };
    // Said, not cut short: the button promised all of them.
    if (ids.length > 20) return { ok: false, error: 'That’s more than 20 at once. Untick a few and add the rest after.' };
    await ownProgram(v, programId, week);
    const { data, error } = await v.db.from('library_sessions').select('id, name, drill_ids').eq('academy_id', v.academy.id).in('id', [...new Set(ids)]);
    if (error) return { ok: false, error: plain(error) };
    const byId = new Map(((data ?? []) as { id: string; name: string; drill_ids: string[] }[]).map((s) => [s.id, s]));
    if (ids.some((id) => !byId.has(id))) return { ok: false, error: 'One of those sessions isn’t in your library any more. Reload and try again.' };
    const first = await nextPosition(v, programId, week);
    const { error: ie } = await v.db.from('academy_sessions').insert(ids.map((id, i) => {
      const s = byId.get(id)!;
      return { academy_id: v.academy.id, program_id: programId, week, position: first + i, name: s.name, drill_ids: s.drill_ids, library_id: s.id };
    }));
    if (ie) return { ok: false, error: plain(ie) };
    done();
    redirect(withSaved(`/coach/programs/${programId}#week-${week}`));
  } catch (e) { if (isRedirect(e)) throw e; return fail(e); }
}

/** Delete a session from the library. Only one that no program uses. */
export async function deleteLibrarySession(id: string): Promise<Result> {
  try {
    const v = await staff();
    const { count, error: ce } = await v.db.from('academy_sessions').select('id', { count: 'exact', head: true })
      .eq('library_id', id).eq('academy_id', v.academy.id);
    // Unchecked is not "in no program": deleting would cut its placed copies loose.
    if (ce) return { ok: false, error: plain(ce) };
    if (count) return { ok: false, error: 'It’s still in a program. Take it out of the program first.' };
    const { error } = await v.db.from('library_sessions').delete().eq('id', id).eq('academy_id', v.academy.id);
    if (error) return { ok: false, error: plain(error) };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

export async function deleteSession(id: string): Promise<Result> {
  try {
    const v = await staff();
    const { error } = await v.db.from('academy_sessions').delete().eq('id', id).eq('academy_id', v.academy.id);
    if (error) return { ok: false, error: plain(error) };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

/** Copy week n's sessions into week n+1, to change them from there. */
export async function copyWeek(programId: string, from: number, to: number): Promise<Result> {
  try {
    const v = await staff();
    const { data: prog, error: pe } = await v.db.from('academy_programs').select('weeks').eq('id', programId).eq('academy_id', v.academy.id).maybeSingle();
    if (pe) return { ok: false, error: plain(pe) };
    if (!prog) return { ok: false, error: 'That program isn’t here any more. Reload and try again.' };
    const weeks = (prog as { weeks: number }).weeks;
    if (!Number.isInteger(to) || to < 1 || to > weeks || to === from) return { ok: false, error: `The program has ${weeks} weeks. Reload and try again.` };
    // Never on top of a week that has its own sessions: two copies of each would be a surprise.
    const there = await v.db.from('academy_sessions').select('id', { count: 'exact', head: true })
      .eq('program_id', programId).eq('academy_id', v.academy.id).eq('week', to);
    if (there.error) return { ok: false, error: plain(there.error) };
    if (there.count) return { ok: false, error: `Week ${to} already has sessions. Reload to see them.` };
    // The same library sessions, used again (0017); before it, plain copies.
    const q = (cols: string) => v.db.from('academy_sessions').select(cols)
      .eq('program_id', programId).eq('academy_id', v.academy.id).eq('week', from);
    let { data } = await q('name, position, drill_ids, library_id');
    if (!data) ({ data } = await q('name, position, drill_ids'));
    if (!data?.length) return { ok: false, error: 'Nothing in that week to copy.' };
    const { error } = await v.db.from('academy_sessions').insert(
      (data as unknown as { name: string; position: number; drill_ids: string[]; library_id?: string | null }[])
        .map((s) => ({ ...s, academy_id: v.academy.id, program_id: programId, week: to })));
    if (error) return { ok: false, error: plain(error) };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

/**
 * A copy of a program: its weeks and every session in them, under "(copy)",
 * given to no group and no player. The sessions still point at the same
 * library sessions (0017), so an edit there reaches both.
 */
export async function duplicateProgram(id: string): Promise<Result> {
  try {
    const v = await staff();
    const { data: p, error: pe } = await v.db.from('academy_programs').select('name, description, weeks').eq('id', id).eq('academy_id', v.academy.id).maybeSingle();
    if (pe) return { ok: false, error: plain(pe) };
    if (!p) return { ok: false, error: 'That program isn’t here any more. Reload and try again.' };
    const src = p as { name: string; description: string | null; weeks: number };
    const { data: made, error: me } = await v.db.from('academy_programs')
      .insert({ academy_id: v.academy.id, name: `${src.name.slice(0, 53)} (copy)`, description: src.description, weeks: src.weeks }).select('id').single();
    if (me) return { ok: false, error: plain(me) };
    const q = (cols: string) => v.db.from('academy_sessions').select(cols).eq('program_id', id).eq('academy_id', v.academy.id);
    let { data: rows, error: re } = await q('name, week, position, drill_ids, library_id');
    if (re) ({ data: rows, error: re } = await q('name, week, position, drill_ids'));
    // A copy with nothing in it isn't a copy: take the empty program back.
    if (re) {
      await v.db.from('academy_programs').delete().eq('id', made.id).eq('academy_id', v.academy.id);
      return { ok: false, error: plain(re) };
    }
    if (rows?.length) {
      const { error } = await v.db.from('academy_sessions').insert(
        (rows as unknown as Record<string, unknown>[]).map((s) => ({ ...s, academy_id: v.academy.id, program_id: made.id })));
      // Half a copy is worse than none: take the empty program back.
      if (error) {
        await v.db.from('academy_programs').delete().eq('id', made.id).eq('academy_id', v.academy.id);
        return { ok: false, error: plain(error) };
      }
    }
    done();
    redirect(withSaved(`/coach/programs/${made.id}`));
  } catch (e) { if (isRedirect(e)) throw e; return fail(e); }
}

/**
 * Something to start from: six plain drills and two sessions made of them,
 * written for this, not taken from any library. They're the trainer's own
 * from then on, to rename, change or delete. No videos: those are theirs to add.
 */
const STARTER_DRILLS: { name: string; amount: string; minutes: number; focus: string; how: string }[] = [
  { name: 'Toe taps', amount: '3 × 30 seconds', minutes: 3, focus: 'ball_mastery',
    how: 'Ball in front of you.\nTap the top of it with the sole of one foot, then the other.\nStay on your toes and keep a steady rhythm.' },
  { name: 'Inside, outside', amount: '3 × 20 each foot', minutes: 4, focus: 'dribbling',
    how: 'Push the ball across with the inside of your foot.\nBring it back with the outside of the same foot.\nSmall touches, head up when you can.' },
  { name: 'Sole rolls', amount: '3 × 20 each foot', minutes: 3, focus: 'ball_mastery',
    how: 'Roll the ball sideways under the sole of your foot.\nStop it with the inside of the other foot.\nRoll it back the other way.' },
  { name: 'Wall passes', amount: '50 each foot', minutes: 5, focus: 'passing',
    how: 'Stand three big steps from a wall.\nPass with the inside of your foot and control what comes back.\nTwo touches to start, then one.' },
  { name: 'Turn and go', amount: '10 each side', minutes: 4, focus: 'first_touch',
    how: 'Pass against a wall, or have someone pass to you.\nTake your first touch across your body to turn.\nDribble away fast for five steps.' },
  { name: 'Juggling', amount: '5 minutes, count your best', minutes: 5, focus: 'juggling',
    how: 'Drop the ball and kick it back up to your hands.\nThen two kicks before you catch it, then three.\nCount your best run and try to beat it.' },
];
const STARTER_SESSIONS: { name: string; drills: string[] }[] = [
  { name: 'Touch and pass (example)', drills: ['Toe taps', 'Inside, outside', 'Wall passes', 'Turn and go'] },
  { name: 'Ball mastery (example)', drills: ['Toe taps', 'Sole rolls', 'Inside, outside', 'Juggling'] },
];

export async function addStarterSessions(): Promise<Result> {
  try {
    const v = await staff();
    // Once: a second press would leave two of everything.
    const { data: there, error: te } = await v.db.from('library_sessions').select('id').eq('academy_id', v.academy.id)
      .in('name', STARTER_SESSIONS.map((s) => s.name)).limit(1);
    if (te) return { ok: false, error: plain(te) };
    if (there?.length) return { ok: false, error: 'The example sessions are already in your library.' };
    // The example drills still here from last time (the sessions were
    // deleted, the drills kept) are used again, not added a second time.
    const { data: kept, error: ke } = await v.db.from('drills').select('id, name').eq('academy_id', v.academy.id)
      .in('name', STARTER_DRILLS.map((d) => d.name));
    if (ke) return { ok: false, error: plain(ke) };
    const have = new Map(((kept ?? []) as { id: string; name: string }[]).map((d) => [d.name, d.id]));
    const fresh = STARTER_DRILLS.filter((d) => !have.has(d.name));
    const { data: drills, error: de } = !fresh.length ? { data: [], error: null } : await v.db.from('drills').insert(fresh.map((d) => ({
      academy_id: v.academy.id, created_by: v.user.id, name: d.name, amount: d.amount, minutes: d.minutes,
      focus: d.focus, focus_areas: [d.focus], video_url: null, how: d.how,
    }))).select('id, name');
    if (de) return { ok: false, error: plain(de) };
    const made = ((drills ?? []) as { id: string; name: string }[]);
    const idOf = new Map([...have, ...made.map((d) => [d.name, d.id] as const)]);
    const { error } = await v.db.from('library_sessions').insert(STARTER_SESSIONS.map((s) => ({
      academy_id: v.academy.id, name: s.name, drill_ids: s.drills.map((n) => idOf.get(n)).filter(Boolean),
    })));
    if (error) {
      if (made.length) await v.db.from('drills').delete().eq('academy_id', v.academy.id).in('id', made.map((d) => d.id));
      return { ok: false, error: plain(error) };
    }
    done();
    redirect(withSaved('/coach/sessions'));
  } catch (e) { if (isRedirect(e)) throw e; return fail(e); }
}

// ------------------------------------------------------------------ GROUPS ---
export async function saveGroup(_: unknown, f: FormData): Promise<Result> {
  try {
    const v = await staff();
    const id = str(f, 'id', 40);
    const day = str(f, 'meets_weekday', 2);
    const time = str(f, 'meets_time', 5);
    const row: {
      academy_id: string; name: string; meets_weekday: number | null; meets_time: string | null;
      program_id?: string | null; starts_on?: string | null; next_program_id?: string | null; next_starts_on?: string | null;
    } = {
      academy_id: v.academy.id,
      name: str(f, 'name', 40),
      meets_weekday: day === '' ? null : Number(day),
      meets_time: /^\d\d:\d\d$/.test(time) ? time : null,
      program_id: str(f, 'program_id', 40) || null,
      starts_on: /^\d{4}-\d\d-\d\d$/.test(str(f, 'starts_on', 10)) ? str(f, 'starts_on', 10) : null,
    };
    if (!row.name) return { ok: false, error: 'Give the group a name.' };
    if (row.program_id) await ownProgram(v, row.program_id);
    if (row.program_id && !row.starts_on) row.starts_on = localDate(new Date(), v.academy.timeZone);
    // A new program starts at week 1, today, unless the start date was changed
    // with it: the old program's date would put them weeks in, or past the end.
    const today = localDate(new Date(), v.academy.timeZone);
    if (id) {
      const { groups, error: ge } = await loadGroups(v.db, v.academy);
      if (ge) return { ok: false, error: plain(ge) };
      const h = groups.find((g) => g.id === id);
      if (h && row.program_id && h.program_id !== row.program_id && row.starts_on === h.starts_on) row.starts_on = today;
      // What it does after (0049). `next` is only sent when the form asked,
      // so before that migration none of its columns are written.
      const next = str(f, 'next_program_id', 40);
      if (next) {
        const { data: p, error: pe } = row.program_id
          ? await v.db.from('academy_programs').select('weeks').eq('id', row.program_id).eq('academy_id', v.academy.id).maybeSingle() : { data: null, error: null };
        if (pe) return { ok: false, error: plain(pe) };
        if (!p || !row.starts_on) return { ok: false, error: 'Pick the program they’re on now first.' };
        await ownProgram(v, next);
        row.next_program_id = next;
        row.next_starts_on = nextStart(row.starts_on, (p as { weeks: number }).weeks, today);
      } else if (h && 'next_program_id' in h) {
        if (h.was && h.program_id === row.program_id && h.starts_on === row.starts_on) {
          // The next one took over lately and nothing about it changed: the
          // row keeps both, so last week's sessions can still be read.
          delete row.program_id; delete row.starts_on;
        } else { row.next_program_id = null; row.next_starts_on = null; }
      }
    }
    const q = id
      ? v.db.from('groups').update(row).eq('id', id).eq('academy_id', v.academy.id).select('id').single()
      : v.db.from('groups').insert(row).select('id').single();
    const { data, error } = await q;
    if (error) return { ok: false, error: plain(error) };
    done();
    redirect(withSaved(`/coach/groups/${data.id}`));
  } catch (e) { if (isRedirect(e)) throw e; return fail(e); }
}

export async function archiveGroup(id: string, archived: boolean): Promise<Result> {
  try {
    const v = await staff();
    const { data, error } = await v.db.from('groups').update({ archived }).eq('id', id).eq('academy_id', v.academy.id).select('id');
    if (error) return { ok: false, error: plain(error) };
    // No row changed: the group's gone, or isn't this academy's. Don't say it worked.
    if (!data?.length) return { ok: false, error: 'That group isn’t there any more. Reload and try again.' };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

/** Put a player in a group, or take them out. */
export async function setMembership(groupId: string, userId: string, member: boolean): Promise<Result> {
  try {
    const v = await staff();
    // A finished group gives no one anything: adding to it would look like it did.
    if (member) {
      const { data: grp } = await v.db.from('groups').select('archived').eq('id', groupId).eq('academy_id', v.academy.id).maybeSingle();
      if (grp?.archived) return { ok: false, error: 'This group is finished. Bring it back in Group settings to add players.' };
    }
    const { error } = member
      ? await v.db.from('group_members').upsert({ group_id: groupId, user_id: userId, academy_id: v.academy.id }, { onConflict: 'group_id,user_id', ignoreDuplicates: true })
      : await v.db.from('group_members').delete().eq('group_id', groupId).eq('user_id', userId).eq('academy_id', v.academy.id);
    if (error) return { ok: false, error: plain(error) };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

// ------------------------------------------------------- ONE PLAYER'S WEEK ---
export async function assignProgram(userId: string, programId: string, startsOn?: string): Promise<Result> {
  try {
    const v = await staff();
    const start = startsOn && /^\d{4}-\d\d-\d\d$/.test(startsOn) ? startsOn : localDate(new Date(), v.academy.timeZone);
    await ownProgram(v, programId);
    const { error } = await v.db.from('player_programs')
      .upsert({ academy_id: v.academy.id, user_id: userId, program_id: programId, starts_on: start }, { onConflict: 'user_id,program_id' });
    if (error) return { ok: false, error: plain(error) };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

/**
 * A program given straight to several players, from the program's page:
 * each starts at week 1 today and goes at their own pace. Anyone already on
 * it keeps the week they're on (a page left open, then tapped again).
 *
 * A player on built weeks is switched back to programs too, as Change plan
 * on their page does: a built week is their week in place of any program
 * (buildWeek), so it would be theirs and never in their week. The page says
 * so before Add is tapped.
 */
export async function giveProgram(programId: string, userIds: string[]): Promise<
  { ok: true; given: number; switched: number } | { ok: false; error: string; given?: number }
> {
  try {
    const v = await staff();
    await ownProgram(v, programId);
    const ids = [...new Set(userIds)].slice(0, 200);
    if (!ids.length) return { ok: false, error: 'Pick at least one player.' };
    // Ids from the page: each has to be one of this academy's players.
    const { data: here, error: he } = await v.db.from('academy_members').select('user_id')
      .eq('academy_id', v.academy.id).eq('role', 'player').in('user_id', ids);
    if (he) return { ok: false, error: plain(he) };
    if ((here ?? []).length !== ids.length) return { ok: false, error: 'One of them isn’t one of your players any more. Reload and try again.' };
    const start = localDate(new Date(), v.academy.timeZone);
    const { error } = await v.db.from('player_programs').upsert(
      ids.map((user_id) => ({ academy_id: v.academy.id, user_id, program_id: programId, starts_on: start })),
      { onConflict: 'user_id,program_id', ignoreDuplicates: true },
    );
    if (error) return { ok: false, error: plain(error) };
    done();
    // Before 0014 there's no mode, so no one is on built weeks.
    const { data: plans } = await v.db.from('player_plans').select('user_id, mode').eq('academy_id', v.academy.id).in('user_id', ids);
    const built = ((plans ?? []) as { user_id: string; mode?: string | null }[])
      .filter((x) => x.mode === 'custom' || x.mode === 'auto').map((x) => x.user_id);
    let stuck = 0;
    for (const id of built) if (!(await setMode(id, 'program')).ok) stuck++;
    if (stuck) {
      return { ok: false, given: ids.length, error: `Added, but ${stuck === 1 ? 'one of them is' : `${stuck} of them are`} still on built weeks. Switch them from their page.` };
    }
    return { ok: true, given: ids.length, switched: built.length };
  } catch (e) { return { ok: false, error: plain(e) }; }
}

export async function unassignProgram(userId: string, programId: string): Promise<Result> {
  try {
    const v = await staff();
    const { error } = await v.db.from('player_programs').delete()
      .eq('user_id', userId).eq('program_id', programId).eq('academy_id', v.academy.id);
    if (error) return { ok: false, error: plain(error) };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

/** "Just for you": a drill on this player's week, this week. */
export async function addAddon(userId: string, drillId: string, note: string): Promise<Result> {
  try {
    const v = await staff();
    const week_of = mondayOf(localDate(new Date(), v.academy.timeZone));
    await ownDrills(v, [drillId]);
    const { error } = await v.db.from('addons').insert({
      academy_id: v.academy.id, user_id: userId, drill_id: drillId,
      note: note.trim().slice(0, 200) || null, week_of, created_by: v.user.id,
    });
    if (error) return { ok: false, error: plain(error) };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

export async function removeAddon(id: string): Promise<Result> {
  try {
    const v = await staff();
    const { error } = await v.db.from('addons').delete().eq('id', id).eq('academy_id', v.academy.id);
    if (error) return { ok: false, error: plain(error) };
    done(); return { ok: true };
  } catch (e) { return fail(e); }
}

function isRedirect(e: unknown) {
  return typeof e === 'object' && e !== null && 'digest' in e && String((e as { digest: unknown }).digest).startsWith('NEXT_REDIRECT');
}

/**
 * Which sessions a drill is in, set from the drill's side: ticked sessions get
 * it at the end if they don't have it, unticked ones lose it. Sessions it was
 * already in keep it where it was.
 */
export async function setDrillSessions(drillId: string, sessionIds: string[], libraryIds?: string[]): Promise<Result> {
  try {
    const v = await staff();
    // The drill is written into sessions as an id: it has to be this academy's.
    await ownDrills(v, [drillId]);
    const want = new Set(sessionIds);
    // Every change is worked out and checked first, then written: a full or
    // emptied session found halfway used to leave the earlier ones saved.
    type Write = { table: 'library_sessions' | 'academy_sessions'; id: string; name: string; drill_ids: string[] };
    const writes: Write[] = [];
    // Library sessions, when the page offered them: each change follows into
    // every program week it's in (the 0017 trigger), so their placed copies
    // below are left alone.
    const libraryChosen = libraryIds !== undefined;
    const { data: lib, error: le } = await v.db.from('library_sessions').select('id, name, drill_ids').eq('academy_id', v.academy.id);
    if (le && libraryChosen) return { ok: false, error: plain(le) };
    const libById = new Map(((lib ?? []) as { id: string; name: string; drill_ids: string[] }[]).map((l) => [l.id, l]));
    if (libraryChosen) {
      const wantLib = new Set(libraryIds);
      for (const l of libById.values()) {
        const has = l.drill_ids.includes(drillId);
        if (has === wantLib.has(l.id)) continue;
        writes.push({ table: 'library_sessions', id: l.id, name: l.name,
          drill_ids: has ? l.drill_ids.filter((d) => d !== drillId) : [...l.drill_ids, drillId] });
      }
    }
    const q = (cols: string) => v.db.from('academy_sessions').select(cols).eq('academy_id', v.academy.id);
    let { data: sessions, error } = await q('id, name, drill_ids, library_id');
    if (error) ({ data: sessions, error } = await q('id, name, drill_ids'));
    if (error) return { ok: false, error: plain(error) };
    // A library session changes once, and everywhere it's used follows.
    const changed = new Set<string>();
    for (const s of (sessions ?? []) as unknown as { id: string; name: string; drill_ids: string[]; library_id?: string | null }[]) {
      if (libraryChosen && s.library_id) continue;
      const has = s.drill_ids.includes(drillId);
      if (has === want.has(s.id)) continue;
      if (s.library_id && changed.has(s.library_id)) continue;
      const drill_ids = has ? s.drill_ids.filter((d) => d !== drillId) : [...s.drill_ids, drillId];
      if (s.library_id) {
        changed.add(s.library_id);
        writes.push({ table: 'library_sessions', id: s.library_id, name: libById.get(s.library_id)?.name ?? s.name, drill_ids });
      } else writes.push({ table: 'academy_sessions', id: s.id, name: s.name, drill_ids });
    }
    const full = writes.find((w) => w.drill_ids.length > 30);
    if (full) return { ok: false, error: `${full.name} is full (30 drills). Nothing was changed.` };
    const emptied = writes.find((w) => !w.drill_ids.length);
    if (emptied) return { ok: false, error: `This is the only drill in ${emptied.name}, which needs at least one. Nothing was changed.` };
    for (const [i, w] of writes.entries()) {
      const { error: e } = await v.db.from(w.table).update({ drill_ids: w.drill_ids }).eq('id', w.id).eq('academy_id', v.academy.id);
      // Earlier ones are saved: say so, rather than read as nothing changed.
      if (e) { done(); return { ok: false, error: i ? `Some sessions were changed, but not ${w.name}. ${plain(e)}` : plain(e) }; }
    }
    done();
    return { ok: true };
  } catch (e) { return fail(e); }
}
