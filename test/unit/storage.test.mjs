import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PREFS,
  ITEMS_KEY,
  MAX_STORED_CHARS,
  PREFS_KEY,
  PREV_PAIR,
  getStore,
  itemsKey,
  loadItemsText,
  loadPrefs,
  loadPrevList,
  saveItemsText,
  savePrefs,
  swapPrevList,
} from '../../src/lib/storage.ts';

function memoryStore() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    raw: m,
  };
}

const throwing = {
  getItem() {
    throw new Error('SecurityError');
  },
  setItem() {
    throw new Error('QuotaExceededError');
  },
  removeItem() {
    throw new Error('SecurityError');
  },
};

test('round trip of items text and prefs', () => {
  const s = memoryStore();
  assert.equal(loadItemsText(s), null);
  assert.equal(saveItemsText(s, 'A\nB'), true);
  assert.equal(loadItemsText(s), 'A\nB');
  assert.deepEqual(loadPrefs(s), DEFAULT_PREFS);
  assert.equal(savePrefs(s, { sound: true, motion: 'reduce', historyOrder: 'oldest' }), true);
  assert.deepEqual(loadPrefs(s), { sound: true, motion: 'reduce', historyOrder: 'oldest' });
  assert.equal(savePrefs(s, { sound: false, motion: null, historyOrder: 'newest' }), true);
  assert.deepEqual(loadPrefs(s), { sound: false, motion: null, historyOrder: 'newest' });
});

test('history order defaults to newest first, also for prefs saved before it existed', () => {
  const s = memoryStore();
  assert.equal(DEFAULT_PREFS.historyOrder, 'newest');
  s.setItem(PREFS_KEY, '{"v":1,"sound":true,"motion":"full"}');
  assert.deepEqual(loadPrefs(s), { sound: true, motion: 'full', historyOrder: 'newest' });
  s.setItem(PREFS_KEY, '{"v":1,"sound":false,"motion":null,"historyOrder":"random"}');
  assert.deepEqual(loadPrefs(s), DEFAULT_PREFS);
  s.setItem(PREFS_KEY, '{"v":1,"sound":false,"motion":null,"historyOrder":"oldest"}');
  assert.equal(loadPrefs(s).historyOrder, 'oldest');
});

test('a store that throws, a null store and bad data never throw', () => {
  for (const store of [throwing, null]) {
    assert.equal(loadItemsText(store), null);
    assert.equal(saveItemsText(store, 'A'), false);
    assert.deepEqual(loadPrefs(store), DEFAULT_PREFS);
    assert.equal(savePrefs(store, DEFAULT_PREFS), false);
  }
  const s = memoryStore();
  for (const bad of ['not json', '{"v":2,"text":"A"}', '{"v":1,"text":5}', '[]', 'null', '"text"']) {
    s.setItem(ITEMS_KEY, bad);
    s.setItem(PREFS_KEY, bad);
    assert.equal(loadItemsText(s), null, bad);
    assert.deepEqual(loadPrefs(s), DEFAULT_PREFS, bad);
  }
  s.setItem(PREFS_KEY, '{"v":1,"sound":"yes","motion":"fast"}');
  assert.deepEqual(loadPrefs(s), DEFAULT_PREFS);
});

test('each tool page keeps its own list; the home key and the prefs stay the same', () => {
  assert.equal(itemsKey(), ITEMS_KEY);
  assert.equal(itemsKey(''), ITEMS_KEY);
  assert.equal(itemsKey('home'), ITEMS_KEY);
  assert.equal(ITEMS_KEY, 'stn.items.v1', 'home lists saved before stage 2 must still load');
  assert.equal(itemsKey('lunch'), 'stn.items.lunch.v1');
  assert.equal(itemsKey('order'), 'stn.items.order.v1');
  for (const bad of ['Lunch', '1st', 'a b', 'a.b', '../x', '-x']) assert.throws(() => itemsKey(bad), RangeError, bad);

  const s = memoryStore();
  assert.equal(saveItemsText(s, 'home list'), true);
  assert.equal(saveItemsText(s, 'lunch list', itemsKey('lunch')), true);
  assert.equal(saveItemsText(s, 'order list', itemsKey('order')), true);
  assert.equal(loadItemsText(s), 'home list');
  assert.equal(loadItemsText(s, itemsKey('lunch')), 'lunch list');
  assert.equal(loadItemsText(s, itemsKey('order')), 'order list');
  assert.equal(loadItemsText(s, itemsKey('other')), null);
  assert.equal(savePrefs(s, { sound: true, motion: null, historyOrder: 'newest' }), true);
  assert.deepEqual([...s.raw.keys()].filter((k) => k.includes('prefs')), [PREFS_KEY], 'one prefs entry for the whole site');
});

test('very long text is cut at a line boundary', () => {
  const s = memoryStore();
  const line = 'x'.repeat(99);
  const text = Array.from({ length: 3000 }, () => line).join('\n');
  assert.ok(text.length > MAX_STORED_CHARS);
  assert.equal(saveItemsText(s, text), true);
  const back = loadItemsText(s);
  assert.ok(back.length <= MAX_STORED_CHARS);
  assert.ok(back.split('\n').every((l) => l === line), 'only whole lines are kept');
});

test('getStore returns null when localStorage is missing or blocked', () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => undefined });
    assert.equal(getStore(), null);
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get: () => {
        throw new Error('blocked');
      },
    });
    assert.equal(getStore(), null);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => throwing });
    assert.equal(getStore(), null);
    const mem = memoryStore();
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => mem });
    assert.equal(getStore(), mem);
  } finally {
    if (had) Object.defineProperty(globalThis, 'localStorage', had);
    else delete globalThis.localStorage;
  }
});

test('the list before a shared-list edit is kept next to the text, and ordinary saves keep it', () => {
  const s = memoryStore();
  assert.equal(saveItemsText(s, 'A'), true);
  assert.equal(loadPrevList(s), null, 'an old record without prev has no previous list');
  assert.equal(saveItemsText(s, 'B', ITEMS_KEY, { text: 'A', kind: 'mine' }), true);
  assert.equal(loadItemsText(s), 'B');
  assert.deepEqual(loadPrevList(s), { text: 'A', kind: 'mine' });
  assert.equal(saveItemsText(s, 'C'), true);
  assert.equal(loadItemsText(s), 'C');
  assert.deepEqual(loadPrevList(s), { text: 'A', kind: 'mine' }, 'a save that says nothing about prev keeps it');
  assert.deepEqual(JSON.parse(s.getItem(ITEMS_KEY)), { v: 1, text: 'C', prev: { text: 'A', kind: 'mine' } }, 'same storage name, one record');
  assert.equal(saveItemsText(s, 'D', ITEMS_KEY, null), true);
  assert.equal(loadPrevList(s), null, 'null removes it');
  assert.deepEqual(JSON.parse(s.getItem(ITEMS_KEY)), { v: 1, text: 'D' });
  // 페이지마다 따로 저장하는 목록의 앞 목록도 따로다.
  assert.equal(saveItemsText(s, 'L2', itemsKey('lunch'), { text: 'L1', kind: 'mine' }), true);
  assert.deepEqual(loadPrevList(s, itemsKey('lunch')), { text: 'L1', kind: 'mine' });
  assert.equal(loadPrevList(s), null);
});

test('a broken or oversized previous list never throws', () => {
  const s = memoryStore();
  for (const bad of ['{"v":1,"text":"x","prev":5}', '{"v":1,"text":"x","prev":{"text":5}}', '{"v":1,"text":"x","prev":null}', '{"v":2,"text":"x","prev":{"text":"y"}}', 'not json']) {
    s.setItem(ITEMS_KEY, bad);
    assert.equal(loadPrevList(s), null, bad);
  }
  s.setItem(ITEMS_KEY, '{"v":1,"text":"x","prev":{"text":"y","kind":"weird"}}');
  assert.deepEqual(loadPrevList(s), { text: 'y', kind: 'mine' }, 'an unknown kind is read as mine');
  assert.equal(loadPrevList(null), null);
  assert.equal(loadPrevList(throwing), null);
  const long = Array.from({ length: 30_000 }, (_, i) => 'line ' + i).join(String.fromCharCode(10));
  assert.equal(saveItemsText(s, 'short', ITEMS_KEY, { text: long, kind: 'mine' }), true);
  const prev = loadPrevList(s);
  assert.ok(prev && prev.text.length <= MAX_STORED_CHARS && /line [0-9]+$/.test(prev.text), 'an oversized previous list is cut at a line boundary');
});

test('swapping the list with the previous list is its own undo', () => {
  const s = memoryStore();
  assert.equal(swapPrevList(s), null, 'nothing saved');
  assert.equal(saveItemsText(s, 'mine'), true);
  assert.equal(swapPrevList(s), null, 'no previous list');
  assert.equal(saveItemsText(s, 'shared edit', ITEMS_KEY, { text: 'mine', kind: 'mine' }), true);
  const first = swapPrevList(s);
  assert.deepEqual(first, { text: 'mine', prev: { text: 'shared edit', kind: 'edited' } });
  assert.equal(loadItemsText(s), 'mine');
  assert.deepEqual(loadPrevList(s), { text: 'shared edit', kind: 'edited' });
  const second = swapPrevList(s);
  assert.deepEqual(second, { text: 'shared edit', prev: { text: 'mine', kind: 'mine' } });
  assert.equal(loadItemsText(s), 'shared edit');
  assert.deepEqual(loadPrevList(s), { text: 'mine', kind: 'mine' });
  assert.equal(swapPrevList(null), null);
  assert.equal(swapPrevList(throwing), null);
});

test('the previous list can also come from a shuffle or a clear; swapping gives the paired kind and swapping again comes back', () => {
  for (const [kind, pair] of [['shuffle', 'shuffled'], ['clear', 'cleared']]) {
    assert.equal(PREV_PAIR[kind], pair);
    assert.equal(PREV_PAIR[pair], kind);
    const s = memoryStore();
    const before = 'a\nb\nc';
    const after = 'b\na\nc';
    assert.equal(saveItemsText(s, after, ITEMS_KEY, { text: before, kind }), true);
    assert.deepEqual(loadPrevList(s), { text: before, kind });
    assert.deepEqual(swapPrevList(s), { text: before, prev: { text: after, kind: pair } });
    assert.deepEqual(swapPrevList(s), { text: after, prev: { text: before, kind } });
    // 보통 저장은 앞 목록(과 종류)을 그대로 둔다.
    assert.equal(saveItemsText(s, 'typed later'), true);
    assert.deepEqual(loadPrevList(s), { text: before, kind });
  }
  assert.deepEqual(Object.keys(PREV_PAIR).sort(), ['clear', 'cleared', 'edited', 'mine', 'shuffle', 'shuffled']);
  for (const k of Object.keys(PREV_PAIR)) assert.equal(PREV_PAIR[PREV_PAIR[k]], k, `${k} pairs back`);
});

test('an unknown previous-list kind is read as mine', () => {
  const s = memoryStore();
  s.setItem(ITEMS_KEY, JSON.stringify({ v: 1, text: 'now', prev: { text: 'before', kind: 'hasOwnProperty' } }));
  assert.deepEqual(loadPrevList(s), { text: 'before', kind: 'mine' });
  s.setItem(ITEMS_KEY, JSON.stringify({ v: 1, text: 'now', prev: { text: 'before', kind: 7 } }));
  assert.deepEqual(loadPrevList(s), { text: 'before', kind: 'mine' });
});
