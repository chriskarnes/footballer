import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayKind, dayTitle, isRecent } from '../src/lib/train-day';
import { pastCount, pastDrills, pastOf } from '../src/lib/past-session';

const week = { trainer: [2], practice: [0, 3], games: [5] };

test('a day with nothing due says what the day is', () => {
  assert.equal(dayKind(0, week, []), 'practice');
  assert.equal(dayKind(2, week, []), 'trainer');
  assert.equal(dayKind(5, week, []), 'game');
  assert.equal(dayKind(6, week, []), 'rest');
  assert.equal(dayKind(1, null, []), 'rest');
});

test('the group’s meeting day counts, over practice but not over a game', () => {
  assert.equal(dayKind(1, null, [{ day: null }, { day: 1 }]), 'trainer');
  assert.equal(dayKind(0, week, [{ day: 0 }]), 'trainer');
  assert.equal(dayKind(5, week, [{ day: 5 }]), 'game');
});

test('the title names the trainer when there’s a name', () => {
  assert.equal(dayTitle('trainer', 'Matt'), 'Training with Matt');
  assert.equal(dayTitle('trainer', null), 'Training with your trainer');
  assert.equal(dayTitle('rest', 'Matt'), 'Rest day');
});

test('a note leads Train for a week', () => {
  const now = Date.parse('2026-12-28T12:00:00Z');
  assert.equal(isRecent('2026-12-22T12:00:00Z', now), true);
  assert.equal(isRecent('2026-12-21T12:00:00Z', now), false);
});

const at = '2026-12-18T20:00:00Z';

test('a session stopped early opens with only what was ticked', () => {
  const p = pastOf({ status: 'completed', completed_at: at, exercise_ids: ['a:0', 'b:1', 'c:2'], done_ids: ['a:0', 'c:2'] })!;
  const d = pastDrills(p, ['a:0', 'b:1', 'c:2']);
  assert.deepEqual([...d.shown], ['a:0', 'b:1', 'c:2']);
  assert.deepEqual([...d.done], ['a:0', 'c:2']);
  assert.equal(pastCount(p), '2 of 3 drills done');
});

test('a session changed since still finds its drills, and shows none it didn’t have', () => {
  const p = pastOf({ status: 'completed', completed_at: at, exercise_ids: ['a:0', 'b:1'], done_ids: ['b:1'] })!;
  const d = pastDrills(p, ['b:0', 'new:1', 'a:2']);
  assert.deepEqual([...d.shown], ['b:0', 'a:2']);
  assert.deepEqual([...d.done], ['b:0']);
});

test('one drill twice is told apart while the session is unchanged', () => {
  const p = pastOf({ status: 'completed', completed_at: at, exercise_ids: ['a:0', 'a:1'], done_ids: ['a:0'] })!;
  assert.deepEqual([...pastDrills(p, ['a:0', 'a:1']).done], ['a:0']);
});

test('no ticks kept means it was done whole; its items count when they’re there', () => {
  const whole = pastOf({ status: 'completed', completed_at: at, exercise_ids: ['a', 'b'], done_ids: null })!;
  assert.equal(pastDrills(whole, ['a', 'b']).done.size, 2);
  assert.equal(pastCount(whole), 'All 2 drills done');
  const items = pastOf({ status: 'completed', completed_at: at, exercise_ids: ['a', 'b'], workout_items: [{ done: true, exercise_id: 'b' }, { done: false, exercise_id: 'a' }] })!;
  assert.deepEqual([...pastDrills(items, ['a', 'b']).done], ['b']);
});

test('a session saved for later isn’t one that was done', () => {
  assert.equal(pastOf({ status: 'planned', completed_at: null, exercise_ids: ['a'] }), null);
  assert.equal(pastOf(null), null);
});
