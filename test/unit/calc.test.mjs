import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMMA_STYLE,
  DOT_STYLE,
  evaluateExpression,
  exprFromSearch,
  formatNumber,
  formatPercentResult,
  formatResult,
  normalizeInput,
  percentChange,
  percentOf,
  percentRate,
  ungroupPasted,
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

test('쉼표 소수점 규칙(vi, id): 입력은 쉼표만 소수점으로 받고 점은 받지 않는다', () => {
  assert.equal(normalizeInput('4,95+1', COMMA_STYLE), '4.95+1');
  assert.equal(normalizeInput('2*-3', COMMA_STYLE), '2*-3');
  assert.equal(normalizeInput('1e3', COMMA_STYLE), '1e3');
  assert.equal(normalizeInput('4.95', COMMA_STYLE), null);
  assert.equal(normalizeInput('1.250', COMMA_STYLE), null);
  assert.equal(normalizeInput('1,250', DOT_STYLE), null);
  assert.equal(normalizeInput('4.95', DOT_STYLE), '4.95');
});

test('쉼표 소수점 규칙(vi, id): 결과는 천 단위 점, 소수점 쉼표', () => {
  assert.equal(formatResult(1250, COMMA_STYLE), '1.250');
  assert.equal(formatResult(1250.5, COMMA_STYLE), '1.250,5');
  assert.equal(formatResult(4.95, COMMA_STYLE), '4,95');
  assert.equal(formatResult(1000000, COMMA_STYLE), '1.000.000');
  assert.equal(formatResult(-1230, COMMA_STYLE), '-1.230');
  assert.equal(formatResult(999, COMMA_STYLE), '999');
  assert.equal(formatNumber(4.5, COMMA_STYLE), '4,5');
  assert.equal(formatPercentResult(1234.5, COMMA_STYLE), '1.234,5');
  assert.equal(formatPercentResult(12.345, COMMA_STYLE), '12,35');
});

test('점 소수점 규칙(기본): 입력과 결과 표시가 기존과 같다', () => {
  assert.equal(normalizeInput('4.95', DOT_STYLE), '4.95');
  assert.equal(formatResult(1250.5), '1,250.5');
  assert.equal(formatResult(4.95), '4.95');
  assert.equal(formatResult(1250), '1,250');
  assert.equal(formatNumber(4.5), '4.5');
});

test('붙여넣기(2026-11-22): 천 단위로 묶인 숫자만 풀고, 나머지는 그대로 둔다', () => {
  // 쉼표 소수점 언어: 점으로 묶인 천 단위만 푼다.
  assert.equal(ungroupPasted('1.250,5', COMMA_STYLE), '1250,5');
  assert.equal(ungroupPasted('1.250', COMMA_STYLE), '1250');
  assert.equal(ungroupPasted('12.345.678,9', COMMA_STYLE), '12345678,9');
  assert.equal(ungroupPasted('2+1.250', COMMA_STYLE), '2+1250');
  assert.equal(ungroupPasted('1.250+1.250,5', COMMA_STYLE), '1250+1250,5');
  assert.equal(ungroupPasted('4,95', COMMA_STYLE), null);
  assert.equal(ungroupPasted('1,2,3', COMMA_STYLE), null);
  assert.equal(ungroupPasted('1.2.3', COMMA_STYLE), null);
  assert.equal(ungroupPasted('1.25', COMMA_STYLE), null);
  // 점 소수점 언어: 쉼표로 묶인 천 단위만 푼다.
  assert.equal(ungroupPasted('1,250.5', DOT_STYLE), '1250.5');
  assert.equal(ungroupPasted('1,250,000', DOT_STYLE), '1250000');
  assert.equal(ungroupPasted('4.95', DOT_STYLE), null);
  assert.equal(ungroupPasted('1.250,5', DOT_STYLE), null);
});

test('exprFromSearch: 매개변수가 없으면 null', () => {
  assert.equal(exprFromSearch(''), null);
  assert.equal(exprFromSearch('?'), null);
  assert.equal(exprFromSearch('?other=2/5*100'), null);
});

test('exprFromSearch: 비어 있거나 공백뿐이면 null', () => {
  assert.equal(exprFromSearch('?expr='), null);
  assert.equal(exprFromSearch('?expr=%20%20'), null);
});

test('exprFromSearch: 올바른 식은 다듬어 돌려준다', () => {
  assert.equal(exprFromSearch('?expr=2/5*100'), '2/5*100');
  assert.equal(exprFromSearch('?expr=%202%2F5*100%20'), '2/5*100');
  assert.equal(exprFromSearch('?expr=(2%2B3)*4'), '(2+3)*4');
});

test('exprFromSearch: 허용하지 않는 글자가 있으면 null', () => {
  assert.equal(exprFromSearch('?expr=alert(1)'), null);
  assert.equal(exprFromSearch('?expr=1,000'), null);
  assert.equal(exprFromSearch('?expr=2%3Cscript%3E'), null);
});

test('exprFromSearch: 200자를 넘으면 null, 200자는 허용', () => {
  assert.equal(exprFromSearch('?expr=' + '1'.repeat(200)), '1'.repeat(200));
  assert.equal(exprFromSearch('?expr=' + '1'.repeat(201)), null);
});

test('exprFromSearch: 앞의 물음표가 있어도 없어도 같다', () => {
  assert.equal(exprFromSearch('?expr=2/5*100'), exprFromSearch('expr=2/5*100'));
  assert.equal(exprFromSearch('expr=2/5*100'), '2/5*100');
});
