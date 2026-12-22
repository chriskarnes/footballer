import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byAttention, detailOf, progress } from '../src/lib/progress';
import { programEnds } from '../src/lib/program-end';

const now = new Date('2026-11-18T18:00:00Z'); // a Wednesday

test('given nothing, a quiet player is "Nothing set", not red', () => {
  const p = progress({ planDays: [], done: [{ at: '2026-10-13T17:00:00Z' }], lastDone: '2026-10-13T17:00:00Z', tz: 'UTC', now, nothingSet: true });
  assert.equal(p.nothingSet, true);
  assert.equal(p.status, 'good');
  assert.equal(p.reason, 'Nothing set');
  assert.equal(detailOf(p), 'last trained 36 days ago');
});

test('given nothing and never started: still the trainer’s to fix', () => {
  const p = progress({ planDays: [], done: [], lastDone: null, tz: 'UTC', now, nothingSet: true });
  assert.equal(p.status, 'good');
  assert.equal(p.reason, 'Nothing set');
  assert.equal(detailOf(p), 'hasn’t started');
});

test('without the flag, a quiet player is red as before', () => {
  const p = progress({ planDays: [], done: [{ at: '2026-10-13T17:00:00Z' }], lastDone: '2026-10-13T17:00:00Z', tz: 'UTC', now });
  assert.equal(p.nothingSet, false);
  assert.equal(p.status, 'bad');
  assert.equal(p.reason, 'No training in 36 days');
});

test('nothing set sorts after the ones to nudge, before the ones on track', () => {
  const at = (name: string, nothingSet: boolean, lastDone: string) => ({
    name, progress: progress({ planDays: [], done: [{ at: lastDone }], lastDone, tz: 'UTC', now, nothingSet }),
  });
  const list = [at('Good', false, '2026-11-17T17:00:00Z'), at('Unset', true, '2026-10-01T17:00:00Z'), at('Quiet', false, '2026-10-01T17:00:00Z')];
  assert.deepEqual(list.sort(byAttention).map((x) => x.name), ['Quiet', 'Unset', 'Good']);
});

// ------------------------------------------------------- program ends ---
const programs = [{ id: 'p1', name: 'Touch', weeks: 4 }];
const groups = (starts_on: string, name = 'U14 Attackers') => [{ id: 'g1', name, meets_weekday: null, meets_time: null, program_id: 'p1', starts_on }];
const memberships = [{ group_id: 'g1', user_id: 'u1' }];
const base = { programs, memberships, playerPrograms: [] };

test('a group in its last week finishes Sunday; the week after, it has ended', () => {
  // Four weeks from Oct 26: Nov 16 to 22 is week 4.
  const last = programEnds({ ...base, today: '2026-11-18', groups: groups('2026-10-26') });
  assert.deepEqual(last.map((e) => [e.text, e.short, e.ended, e.href]), [['U14 Attackers finishes its program Sunday', 'Finishes its program Sunday', false, null]]);
  const sunday = programEnds({ ...base, today: '2026-11-22', groups: groups('2026-10-26') });
  assert.equal(sunday[0].text, 'U14 Attackers finishes its program today');
  const after = programEnds({ ...base, today: '2026-11-25', groups: groups('2026-10-26', 'U10 Ball Masters') });
  assert.deepEqual(after.map((e) => [e.text, e.ended, e.href]), [['U10 Ball Masters’ program has ended', true, '/coach/groups/g1?next=1']]);
});

test('running, not started, archived, or nobody left following it: nothing said', () => {
  assert.equal(programEnds({ ...base, today: '2026-11-18', groups: groups('2026-11-09') }).length, 0);
  assert.equal(programEnds({ ...base, today: '2026-11-18', groups: groups('2026-12-07') }).length, 0);
  assert.equal(programEnds({ ...base, today: '2026-11-25', groups: groups('2026-10-26').map((g) => ({ ...g, archived: true })) }).length, 0);
  assert.equal(programEnds({ ...base, today: '2026-11-25', groups: groups('2026-10-26'), follows: () => false }).length, 0);
  assert.equal(programEnds({ ...base, today: '2026-11-25', groups: groups('2026-10-26'), memberships: [] }).length, 0);
});

test('a player’s own program, by their name', () => {
  const names = new Map([['u1', 'Nora L.']]);
  const own = (starts_on: string, today: string) => programEnds({ ...base, today, groups: [], names, playerPrograms: [{ user_id: 'u1', program_id: 'p1', starts_on }] });
  assert.equal(own('2026-10-26', '2026-11-18')[0].text, 'Nora L.’s program finishes Sunday');
  assert.equal(own('2026-10-26', '2026-11-25')[0].text, 'Nora L.’s program has ended');
  assert.equal(own('2026-10-26', '2026-11-25')[0].href, '/coach/players/u1');
  assert.equal(own('2026-11-09', '2026-11-18').length, 0);
});
