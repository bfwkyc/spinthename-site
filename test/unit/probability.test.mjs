import { test } from 'node:test';
import assert from 'node:assert/strict';
import { percent, probabilityLines, winnerPercent } from '../../src/lib/probability.ts';

test('no items: no lines and no winner percent', () => {
  assert.deepEqual(probabilityLines([]), []);
  assert.equal(winnerPercent([], 'A'), null);
});

test('one item is 100%', () => {
  assert.deepEqual(probabilityLines(['A']), [{ key: 'probSameAll', vars: { p: 100 }, formula: '1/1*100' }]);
  assert.equal(winnerPercent(['A'], 'A'), 100);
});

test('all items different: one line with the equal share, no rounding note', () => {
  assert.deepEqual(probabilityLines(['A', 'B', 'C', 'D']), [{ key: 'probSameAll', vars: { p: 25 }, formula: '1/4*100' }]);
  // 3개면 33%(반올림). 줄이 하나뿐이라 반올림 안내는 없다. 계산식은 반올림하지 않은 1/3*100이다.
  assert.deepEqual(probabilityLines(['A', 'B', 'C']), [{ key: 'probSameAll', vars: { p: 33 }, formula: '1/3*100' }]);
});

test('a repeated name gets its own line with its share of lines', () => {
  const lines = probabilityLines(['A', 'A', 'B']);
  assert.deepEqual(lines, [
    { key: 'probDupe', vars: { name: 'A', c: 2, p: 67 }, formula: '2/3*100' },
    { key: 'probRest', vars: { p: 33 }, formula: '1/3*100' },
    { key: 'probNote', vars: {} },
  ]);
  assert.equal(lines[2].formula, undefined);
});

test('several repeated names: one line each in first-appearance order, then the rest, then the note', () => {
  const lines = probabilityLines(['B', 'A', 'B', 'C', 'A', 'D']);
  // n = 6: B 2줄 33%, A 2줄 33%, 나머지 C·D는 한 번씩 17%.
  assert.deepEqual(lines, [
    { key: 'probDupe', vars: { name: 'B', c: 2, p: 33 }, formula: '2/6*100' },
    { key: 'probDupe', vars: { name: 'A', c: 2, p: 33 }, formula: '2/6*100' },
    { key: 'probRest', vars: { p: 17 }, formula: '1/6*100' },
    { key: 'probNote', vars: {} },
  ]);
});

test('only repeated names: no rest line; the note appears only with two or more lines', () => {
  assert.deepEqual(probabilityLines(['A', 'A']), [{ key: 'probDupe', vars: { name: 'A', c: 2, p: 100 }, formula: '2/2*100' }]);
  const two = probabilityLines(['A', 'A', 'B', 'B']);
  assert.deepEqual(two.map((l) => l.key), ['probDupe', 'probDupe', 'probNote']);
});

test('winner percent is the item share of lines, rounded', () => {
  const items = ['A', 'A', 'B', 'C', 'D', 'E'];
  assert.equal(winnerPercent(items, 'A'), 33);
  assert.equal(winnerPercent(items, 'B'), 17);
  assert.equal(winnerPercent(items, 'Z'), null);
});

test('formula: items [Ann, Ann, Ben] give 2/3*100 and 1/3*100, and the note has none', () => {
  const lines = probabilityLines(['Ann', 'Ann', 'Ben']);
  assert.deepEqual(lines.map((l) => l.formula), ['2/3*100', '1/3*100', undefined]);
});

test('formula: the all-different line uses 1/n*100 for every n', () => {
  assert.equal(probabilityLines(['A', 'B', 'C', 'D', 'E', 'F', 'G'])[0].formula, '1/7*100');
});

test('formula: a repeated name is c/n*100 with the full item count n', () => {
  const lines = probabilityLines(['B', 'A', 'B', 'C', 'A', 'D']);
  assert.deepEqual(lines.map((l) => l.formula), ['2/6*100', '2/6*100', '1/6*100', undefined]);
});

test('percent uses Math.round', () => {
  assert.equal(percent(1, 3), 33);
  assert.equal(percent(2, 3), 67);
  assert.equal(percent(1, 8), 13);
});
