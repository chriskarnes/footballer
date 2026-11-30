import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isYoutubeShort, youtubeId, youtubeStart } from '../src/lib/video';

const ID = 'quDH7EgDWRI';

test('the id comes out of every shape of YouTube link', () => {
  assert.equal(youtubeId(`https://youtu.be/${ID}`), ID);
  assert.equal(youtubeId(`https://youtu.be/${ID}?si=abc&t=95`), ID);
  assert.equal(youtubeId(`https://www.youtube.com/watch?v=${ID}&t=95s`), ID);
  assert.equal(youtubeId(`https://m.youtube.com/watch?v=${ID}`), ID);
  assert.equal(youtubeId(`https://www.youtube.com/shorts/${ID}`), ID);
  assert.equal(youtubeId(`https://www.youtube-nocookie.com/embed/${ID}?start=95`), ID);
  assert.equal(youtubeId(`youtube.com/live/${ID}`), ID);
  assert.equal(youtubeId('https://vimeo.com/123456'), null);
  assert.equal(youtubeId('https://youtu.be/short'), null);
  assert.equal(youtubeId(null), null);
});

test('a start time in the link is read in seconds', () => {
  // What YouTube's Share → Start at gives.
  assert.equal(youtubeStart(`https://youtu.be/${ID}?si=AbC123&t=95`), 95);
  assert.equal(youtubeStart(`https://www.youtube.com/watch?v=${ID}&t=95s`), 95);
  assert.equal(youtubeStart(`https://www.youtube.com/watch?v=${ID}&t=1m35s`), 95);
  assert.equal(youtubeStart(`https://www.youtube.com/watch?v=${ID}&t=2m`), 120);
  assert.equal(youtubeStart(`https://www.youtube.com/watch?v=${ID}&t=1h2m5s`), 3725);
  assert.equal(youtubeStart(`https://www.youtube-nocookie.com/embed/${ID}?start=95`), 95);
  assert.equal(youtubeStart(`https://www.youtube.com/watch?v=${ID}#t=1m35s`), 95);
});

test('no start time, or not a time, plays from the beginning', () => {
  assert.equal(youtubeStart(`https://youtu.be/${ID}`), null);
  assert.equal(youtubeStart(`https://youtu.be/${ID}?t=0`), null);
  assert.equal(youtubeStart(`https://youtu.be/${ID}?t=`), null);
  assert.equal(youtubeStart(`https://youtu.be/${ID}?t=soon`), null);
  assert.equal(youtubeStart(`https://youtu.be/${ID}?t=1:35`), null);
  // Not a YouTube video, so nothing to start.
  assert.equal(youtubeStart('https://vimeo.com/123456#t=95'), null);
  assert.equal(youtubeStart(null), null);
});

test('only Shorts links are upright', () => {
  assert.equal(isYoutubeShort(`https://www.youtube.com/shorts/${ID}`), true);
  assert.equal(isYoutubeShort(`https://youtu.be/${ID}`), false);
});
