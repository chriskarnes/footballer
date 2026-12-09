import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detailOf, progress, type PlanDay } from '../src/lib/progress';
import { nudgeDraft } from '../src/lib/nudge';

const now = new Date('2026-11-18T18:00:00Z'); // a Wednesday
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

test('this week alone counts as before', () => {
  // Mon and Wed set, Mon done: Wednesday's is due today.
  const p = progress({ planDays: plan(0, 2), done: [at('2026-11-16')], lastDone: '2026-11-16T17:00:00Z', tz: 'UTC', now, setDone: [0], setCovered: [0] });
  assert.equal(p.missed, 1);
  assert.equal(p.status, 'warn');
  assert.equal(p.reason, 'Missed 1 session');
});

test('last week’s skips inside the last seven days still count', () => {
  // The same week, plus Friday and Saturday of last week never done.
  const p = progress({ planDays: plan(0, 2), done: [at('2026-11-16')], lastDone: '2026-11-16T17:00:00Z', tz: 'UTC', now, setDone: [0], setCovered: [0], carried: 2 });
  assert.equal(p.missed, 3);
  assert.equal(p.status, 'bad');
  assert.equal(p.reason, 'Missed 3 sessions');
  assert.equal(p.done, 1); // "1 of 2 this week" is still this week's
});

test('on a Monday, a skipped week is not "On track"', () => {
  const monday = new Date('2026-11-16T08:00:00Z');
  // Nothing due yet this morning but Monday's own; last week's Thu–Sun all skipped.
  const p = progress({ planDays: plan(3, 5), done: [at('2026-11-11')], lastDone: '2026-11-11T17:00:00Z', tz: 'UTC', now: monday, setDone: [], setCovered: [], carried: 2 });
  assert.equal(p.status, 'bad');
  assert.equal(p.reason, 'Missed 2 sessions');
});

test('done ahead this week doesn’t cancel what was skipped last week', () => {
  const p = progress({ planDays: plan(0, 4), done: [at('2026-11-16'), at('2026-11-17')], lastDone: '2026-11-17T17:00:00Z', tz: 'UTC', now, setDone: [0, 1], setCovered: [0, 4], carried: 1 });
  assert.equal(p.missed, 1);
  assert.equal(p.status, 'warn');
});

test('the nudge counts the same sessions, without saying "this week"', () => {
  const body = nudgeDraft('Noah', { daysSince: 2, missed: 3 });
  assert.match(body, /3 sessions to catch up on\./);
  assert.doesNotMatch(body, /this week/);
  assert.match(nudgeDraft('Noah', { daysSince: 7, missed: 0 }), /haven’t seen you train in 7 days/);
});
