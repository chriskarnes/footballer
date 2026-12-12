import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byPlace, nameList, programPlace } from '../src/lib/program-players';

// Saturday 2026-12-12; this week from Mon Dec 7.
const TODAY = '2026-12-12';

test('a program under way says which week', () => {
  assert.equal(programPlace('2026-12-12', 6, TODAY).line, 'Week 1 of 6', 'given today');
  assert.equal(programPlace('2026-11-30', 6, TODAY).line, 'Week 2 of 6');
  assert.equal(programPlace('2026-11-02', 6, TODAY).line, 'Week 6 of 6', 'its last week');
});

test('one starting later this week is on week 1 already', () => {
  const p = programPlace('2026-12-10', 4, '2026-12-07');
  assert.equal(p.state, 'on');
  assert.equal(p.line, 'Week 1 of 4');
});

test('one starting in a later week says when', () => {
  const p = programPlace('2026-12-21', 6, TODAY);
  assert.equal(p.state, 'starts');
  assert.equal(p.line, 'Starts Dec 21');
});

test('one past its last week is finished', () => {
  const p = programPlace('2026-10-26', 6, TODAY);
  assert.equal(p.state, 'finished');
  assert.equal(p.line, 'Finished');
});

test('on it now first, then starting, then finished, by name within each', () => {
  const row = (name: string, startsOn: string) => ({ name, place: programPlace(startsOn, 6, TODAY) });
  const sorted = [row('Zed', '2026-10-01'), row('Bo', '2026-12-21'), row('Cy', '2026-12-01'), row('Al', '2026-12-08'), row('Ann', '2026-09-01')]
    .sort(byPlace).map((r) => r.name);
  assert.deepEqual(sorted, ['Al', 'Cy', 'Bo', 'Ann', 'Zed']);
});

test('names run as a sentence, and a long list is cut short', () => {
  assert.equal(nameList(['Sam R.']), 'Sam R.');
  assert.equal(nameList(['Sam R.', 'Ana K.']), 'Sam R. and Ana K.');
  assert.equal(nameList(['Sam R.', 'Ana K.', 'Jo P.']), 'Sam R., Ana K. and Jo P.');
  assert.equal(nameList(['Sam R.', 'Ana K.', 'Jo P.', 'Li W.']), 'Sam R., Ana K. and 2 more');
});
