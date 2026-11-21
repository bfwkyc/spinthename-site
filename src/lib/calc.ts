// 계산기 순수 함수. DOM, Astro, 언어 문구에 의존하지 않는다. eval이나 new Function을 쓰지 않는다.
// 식 계산은 재귀 하강 파서로 한다: 괄호 → 단항 마이너스 → 곱셈·나눗셈 → 덧셈·뺄셈(모두 왼쪽 우선).

export type EvalError = 'empty' | 'syntax' | 'divzero' | 'range';
export type EvalResult = { ok: true; value: number } | { ok: false; error: EvalError };

/** 결과 절댓값이 이 값 이상이면 정밀도 한계로 보고 range 처리한다. */
const LIMIT = 1e15;
/** 괄호·단항 마이너스 중첩 깊이 한계. 넘으면 syntax. */
const MAX_DEPTH = 200;

type Op = '+' | '-' | '*' | '/' | '(' | ')';
type Token = { kind: 'num'; value: number } | { kind: 'op'; op: Op };
type Fail = { calcError: EvalError };

function fail(error: EvalError): Fail {
  return { calcError: error };
}

function isFail(e: unknown): e is Fail {
  return typeof e === 'object' && e !== null && 'calcError' in e;
}

/** 숫자 토큰 하나를 값으로 바꾼다. 소수점은 한 번만, 천 단위 쉼표는 정해진 자리 묶음일 때만 허용. */
function parseLiteral(raw: string): number {
  const dot = raw.indexOf('.');
  const intPart = dot < 0 ? raw : raw.slice(0, dot);
  const rest = dot < 0 ? '' : raw.slice(dot);
  if (rest.includes(',')) throw fail('syntax');
  if (intPart.includes(',') && !/^\d{1,3}(,\d{3})+$/.test(intPart)) throw fail('syntax');
  const clean = raw.replace(/,/g, '');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(clean)) throw fail('syntax');
  const value = Number(clean);
  if (!Number.isFinite(value)) throw fail('range');
  return value;
}

function tokenize(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src.charAt(i);
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if ('+-*/()'.includes(ch)) {
      out.push({ kind: 'op', op: ch as Op });
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < src.length && /[0-9.,]/.test(src.charAt(j))) j++;
      out.push({ kind: 'num', value: parseLiteral(src.slice(i, j)) });
      i = j;
      continue;
    }
    throw fail('syntax');
  }
  return out;
}

function parse(tokens: Token[]): number {
  let pos = 0;
  let depth = 0;

  const enter = (): void => {
    depth++;
    if (depth > MAX_DEPTH) throw fail('syntax');
  };

  /** 다음 토큰이 ops 중 하나의 연산자이면 소비하고 그 문자를 돌려준다. */
  const takeOp = (ops: string): string | null => {
    const t = tokens[pos];
    if (t !== undefined && t.kind === 'op' && ops.includes(t.op)) {
      pos++;
      return t.op;
    }
    return null;
  };

  /** 중간 결과가 유한하지 않으면(예: Infinity − Infinity) range. */
  const finite = (v: number): number => {
    if (!Number.isFinite(v)) throw fail('range');
    return v;
  };

  const expr = (): number => {
    let v = term();
    let op = takeOp('+-');
    while (op !== null) {
      const r = term();
      v = finite(op === '+' ? v + r : v - r);
      op = takeOp('+-');
    }
    return v;
  };

  const term = (): number => {
    let v = unary();
    let op = takeOp('*/');
    while (op !== null) {
      const r = unary();
      if (op === '*') {
        v = finite(v * r);
      } else {
        if (r === 0) throw fail('divzero');
        v = finite(v / r);
      }
      op = takeOp('*/');
    }
    return v;
  };

  /** 단항 마이너스는 숫자·괄호 앞에서만 허용. 단항 플러스는 허용하지 않는다. */
  const unary = (): number => {
    if (takeOp('-') !== null) {
      enter();
      const v = unary();
      depth--;
      return -v;
    }
    return primary();
  };

  const primary = (): number => {
    const t = tokens[pos];
    if (t === undefined) throw fail('syntax');
    if (t.kind === 'num') {
      pos++;
      return t.value;
    }
    if (t.op !== '(') throw fail('syntax');
    pos++;
    enter();
    const v = expr();
    if (takeOp(')') === null) throw fail('syntax');
    depth--;
    return v;
  };

  const value = expr();
  // 남은 토큰이 있으면(닫는 괄호 과잉, 숫자 두 개 연달아 등) syntax.
  if (pos !== tokens.length) throw fail('syntax');
  return value;
}

/** 식을 계산한다. 빈 식 empty, 잘못된 식 syntax, 0 나누기 divzero, 정밀도 한계 range. */
export function evaluateExpression(src: string): EvalResult {
  if (typeof src !== 'string') return { ok: false, error: 'syntax' };
  try {
    const tokens = tokenize(src);
    if (tokens.length === 0) return { ok: false, error: 'empty' };
    const value = parse(tokens);
    if (!Number.isFinite(value) || Math.abs(value) >= LIMIT) return { ok: false, error: 'range' };
    return { ok: true, value };
  } catch (e) {
    if (isFail(e)) return { ok: false, error: e.calcError };
    throw e;
  }
}

/**
 * 표시용 문자열. 유효숫자 12자리로 맞추고, 지수 표기 없이 일반 소수로 쓴다. 끝 0은 정리, -0은 "0".
 * 천 단위 쉼표는 넣지 않는다.
 */
export function formatNumber(n: number): string {
  if (Number.isNaN(n)) return 'NaN';
  if (n === Infinity) return 'Infinity';
  if (n === -Infinity) return '-Infinity';
  const r = Number(n.toPrecision(12));
  if (r === 0) return '0';
  const sign = r < 0 ? '-' : '';
  const [mant = "", expStr = ""] = Math.abs(r).toExponential().split("e");
  const digits = mant.replace('.', '');
  const exp = Number(expStr);
  let plain: string;
  if (exp >= 0) {
    const intLen = exp + 1;
    const intPart =
      digits.length >= intLen ? digits.slice(0, intLen) : digits + '0'.repeat(intLen - digits.length);
    const frac = digits.length > intLen ? digits.slice(intLen) : '';
    plain = frac ? `${intPart}.${frac}` : intPart;
  } else {
    plain = `0.${'0'.repeat(-exp - 1)}${digits}`;
  }
  if (plain.includes('.')) plain = plain.replace(/\.?0+$/, '');
  return sign + plain;
}

/** 값의 몇 %: a의 p% (= a × p ÷ 100). */
export function percentOf(p: number, a: number): number {
  return (a * p) / 100;
}

/** 얼마나 늘리거나 줄였나: up이면 a × (1 + p/100), down이면 a × (1 − p/100). 같은 값을 정수 곱셈으로 먼저 계산해 오차를 줄인다. */
export function percentChange(a: number, p: number, dir: 'up' | 'down'): number {
  if (dir === 'up') return (a * (100 + p)) / 100;
  if (dir === 'down') return (a * (100 - p)) / 100;
  return NaN;
}

/** 전체의 몇 %: part ÷ total × 100. 0 나누기나 유한하지 않은 값이면 divzero. */
export function percentRate(
  part: number,
  total: number,
): { ok: true; value: number } | { ok: false; error: 'divzero' } {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total === 0) {
    return { ok: false, error: 'divzero' };
  }
  const value = (part * 100) / total;
  if (!Number.isFinite(value)) return { ok: false, error: 'divzero' };
  return { ok: true, value };
}

/** 소수 둘째 자리까지 반올림(0에서 먼 쪽으로). 부동소수점 오차는 12자리로 먼저 맞춘다. 천 단위 쉼표를 넣는다. */
export function formatPercentResult(n: number): string {
  if (!Number.isFinite(n)) return formatNumber(n);
  const scaled = Number((n * 100).toPrecision(12));
  const roundedCents = scaled < 0 ? -Math.round(-scaled) : Math.round(scaled);
  const rounded = roundedCents / 100;
  if (rounded === 0) return '0';
  return addThousands(formatNumber(rounded));
}

function addThousands(s: string): string {
  const m = /^(-?)(\d+)(\.\d+)?$/.exec(s);
  if (!m) return s;
  const grouped = (m[2] ?? "").replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (m[1] ?? "") + grouped + (m[3] ?? '');
}
