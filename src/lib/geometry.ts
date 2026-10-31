// 돌림판 각도 계산.
// 캔버스 각도 0은 3시 방향이고 시계 방향으로 커진다. 칸 i는 [i·step, (i+1)·step)를 차지한다.
// CSS rotate(+θ)도 시계 방향이므로, 바퀴를 θ만큼 돌리면 바늘(3시) 아래에는 바퀴 각도 (0 − θ)가 온다.

export const TAU = Math.PI * 2;
/** 바늘 위치: 3시 방향(돌림판 오른쪽 안쪽). 칸 이름이 가운데 → 바깥으로 그려져 뽑힌 칸 이름이 가로로 선다. */
export const POINTER = 0;

/** 각도를 [0, 2π)로 맞춘다. */
export function normalizeAngle(a: number): number {
  const r = a % TAU;
  const v = r < 0 ? r + TAU : r;
  // 아주 작은 음수에 2π를 더하면 반올림으로 정확히 2π가 될 수 있다.
  return v >= TAU ? 0 : v;
}

function sliceStep(n: number): number {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`n must be a positive integer, got ${n}`);
  return TAU / n;
}

/** 바퀴가 rot만큼 돌아 있을 때 바늘 아래 칸 번호. */
export function indexAtPointer(rot: number, n: number): number {
  const step = sliceStep(n);
  return Math.min(n - 1, Math.floor(normalizeAngle(POINTER - rot) / step));
}

/** 바늘이 그 칸 안에서 어디쯤에 있는지(0 = 칸 시작 경계, 1 = 끝 경계). */
export function offsetAtPointer(rot: number, n: number): number {
  const step = sliceStep(n);
  const a = normalizeAngle(POINTER - rot) / step;
  return a - Math.min(n - 1, Math.floor(a));
}

/** 칸 안 멈춤 위치: 경계에서 떨어진 15~85% 사이. u는 0 이상 1 미만. */
export function pickOffset(u: number): number {
  return 0.15 + 0.7 * u;
}

export interface SpinPlan {
  readonly from: number;
  readonly to: number;
  readonly n: number;
  readonly target: number;
  readonly offset: number;
  readonly durationMs: number;
}

export interface SpinInput {
  /** 지금 바퀴 각도(라디안). 앞 회전이 멈춘 각도에서 이어서 돈다. */
  from: number;
  n: number;
  /** 미리 뽑아 둔 결과 칸 번호. */
  target: number;
  /** 칸 안 멈춤 위치(0 초과 1 미만). */
  offset: number;
  /** 최소 바퀴 수. 실제로는 turns 이상 turns+1 미만을 돈다. */
  turns?: number;
  durationMs?: number;
}

/** 목표 칸에서 멈추는 회전 계획. 늘 앞으로(시계 방향)만 돌고 0으로 되돌아가지 않는다. */
export function planSpin(input: SpinInput): SpinPlan {
  const { from, n, target, offset } = input;
  const turns = input.turns ?? 5;
  const durationMs = input.durationMs ?? 4500;
  const step = sliceStep(n);
  if (!Number.isFinite(from)) throw new RangeError(`from must be finite, got ${from}`);
  if (!Number.isInteger(target) || target < 0 || target >= n) throw new RangeError(`target out of range: ${target}`);
  if (!(offset > 0 && offset < 1)) throw new RangeError(`offset must be between 0 and 1, got ${offset}`);
  if (!Number.isInteger(turns) || turns < 0) throw new RangeError(`turns must be a non-negative integer, got ${turns}`);
  if (!(durationMs > 0)) throw new RangeError(`durationMs must be positive, got ${durationMs}`);
  // 바늘 아래에 바퀴 각도 (target + offset)·step이 오려면 회전 각도는 POINTER − 그 값.
  const base = POINTER - (target + offset) * step;
  const to = from + normalizeAngle(base - from) + turns * TAU;
  return { from, to, n, target, offset, durationMs };
}

/** 처음에 빠르고 끝에서 천천히 멈추는 곡선. t는 0..1. */
export function easeOutQuart(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - (1 - c) ** 4;
}

/** 진행률 t(0..1)에서의 바퀴 각도. */
export function rotationAt(plan: SpinPlan, t: number): number {
  if (t >= 1) return plan.to;
  return plan.from + (plan.to - plan.from) * easeOutQuart(t);
}
