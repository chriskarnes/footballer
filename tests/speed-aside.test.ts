import assert from 'node:assert/strict';
import test from 'node:test';
import { asideDays } from '../src/lib/speed-aside';
import { busyDates, type AcademyFeed } from '../src/lib/calendar-academy';
import { feedEvents } from '../src/lib/calendar-feed';

const item = (weekday: number, o: object = {}) => ({ kind: 'session', weekday, done: false, ...o }) as Parameters<typeof asideDays>[0]['items'][number];

test('Speed steps aside for a game, the trainer, practice and a set session', () => {
  const a = asideDays({ items: [item(1)], groups: [{ day: 2 }, { day: null }], schedule: { trainer: [], practice: [0, 2], games: [5] } }, 'Matt');
  assert.deepEqual(Object.keys(a), ['0', '1', '2', '5']);
  assert.equal(a[0]!.title, 'Practice day');
  assert.equal(a[1]!.title, 'Matt’s session');
  assert.equal(a[2]!.title, 'Training with Matt');
  assert.equal(a[5]!.row, 'Game day, rest up');
});

test('a done session counts on the day it was done; a "Just for you" drill never does', () => {
  const a = asideDays({ items: [item(1, { done: true, doneOn: 3 }), item(4, { kind: 'addon' })], groups: [], schedule: null }, null);
  assert.deepEqual(Object.keys(a), ['3']);
  assert.equal(a[3]!.title, 'Your trainer’s session');
});

test('the calendar leaves Speed off busy days, but keeps one that was done', () => {
  const now = new Date('2026-12-28T12:00:00Z'); // a Monday
  const feed = {
    user_id: 'p', time_zone: 'UTC', groups: [], memberships: [], player_programs: [], programs: [], sessions: [], drills: [], addons: [],
    schedules: [{ user_id: 'p', club_days: [0], game_day: 5 }],
  } as AcademyFeed;
  const busy = busyDates(feed, [], 'UTC', now);
  assert.ok(busy.has('2026-12-28') && busy.has('2027-01-02') && !busy.has('2026-12-29'));

  const data = { include_plan: false, include_speed: true, start_time: null, time_zone: 'UTC',
    speed_year: { monday: '2026-12-28', phase: 'foundation' as const }, plan_days: [], completed: [] };
  const all = feedEvents(data, [], 'https://x.test', now);
  const some = feedEvents(data, [], 'https://x.test', now, busy);
  assert.ok(all.some((e) => busy.has(e.date)), 'the year has a session on a busy day');
  assert.ok(some.length > 0 && !some.some((e) => busy.has(e.date)));

  const first = all.find((e) => e.date === '2026-12-28')!;
  const ref = /session\/([^?]+)/.exec(first.url!)![1];
  const done = feedEvents({ ...data, completed: [{ source: 'speed', source_ref: ref, completed_at: '2026-12-28T10:00:00Z' }] }, [], 'https://x.test', now, busy);
  assert.ok(done.some((e) => e.date === '2026-12-28' && e.summary.startsWith('✓')));
});
