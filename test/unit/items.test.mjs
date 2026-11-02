import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ITEMS, MAX_LABEL, MAX_LABEL_UNITS, cleanLabel, graphemes, hasVisible, itemsToText, parseItems, removeLine, shuffleRows, truncateGraphemes } from '../../src/lib/items.ts';

// U+2028·U+2029는 소스에 글자 그대로 두면 보이지 않고 도구에서 바뀔 수 있어 코드 번호로 만든다.
const LS = String.fromCodePoint(0x2028);
const PS = String.fromCodePoint(0x2029);

test('line breaks, blank lines, trimming and spaces', () => {
  const p = parseItems('  Pizza  \r\nTacos\r\r\n\n   \nSushi\n  Ramen   noodles ');
  assert.deepEqual(p.items, ['Pizza', 'Tacos', 'Sushi', 'Ramen noodles']);
  assert.deepEqual(p.lines, [0, 1, 5, 6]);
  assert.equal(p.overflow, 0);
  assert.equal(p.truncated, 0);
  assert.deepEqual(parseItems('').items, []);
  assert.deepEqual(parseItems('\n\n  \n').items, []);
});

test('control characters and line separators become spaces', () => {
  const raw = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
  const seps = [0x0, 0x7, 0x1f, 0x7f, 0x85, 0x2028, 0x2029, 0x9].map((c) => String.fromCodePoint(c));
  const input = raw.map((ch, k) => ch + (seps[k] ?? '')).join('');
  assert.equal(cleanLabel(input), 'a b c d e f g h i');
  assert.equal(cleanLabel(`x${LS}y${PS}z`), 'x y z');
});

test('NFC normalisation joins decomposed Hangul', () => {
  // ᄀ(U+1100) + ᅡ(U+1161) = 가(U+AC00)
  assert.equal(cleanLabel(String.fromCodePoint(0x1100, 0x1161)), '가');
});

test('only the first 200 items are used; the rest are counted', () => {
  const text = Array.from({ length: 230 }, (_, i) => `Item ${i + 1}`).join('\n');
  const p = parseItems(text);
  assert.equal(p.items.length, MAX_ITEMS);
  assert.equal(p.items[199], 'Item 200');
  assert.equal(p.overflow, 30);
  // 빈 줄은 빠진 줄 수에 넣지 않는다.
  assert.equal(parseItems(text + '\n\n\n').overflow, 30);
});

test('long lines are cut to 80 characters (or 400 code units) without splitting emoji', () => {
  const p = parseItems('x'.repeat(100));
  assert.equal(p.items[0], 'x'.repeat(MAX_LABEL));
  assert.equal(p.truncated, 1);
  // 가족 이모지 하나는 코드 단위 8개라 400단위 제한에서 50개까지 들어간다(쪼개지지 않는다).
  const family = '👨‍👩‍👧';
  assert.equal(family.length, 8);
  const q = parseItems(family.repeat(100));
  assert.equal(q.items[0], family.repeat(MAX_LABEL_UNITS / family.length));
  assert.equal(graphemes(q.items[0]).length, 50);
  assert.equal(truncateGraphemes('abc', 3).cut, false);
});

test('without Intl.Segmenter it falls back to code points', () => {
  assert.deepEqual(graphemes('a👍b', null), ['a', '👍', 'b']);
  assert.equal(truncateGraphemes('abcdef', 3, null).text, 'abc');
});

test('duplicates are kept as separate items', () => {
  assert.deepEqual(parseItems('A\nA\nB').items, ['A', 'A', 'B']);
});

test('removeLine removes exactly one line and keeps the rest (including lines over the limit)', () => {
  const text = 'A\n\nB\nA\nC';
  const p = parseItems(text);
  assert.deepEqual(p.items, ['A', 'B', 'A', 'C']);
  // 두 번째 A(항목 2, 줄 3)만 지운다.
  const after = removeLine(text, p.lines[2]);
  assert.equal(after, 'A\n\nB\nC');
  assert.deepEqual(parseItems(after).items, ['A', 'B', 'C']);
  assert.equal(removeLine(text, 99), text);
  const big = Array.from({ length: 205 }, (_, i) => `n${i}`).join('\n');
  const removed = removeLine(big, parseItems(big).lines[0]);
  assert.equal(parseItems(removed).items.length, 200);
  assert.equal(parseItems(removed).overflow, 4);
});

const NL = String.fromCharCode(10);
const ZW = String.fromCodePoint(0x200b);

test('shuffleRows moves only the lines on the wheel: blank, invisible-only and over-the-limit lines stay where they are, and no line is edited', () => {
  const text = ['a', '', 'b', ZW, 'c', '  d  ', 'e'].join(NL);
  const parsed = parseItems(text);
  assert.deepEqual(parsed.lines, [0, 2, 4, 5, 6]);
  // order[i]: i번째 자리에 오는 항목. 거꾸로 놓는다.
  const out = shuffleRows(text, parsed.lines, [4, 3, 2, 1, 0]);
  assert.equal(out, ['e', '', '  d  ', ZW, 'c', 'b', 'a'].join(NL));
  // 같은 줄이 그대로 다 들어 있다(순서만 다르다).
  assert.deepEqual(out.split(NL).sort(), text.split(NL).sort());
  // 순서가 항목 수와 다르면 글을 그대로 돌려준다.
  assert.equal(shuffleRows(text, parsed.lines, [0, 1]), text);
  // 항목이 없으면 그대로.
  assert.equal(shuffleRows('', [], []), '');
  // 제자리 순서면 같은 글.
  assert.equal(shuffleRows(text, parsed.lines, [0, 1, 2, 3, 4]), text);
  // 200개를 넘어 빠진 줄은 제자리에 남고 돌림판 줄끼리만 바뀐다.
  const many = Array.from({ length: MAX_ITEMS + 3 }, (_, i) => `n${i}`).join(NL);
  const pm = parseItems(many);
  assert.equal(pm.items.length, MAX_ITEMS);
  const rev = Array.from({ length: MAX_ITEMS }, (_, i) => MAX_ITEMS - 1 - i);
  const outMany = shuffleRows(many, pm.lines, rev).split(NL);
  assert.equal(outMany.length, MAX_ITEMS + 3);
  assert.equal(outMany[0], `n${MAX_ITEMS - 1}`);
  assert.equal(outMany[MAX_ITEMS - 1], 'n0');
  assert.deepEqual(outMany.slice(MAX_ITEMS), [`n${MAX_ITEMS}`, `n${MAX_ITEMS + 1}`, `n${MAX_ITEMS + 2}`]);
});

test('itemsToText joins with newlines', () => {
  assert.equal(itemsToText(['a', 'b']), 'a\nb');
});

test('direction overrides and invisible characters are removed; invisible-only lines are dropped', () => {
  const cp = (...c) => String.fromCodePoint(...c);
  assert.equal(cleanLabel(cp(0x202e) + 'abc' + cp(0x202c)), 'abc');
  assert.equal(cleanLabel('a' + cp(0x2066) + 'b' + cp(0x2069) + 'c'), 'abc');
  assert.equal(cleanLabel('x' + cp(0x200b, 0x2060, 0xfeff, 0xad) + 'y'), 'xy');
  // 이모지 묶음의 ZWJ(U+200D)는 남는다.
  assert.equal(cleanLabel('👨‍👩‍👧'), '👨‍👩‍👧');
  const p = parseItems([cp(0x200b), cp(0x2060), cp(0xad), cp(0x301, 0x301), 'Real'].join('\n'));
  assert.deepEqual(p.items, ['Real']);
  assert.equal(hasVisible('🍕'), true);
  assert.equal(hasVisible(cp(0x301)), false);
});

test('labels are also capped by code units (one letter with thousands of combining marks)', () => {
  const huge = 'a' + String.fromCodePoint(0x301).repeat(5000);
  const p = parseItems(huge + '\nB');
  assert.ok(p.items[0].length <= MAX_LABEL_UNITS, `length ${p.items[0].length}`);
  // a + U+0301은 NFC에서 á(U+00E1) 한 글자로 합쳐진다.
  assert.ok(p.items[0].startsWith('\u{e1}') && p.items[0].length > 300, 'an oversized single character is cut, not emptied');
  assert.equal(p.truncated, 1);
  // 결합 문자 399개를 붙인 글자 하나(400단위 이상)도 빈 항목이 되지 않는다.
  const marks = Array.from({ length: 399 }, (_, i) => String.fromCodePoint(0x300 + (i % 112))).join('');
  const q = parseItems('a' + marks);
  assert.equal(q.items.length, 1);
  assert.ok(q.items[0].length > 0 && q.items[0].length <= MAX_LABEL_UNITS);
  for (const item of parseItems(Array.from({ length: 50 }, (_, k) => 'b' + marks.slice(k)).join('\n')).items) {
    assert.ok(item.length > 0, 'no empty items');
  }
  assert.equal(p.items[1], 'B');
  // 200줄 × 최대 길이도 공유 링크 상한(256KB) 안에 든다.
  const family = '👨‍👩‍👧'.repeat(80);
  const many = parseItems(Array.from({ length: 200 }, () => family).join('\n'));
  const bytes = new TextEncoder().encode(itemsToText(many.items)).byteLength;
  assert.ok(bytes <= 256 * 1024, `${bytes} bytes`);
  assert.equal(truncateGraphemes('abcdef', 10, null, 3).text, 'abc');
});

test('a very long pasted line is parsed quickly', () => {
  const long = 'word, '.repeat(100_000);
  const t0 = performance.now();
  const p = parseItems(long);
  const ms = performance.now() - t0;
  assert.equal(p.items.length, 1);
  assert.equal(p.truncated, 1);
  assert.ok(ms < 50, `took ${ms.toFixed(1)} ms`);
});
