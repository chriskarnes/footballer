import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWeek, type GroupRow } from '../src/lib/academy-week';
import { groupNow, nextStart, runIn } from '../src/lib/group-program';
import { programEnds } from '../src/lib/program-end';
import { academyEvents } from '../src/lib/calendar-academy';

// Four weeks from Mon Oct 26: the last is Nov 16 to 22, so what's next starts Mon Nov 23.
const g: GroupRow = { id: 'g1', name: 'U12 Tuesday', meets_weekday: null, meets_time: null, program_id: 'p1', starts_on: '2026-10-28', next_program_id: 'p2', next_starts_on: '2026-11-23' };
const programs = [{ id: 'p1', name: 'Touch', weeks: 4 }, { id: 'p2', name: 'Turns', weeks: 2 }];
const session = (id: string, program_id: string, week: number) => ({ id, program_id, week, position: 0, name: id, drill_ids: [] });
const sessions = [session('touch', 'p1', 1), session('turns-1', 'p2', 1), session('turns-2', 'p2', 2)];
const week = (today: string, group: GroupRow = g, added_at: string | null = '2026-10-01T12:00:00Z') => buildWeek({
  userId: 'u1', today, groups: [group], memberships: [{ group_id: 'g1', user_id: 'u1', added_at }],
  playerPrograms: [], programs, sessions, drills: [], addons: [], completions: [],
}).map((i) => `${i.ref} | ${i.from}`);

test('the next program starts the Monday after the last week, never in the past', () => {
  assert.equal(nextStart('2026-10-28', 4, '2026-11-18'), '2026-11-23');
  assert.equal(nextStart('2026-10-28', 4, '2026-10-28'), '2026-11-23');
  // Saved on the Monday it would start, or long after: this week.
  assert.equal(nextStart('2026-10-28', 4, '2026-11-23'), '2026-11-23');
  assert.equal(nextStart('2026-10-28', 4, '2026-12-16'), '2026-12-14');
});

test('the week changes over on the Monday, and not on the Sunday before', () => {
  assert.deepEqual(week('2026-11-18'), ['touch | Touch · Week 4 of 4']);
  assert.deepEqual(week('2026-11-22'), ['touch | Touch · Week 4 of 4']);
  assert.deepEqual(week('2026-11-23'), ['turns-1 | Turns · Week 1 of 2']);
  assert.deepEqual(week('2026-11-30'), ['turns-2 | Turns · Week 2 of 2']);
  assert.deepEqual(week('2026-12-07'), []);
});

test('once it has taken over, last week is still the old program’s', () => {
  const now = groupNow(g, '2026-11-25');
  assert.equal(now.program_id, 'p2');
  assert.equal(now.starts_on, '2026-11-23');
  assert.equal(now.next_program_id, null);
  assert.deepEqual(week('2026-11-25', now), ['turns-1 | Turns · Week 1 of 2']);
  assert.deepEqual(week('2026-11-18', now), ['touch | Touch · Week 4 of 4']);
});

test('before then the group is as saved, and one with nothing next is untouched', () => {
  assert.equal(groupNow(g, '2026-11-22'), g);
  // As read before 0049: no new keys, or a save would write columns that aren't there.
  const old: GroupRow = { id: 'g1', name: 'x', meets_weekday: null, meets_time: null, program_id: 'p1', starts_on: '2026-10-28' };
  assert.equal(groupNow(old, '2026-12-22'), old);
  assert.deepEqual(runIn(old, '2026-11-18'), { program_id: 'p1', starts_on: '2026-10-28' });
});

test('the same program again starts over at week 1', () => {
  assert.deepEqual(week('2026-11-23', { ...g, next_program_id: 'p1' }), ['touch | Touch · Week 1 of 4']);
});

test('a longer program ending mid-way still gives one program a week', () => {
  // Its length grew after the next one was lined up: the next one wins from its Monday.
  const longer = buildWeek({ userId: 'u1', today: '2026-11-23', groups: [g], memberships: [{ group_id: 'g1', user_id: 'u1' }],
    playerPrograms: [], programs: [{ ...programs[0], weeks: 8 }, programs[1]], sessions, drills: [], addons: [], completions: [] });
  assert.deepEqual(longer.map((i) => i.ref), ['turns-1']);
});

test('in its last week: asked for what’s next, until it’s lined up', () => {
  const at = (group: GroupRow, canLineUp: boolean, today = '2026-11-18') => programEnds({ today, groups: [groupNow(group, today)], memberships: [{ group_id: 'g1', user_id: 'u1' }], programs, playerPrograms: [], canLineUp });
  const bare = { ...g, next_program_id: null, next_starts_on: null };
  assert.equal(at(bare, true)[0].href, '/coach/groups/g1?next=1');
  assert.equal(at(bare, false)[0].href, null);
  assert.equal(at(g, true).length, 0);
  // Taken over, and in its own last week: asked again, for the one after.
  assert.equal(at(g, true, '2026-11-23').length, 0);
  assert.equal(at(g, true, '2026-12-01')[0].ended, false);
});

test('a player’s calendar has the next program’s weeks', () => {
  const events = academyEvents({ user_id: 'u1', time_zone: 'UTC', groups: [g], memberships: [{ group_id: 'g1', user_id: 'u1' }],
    player_programs: [], programs, sessions, drills: [], addons: [] }, [], 'https://x.test', 'UTC', new Date('2026-11-18T12:00:00Z'));
  const names = events.map((e) => e.summary);
  assert.equal(names.filter((n) => n.includes('touch')).length, 3);
  assert.equal(names.filter((n) => n.includes('turns-1')).length, 1);
  assert.equal(names.filter((n) => n.includes('turns-2')).length, 1);
});
