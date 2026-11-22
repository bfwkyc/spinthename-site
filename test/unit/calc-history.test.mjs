import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HISTORY_MAX, addHistoryEntry, clearHistory, formatHistoryLine } from '../../src/lib/calc-history.ts';

const e = (expr, result) => ({ expr, result });

test('addHistoryEntry: 새 기록은 맨 앞에 온다', () => {
  let list = [];
  list = addHistoryEntry(list, e('2+3', '5'));
  list = addHistoryEntry(list, e('4*4', '16'));
  assert.deepEqual(list, [e('4*4', '16'), e('2+3', '5')]);
});

test('addHistoryEntry: 식과 결과의 앞뒤 공백을 뺀다', () => {
  const list = addHistoryEntry([], e('  2 + 3 ', ' 5 '));
  assert.deepEqual(list, [e('2 + 3', '5')]);
});

test('addHistoryEntry: 빈 식이나 빈 결과는 더하지 않는다', () => {
  const base = [e('1+1', '2')];
  assert.equal(addHistoryEntry(base, e('', '5')), base);
  assert.equal(addHistoryEntry(base, e('   ', '5')), base);
  assert.equal(addHistoryEntry(base, e('2+3', '')), base);
  assert.deepEqual(addHistoryEntry([], e('', '')), []);
});

test('addHistoryEntry: 바로 앞 기록과 같은 식·결과는 연속 중복으로 더하지 않는다', () => {
  const once = addHistoryEntry([], e('2+3', '5'));
  const twice = addHistoryEntry(once, e('2+3', '5'));
  assert.equal(twice, once);
});

test('addHistoryEntry: 앞 기록과 식은 같아도 결과가 다르면 더한다', () => {
  const list = addHistoryEntry([e('2+3', '5')], e('2+3', '6'));
  assert.equal(list.length, 2);
});

test('addHistoryEntry: 중복이 떨어져 있으면(사이에 다른 기록) 다시 더한다', () => {
  let list = addHistoryEntry([], e('2+3', '5'));
  list = addHistoryEntry(list, e('1+1', '2'));
  list = addHistoryEntry(list, e('2+3', '5'));
  assert.deepEqual(list, [e('2+3', '5'), e('1+1', '2'), e('2+3', '5')]);
});

test('addHistoryEntry: 최대 개수를 넘으면 가장 오래된 것부터 버린다', () => {
  assert.equal(HISTORY_MAX, 50);
  let list = [];
  for (let i = 1; i <= 52; i++) list = addHistoryEntry(list, e(`${i}+0`, String(i)));
  assert.equal(list.length, 50);
  assert.equal(list[0].result, '52');
  assert.equal(list[49].result, '3');
});

test('addHistoryEntry: 입력 목록을 바꾸지 않는다', () => {
  const before = [e('1+1', '2')];
  const snapshot = JSON.stringify(before);
  addHistoryEntry(before, e('2+2', '4'));
  assert.equal(JSON.stringify(before), snapshot);
});

test('clearHistory: 빈 목록을 돌려준다', () => {
  assert.deepEqual(clearHistory(), []);
});

test('formatHistoryLine: "식 = 결과" 형식', () => {
  assert.equal(formatHistoryLine(e('(1+2)*3', '9')), '(1+2)*3 = 9');
  assert.equal(formatHistoryLine(e('1000000*2', '2,000,000')), '1000000*2 = 2,000,000');
});
