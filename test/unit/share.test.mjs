import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { parseItems } from '../../src/lib/items.ts';
import { LONG_LINK, MAX_DECODED_BYTES, MAX_HASH_CHARS, canDeflateRaw, decodeShare, encodeShare, prepareShare, shareUrl } from '../../src/lib/share.ts';

const TRICKY = ['김치찌개', '👍🏽', '👨‍👩‍👧', '"q"', "it's", '#tag', 'a&b=c', '100%', '<b>x</b>', 'x'.repeat(80)];

const b64u = (buf) => Buffer.from(buf).toString('base64url');

test('v1 round trip with tricky text', async () => {
  const hash = await encodeShare(TRICKY);
  assert.ok(hash.startsWith('#v1='));
  const r = await decodeShare(hash);
  assert.equal(r.kind, 'ok');
  assert.deepEqual(r.parsed.items, TRICKY);
});

test('our v1 output inflates with Node zlib, and a Node-built v1 link decodes', async () => {
  const hash = await encodeShare(TRICKY);
  const raw = Buffer.from(hash.slice(4), 'base64url');
  assert.equal(inflateRawSync(raw).toString('utf8'), TRICKY.join('\n'));
  const nodeHash = '#v1=' + b64u(deflateRawSync(Buffer.from('하나\n둘\n셋', 'utf8')));
  const r = await decodeShare(nodeHash);
  assert.deepEqual(r.parsed.items, ['하나', '둘', '셋']);
});

test('v0 (no compression) round trip', async () => {
  const hash = await encodeShare(TRICKY, {});
  assert.ok(hash.startsWith('#v0='));
  const r = await decodeShare(hash);
  assert.equal(r.kind, 'ok');
  assert.deepEqual(r.parsed.items, TRICKY);
  const nodeHash = '#v0=' + b64u(Buffer.from('A\nB', 'utf8'));
  assert.deepEqual((await decodeShare(nodeHash)).parsed.items, ['A', 'B']);
});

test('200 items round trip and more than 200 are capped', async () => {
  const items = Array.from({ length: 200 }, (_, i) => `항목 ${i + 1}`);
  const r = await decodeShare(await encodeShare(items));
  assert.deepEqual(r.parsed.items, items);
  const many = Array.from({ length: 230 }, (_, i) => `n${i}`);
  const r2 = await decodeShare(await encodeShare(many));
  assert.equal(r2.kind, 'ok');
  assert.equal(r2.parsed.items.length, 200);
  assert.equal(r2.parsed.overflow, 30);
});

test('hashes that are not ours are ignored', async () => {
  for (const h of ['', '#', '#foo', '#v1', '#version=1', '#x=v1=abc', '#main']) {
    assert.deepEqual(await decodeShare(h), { kind: 'none' }, h);
  }
});

test('broken links give an error, never throw', async () => {
  const cases = [
    ['#v9=AAAA', 'version'],
    ['#v1=@@', 'encoding'],
    ['#v1=a', 'encoding'],
    ['#v1=' + b64u(Buffer.from([0xff, 0xff, 0xff, 0xff, 0x00, 0x13])), 'corrupt'],
    ['#v0=' + b64u(Buffer.from([0xc3, 0x28])), 'corrupt'],
    ['#v0=' + b64u(Buffer.from('\n \n', 'utf8')), 'empty'],
    ['#v1=' + 'A'.repeat(MAX_HASH_CHARS + 10), 'too-large'],
    ['#v0=' + b64u(Buffer.alloc(MAX_DECODED_BYTES + 1, 0x41)), 'too-large'],
  ];
  for (const [h, reason] of cases) {
    const r = await decodeShare(h);
    assert.deepEqual(r, { kind: 'error', reason }, h.slice(0, 30));
  }
  assert.deepEqual(await decodeShare('#v1=%E0%A4%A'), { kind: 'error', reason: 'encoding' });
});

test('a 10 MB compression bomb is rejected quickly', async () => {
  const bomb = '#v1=' + b64u(deflateRawSync(Buffer.alloc(10 * 1024 * 1024, 0x41)));
  assert.ok(bomb.length < MAX_HASH_CHARS, `bomb link is ${bomb.length} chars`);
  const t0 = performance.now();
  const r = await decodeShare(bomb);
  const ms = performance.now() - t0;
  assert.deepEqual(r, { kind: 'error', reason: 'too-large' });
  assert.ok(ms < 1000, `took ${ms.toFixed(0)} ms`);
});

test('a 50 MB compression bomb (the largest size that fits the link cap) is also rejected quickly', async () => {
  const bomb = '#v1=' + b64u(deflateRawSync(Buffer.alloc(50 * 1024 * 1024, 0)));
  assert.ok(bomb.length < MAX_HASH_CHARS, `bomb link is ${bomb.length} chars`);
  const t0 = performance.now();
  const r = await decodeShare(bomb);
  const ms = performance.now() - t0;
  assert.deepEqual(r, { kind: 'error', reason: 'too-large' });
  assert.ok(ms < 1000, `took ${ms.toFixed(0)} ms`);
});

test('prepareShare checks that the receiver can open the link', async () => {
  const ok = await prepareShare(['A', 'B', '김치찌개']);
  assert.equal(ok.ok, true);
  assert.ok(ok.hash.startsWith('#v1='));
  // 받는 쪽이 못 여는 경우: 압축은 되지만 압축 풀기가 없는 환경을 흉내 내면 ok가 false다.
  const noInflate = { CompressionStream: globalThis.CompressionStream };
  const r = await prepareShare(['A', 'B'], noInflate);
  assert.ok(r.hash.startsWith('#v1='));
  assert.equal(r.ok, false);
  // 받는 쪽에서 다르게 읽히는 목록(정리 규칙에 맞지 않는 항목)도 ok가 false다.
  assert.equal((await prepareShare(['x'.repeat(100)])).ok, false);
  // 항목 규칙 안의 가장 긴 목록(200개 × 400 코드 단위)도 받는 쪽 풀기 상한(256KB) 안에 든다.
  const longest = parseItems(Array.from({ length: 200 }, (_, i) => `${i}`.padEnd(400, 'z')).join('\n')).items;
  assert.equal((await prepareShare(longest)).ok, true);
});

test('percent-encoded "=" (%3D) is accepted', async () => {
  const hash = await encodeShare(['A', 'B']);
  const encoded = '#v1%3D' + hash.slice(4);
  assert.deepEqual((await decodeShare(encoded)).parsed.items, ['A', 'B']);
});

test('without CompressionStream (or when it rejects deflate-raw) encoding falls back to v0', async () => {
  assert.equal(canDeflateRaw({}), false);
  class Throwing {
    constructor() {
      throw new TypeError('unsupported format');
    }
  }
  assert.equal(canDeflateRaw({ CompressionStream: Throwing }), false);
  assert.ok((await encodeShare(['A'], { CompressionStream: Throwing })).startsWith('#v0='));
  assert.equal(canDeflateRaw(), true);
});

test('a v1 link without DecompressionStream is reported as unsupported', async () => {
  const hash = await encodeShare(['A']);
  assert.deepEqual(await decodeShare(hash, {}), { kind: 'error', reason: 'unsupported' });
});

test('shareUrl joins origin, path and hash; LONG_LINK is 2000', () => {
  assert.equal(shareUrl({ origin: 'https://spinthename.net', pathname: '/ko/' }, '#v1=abc'), 'https://spinthename.net/ko/#v1=abc');
  assert.equal(LONG_LINK, 2000);
});
