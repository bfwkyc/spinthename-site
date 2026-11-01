// 뽑기: 암호학적 난수(crypto.getRandomValues)로 0..n-1 가운데 하나를 고르게 고른다.
// 나머지 연산(x % n)만 쓰면 앞쪽 번호가 더 자주 나오므로, n의 배수가 아닌 끝부분은 버리고 다시 뽑는다(거절 샘플링).

/** 0..range-1 범위의 정수를 하나 주는 함수. 실제로는 32비트 난수, 시험에서는 정해 둔 값. */
export type NextU32 = () => number;

const TWO_32 = 0x1_0000_0000;
const MAX_TRIES = 10_000;

const pool = new Uint32Array(64);
let poolIndex = pool.length;

/** crypto.getRandomValues로 채운 32비트 부호 없는 정수 하나. */
export function cryptoU32(): number {
  if (poolIndex >= pool.length) {
    globalThis.crypto.getRandomValues(pool);
    poolIndex = 0;
  }
  return pool[poolIndex++]!;
}

/**
 * 0 이상 n 미만의 정수를 모두 같은 확률로 고른다.
 * range는 next()가 주는 값의 개수다. 실제 사용은 2^32이고, 작은 값은 시험에서 전수 확인용으로 쓴다.
 */
export function uniformIndex(n: number, next: NextU32 = cryptoU32, range: number = TWO_32): number {
  if (!Number.isInteger(range) || range < 1 || range > TWO_32) {
    throw new RangeError(`range must be an integer from 1 to 2^32, got ${range}`);
  }
  if (!Number.isInteger(n) || n < 1 || n > range) {
    throw new RangeError(`n must be an integer from 1 to ${range}, got ${n}`);
  }
  // n의 배수 가운데 range 이하에서 가장 큰 수. 이 값 이상은 버린다.
  const limit = range - (range % n);
  for (let tries = 0; tries < MAX_TRIES; tries++) {
    const x = next();
    if (Number.isInteger(x) && x >= 0 && x < limit) return x % n;
  }
  throw new Error('random source keeps returning unusable values');
}

/**
 * 0..n-1을 모두 같은 확률로 아무 순서로나 섞은 목록(피셔-예이츠). 가능한 순서 n!가지가 모두 같은 확률이다.
 * 한 명씩 뽑아서 빼 나가는 것과 같은 분포이고, 자리마다 uniformIndex(거절 표집)를 쓴다.
 */
export function shuffledIndices(n: number, next: NextU32 = cryptoU32, range: number = TWO_32): number[] {
  if (!Number.isInteger(n) || n < 0) throw new RangeError(`n must be a non-negative integer, got ${n}`);
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i >= 1; i--) {
    const j = uniformIndex(i + 1, next, range);
    const a = order[i]!;
    order[i] = order[j]!;
    order[j] = a;
  }
  return order;
}

/** 화면에서 쓰는 뽑기: 0..n-1. */
export function randomIndex(n: number): number {
  return uniformIndex(n);
}

/** 0 이상 1 미만의 실수(32비트 정밀도). 칸 안에서 멈출 위치를 정할 때 쓴다. */
export function randomFraction(next: NextU32 = cryptoU32): number {
  return next() / TWO_32;
}
