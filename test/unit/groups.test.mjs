import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupSizes, splitIntoGroups } from '../../src/lib/groups.ts';

/** 정해진 난수 원천: 32비트 xorshift. 같은 씨앗이면 같은 순서로 준다. */
function seeded(seed) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x;
  };
}

/** 정해 둔 값을 차례로 주는 난수 원천(시험용). */
function scripted(values) {
  let i = 0;
  return () => {
    if (i >= values.length) throw new Error('scripted source ran out');
    return values[i++];
  };
}

test('group sizes: the examples and the size rule', () => {
  assert.deepEqual(groupSizes(7, 3), [3, 2, 2]);
  assert.deepEqual(groupSizes(6, 2), [2, 2, 2]);
  assert.deepEqual(groupSizes(5, 2), [2, 2, 1]);
  assert.deepEqual(groupSizes(7, 2), [2, 2, 2, 1]);
  assert.deepEqual(groupSizes(2, 2), [2]);
  assert.deepEqual(groupSizes(3, 2), [2, 1]);
  assert.deepEqual(groupSizes(5, 5), [5]);
});

test('group sizes: every n and k gives a sum of n, sizes differing by at most 1, and no empty group', () => {
  for (let n = 2; n <= 60; n++) {
    for (let k = 2; k <= n; k++) {
      const s = groupSizes(n, k);
      assert.equal(s.reduce((a, b) => a + b, 0), n, `sum for n=${n}, k=${k}`);
      assert.ok(Math.max(...s) - Math.min(...s) <= 1, `difference for n=${n}, k=${k}: ${s}`);
      assert.equal(s.length, Math.ceil(n / k), `group count for n=${n}, k=${k}`);
      assert.ok(Math.min(...s) >= 1, `no empty group for n=${n}, k=${k}`);
      // 큰 조가 앞에 오는 순서(섞기 전).
      for (let i = 1; i < s.length; i++) assert.ok(s[i - 1] >= s[i], `order for n=${n}, k=${k}`);
    }
  }
});

test('group sizes: rejects k below 2, k above n, and non-integers', () => {
  assert.throws(() => groupSizes(5, 1), RangeError);
  assert.throws(() => groupSizes(5, 6), RangeError);
  assert.throws(() => groupSizes(5, 2.5), RangeError);
  assert.throws(() => groupSizes(1, 2), RangeError);
});

test('split: every name appears exactly once, and sizes match the group sizes', () => {
  for (let n = 2; n <= 30; n++) {
    const names = Array.from({ length: n }, (_, i) => `N${i}`);
    for (let k = 2; k <= n; k++) {
      for (let seed = 1; seed <= 5; seed++) {
        const groups = splitIntoGroups(names, k, seeded(seed * 7919 + n * 31 + k));
        const flat = groups.flat();
        assert.equal(flat.length, n, `count n=${n}, k=${k}`);
        assert.deepEqual([...flat].sort(), [...names].sort(), `each name once n=${n}, k=${k}`);
        const sizes = groups.map((g) => g.length);
        assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1, `difference n=${n}, k=${k}: ${sizes}`);
        assert.deepEqual([...sizes].sort((a, b) => a - b), [...groupSizes(n, k)].sort((a, b) => a - b), `sizes n=${n}, k=${k}`);
      }
    }
  }
});

test('split: the same injected source gives the same result', () => {
  const names = ['김민수', '이서연', '박지호', '최수아', '정우진', '한예린', '오태윤'];
  const a = splitIntoGroups(names, 3, seeded(12345));
  const b = splitIntoGroups(names, 3, seeded(12345));
  assert.deepEqual(a, b);
  const c = splitIntoGroups(names, 3, seeded(999));
  assert.notDeepEqual(a, c, 'a different source gives a different split (for this seed pair)');
});

test('split: scripted source fixes the group sizes order and the name order', () => {
  // n=5, k=2 → sizes [2,2,1]. 난수 값은 호출 순서대로 쓴다: 크기 섞기(3개) 먼저, 이름 섞기(5명) 다음.
  // 피셔-예이츠에서 값 x는 자리 j = x % (i+1)이 된다(범위가 2^32라 거절되지 않는다).
  // 크기 섞기: i=2, x=0 → j=0 (교환 0↔2) → [2,1,0]; i=1, x=0 → j=0 (교환 0↔1) → [1,2,0].
  //   크기 순서 [1,2,0] → 크기 [2,1,2].
  // 이름 섞기: i=4, x=4 → j=4 (그대로); i=3, x=0 → j=0 → [3,1,2,0,4]; i=2, x=1 → j=1 → [3,2,1,0,4];
  //   i=1, x=0 → j=0 → [2,3,1,0,4]. 이름 순서 c,d,b,a,e.
  // 결과: 첫 조 c,d / 둘째 조 b / 셋째 조 a,e.
  const names = ['a', 'b', 'c', 'd', 'e'];
  const groups = splitIntoGroups(names, 2, scripted([0, 0, 4, 0, 1, 0]));
  assert.deepEqual(groups, [['c', 'd'], ['b'], ['a', 'e']]);
});

test('split: which group is the larger one is random over many runs', () => {
  const names = ['a', 'b', 'c', 'd', 'e'];
  const seen = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    const groups = splitIntoGroups(names, 2, seeded(seed));
    const single = groups.findIndex((g) => g.length === 1);
    seen.add(single);
  }
  assert.deepEqual([...seen].sort(), [0, 1, 2], 'the one-person group lands in every position');
});

test('split: an empty or too-small list is an error from groupSizes', () => {
  assert.throws(() => splitIntoGroups(['a'], 2, seeded(1)), RangeError);
  assert.throws(() => splitIntoGroups(['a', 'b'], 3, seeded(1)), RangeError);
});
