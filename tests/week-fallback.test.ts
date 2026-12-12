import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWeek, programsGive } from '../src/lib/academy-week';

// Monday 2026-11-09 to Sunday 2026-11-15; today is the Thursday.
const MON = '2026-11-09', THU = '2026-11-12';
const program = { id: 'p1', name: 'Touch', weeks: 4 };
const sessions = [0, 1, 2].map((i) => ({ id: `s${i}`, program_id: 'p1', week: 1, position: i, name: `S${i}`, drill_ids: ['d1'] }));
const drills = [{ id: 'd1', name: 'D', amount: null, minutes: 10, focus: null, video_url: null, how: null }];
const base = {
  userId: 'u1', today: THU, tz: 'America/New_York', programs: [program], sessions, drills,
  playerPrograms: [], addons: [], completions: [] as { source: string; source_ref: string | null; completed_at: string | null }[],
};
const group = (starts_on: string) => [{ id: 'g1', name: 'U12', meets_weekday: null, meets_time: null, program_id: 'p1', starts_on }];
const member = [{ group_id: 'g1', user_id: 'u1', added_at: '2026-09-01T15:00:00Z' }];
// Running: week 2 of 4. Ended: started ten weeks ago, four weeks long.
const running = { groups: group('2026-11-02'), memberships: member };
const ended = { groups: group('2026-09-07'), memberships: member };
const built = [0, 1].map((i) => ({ id: `c${i}`, user_id: 'u1', week_of: MON, position: i, name: `Built ${i}`, drill_ids: ['d1'], weekday: i + 3, made_by: 'rules' as const }));
const kinds = (w: { kind: string }[]) => w.map((i) => i.kind).sort();

test('never chosen, program running: the program is the week, built sessions wait', () => {
  const w = buildWeek({ ...base, ...running, custom: built, plans: [] });
  assert.deepEqual(kinds(w), ['session', 'session', 'session']);
});

test('never chosen, program ended: the built sessions are the week', () => {
  const w = buildWeek({ ...base, ...ended, custom: built, plans: [] });
  assert.deepEqual(kinds(w), ['custom', 'custom']);
  assert.ok(w.every((i) => i.from === 'Built for you'));
});

test('no plans read at all, program ended: the built sessions are the week', () => {
  const w = buildWeek({ ...base, ...ended, custom: built });
  assert.deepEqual(kinds(w), ['custom', 'custom']);
});

test('no group and no program of their own: the built sessions are the week', () => {
  const w = buildWeek({ ...base, groups: [], memberships: [], custom: built, plans: [{ user_id: 'u1', mode: null }] });
  assert.deepEqual(kinds(w), ['custom', 'custom']);
});

test('on a program that has ended: the built sessions are the week', () => {
  const w = buildWeek({ ...base, ...ended, custom: built, plans: [{ user_id: 'u1', mode: 'program' }] });
  assert.deepEqual(kinds(w), ['custom', 'custom']);
});

test('on a program that is running: unfinished built sessions are dropped, as before', () => {
  const w = buildWeek({ ...base, ...running, custom: built, plans: [{ user_id: 'u1', mode: 'program' }] });
  assert.deepEqual(kinds(w), ['session', 'session', 'session']);
});

test('a program given after a built week: a built session already done stays and counts', () => {
  const completions = [{ source: 'academy', source_ref: 'c0', completed_at: '2026-11-10T20:00:00Z' }];
  const w = buildWeek({ ...base, ...running, custom: built, completions, plans: [] });
  const b = w.filter((i) => i.kind === 'custom'), p = w.filter((i) => i.kind === 'session');
  assert.equal(b.length, 1);
  assert.ok(b[0].done, 'the done one still reads done');
  assert.equal(p.length, 2, 'the program gives the rest');
});

test('the program starting later in the week still wins over the built sessions', () => {
  // A program of their own from Saturday: it gives this week, so it's the week.
  const w = buildWeek({ ...base, groups: [], memberships: [], playerPrograms: [{ user_id: 'u1', program_id: 'p1', starts_on: '2026-11-14' }],
    custom: built, plans: [] });
  assert.deepEqual(kinds(w), ['session', 'session', 'session']);
  assert.ok(w.every((i) => i.weekday >= 5));
});

test('on Built weeks (custom, auto) the built sessions replace a running program, unchanged', () => {
  for (const mode of ['custom', 'auto']) {
    const w = buildWeek({ ...base, ...running, custom: built, plans: [{ user_id: 'u1', mode }] });
    assert.deepEqual(kinds(w), ['custom', 'custom'], mode);
  }
});

test('the player’s own extras stay on top of a built week', () => {
  const own = { ...built[0], id: 'x1', made_by: 'player' as const, position: 5 };
  const w = buildWeek({ ...base, ...ended, custom: [...built, own], plans: [] });
  assert.equal(w.filter((i) => i.extra).length, 1);
  assert.equal(w.filter((i) => !i.extra).length, 2);
});

test('programsGive: running gives, ended, not started and none don’t', () => {
  const at = { ...base };
  assert.equal(programsGive({ ...at, ...running }), true);
  assert.equal(programsGive({ ...at, ...ended }), false);
  assert.equal(programsGive({ ...at, groups: group('2026-12-07'), memberships: member }), false);
  assert.equal(programsGive({ ...at, groups: [], memberships: [] }), false);
  // An archived group gives nothing either.
  assert.equal(programsGive({ ...at, groups: group('2026-11-02').map((g) => ({ ...g, archived: true })), memberships: member }), false);
});

test('the last week of a program still gives; the week after doesn’t', () => {
  // Four weeks from Oct 19: Nov 9 is week 4, the last.
  assert.equal(programsGive({ ...base, groups: group('2026-10-19'), memberships: member }), true);
  assert.equal(programsGive({ ...base, today: '2026-11-16', groups: group('2026-10-19'), memberships: member }), false);
});
