import { test } from 'node:test';
import assert from 'node:assert/strict';
import { claimEmail, joinAskEmail, letInEmail, newRequestEmail, noteEmail } from '../src/lib/app-emails';
import { offToken, readOffToken } from '../src/lib/email-off';
import { canEmail, canEmailNote, dayStart, notesPerDay, withinLimits, type Reader } from '../src/lib/email-rules';

const teen: Reader = { email: 'sam@example.com', ageBand: '13_15', signedUpBy: 'player', agreedAt: null, parentEmail: null, off: false };
const child: Reader = { ...teen, ageBand: '10_12' };
const look = { name: 'Kestrel', primary: '#6E1A37', accent: '#8EC5EC' };
const off = 'https://kestrel.train.futbol/emails/x';

test('a player 13 or over is emailed their notes, unless they turned them off', () => {
  assert.equal(canEmailNote(teen), true);
  assert.equal(canEmailNote({ ...teen, off: true }), false);
});

test('a player under 13 is never emailed in their own inbox', () => {
  assert.equal(canEmail(child), false);
  // Agreed by a link sent to a parent: that address is for asking and confirming only.
  assert.equal(canEmailNote({ ...child, agreedAt: '2026-12-01', parentEmail: 'mum@example.com' }), false);
});

test('a parent’s own account gets the notes once they’ve agreed', () => {
  assert.equal(canEmailNote({ ...child, signedUpBy: 'parent' }), false);
  assert.equal(canEmailNote({ ...child, signedUpBy: 'parent', agreedAt: '2026-12-01' }), true);
  assert.equal(canEmailNote({ ...child, agreedAt: '2026-12-01', parentEmail: 'SAM@example.com' }), true);
});

test('no age yet, a sample account or no address: no note', () => {
  assert.equal(canEmailNote({ ...teen, ageBand: null }), false);
  assert.equal(canEmailNote({ ...teen, email: 'kestrel-mia@train.futbol' }), false);
  assert.equal(canEmailNote({ ...teen, email: null }), false);
});

test('daily limits leave room for sign-in codes', () => {
  assert.equal(notesPerDay(undefined), 50);
  assert.equal(notesPerDay(''), 50);
  assert.equal(notesPerDay('lots'), 50);
  assert.equal(notesPerDay('0'), 0);
  assert.equal(notesPerDay('2000'), 2000);
  const list = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  assert.deepEqual(withinLimits(list, new Map([['b', 3], ['c', 2]]), 2).map((r) => r.id), ['a', 'c']);
  assert.deepEqual(withinLimits(list, new Map(), -4), []);
  assert.equal(dayStart(new Date('2026-12-27T23:30:00-05:00')), '2026-12-28T00:00:00.000Z');
});

test('the off link works only for the account it was signed for', () => {
  const id = '11111111-2222-3333-4444-555555555555', other = id.replace('1', '9');
  const t = offToken(id, 'secret');
  assert.equal(readOffToken(t, 'secret'), id);
  assert.equal(readOffToken(t.replace(id, other), 'secret'), null);
  assert.equal(readOffToken(t, 'another'), null);
  assert.equal(readOffToken(t, undefined), null);
  assert.equal(readOffToken('nonsense', 'secret'), null);
});

test('a note says who it’s from, keeps its lines and can be turned off', () => {
  const m = noteEmail({ to: 'a@example.com', look, off, from: 'Matt', body: 'Weak foot <b>today</b>\nTen minutes', player: null, link: 'https://kestrel.train.futbol' });
  assert.equal(m.subject, 'A note from Matt');
  assert.ok(m.html.includes('Weak foot &lt;b&gt;today&lt;/b&gt;<br>Ten minutes'));
  assert.ok(m.html.includes('#6E1A37'));
  assert.ok(m.text.includes(off) && m.html.includes(off));
  assert.equal(noteEmail({ to: 'a@example.com', look, off, from: 'Matt', body: 'x', player: 'Leo', link: 'y' }).subject, 'A note for Leo from Matt');
});

test('what people type can’t break an email', () => {
  const ask = joinAskEmail({ to: 'a@example.com', look: { ...look, name: 'A & B' }, off, who: '<i>Sam</i>', role: 'player', message: '<script>', link: 'x' });
  assert.ok(!ask.html.includes('<script>') && !ask.html.includes('<i>Sam'));
  const r = newRequestEmail({ to: 'a@example.com', name: 'Mike', email: 'm@example.com', academy: 'One\nBcc: x', details: [], message: '', link: 'x' });
  assert.ok(!r.subject.includes('\n'));
});

test('emails never say coach, and claim and let-in ones carry their link', () => {
  const all = [
    claimEmail({ to: 'a@example.com', first: 'Mike', academy: 'Mike’s', address: 'mike.train.futbol', link: 'https://mike.train.futbol/claim/abc' }),
    letInEmail({ to: 'a@example.com', look, off, role: 'player', link: 'https://kestrel.train.futbol' }),
    letInEmail({ to: 'a@example.com', look: { name: 'Plain', primary: null, accent: null }, off, role: 'trainer', link: 'https://kestrel.train.futbol/coach' }),
  ];
  assert.ok(all[0].text.includes('/claim/abc'));
  for (const m of all) assert.ok(!/undefined|\bcoach\b(?!["?])/i.test(m.html.replace(/href="[^"]*"/g, '')));
});
