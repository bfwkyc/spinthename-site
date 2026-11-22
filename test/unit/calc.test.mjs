import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateExpression,
  formatNumber,
  formatPercentResult,
  percentChange,
  percentOf,
  percentRate,
} from '../../src/lib/calc.ts';

const val = (src) => {
  const r = evaluateExpression(src);
  assert.equal(r.ok, true, `"${src}" should evaluate, got ${JSON.stringify(r)}`);
  return r.value;
};
const err = (src) => {
  const r = evaluateExpression(src);
  assert.equal(r.ok, false, `"${src}" should fail, got ${JSON.stringify(r)}`);
  return r.error;
};

test('evaluateExpression: 우선순위와 결합 방향', () => {
  assert.equal(val('2+3*4'), 14);
  assert.equal(val('(2+3)*4'), 20);
  assert.equal(val('10/4'), 2.5);
  assert.equal(val('1-2-3'), -4);
  assert.equal(val('8/2/2'), 2);
  assert.equal(val('2*3/4*2'), 3);
});

test('evaluateExpression: 단항 마이너스', () => {
  assert.equal(val('-3+5'), 2);
  assert.equal(val('2*(-3)'), -6);
  assert.equal(val('(-3)'), -3);
  assert.equal(val('2+-3'), -1);
  assert.equal(val('2*-3'), -6);
  assert.equal(val('2--3'), 5);
  assert.equal(val('-2*3'), -6);
});

test('evaluateExpression: 단항 플러스는 syntax', () => {
  assert.equal(err('+3'), 'syntax');
  assert.equal(err('2++3'), 'syntax');
  assert.equal(err('(+3)'), 'syntax');
});

test('evaluateExpression: 소수점 표기', () => {
  assert.equal(val('.5+.5'), 1);
  assert.equal(val('5. + 1'), 6);
  assert.equal(val('0.1+0.2'), 0.1 + 0.2);
  assert.equal(err('.'), 'syntax');
  assert.equal(err('2..3'), 'syntax');
  assert.equal(err('1.5.5'), 'syntax');
});

test('evaluateExpression: 지수 표기 허용, 불완전한 지수는 syntax', () => {
  assert.equal(val('1e3'), 1000);
  assert.equal(val('1e3+1'), 1001);
  assert.equal(val('2.5e-2'), 0.025);
  assert.equal(val('1.2e+03'), 1200);
  assert.equal(err('2e'), 'syntax');
  assert.equal(err('1e+'), 'syntax');
  assert.equal(err('2a'), 'syntax');
});

test('evaluateExpression: 쉼표는 입력할 수 없다', () => {
  assert.equal(err('1,000+1'), 'syntax');
  assert.equal(err('1,000,000'), 'syntax');
  assert.equal(err('1,000.5'), 'syntax');
  assert.equal(err('2,5'), 'syntax');
});

test('evaluateExpression: 빈 식', () => {
  assert.equal(err(''), 'empty');
  assert.equal(err('   '), 'empty');
  assert.equal(err('\t\n'), 'empty');
});

test('evaluateExpression: 0으로 나누기', () => {
  assert.equal(err('5/0'), 'divzero');
  assert.equal(err('5/(2-2)'), 'divzero');
  assert.equal(err('0/0'), 'divzero');
});

test('evaluateExpression: syntax', () => {
  for (const src of ['2+', '(2+3', '2+3)', '()', '*2', '2**3', '2 3', '2 $ 3', '2+)', '-', 'a', '2,']) {
    assert.equal(err(src), 'syntax', `"${src}"`);
  }
});

test('evaluateExpression: 괄호 깊이 200까지 허용, 201은 syntax', () => {
  assert.equal(val('('.repeat(200) + '1' + ')'.repeat(200)), 1);
  assert.equal(err('('.repeat(201) + '1' + ')'.repeat(201)), 'syntax');
});

test('evaluateExpression: 정밀도 한계는 range', () => {
  assert.equal(err('1000000000000000'), 'range');
  assert.equal(err('-1000000000000000'), 'range');
  assert.equal(err('999999999999999+1'), 'range');
  assert.equal(err('9'.repeat(400)), 'range');
  assert.equal(val('999999999999999'), 999999999999999);
  // 15자리로 표시하면 1000조(1e15)가 되는 값은 표시 전에 range로 막는다.
  assert.equal(err('999999999999999.9'), 'range');
  assert.equal(val('999999999999998.4'), 999999999999998.4);
});

test('formatNumber: 0.1+0.2 표시와 기본 형식', () => {
  assert.equal(formatNumber(0.1 + 0.2), '0.3');
  assert.equal(formatNumber(0.30000000000000004), '0.3');
  assert.equal(formatNumber(-0), '0');
  assert.equal(formatNumber(0), '0');
  assert.equal(formatNumber(2.5), '2.5');
  assert.equal(formatNumber(-4), '-4');
  assert.equal(formatNumber(1234567.5), '1234567.5');
});

test('formatNumber: 지수 표기 없음', () => {
  assert.equal(formatNumber(1e20), '100000000000000000000');
  assert.equal(formatNumber(-1e20), '-100000000000000000000');
  assert.equal(formatNumber(1e-7), '0.0000001');
  assert.equal(formatNumber(1.5e-9), '0.0000000015');
  assert.equal(formatNumber(1e21), '1000000000000000000000');
  assert.equal(formatNumber(123456789012345678), '123456789012346000'); // 15자리 유효숫자
  assert.doesNotMatch(formatNumber(1e300), /e/i);
});

test('formatNumber: 쉼표 없음, 비정상 입력도 던지지 않음', () => {
  assert.equal(formatNumber(1234567), '1234567');
  assert.equal(formatNumber(NaN), 'NaN');
  assert.equal(formatNumber(Infinity), 'Infinity');
  assert.equal(formatNumber(-Infinity), '-Infinity');
});

test('percentOf, percentChange', () => {
  assert.equal(percentOf(20, 50), 10);
  assert.equal(percentChange(200, 10, 'up'), 220);
  assert.equal(percentChange(200, 10, 'down'), 180);
  assert.equal(percentChange(NaN, 10, 'up'), NaN);
  assert.equal(percentChange(200, 10, 'sideways'), NaN);
  assert.equal(percentOf(NaN, 50), NaN);
});

test('percentRate', () => {
  assert.deepEqual(percentRate(25, 200), { ok: true, value: 12.5 });
  assert.deepEqual(percentRate(5, 0), { ok: false, error: 'divzero' });
  assert.deepEqual(percentRate(5, NaN), { ok: false, error: 'divzero' });
  assert.deepEqual(percentRate(NaN, 5), { ok: false, error: 'divzero' });
  assert.deepEqual(percentRate(5, Infinity), { ok: false, error: 'divzero' });
  // 입력은 유한하지만 결과가 무한대(1e300 × 100 ÷ 1e-10): 0 나누기가 아니라 범위 초과다.
  assert.deepEqual(percentRate(1e300, 1e-10), { ok: false, error: 'range' });
});

test('formatPercentResult: 소수 둘째 자리 반올림, 끝 0 정리, 쉼표', () => {
  assert.equal(formatPercentResult(12.5), '12.5');
  assert.equal(formatPercentResult(12.345), '12.35');
  assert.equal(formatPercentResult(12), '12');
  assert.equal(formatPercentResult(12.341), '12.34');
  assert.equal(formatPercentResult(0), '0');
  assert.equal(formatPercentResult(-0), '0');
  assert.equal(formatPercentResult(-0.001), '0');
  assert.equal(formatPercentResult(-12.345), '-12.35');
  assert.equal(formatPercentResult(1234.5), '1,234.5');
  assert.equal(formatPercentResult(1234567.891), '1,234,567.89');
  assert.equal(formatPercentResult(NaN), 'NaN');
  assert.equal(formatPercentResult(Infinity), 'Infinity');
});
