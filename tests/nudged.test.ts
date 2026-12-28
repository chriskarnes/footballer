import { test } from 'node:test';
import assert from 'node:assert/strict';
import { justNudged, nudgedLines } from '../src/lib/nudged';

// Thursday 2026-11-19; this week from Mon 16, last week from Mon 9.
const TODAY = '2026-11-19';
const row = (user_id: string, created_at: string, seen_at: string | null = null, kind = 'nudge') => ({ user_id, seen_at, notes: { kind, created_at } });

test('the latest nudge, this week or last, with whether it was seen', () => {
  const lines = nudgedLines([
    row('a', '2026-11-17T15:00:00Z', '2026-11-17T18:00:00Z'),
    row('a', '2026-11-10T15:00:00Z'),
    row('b', '2026-11-12T15:00:00Z'),
    row('c', '2026-11-19T15:00:00Z'),
    row('d', '2026-11-05T15:00:00Z'),
    row('e', '2026-11-18T15:00:00Z', null, 'note'),
  ], TODAY, 'UTC');
  assert.equal(lines.get('a'), 'Nudged Tue · seen');
  assert.equal(lines.get('b'), 'Nudged last Thu');
  assert.equal(lines.get('c'), 'Nudged today');
  assert.equal(lines.has('d'), false, 'older than last week: nothing');
  assert.equal(lines.has('e'), false, 'a note isn’t a nudge');
});

test('the day is the academy’s, not UTC’s', () => {
  // 02:00 UTC Wednesday is Tuesday evening in New York.
  assert.equal(nudgedLines([row('a', '2026-11-18T02:00:00Z')], TODAY, 'America/New_York').get('a'), 'Nudged Tue');
});

test('nudged today or yesterday is too fresh to nudge again', () => {
  const rows = [
    row('today', '2026-11-19T15:00:00Z'), row('yesterday', '2026-11-18T15:00:00Z'),
    row('before', '2026-11-17T15:00:00Z'), row('note', '2026-11-19T15:00:00Z', null, 'note'),
    // The latest one counts, not the first.
    row('twice', '2026-11-10T15:00:00Z'), row('twice', '2026-11-19T09:00:00Z'),
  ];
  assert.deepEqual([...justNudged(rows, TODAY, 'UTC')].sort(), ['today', 'twice', 'yesterday']);
});
