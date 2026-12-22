import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foldQuiet, pastWeekLine, pastWeeks, progress, summaryOf, weekRange, type PlanDay } from '../src/lib/progress';

const now = new Date('2026-12-09T18:00:00Z'); // a Wednesday; this week starts Mon Dec 7
const plan = (...days: number[]): PlanDay[] => days.map((weekday) => ({ weekday, slot: 0, kind: 'technical' }));
const at = (d: string, title = 'Ball Mastery', minutes = 20) => ({ at: `${d}T17:00:00Z`, title, minutes });

test('the header line: count, when they last trained, streak', () => {
  const p = progress({ planDays: plan(0, 2, 4, 6), done: [at('2026-12-07'), at('2026-12-01')], lastDone: '2026-12-07T17:00:00Z', tz: 'UTC', now, setDone: [0, 2], setCovered: [0, 2] });
  assert.equal(summaryOf(p, { tagged: true }), '2 of 4 done this week · trained 2 days ago · 2 weeks in a row');
});

test('the header line leaves out what doesn’t apply', () => {
  // No plan: no count. Trained only this week: one week.
  const solo = progress({ planDays: [], done: [at('2026-12-09')], lastDone: '2026-12-09T17:00:00Z', tz: 'UTC', now });
  assert.equal(summaryOf(solo, { tagged: true }), 'Trained today · 1 week in a row');
  // Nothing set: whatever they did isn't a plan they're on.
  const none = progress({ planDays: plan(2), done: [at('2026-12-08')], lastDone: '2026-12-08T17:00:00Z', tz: 'UTC', now, nothingSet: true });
  assert.equal(summaryOf(none, { tagged: true }), 'Trained yesterday · 1 week in a row');
});

test('the header line doesn’t repeat what the tag says', () => {
  const quiet = progress({ planDays: plan(0), done: [at('2026-11-25')], lastDone: '2026-11-25T17:00:00Z', tz: 'UTC', now });
  assert.equal(quiet.reason, 'No training in 14 days');
  assert.equal(summaryOf(quiet, { tagged: true }), '0 of 1 done this week');
  // No tag beside it (they can't train): the line says it.
  assert.equal(summaryOf(quiet), '0 of 1 done this week · trained 14 days ago');
  const never = progress({ planDays: [], done: [], lastDone: null, tz: 'UTC', now });
  assert.equal(summaryOf(never, { tagged: true }), '');
  assert.equal(summaryOf(never), 'Hasn’t started');
});

test('a streak that reaches the start of what was read is "at least"', () => {
  const p = progress({ planDays: [], done: [at('2026-12-08'), at('2026-12-02')], lastDone: '2026-12-08T17:00:00Z', tz: 'UTC', now, since: '2026-11-30' });
  assert.match(summaryOf(p), /2\+ weeks in a row$/);
});

test('week ranges say the month once, unless it changes', () => {
  assert.equal(weekRange('2026-12-07'), 'Dec 7 – 13');
  assert.equal(weekRange('2026-11-30'), 'Nov 30 – Dec 6');
});

test('history: past weeks newest first, never this week', () => {
  const done = [at('2026-12-08'), at('2026-12-03', 'Speed', 15), at('2026-12-01', 'Dribbling', 25), at('2026-11-18')];
  const weeks = pastWeeks({ done, tz: 'UTC', now, count: 4 });
  assert.deepEqual(weeks.map((w) => w.monday), ['2026-11-30', '2026-11-23', '2026-11-16', '2026-11-09']);
  // In the order they did them.
  assert.deepEqual(weeks[0].sessions.map((s) => s.title), ['Dribbling', 'Speed']);
  assert.deepEqual(weeks.map(pastWeekLine), ['2 done', 'No training', '1 done', 'No training']);
});

test('history: what was set shows for last week only', () => {
  const weeks = pastWeeks({ done: [at('2026-12-01'), at('2026-11-24')], tz: 'UTC', now, count: 2, lastWeek: { planned: 3, done: 0 } });
  assert.deepEqual(weeks.map(pastWeekLine), ['0 of 3', '1 done']);
  // Nothing was set last week: what they did.
  assert.equal(pastWeekLine(pastWeeks({ done: [at('2026-12-01')], tz: 'UTC', now, count: 1, lastWeek: { planned: 0, done: 0 } })[0]), '1 done');
});

test('history: no week from before they joined, or before what was read', () => {
  // Joined on the Thursday two weeks back: that week shows, the one before doesn't.
  const joined = pastWeeks({ done: [], tz: 'UTC', now, joined: '2026-11-26T10:00:00Z' });
  assert.deepEqual(joined.map((w) => w.monday), ['2026-11-30', '2026-11-23']);
  // Read from a Wednesday: that week is part-read, so it stops before it.
  const read = pastWeeks({ done: [], tz: 'UTC', now, since: '2026-11-18' });
  assert.deepEqual(read.map((w) => w.monday), ['2026-11-30', '2026-11-23']);
  // Joined this week: nothing to show.
  assert.deepEqual(pastWeeks({ done: [], tz: 'UTC', now, joined: '2026-12-08T10:00:00Z' }), []);
});

test('quiet weeks in a row are one row; one alone, and one where something was set, stay', () => {
  const week = (monday: string, n = 0, set: { planned: number; done: number } | null = null) =>
    ({ monday, sessions: Array.from({ length: n }, () => at(monday)), set });
  const say = (r: ReturnType<typeof foldQuiet>) => r.map((x) => ('week' in x ? x.week.monday : `${x.from}..${x.to} ${x.weeks}`));
  assert.deepEqual(say(foldQuiet([week('2026-12-07'), week('2026-11-30', 1)])), ['2026-12-07', '2026-11-30']);
  assert.deepEqual(say(foldQuiet([week('2026-12-14', 0, { planned: 3, done: 0 }), week('2026-12-07'), week('2026-11-30'), week('2026-11-23', 2)])),
    ['2026-12-14', '2026-11-30..2026-12-07 2', '2026-11-23']);
  assert.deepEqual(say(foldQuiet([week('2026-12-07'), week('2026-11-30'), week('2026-11-23')])), ['2026-11-23..2026-12-07 3']);
  assert.equal(weekRange('2026-11-30', '2026-12-07'), 'Nov 30 – Dec 13');
});
