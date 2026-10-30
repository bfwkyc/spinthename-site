import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cryptoU32, randomFraction, uniformIndex } from '../../src/lib/random.ts';

const TWO_32 = 2 ** 32;

/** 정해 둔 값을 차례로 주는 난수 원천. 몇 번 불렸는지도 센다. */
function scripted(values) {
  let i = 0;
  const next = () => {
    if (i >= values.length) throw new Error('scripted source ran out');
    return values[i++];
  };
  next.calls = () => i;
  return next;
}

/** 카이제곱 값: 칸마다 기대 횟수 N/n과 실제 횟수의 차이. */
function chiSquare(counts, total) {
  const expected = total / counts.length;
  let sum = 0;
  for (const c of counts) sum += (c - expected) ** 2 / expected;
  return sum;
}

function tally(n, draws, draw) {
  const counts = new Array(n).fill(0);
  for (let i = 0; i < draws; i++) counts[draw()]++;
  return counts;
}

test('exhaustive: every remainder accepted equally often (range 256, n = 1..256)', () => {
  for (let n = 1; n <= 256; n++) {
    const counts = new Array(n).fill(0);
    let accepted = 0;
    for (let x = 0; x < 256; x++) {
      const next = scripted([x, 0]);
      const r = uniformIndex(n, next, 256);
      if (next.calls() === 1) {
        counts[r]++;
        accepted++;
      }
    }
    const per = Math.floor(256 / n);
    assert.equal(accepted, per * n, `n=${n}: accepted values`);
    for (const c of counts) assert.equal(c, per, `n=${n}: each remainder ${per} times`);
  }
});

test('exhaustive: range 65536 for n in {3, 7, 200, 1000, 65535}', () => {
  for (const n of [3, 7, 200, 1000, 65535]) {
    const counts = new Array(n).fill(0);
    for (let x = 0; x < 65536; x++) {
      const next = scripted([x, 0]);
      const r = uniformIndex(n, next, 65536);
      if (next.calls() === 1) counts[r]++;
    }
    const per = Math.floor(65536 / n);
    assert.ok(counts.every((c) => c === per), `n=${n}: each remainder ${per} times`);
  }
});

test('scripted boundaries on the real 2^32 range', () => {
  // n=200: limit = 4294967200. 4294967200과 4294967295는 버리고 세 번째 값을 쓴다.
  const a = scripted([4294967200, 4294967295, 4294967199]);
  assert.equal(uniformIndex(200, a), 4294967199 % 200);
  assert.equal(a.calls(), 3);
  // n=3: limit = 4294967295. 4294967295는 버린다.
  const b = scripted([4294967295, 4294967294]);
  assert.equal(uniformIndex(3, b), 4294967294 % 3);
  assert.equal(b.calls(), 2);
  assert.equal(uniformIndex(TWO_32, scripted([123456789])), 123456789);
  assert.equal(uniformIndex(1, scripted([4294967295])), 0);
  // 정수가 아니거나 범위 밖인 값도 버린다.
  const c = scripted([1.5, -1, TWO_32, 7]);
  assert.equal(uniformIndex(5, c), 2);
  assert.equal(c.calls(), 4);
});

test('invalid n or range throws RangeError', () => {
  for (const bad of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, TWO_32 + 1]) {
    assert.throws(() => uniformIndex(bad, scripted([0])), RangeError, String(bad));
  }
  assert.throws(() => uniformIndex(3, scripted([0]), 0), RangeError);
  assert.throws(() => uniformIndex(3, scripted([0]), TWO_32 + 1), RangeError);
  assert.throws(() => uniformIndex(10, scripted([0]), 5), RangeError);
});

test('a broken source does not hang', () => {
  assert.throws(() => uniformIndex(3, () => -1), /unusable/);
});

test('cryptoU32 gives 32-bit unsigned integers; randomFraction is in [0, 1)', () => {
  for (let i = 0; i < 10_000; i++) {
    const x = cryptoU32();
    assert.ok(Number.isInteger(x) && x >= 0 && x < TWO_32);
    const f = randomFraction();
    assert.ok(f >= 0 && f < 1);
  }
  assert.equal(randomFraction(() => 0), 0);
  assert.ok(randomFraction(() => TWO_32 - 1) < 1);
});

// 유의수준 1e-6 기준값. df=199는 Wilson–Hilferty 근사, df=2는 정확값(-2 ln 1e-6).
const CHI_200 = 308.8;
const CHI_3 = 27.63;

test('chi-square: real crypto sampler shows no bias (n=200, N=2,000,000)', () => {
  const N = 2_000_000;
  const chi = chiSquare(tally(200, N, () => uniformIndex(200)), N);
  assert.ok(chi < CHI_200, `chi-square ${chi.toFixed(1)} should be below ${CHI_200}`);
});

test('chi-square: real crypto sampler shows no bias (n=3, N=4,000,000)', () => {
  const N = 4_000_000;
  const chi = chiSquare(tally(3, N, () => uniformIndex(3)), N);
  assert.ok(chi < CHI_3, `chi-square ${chi.toFixed(2)} should be below ${CHI_3}`);
});

test('power check: the same test catches modulo bias of byte % n', () => {
  // 바이트(0..255)를 그대로 % n 하면 치우친다. 같은 시험이 이것을 반드시 잡아야 시험이 의미 있다.
  const bytes = new Uint8Array(65536);
  let bi = bytes.length;
  const nextByte = () => {
    if (bi >= bytes.length) {
      globalThis.crypto.getRandomValues(bytes);
      bi = 0;
    }
    return bytes[bi++];
  };
  // 이론상 비중심 모수 λ = N·n·Σ(p − 1/n)².
  const lambda = (n, N) => {
    const p = new Array(n).fill(0);
    for (let x = 0; x < 256; x++) p[x % n] += 1 / 256;
    return N * n * p.reduce((s, q) => s + (q - 1 / n) ** 2, 0);
  };
  assert.ok(lambda(200, 2_000_000) > 200_000);
  assert.ok(Math.abs(lambda(3, 4_000_000) - 122.07) < 0.1);

  const chi200 = chiSquare(tally(200, 2_000_000, () => nextByte() % 200), 2_000_000);
  assert.ok(chi200 > CHI_200, `biased n=200 chi-square ${chi200.toFixed(0)} must exceed ${CHI_200}`);
  const chi3 = chiSquare(tally(3, 4_000_000, () => nextByte() % 3), 4_000_000);
  assert.ok(chi3 > CHI_3, `biased n=3 chi-square ${chi3.toFixed(1)} must exceed ${CHI_3}`);
});

test('no Math.random anywhere in src/', () => {
  const hits = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|mjs|js|astro)$/.test(name) && readFileSync(p, 'utf8').includes('Math.random')) hits.push(p);
    }
  };
  walk(fileURLToPath(new URL('../../src', import.meta.url)));
  assert.deepEqual(hits, []);
});
