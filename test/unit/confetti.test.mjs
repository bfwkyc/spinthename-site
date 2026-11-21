import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BURST_TIMES, EDGE, SPOTS_PER_TIME, bulkRandom, pickSpots, spawnBurst, step } from '../../src/lib/confetti.ts';
import { PALETTE } from '../../src/lib/color.ts';

/** 시험용 고정 난수: 같은 값을 돌려 결과가 늘 같다. */
function seq(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

test('fireworks: the default random source is the browser crypto, always 0 <= x < 1, and it refills past one batch', () => {
  const r = bulkRandom(8);
  const xs = Array.from({ length: 50 }, () => r());
  assert.ok(xs.every((x) => x >= 0 && x < 1), JSON.stringify(xs));
  assert.ok(new Set(xs).size > 40, 'values should vary across refills');
});

test('fireworks: five places at each of three times (0, 0.6 and 1.2 seconds), fifteen in all', () => {
  assert.deepEqual([...BURST_TIMES], [0, 36, 72]);
  assert.equal(SPOTS_PER_TIME, 5);
});

test('fireworks: spots are inside the screen (outside the edge margin) and never inside the result window with its margin', () => {
  const W = 390;
  const H = 844;
  const box = { left: 60, top: 300, width: 270, height: 240 };
  const spots = pickSpots(bulkRandom(64), W, H, box, 15);
  assert.equal(spots.length, 15);
  for (const [x, y] of spots) {
    assert.ok(x >= W * EDGE && x <= W * (1 - EDGE), `x ${x}`);
    assert.ok(y >= H * EDGE && y <= H * (1 - EDGE), `y ${y}`);
    const inBox = x >= box.left - 12 && x <= box.left + box.width + 12 && y >= box.top - 12 && y <= box.top + box.height + 12;
    assert.ok(!inBox, `spot ${x},${y} is inside the result window`);
  }
});

test('fireworks: a burst starts at its own point and each spark leaves that point', () => {
  const sparks = spawnBurst(100, 200, 0, seq(7));
  assert.ok(sparks.length > 0);
  for (const p of sparks) {
    assert.equal(p.x, 100);
    assert.equal(p.y, 200);
    assert.ok(PALETTE.includes(p.color), `color ${p.color} should come from the palette`);
  }
  let moved = sparks;
  for (let i = 0; i < 10; i++) moved = step(moved, 1);
  assert.ok(moved.every((p) => Math.hypot(p.x - 100, p.y - 200) > 5), 'after 10 frames every spark should be away from its point');
});

test('fireworks: a spark waits until its burst time before it moves', () => {
  const sparks = spawnBurst(0, 0, 36, seq(3));
  const after = step(sparks, 10);
  assert.equal(after.length, sparks.length, 'no spark should be removed while waiting');
  assert.ok(after.every((p) => p.x === 0 && p.y === 0), 'no spark should move before its wait is over');
});

test('fireworks: all sparks are gone within 2.5 seconds (150 frames at 60 fps) from the last burst start', () => {
  let all = [];
  const spots = pickSpots(seq(11), 390, 844, { left: 60, top: 300, width: 270, height: 240 }, 15);
  spots.forEach(([x, y], i) => all.push(...spawnBurst(x, y, BURST_TIMES[Math.floor(i / SPOTS_PER_TIME)], seq(i + 1))));
  for (let f = 0; f < 150 && all.length > 0; f++) all = step(all, 1);
  assert.equal(all.length, 0, `${all.length} sparks still alive after 150 frames`);
});

test('fireworks: a slow frame (k = 3) moves a spark about as far as three normal frames', () => {
  const a = spawnBurst(0, 0, 0, seq(9))[0];
  const b = spawnBurst(0, 0, 0, seq(9))[0];
  let slow = step([a], 3)[0];
  let normal = [b];
  for (let i = 0; i < 3; i++) normal = step(normal, 1);
  const d1 = Math.hypot(slow.x, slow.y);
  const d3 = Math.hypot(normal[0].x, normal[0].y);
  assert.ok(Math.abs(d1 - d3) / d3 < 0.05, `slow ${d1} vs three normal frames ${d3}`);
});

test('fireworks: the spread is 1 on phones (short side up to 400px), grows on tablets and PCs, and stops at 2', async () => {
  const { spreadScale } = await import('../../src/lib/confetti.ts');
  assert.equal(spreadScale(390, 844), 1);
  assert.equal(spreadScale(400, 800), 1);
  assert.ok(Math.abs(spreadScale(768, 1024) - 1.92) < 0.01, 'tablet 768x1024');
  assert.equal(spreadScale(1440, 900), 2, 'PC is capped at 2');
});

test('fireworks: a scale of 2 makes sparks travel about twice as far in the same frames (gravity makes it a little less)', () => {
  const near = step(spawnBurst(0, 0, 0, seq(5), 1), 20);
  const far = step(spawnBurst(0, 0, 0, seq(5), 2), 20);
  const dn = near.reduce((s, p) => s + Math.hypot(p.x, p.y), 0) / near.length;
  const df = far.reduce((s, p) => s + Math.hypot(p.x, p.y), 0) / far.length;
  assert.ok(df / dn > 1.6 && df / dn < 2.05, `ratio ${df / dn}`);
});

test('fireworks: phones make the dots 1.5 times bigger; PCs follow the spread (up to 2 times)', () => {
  const phone = spawnBurst(0, 0, 0, seq(4), 1);
  const pc = spawnBurst(0, 0, 0, seq(4), 2);
  const tablet = spawnBurst(0, 0, 0, seq(4), 1.9);
  // 기본 점 반지름은 1.8~3px이다. 배율을 곱한 뒤 값을 기본 값으로 되돌려 비교한다.
  assert.ok(phone.every((p, i) => Math.abs(p.r / 1.5 - pc[i].r / 2) < 1e-9), 'phone = base x 1.5, PC = base x 2');
  assert.ok(tablet.every((p, i) => Math.abs(p.r / 1.9 - pc[i].r / 2) < 1e-9), 'tablet = base x 1.9');
  assert.ok(phone.every((p) => p.r >= 2.7 && p.r <= 4.5), 'phone dot radius is 2.7 to 4.5 px');
});
