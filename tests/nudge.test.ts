import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nudgeDraft, upNext } from '../src/lib/nudge';
import type { WeekItem } from '../src/lib/academy-week';

const item = (weekday: number, title = 'Wall work', more: Partial<WeekItem> = {}): WeekItem =>
  ({ key: `s:${weekday}${title}`, kind: 'session', ref: 'x', title, from: '', groups: [], weekday, minutes: 30, drills: 4, done: false, ...more });
const free = { trainer: [], practice: [], games: [] };
const TUE = 1;

test('today only with a session today and nothing else on', () => {
  assert.deepEqual(upNext([item(TUE), item(3)], TUE, free), { day: 'today' });
  for (const kind of ['trainer', 'practice', 'games'] as const) {
    assert.deepEqual(upNext([item(TUE), item(3, 'Finishing')], TUE, { ...free, [kind]: [TUE] }), { day: 'Thursday', title: 'Finishing' }, kind);
  }
  assert.deepEqual(upNext([item(TUE), item(3, 'Finishing')], TUE, free, [TUE]), { day: 'Thursday', title: 'Finishing' }, 'their group meets');
});

test('otherwise the next one still to do, by its day', () => {
  assert.deepEqual(upNext([item(5, 'Later'), item(3, 'Next'), item(0, 'Missed')], TUE, free), { day: 'Thursday', title: 'Next' });
  assert.deepEqual(upNext([item(TUE, 'Done', { done: true }), item(3, 'Next')], TUE, free), { day: 'Thursday', title: 'Next' });
});

test('nothing left that was set: no day', () => {
  assert.equal(upNext([], TUE, free), null);
  assert.equal(upNext([item(0)], TUE, free), null);
  assert.equal(upNext([item(TUE)], TUE, { ...free, practice: [TUE] }), null);
  assert.equal(upNext([item(3, 'Own', { extra: true }), item(4, 'Drill', { kind: 'addon' })], TUE, free), null);
});

test('the words follow the day', () => {
  const next = { day: 'Thursday', title: 'Finishing' };
  const cases: [number | null, RegExp][] = [[null, /first session is ready/], [9, /been a little while/], [2, /2 sessions to catch up on/]];
  for (const [daysSince, about] of cases) {
    const say = (n: Parameters<typeof nudgeDraft>[2]) => nudgeDraft('Ruby', { daysSince, missed: 2 }, n);
    for (const n of [{ day: 'today' } as const, next, null]) assert.match(say(n), about);
    assert.match(say({ day: 'today' }), /today\?$/);
    assert.match(say(next), /Finishing, on Thursday\.$|for Thursday\. It’s Finishing\.$/);
    assert.doesNotMatch(say(next), /today/);
    assert.match(say(null), /next free day\?$/);
  }
});
