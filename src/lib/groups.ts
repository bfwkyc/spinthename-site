// 짝 정하기: 명단을 조로 나눈다. 화면과 떼어 둔 순수 함수다(브라우저 코드 src/client/pair.ts가 쓴다).
// 난수는 random.ts의 함수만 쓴다. 난수 원천(next)과 범위(range)는 시험용으로 바꿔 넣을 수 있다.

import { shuffledIndices, type NextU32 } from './random.ts';

/**
 * n명을 한 조에 k명씩 나눌 때의 조 크기 목록(섞기 전, 큰 조가 앞).
 * 조 수 g = 올림(n / k), 기본 크기 b = 내림(n / g), 남는 명수 r = n - b·g.
 * 크기 b+1인 조가 r개, 크기 b인 조가 g - r개다. 크기 차이는 1명 이내다.
 * 예: 7명·3명 → [3, 2, 2], 6명·2명 → [2, 2, 2], 5명·2명 → [2, 2, 1].
 */
export function groupSizes(n: number, k: number): number[] {
  if (!Number.isInteger(n) || !Number.isInteger(k) || k < 2 || k > n) {
    throw new RangeError(`need integers with 2 <= k <= n, got n=${n}, k=${k}`);
  }
  const g = Math.ceil(n / k);
  const b = Math.floor(n / g);
  const r = n - b * g;
  const sizes: number[] = [];
  for (let i = 0; i < g; i++) sizes.push(i < r ? b + 1 : b);
  return sizes;
}

/**
 * 명단을 무작위로 섞고 조로 나눈다. 조 크기 목록도 무작위로 섞어 어느 조가 큰지 정한다.
 * 호출할 때마다 새로 계산하며, 결과 조마다 이름 배열을 준다(조 번호 순서는 무작위 순서다).
 */
export function splitIntoGroups<T>(names: readonly T[], k: number, next?: NextU32, range?: number): T[][] {
  const sizes = groupSizes(names.length, k);
  const sizeOrder = shuffledIndices(sizes.length, next, range);
  const nameOrder = shuffledIndices(names.length, next, range);
  const groups: T[][] = [];
  let at = 0;
  for (const si of sizeOrder) {
    const size = sizes[si]!;
    groups.push(nameOrder.slice(at, at + size).map((i) => names[i]!));
    at += size;
  }
  return groups;
}
