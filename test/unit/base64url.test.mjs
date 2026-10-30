import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeBase64Url, encodeBase64Url } from '../../src/lib/base64url.ts';

test('round trip against Node Buffer base64url for lengths 0..300', () => {
  for (let len = 0; len <= 300; len++) {
    const bytes = new Uint8Array(len);
    globalThis.crypto.getRandomValues(bytes);
    const ours = encodeBase64Url(bytes);
    assert.equal(ours, Buffer.from(bytes).toString('base64url'), `len ${len}`);
    assert.ok(!/[+/=]/.test(ours));
    assert.deepEqual(decodeBase64Url(ours), bytes);
    assert.deepEqual(decodeBase64Url(Buffer.from(bytes).toString('base64url')), bytes);
  }
});

test('large input (over one chunk) round-trips', () => {
  const bytes = new Uint8Array(200_000);
  for (let i = 0; i < bytes.length; i++) bytes[i] = i % 251;
  assert.deepEqual(decodeBase64Url(encodeBase64Url(bytes)), bytes);
});

test('invalid input returns null', () => {
  for (const bad of ['a', 'abcde', 'ab+c', 'ab/c', 'ab=c', 'ab c', '한글', 'abcd=']) {
    assert.equal(decodeBase64Url(bad), null, bad);
  }
  assert.deepEqual(decodeBase64Url(''), new Uint8Array(0));
});
