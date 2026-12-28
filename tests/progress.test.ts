import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detailOf, progress, type PlanDay, trainedCount } from '../src/lib/progress';
import { nudgeDraft } from '../src/lib/nudge';

const now = new Date('2026-11-18T18:00:00Z'); // a Wednesday
const THU = new Date('2026-11-19T18:00:00Z');
const plan = (...days: number[]): PlanDay[] => days.map((weekday) => ({ weekday, slot: 0, kind: 'technical' }));
const at = (d: string) => ({ at: `${d}T17:00:00Z` });

test('a week without training is red, not amber', () => {
  const six = progress({ planDays: [], done: [at('2026-11-12')], lastDone: '2026-11-12T17:00:00Z', tz: 'UTC', now });
  assert.equal(six.status, 'warn');
  const seven = progress({ planDays: [], done: [at('2026-11-11')], lastDone: '2026-11-11T17:00:00Z', tz: 'UTC', now });
  assert.equal(seven.status, 'bad');
  assert.equal(seven.reason, 'No training in 7 days');
  assert.equal(detailOf(seven), null);
});

test('today’s session is to do, not missed, until the day is over', () => {
  // Mon and Wed set, Mon done: on Wednesday, Wednesday's is still to do.
  const wed = progress({ planDays: plan(0, 2), done: [at('2026-11-16')], lastDone: '2026-11-16T17:00:00Z', tz: 'UTC', now, setDone: [0], setCovered: [0] });
  assert.equal(wed.missed, 0);
  assert.equal(wed.reason, 'On track');
  assert.equal(wed.due, 2); // "due by today" still counts today's
  // Thursday, it wasn't done: missed, and this week's.
  const thu = progress({ planDays: plan(0, 2), done: [at('2026-11-16')], lastDone: '2026-11-16T17:00:00Z', tz: 'UTC', now: THU, setDone: [0], setCovered: [0] });
  assert.equal(thu.missed, 1);
  assert.equal(thu.status, 'warn');
  assert.equal(thu.reason, 'Missed 1 this week');
});

test('a missed day isn’t covered by doing today’s session', () => {
  // Mon and Thu set; Monday's skipped, Thursday's done on Thursday.
  const p = progress({ planDays: plan(0, 3), done: [at('2026-11-19')], lastDone: '2026-11-19T17:00:00Z', tz: 'UTC', now: THU, setDone: [3], setCovered: [3] });
  assert.equal(p.reason, 'Missed 1 this week');
});

test('last week’s skips still count, and each week is named', () => {
  // The same week on Thursday, Wednesday's skipped, plus two of last week's never done.
  const p = progress({ planDays: plan(0, 2), done: [at('2026-11-16')], lastDone: '2026-11-16T17:00:00Z', tz: 'UTC', now: THU, setDone: [0], setCovered: [0], carried: 2 });
  assert.equal(p.missed, 3);
  assert.equal(p.status, 'bad');
  assert.equal(p.reason, 'Missed 1 this week, 2 last week');
  assert.equal(p.missedThisWeek, 1);
  assert.equal(p.missedLastWeek, 2);
  assert.equal(p.done, 1); // "1 of 2 this week" is still this week's
});

test('on a Monday, a skipped week is not "On track"', () => {
  const monday = new Date('2026-11-16T08:00:00Z');
  // Nothing due yet this morning but Monday's own; last week's Thu–Sun all skipped.
  const p = progress({ planDays: plan(3, 5), done: [at('2026-11-11')], lastDone: '2026-11-11T17:00:00Z', tz: 'UTC', now: monday, setDone: [], setCovered: [], carried: 2 });
  assert.equal(p.status, 'bad');
  assert.equal(p.reason, 'Missed 2 last week');
});

test('done ahead this week doesn’t cancel what was skipped last week', () => {
  const p = progress({ planDays: plan(0, 4), done: [at('2026-11-16'), at('2026-11-17')], lastDone: '2026-11-17T17:00:00Z', tz: 'UTC', now, setDone: [0, 1], setCovered: [0, 4], carried: 1 });
  assert.equal(p.missed, 1);
  assert.equal(p.status, 'warn');
  assert.equal(p.reason, 'Missed 1 last week');
});

test('the nudge counts the same sessions, without saying "this week"', () => {
  const body = nudgeDraft('Noah', { daysSince: 2, missed: 3 }, { day: 'today' });
  assert.match(body, /3 sessions to catch up on\./);
  assert.doesNotMatch(body, /this week/);
  assert.match(nudgeDraft('Noah', { daysSince: 7, missed: 0 }, null), /been a little while/);
});

test('the headline is last week’s until someone trains', () => {
  const w = (last: number, now: number, minutesThisWeek = 0) => ({ minutesThisWeek, weeks: [0, 0, last, now].map((done) => ({ monday: '', done, planned: null })) });
  assert.deepEqual(trainedCount([w(2, 0), w(0, 0)]), { trained: 1, when: 'last week' });
  assert.deepEqual(trainedCount([w(2, 0), w(3, 1)]), { trained: 1, when: 'this week' });
  assert.deepEqual(trainedCount([w(2, 0, 12)]), { trained: 1, when: 'this week' });
});
