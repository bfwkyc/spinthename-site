import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  POINTER,
  TAU,
  easeOutQuart,
  indexAtPointer,
  normalizeAngle,
  offsetAtPointer,
  pickOffset,
  planSpin,
  rotationAt,
} from '../../src/lib/geometry.ts';

/** 시험용 결정적 난수(mulberry32). 결과가 매번 같아 실패를 다시 볼 수 있다. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 느리지만 따로 짠 확인용 계산: 바늘 아래 칸. 앱 코드와 다른 방법(반복 빼기)으로 구한다. */
function oracleIndex(rot, n) {
  let a = POINTER - rot;
  while (a < 0) a += TAU;
  while (a >= TAU) a -= TAU;
  const step = TAU / n;
  let i = 0;
  while (i < n - 1 && a >= (i + 1) * step) i++;
  return i;
}

test('normalizeAngle stays in [0, 2π)', () => {
  for (const a of [0, 1, -1, TAU, -TAU, 2 * TAU, 1e6, -1e6, -1e-17, 1e-17, TAU - 1e-12, 123456.789]) {
    const v = normalizeAngle(a);
    assert.ok(v >= 0 && v < TAU, `${a} -> ${v}`);
  }
  assert.equal(normalizeAngle(-1e-17), 0);
  assert.equal(normalizeAngle(TAU), 0);
  assert.ok(Math.abs(normalizeAngle(3 * TAU + 1) - 1) < 1e-9);
});

test('the pointer is at 3 o\'clock (canvas angle 0), so slice 0 is under it before any spin', () => {
  assert.equal(POINTER, 0);
  assert.equal(indexAtPointer(0, 4), 0);
  // 바퀴를 반 칸만큼 시계 방향으로 돌리면 바늘 아래에는 마지막 칸의 가운데가 온다.
  assert.equal(indexAtPointer(TAU / 8, 4), 3);
  assert.ok(Math.abs(offsetAtPointer(TAU / 8, 4) - 0.5) < 1e-9);
});

test('indexAtPointer matches an independent oracle on 10,000 random cases', () => {
  const r = rng(1);
  for (let k = 0; k < 10_000; k++) {
    const n = 1 + Math.floor(r() * 250);
    const rot = (r() - 0.5) * 1000;
    assert.equal(indexAtPointer(rot, n), oracleIndex(rot, n), `rot=${rot} n=${n}`);
  }
});

test('planSpin lands on the target, at the requested offset, after the right number of turns', () => {
  const r = rng(2);
  const ns = [1, 2, 3, 7, 8, 9, 10, 11, 13, 64, 199, 200];
  const froms = [0, 1e-12, Math.PI / 2, 3, TAU - 1e-9];
  for (const n of ns) {
    const targets = n <= 13 ? [...Array(n).keys()] : Array.from({ length: 50 }, () => Math.floor(r() * n));
    for (const target of targets) {
      for (const offset of [0.15, 0.5, 0.85, pickOffset(r())]) {
        for (const from of froms) {
          for (const turns of [5, 6]) {
            const plan = planSpin({ from, n, target, offset, turns });
            assert.equal(indexAtPointer(plan.to, n), target, `n=${n} target=${target} offset=${offset} from=${from}`);
            assert.equal(oracleIndex(plan.to, n), target);
            assert.ok(Math.abs(offsetAtPointer(plan.to, n) - offset) < 1e-9, 'offset error');
            const dist = plan.to - plan.from;
            assert.ok(dist >= turns * TAU - 1e-9 && dist < (turns + 1) * TAU, `turns: ${dist / TAU}`);
          }
        }
      }
    }
  }
});

test('1,000 spins in a row continue from where the last one stopped and never snap back', () => {
  const r = rng(3);
  let rotation = 0;
  for (let k = 0; k < 1000; k++) {
    const n = 1 + Math.floor(r() * 200);
    const target = Math.floor(r() * n);
    const plan = planSpin({ from: rotation, n, target, offset: pickOffset(r()) });
    assert.equal(plan.from, rotation, 'starts from the previous stop');
    assert.ok(plan.to > plan.from, 'always moves forward');
    assert.equal(rotationAt(plan, 0), plan.from, 'first frame equals the previous stop');
    rotation = normalizeAngle(plan.to);
    assert.equal(indexAtPointer(rotation, n), target, `spin ${k}`);
    assert.ok(rotation >= 0 && rotation < TAU);
  }
});

test('planSpin rejects bad input', () => {
  assert.throws(() => planSpin({ from: 0, n: 0, target: 0, offset: 0.5 }), RangeError);
  assert.throws(() => planSpin({ from: 0, n: 3, target: 3, offset: 0.5 }), RangeError);
  assert.throws(() => planSpin({ from: 0, n: 3, target: -1, offset: 0.5 }), RangeError);
  assert.throws(() => planSpin({ from: 0, n: 3, target: 0, offset: 0 }), RangeError);
  assert.throws(() => planSpin({ from: 0, n: 3, target: 0, offset: 1 }), RangeError);
  assert.throws(() => planSpin({ from: Number.NaN, n: 3, target: 0, offset: 0.5 }), RangeError);
  assert.throws(() => planSpin({ from: 0, n: 3, target: 0, offset: 0.5, turns: 1.5 }), RangeError);
  assert.throws(() => planSpin({ from: 0, n: 3, target: 0, offset: 0.5, durationMs: 0 }), RangeError);
});

test('pickOffset keeps the stop 15%..85% inside the slice', () => {
  assert.equal(pickOffset(0), 0.15);
  assert.ok(pickOffset(1 - 2 ** -32) < 0.85 + 1e-12);
  assert.ok(Math.abs(pickOffset(0.5) - 0.5) < 1e-12);
});

test('easing and rotationAt: exact ends and never decreasing', () => {
  assert.equal(easeOutQuart(0), 0);
  assert.equal(easeOutQuart(1), 1);
  assert.equal(easeOutQuart(-1), 0);
  assert.equal(easeOutQuart(2), 1);
  const plan = planSpin({ from: 1, n: 8, target: 3, offset: 0.4 });
  let prev = -Infinity;
  for (let i = 0; i <= 1000; i++) {
    const t = i / 1000;
    const e = easeOutQuart(t);
    assert.ok(e >= prev);
    prev = e;
    const rot = rotationAt(plan, t);
    assert.ok(rot >= plan.from - 1e-12 && rot <= plan.to + 1e-12);
  }
  assert.equal(rotationAt(plan, 0), plan.from);
  assert.equal(rotationAt(plan, 1), plan.to);
  assert.equal(rotationAt(plan, 5), plan.to);
});
