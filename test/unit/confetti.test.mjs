import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CORNER_BURSTS, bulkRandom, spawn, step } from '../../src/lib/confetti.ts';
import { PALETTE } from '../../src/lib/color.ts';

/** 시험용 고정 난수: 같은 값을 돌려 결과가 늘 같다. */
function seq(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

test('confetti: the default random source is the browser crypto, always 0 <= x < 1, and it refills past one batch', () => {
  const r = bulkRandom(8);
  const xs = Array.from({ length: 50 }, () => r());
  assert.ok(xs.every((x) => x >= 0 && x < 1), JSON.stringify(xs));
  assert.ok(new Set(xs).size > 40, 'values should vary across refills');
});

test('confetti: four bursts, one from each corner of the screen', () => {
  const corners = CORNER_BURSTS.map((b) => `${b.x},${b.y}`).sort();
  assert.deepEqual(corners, ['0,0', '0,1', '1,0', '1,1']);
});

test('confetti: every piece starts at its corner and first moves toward the inside of the screen', () => {
  const W = 390;
  const H = 844;
  for (const b of CORNER_BURSTS) {
    const pieces = spawn(b, W, H, seq(7));
    assert.equal(pieces.length, b.count);
    for (const p of pieces) {
      assert.equal(p.x, b.x * W);
      assert.equal(p.y, b.y * H);
      // 왼쪽 모서리는 오른쪽으로, 오른쪽 모서리는 왼쪽으로. 위 모서리는 아래로, 아래 모서리는 위로.
      assert.ok(b.x === 0 ? p.vx > 0 : p.vx < 0, `vx ${p.vx} from x=${b.x}`);
      assert.ok(b.y === 0 ? p.vy > 0 : p.vy < 0, `vy ${p.vy} from y=${b.y}`);
      assert.ok(PALETTE.includes(p.color), p.color);
    }
  }
});

test('confetti: all pieces are gone within 3 seconds (180 frames at 60 fps)', () => {
  let pieces = CORNER_BURSTS.flatMap((b) => spawn(b, 390, 844, seq(3)));
  assert.equal(pieces.length, 240);
  let frames = 0;
  while (pieces.length && frames < 1000) {
    pieces = step(pieces, 1, 844);
    frames++;
  }
  assert.ok(frames <= 180, `last piece gone after ${frames} frames`);
});

test('confetti: a slow frame (k = 3) moves pieces about as far as three normal frames', () => {
  const a = spawn(CORNER_BURSTS[2], 390, 844, seq(5));
  const b = spawn(CORNER_BURSTS[2], 390, 844, seq(5));
  let one = a;
  for (let i = 0; i < 3; i++) one = step(one, 1, 844);
  const three = step(b, 3, 844);
  assert.equal(one.length, three.length);
  for (let i = 0; i < one.length; i++) {
    assert.ok(Math.abs(one[i].y - three[i].y) < 25, `piece ${i}: ${one[i].y} vs ${three[i].y}`);
    assert.equal(one[i].life, three[i].life);
  }
});
