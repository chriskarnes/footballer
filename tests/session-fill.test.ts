import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fillSession, joinTags } from '../src/lib/session-fill';
import type { DrillRow } from '../src/lib/academy-week';

const drill = (id: string, minutes: number, tags: string[]): DrillRow =>
  ({ id, name: id, amount: null, minutes, focus: tags[0] ?? null, focus_areas: tags, video_url: null, how: null });
const minsOf = (ids: string[], all: DrillRow[]) => ids.reduce((a, id) => a + (all.find((d) => d.id === id)?.minutes ?? 0), 0);

const drills = [
  drill('pass1', 10, ['passing']), drill('pass2', 10, ['passing', 'first_touch']), drill('pass3', 5, ['passing']),
  drill('touch1', 10, ['first_touch']), drill('touch2', 5, ['first_touch']),
  drill('speed1', 10, ['speed']), drill('speed2', 5, ['speed', 'agility']),
  drill('core1', 5, ['core']), drill('mob1', 5, ['mobility']),
  drill('untagged', 10, []),
];

test('fills toward the length, within a few minutes over', () => {
  const r = fillSession({ drills, minutes: 30, focus: [] });
  assert.ok(r.minutes >= 28 && r.minutes <= 33, `came to ${r.minutes}`);
  assert.equal(minsOf(r.drill_ids, drills), r.minutes);
  assert.equal(new Set(r.drill_ids).size, r.drill_ids.length, 'no drill twice');
});

test('with tags picked, only drills tagged with one of them go in', () => {
  const r = fillSession({ drills, minutes: 30, focus: ['passing', 'speed'] });
  for (const id of r.drill_ids) assert.match(id, /^(pass|speed)/, `${id} isn't tagged passing or speed`);
  assert.ok(r.drill_ids.some((id) => id.startsWith('pass')), 'has passing');
  assert.ok(r.drill_ids.some((id) => id.startsWith('speed')), 'has speed');
  assert.equal(r.name, 'Passing & Speed');
});

test('short of drills for the tags, it stops short instead of padding', () => {
  const r = fillSession({ drills, minutes: 45, focus: ['speed'] });
  assert.deepEqual([...r.drill_ids].sort(), ['speed1', 'speed2']);
  assert.equal(r.minutes, 15);
});

test('a tag no drill has is said, and nothing is made up for it', () => {
  const r = fillSession({ drills, minutes: 30, focus: ['crossing'] });
  assert.deepEqual(r.missing, ['crossing']);
  assert.deepEqual(r.drill_ids, []);
  const both = fillSession({ drills, minutes: 30, focus: ['crossing', 'core'] });
  assert.deepEqual(both.missing, ['crossing']);
  assert.deepEqual(both.drill_ids, ['core1']);
  assert.equal(both.name, 'Core');
});

test('drills already in stay, in their order; it only adds what fits the time left', () => {
  const have = ['core1', 'pass1'];
  const r = fillSession({ drills, minutes: 30, focus: ['passing'], have });
  assert.deepEqual(r.drill_ids.filter((id) => have.includes(id)), have, 'kept, same order');
  assert.ok(!r.added.includes('pass1'), 'not picked again');
  assert.ok(r.minutes <= 33);
  assert.deepEqual(fillSession({ drills, minutes: 30, focus: [], have: ['pass1', 'pass2', 'touch1'] }).added, [], 'already full');
});

test('runs in a sensible order: loosen up, ball work, speed, strength last', () => {
  const r = fillSession({ drills, minutes: 60, focus: ['core', 'speed', 'passing', 'mobility'] });
  const kind = (id: string) => ['mob', 'pass', 'speed', 'core'].findIndex((p) => id.startsWith(p));
  const kinds = r.drill_ids.map(kind);
  assert.deepEqual(kinds, [...kinds].sort((a, b) => a - b), `order was ${r.drill_ids.join(', ')}`);
});

test('another mix tries different drills when there are some', () => {
  const many = Array.from({ length: 12 }, (_, i) => drill(`p${i}`, 10, ['passing']));
  const first = fillSession({ drills: many, minutes: 30, focus: ['passing'], seed: 'mix:0' });
  const next = fillSession({ drills: many, minutes: 30, focus: ['passing'], avoid: first.added, seed: 'mix:1' });
  assert.equal(next.added.filter((id) => first.added.includes(id)).length, 0);
});

test('the same inputs fill the same way', () => {
  const a = fillSession({ drills, minutes: 45, focus: ['first_touch'], seed: 's' });
  const b = fillSession({ drills, minutes: 45, focus: ['first_touch'], seed: 's' });
  assert.deepEqual(a, b);
});

test('tag names read as a list', () => {
  assert.equal(joinTags([]), '');
  assert.equal(joinTags(['passing']), 'Passing');
  assert.equal(joinTags(['passing', 'first_touch', 'core']), 'Passing, First Touch & Core');
});
