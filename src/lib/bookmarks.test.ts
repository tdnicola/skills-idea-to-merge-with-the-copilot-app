import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatBookmark,
  generateSlug,
  normalizeUrl,
  parseStoredBookmarks,
} from './bookmarks.ts';

test('URL with and without https:// normalises to the same value', () => {
  const a = normalizeUrl('www.example.com');
  const b = normalizeUrl('https://www.example.com');
  const c = normalizeUrl('  https://www.example.com/ ');
  assert.equal(a, 'https://www.example.com');
  assert.equal(a, b);
  assert.equal(b, c);
});

test('invalid or non-http(s) input is rejected', () => {
  for (const bad of ['', '   ', 'not a url', 'javascript:alert(1)', 'ftp://example.com', null, 42]) {
    assert.equal(normalizeUrl(bad), null, String(bad));
  }
});

test('generateSlug makes mona- base62 slugs and avoids collisions', () => {
  assert.match(generateSlug(), /^mona-[0-9a-zA-Z]{4}$/);
  assert.equal(generateSlug(new Set(), () => 0), 'mona-0000');
  const values = [0, 0, 0, 0, 0.99, 0.99, 0.99, 0.99];
  const next = generateSlug(new Set(['mona-0000']), () => values.shift() ?? 0.5);
  assert.notEqual(next, 'mona-0000');
});

test('loading empty, corrupted, legacy or non-array values recovers', () => {
  for (const raw of [null, undefined, '', '   ', '{oops', 'null', '42', '"str"', '{"url":"a"}', 7]) {
    assert.deepEqual(parseStoredBookmarks(raw), [], String(raw));
  }
  // Legacy bare-URL strings are migrated; malformed entries are dropped.
  const loaded = parseStoredBookmarks(
    JSON.stringify([
      'example.com',
      { url: 'https://ok.dev', slug: 'mona-7fk2' },
      { url: 'https://ok.dev', slug: 'mona-7fk2' },
      { url: 'https://bad.dev', slug: 'nope' },
      { url: 5, slug: 'mona-abcd' },
      null,
      [],
    ]),
  );
  assert.equal(loaded.length, 2);
  assert.equal(loaded[0].url, 'https://example.com');
  assert.match(loaded[0].slug, /^mona-[0-9a-zA-Z]{4}$/);
  assert.deepEqual(loaded[1], { url: 'https://ok.dev', slug: 'mona-7fk2' });
});

test('bookmark formats as "<url> :: <slug>"', () => {
  assert.equal(
    formatBookmark({ url: 'https://www.example.com', slug: 'mona-7fk2' }),
    'https://www.example.com :: mona-7fk2',
  );
});
