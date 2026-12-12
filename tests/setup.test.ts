import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstSession, setupSteps, STEPS_BEFORE_FINISH, type Setup } from '../src/lib/setup';

const s: Setup = { ready: true, you: true, done: false, timeZone: 'UTC', listed: true };
const drill = (id: string) => ({ id, name: id, amount: null, minutes: 5, focus: null, video_url: null, how: null });
const drills = ['a', 'b', 'c'].map(drill);

test('setup is three steps: you, a first session, invite', () => {
  const none = setupSteps(s, { drills, library: [], sessions: [] });
  assert.deepEqual(none, [true, false, false]);
  const ready = setupSteps(s, { drills, library: [{ id: 'l', name: 'Wall work', drill_ids: ['a', 'b', 'c'] }], sessions: [] });
  assert.deepEqual(ready, [true, true, false]);
  assert.ok(ready.slice(0, STEPS_BEFORE_FINISH).every(Boolean));
});

test('a first session needs three drills that still exist; no program needed', () => {
  assert.equal(firstSession({ drills, library: [{ id: 'l', name: 'Short', drill_ids: ['a', 'b'] }], sessions: [] }), null);
  assert.equal(firstSession({ drills, library: [{ id: 'l', name: 'Gone', drill_ids: ['a', 'b', 'x'] }], sessions: [] }), null);
  assert.deepEqual(firstSession({ drills, library: [], sessions: [{ id: 's', program_id: 'p', week: 1, position: 0, name: 'Old', drill_ids: ['a', 'b', 'c'] }] }),
    { name: 'Old', drills: 3 });
});
