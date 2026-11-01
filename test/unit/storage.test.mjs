import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PREFS,
  ITEMS_KEY,
  MAX_STORED_CHARS,
  PREFS_KEY,
  getStore,
  itemsKey,
  loadItemsText,
  loadPrefs,
  saveItemsText,
  savePrefs,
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
