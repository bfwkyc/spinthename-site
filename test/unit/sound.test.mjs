import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSound, createTickGate } from '../../src/lib/sound.ts';

test('tick gate: at most about 22 ticks per second even at 850 slice changes per second', () => {
  const gate = createTickGate(45);
  gate.prime(0);
  let ticks = 0;
  for (let k = 1; k <= 850; k++) {
    const now = (k * 1000) / 850;
    if (gate.check(now, k % 200)) ticks++;
  }
  assert.ok(ticks <= 23 && ticks >= 20, `ticks ${ticks}`);
});

test('tick gate: no tick while the index stays the same, and none right after prime', () => {
  const gate = createTickGate(45);
  gate.prime(5);
  assert.equal(gate.check(1000, 5), false);
  assert.equal(gate.check(2000, 5), false);
  assert.equal(gate.check(3000, 6), true);
  assert.equal(gate.check(3010, 7), false, 'too soon');
  assert.equal(gate.check(3100, 8), true);
});

test('createSound works without Web Audio (Node) and never throws', () => {
  const s = createSound();
  assert.equal(typeof s.supported, 'boolean');
  s.unlock();
  s.tick();
  s.chime();
});
