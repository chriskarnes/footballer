import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  asPlanDays, buildWeek, firstFreeDay, groupAddDay, isBuilt, nothingSetIn, programsGive, setItems, splitForRebuild,
  type CustomRow, type WeekItem,
} from '../src/lib/academy-week';
import { progress } from '../src/lib/progress';

// Monday 2026-11-09 to Sunday 2026-11-15; today is the Thursday.
const MON = '2026-11-09', THU = '2026-11-12';
const program = { id: 'p1', name: 'Touch', weeks: 4 };
const sessions = [0, 1, 2].map((i) => ({ id: `s${i}`, program_id: 'p1', week: 1, position: i, name: `S${i}`, drill_ids: ['d1'] }));
const drills = [
  { id: 'd1', name: 'D', amount: null, minutes: 10, focus: null, video_url: null, how: null },
  { id: 'd2', name: 'Wall passes', amount: '50 a foot', minutes: 8, focus: null, video_url: null, how: null },
];
const base = {
  userId: 'u1', today: THU, tz: 'UTC', programs: [program], sessions, drills,
  playerPrograms: [], addons: [], completions: [] as { source: string; source_ref: string | null; completed_at: string | null }[],
};
const group = (starts_on: string) => [{ id: 'g1', name: 'U12', meets_weekday: 1, meets_time: null, program_id: 'p1', starts_on }];
const member = [{ group_id: 'g1', user_id: 'u1', added_at: '2026-09-01T15:00:00Z' }];
// Running: week 2 of 4. Ended: started ten weeks ago, four weeks long.
const running = { groups: group('2026-11-02'), memberships: member };
const ended = { groups: group('2026-09-07'), memberships: member };
const none = { groups: [], memberships: [] };
const built: CustomRow[] = [0, 1].map((i) => ({ id: `c${i}`, user_id: 'u1', week_of: MON, position: i, name: `Built ${i}`, drill_ids: ['d1'], weekday: i + 3, made_by: 'rules' }));
const added: CustomRow = { id: 'a1', user_id: 'u1', week_of: MON, position: 9, name: 'Rondo', drill_ids: ['d1', 'd2'], weekday: 4, made_by: 'added', note: 'Weak foot.' };
const own: CustomRow = { id: 'x1', user_id: 'u1', week_of: MON, position: 100, name: 'Mine', drill_ids: ['d1'], weekday: 3, made_by: 'player' };
const kinds = (w: WeekItem[]) => w.map((i) => (i.added ? 'added' : i.kind)).sort();
const plan = (mode: string | null) => [{ user_id: 'u1', mode }];

// ------------------------------------------------------------- each mode ---
test('never chosen, program running: the program, and the added one on top', () => {
  const w = buildWeek({ ...base, ...running, custom: [added], plans: [] });
  assert.deepEqual(kinds(w), ['added', 'session', 'session', 'session']);
  const a = w.find((i) => i.added)!;
  assert.equal(a.kind, 'custom');
  assert.equal(a.ref, 'a1');
  assert.equal(a.weekday, 4, 'on the day it was set for');
  assert.equal(a.minutes, 18);
  assert.equal(a.drills, 2);
  assert.equal(a.note, 'Weak foot.');
  assert.ok(!a.extra, 'not one of the player’s own extras');
});

test('never chosen and given nothing: the added one is the week', () => {
  const w = buildWeek({ ...base, ...none, custom: [added], plans: plan(null) });
  assert.deepEqual(kinds(w), ['added']);
});

test('on a program that is running: the program, the added one on top', () => {
  const w = buildWeek({ ...base, ...running, custom: [added], plans: plan('program') });
  assert.deepEqual(kinds(w), ['added', 'session', 'session', 'session']);
});

test('on a program that has ended, with a week built to fill it: the built week, the added one on top', () => {
  const w = buildWeek({ ...base, ...ended, custom: [...built, added], plans: plan('program') });
  assert.deepEqual(kinds(w), ['added', 'custom', 'custom']);
});

test('back on the program: unfinished built sessions go, the added one stays', () => {
  const w = buildWeek({ ...base, ...running, custom: [...built, added], plans: plan('program') });
  assert.deepEqual(kinds(w), ['added', 'session', 'session', 'session']);
});

test('on Built weeks with a week built: it replaces the program, the added one stays on top', () => {
  for (const mode of ['custom', 'auto']) {
    const w = buildWeek({ ...base, ...running, custom: [...built, added], plans: plan(mode) });
    assert.deepEqual(kinds(w), ['added', 'custom', 'custom'], mode);
  }
});

test('on Built weeks with nothing built yet: an added one alone doesn’t take the program’s place', () => {
  for (const mode of ['custom', 'auto']) {
    const w = buildWeek({ ...base, ...running, custom: [added], plans: plan(mode) });
    assert.deepEqual(kinds(w), ['added', 'session', 'session', 'session'], mode);
  }
});

test('never chosen, program running: an added one alone doesn’t count as a built week either', () => {
  // A built row would wait under a running program; the added one is in the week regardless.
  const w = buildWeek({ ...base, ...running, custom: [...built, added], plans: [] });
  assert.deepEqual(kinds(w), ['added', 'session', 'session', 'session']);
});

test('the player’s own extras and the added one sit side by side, only one of them an extra', () => {
  const w = buildWeek({ ...base, ...running, custom: [added, own], plans: [] });
  assert.equal(w.filter((i) => i.extra).length, 1);
  assert.equal(w.filter((i) => i.added).length, 1);
});

test('added for a group: said with the group’s name', () => {
  const w = buildWeek({ ...base, ...running, custom: [{ ...added, group_id: 'g1' }], plans: [] });
  assert.deepEqual(w.find((i) => i.added)!.groups, ['U12']);
  const alone = buildWeek({ ...base, ...running, custom: [added], plans: [] });
  assert.deepEqual(alone.find((i) => i.added)!.groups, []);
});

test('another week’s added session isn’t this week’s', () => {
  const w = buildWeek({ ...base, ...none, custom: [{ ...added, week_of: '2026-11-16' }], plans: [] });
  assert.equal(w.length, 0);
});

test('the player can move an added session, like any of the trainer’s', () => {
  const w = buildWeek({ ...base, ...none, custom: [added], plans: [], moves: [{ user_id: 'u1', week_of: MON, item_key: 'c:a1', weekday: 6 }] });
  const a = w.find((i) => i.added)!;
  assert.equal(a.weekday, 6);
  assert.equal(a.placed, 4);
  assert.ok(a.moved);
});

// ------------------------------------------------------- counted as set ---
test('an added session is set: in "x of y", and ticked when done', () => {
  const completions = [{ source: 'academy', source_ref: 'a1', completed_at: '2026-11-12T17:00:00Z' }];
  const w = buildWeek({ ...base, ...running, custom: [added, own], plans: [], completions });
  const set = setItems(w);
  assert.equal(set.length, 4, 'three program sessions and the added one; not the player’s own');
  assert.ok(set.some((i) => i.added && i.done && i.doneOn === 3));
  assert.equal(asPlanDays(w).length, 4);
});

test('an added session not done on a day gone is missed', () => {
  const early = { ...added, weekday: 1 };
  const w = buildWeek({ ...base, ...none, custom: [early], plans: [] });
  const p = progress({ planDays: asPlanDays(w), done: [], lastDone: '2026-11-11T17:00:00Z', tz: 'UTC', now: new Date('2026-11-12T18:00:00Z'),
    setDone: [], setCovered: [] });
  assert.equal(p.planned, 1);
  assert.equal(p.missedThisWeek, 1);
  assert.equal(p.status, 'warn');
});

test('an added session means the player isn’t "Nothing set"', () => {
  const only = buildWeek({ ...base, ...none, custom: [added], plans: [] });
  assert.equal(nothingSetIn(only), false);
  const theirs = buildWeek({ ...base, ...none, custom: [own], plans: [] });
  assert.equal(nothingSetIn(theirs), true, 'their own extra alone is still nothing from the trainer');
  assert.equal(nothingSetIn([]), true);
});

// ----------------------------------------------- rebuilds and the daily job ---
test('isBuilt: the built week’s rows, not what sits on top of it', () => {
  for (const made_by of ['rules', 'ai', 'trainer']) assert.equal(isBuilt({ made_by }), true, made_by);
  for (const made_by of ['player', 'added']) assert.equal(isBuilt({ made_by }), false, made_by);
});

test('a rebuild keeps the added ones apart: not replaced, not counted as kept', () => {
  const rows = [
    { id: 'c0', made_by: 'rules' }, { id: 'c1', made_by: 'trainer' }, { id: 'c2', made_by: 'ai' },
    { id: 'a1', made_by: 'added' }, { id: 'a2', made_by: 'added' }, { id: 'x1', made_by: 'player' },
  ];
  // c1 and a2 are done.
  const s = splitForRebuild(rows, new Set(['c1', 'a2']));
  assert.deepEqual(s.kept.map((r) => r.id), ['c1']);
  assert.deepEqual(s.old.map((r) => r.id), ['c0', 'c2']);
  assert.deepEqual(s.added.map((r) => r.id), ['a1', 'a2'], 'done or not, both stay');
});

test('the daily job: an added session alone doesn’t stop a week being built when the program has ended', () => {
  const custom = [added];
  const hasBuilt = custom.some((x) => x.user_id === 'u1' && x.week_of === MON && isBuilt(x));
  assert.equal(hasBuilt, false);
  assert.equal(programsGive({ ...base, ...ended }), false);
});

// ------------------------------------------------------------------ days ---
test('firstFreeDay: from today, no session and no game', () => {
  assert.equal(firstFreeDay(3, [3, 4], [5]), 6);
  assert.equal(firstFreeDay(0, [], []), 0);
  // Every day left taken: the first that isn't a game.
  assert.equal(firstFreeDay(4, [4, 5, 6], [4]), 5);
  // Sunday, and a game: still Sunday, nothing later this week.
  assert.equal(firstFreeDay(6, [6], [6]), 6);
});

test('groupAddDay: the day after they meet while it’s to come, else the day freest for most', () => {
  const free = { taken: [], games: [] };
  // Meet Tuesday, today Monday or Wednesday: Wednesday.
  assert.equal(groupAddDay(0, 1, [free]), 2);
  assert.equal(groupAddDay(2, 1, [free]), 2);
  // Meet Tuesday, today Thursday: gone, so the first day left that's free for most.
  const busy = [{ taken: [3], games: [5] }, { taken: [4], games: [] }, { taken: [], games: [] }];
  assert.equal(groupAddDay(3, 1, busy), 6);
  assert.equal(groupAddDay(3, 1, [{ taken: [3], games: [] }, free]), 4);
  // Meet Sunday: the day after is next week.
  assert.equal(groupAddDay(2, 6, [free]), 2);
  // No meeting day.
  assert.equal(groupAddDay(5, null, [{ taken: [5], games: [] }]), 6);
});
