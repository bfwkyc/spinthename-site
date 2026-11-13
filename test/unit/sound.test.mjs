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

// 가짜 Web Audio: 만든 음(oscillator)마다 주파수와 시작 시각을 적어 둔다.
function withFakeAudio(run) {
  const notes = [];
  class FakeContext {
    state = 'running';
    currentTime = 10;
    destination = {};
    resume() {
      return Promise.resolve();
    }
    createGain() {
      const node = {
        gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect: (next) => next,
      };
      return node;
    }
    createOscillator() {
      const note = { type: '', freq: 0, startAt: Number.NaN };
      notes.push(note);
      return {
        set type(v) {
          note.type = v;
        },
        frequency: {
          setValueAtTime(v) {
            note.freq = v;
          },
        },
        connect: (next) => next,
        start(t) {
          note.startAt = t;
        },
        stop() {},
      };
    }
  }
  const before = globalThis.AudioContext;
  globalThis.AudioContext = FakeContext;
  try {
    run(notes);
  } finally {
    if (before === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = before;
  }
}

test('result chime is one note (the high G, right away), not two', () => {
  withFakeAudio((notes) => {
    const s = createSound();
    assert.equal(s.supported, true);
    s.unlock();
    s.chime();
    assert.equal(notes.length, 1, `notes ${JSON.stringify(notes)}`);
    assert.equal(notes[0].freq, 783.99);
    assert.equal(notes[0].startAt, 10, 'starts at once');
  });
});

test('tick is still one short note', () => {
  withFakeAudio((notes) => {
    const s = createSound();
    s.unlock();
    s.tick();
    assert.equal(notes.length, 1);
    assert.equal(notes[0].freq, 1500);
  });
});

test('createSound works without Web Audio (Node) and never throws', () => {
  const s = createSound();
  assert.equal(typeof s.supported, 'boolean');
  s.unlock();
  s.tick();
  s.chime();
});
