// 계산기 순수 함수. DOM, Astro, 언어 문구에 의존하지 않는다. eval이나 new Function을 쓰지 않는다.
// 식 계산은 재귀 하강 파서로 한다: 괄호 → 단항 마이너스 → 곱셈·나눗셈 → 덧셈·뺄셈(모두 왼쪽 우선).

export type EvalError = 'empty' | 'syntax' | 'divzero' | 'range';
export type EvalResult = { ok: true; value: number } | { ok: false; error: EvalError };

/** 결과 절댓값이 이 값 이상이면 정밀도 한계로 보고 range 처리한다. */
const LIMIT = 1e15;
/** 괄호·단항 마이너스 중첩 깊이 한계. 넘으면 syntax. */
const MAX_DEPTH = 200;

/**
 * 소수점과 천 단위 구분 기호. 계산은 항상 점 표기로 하고, 입력과 표시만 이 규칙으로 바꾼다.
 * 점 표기 언어는 DOT_STYLE, 쉼표 소수점 언어(vi, id)는 COMMA_STYLE을 쓴다.
 */
export type NumberStyle = { decimal: '.' | ','; group: ',' | '.' };
export const DOT_STYLE: NumberStyle = { decimal: '.', group: ',' };
export const COMMA_STYLE: NumberStyle = { decimal: ',', group: '.' };

/**
 * 입력을 점 표기로 바꾼다. 이 규칙이 소수점으로 쓰지 않는 구분 기호(점 언어의 쉼표, 쉼표 언어의 점)가 있으면 null.
 * 두 규칙 모두 천 단위 입력(쉼표나 점으로 묶은 수)은 받지 않는다.
 */
export function normalizeInput(src: string, style: NumberStyle = DOT_STYLE): string | null {
  const other = style.decimal === '.' ? ',' : '.';
  if (src.includes(other)) return null;
  return style.decimal === ',' ? src.replace(/,/g, '.') : src;
}

/**
 * 붙여넣은 글에서 천 단위 구분 기호로 묶인 숫자(예: 쉼표 언어의 "1.250,5", 점 언어의 "1,250.5")만 풀어
 * 이 규칙의 소수점 표기로 바꾼다. 묶인 숫자가 없으면 null(그대로 붙이면 된다).
 * 천 단위 구분 기호가 소수점이 될 수 없는 쪽(쉼표 언어의 점, 점 언어의 쉼표)만 바꾸므로 "1.2.3" 같은 글은 바꾸지 않고, 뒤에 거부 안내가 나온다.
 */
export function ungroupPasted(raw: string, style: NumberStyle = DOT_STYLE): string | null {
  const grouped =
    style.group === '.'
      ? /(?<![\d.,])\d{1,3}(?:\.\d{3})+(?:,\d+)?(?![\d.,])/g
      : /(?<![\d.,])\d{1,3}(?:,\d{3})+(?:\.\d+)?(?![\d.,])/g;
  let changed = false;
  const out = raw.replace(grouped, (m) => {
    changed = true;
    return m.split(style.group).join('');
  });
  return changed ? out : null;
}

/** 점 표기 숫자 문자열(예: 1234.5, -1230)을 소수점·천 단위 구분 기호에 맞게 바꾼다. 천 단위는 grouped일 때만 넣는다. */
function localize(s: string, style: NumberStyle, grouped: boolean): string {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) return s;
  const intPart = m[2] ?? '';
  const int = grouped ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, style.group) : intPart;
  return (m[1] ?? '') + int + (m[3] !== undefined ? style.decimal + m[3] : '');
}

type Op = '+' | '-' | '*' | '/' | '(' | ')';
type Token = { kind: 'num'; value: number } | { kind: 'op'; op: Op };
type Fail = { calcError: EvalError };

function fail(error: EvalError): Fail {
  return { calcError: error };
}

function isFail(e: unknown): e is Fail {
  return typeof e === 'object' && e !== null && 'calcError' in e;
}

/** 숫자 토큰 하나를 값으로 바꾼다. 소수점은 한 번만, 쉼표는 허용하지 않는다. */
function parseLiteral(raw: string): number {
  // 쉼표는 나라마다 뜻이 달라(천 단위 또는 소수점) 입력을 받지 않는다.
  if (raw.includes(',')) throw fail('syntax');
  if (!/^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(raw)) throw fail('syntax');
  const value = Number(raw);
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
      const m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(src.slice(i));
      if (!m) throw fail('syntax');
      out.push({ kind: 'num', value: parseLiteral(m[0]) });
      i += m[0].length;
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
    // 표시는 15자리로 맞추므로, 15자리로 반올림한 값이 한계에 닿는지로 판정한다(999999999999999.9 → 1,000조로 보이는 일을 막는다).
    if (!Number.isFinite(value) || Math.abs(Number(value.toPrecision(15))) >= LIMIT) return { ok: false, error: 'range' };
    return { ok: true, value };
  } catch (e) {
    if (isFail(e)) return { ok: false, error: e.calcError };
    throw e;
  }
}

/**
 * 표시용 문자열. 유효숫자 15자리로 맞추고, 지수 표기 없이 일반 소수로 쓴다. 끝 0은 정리, -0은 "0".
 * 천 단위 쉼표는 넣지 않는다.
 */
export function formatNumber(n: number, style: NumberStyle = DOT_STYLE): string {
  if (Number.isNaN(n)) return 'NaN';
  if (n === Infinity) return 'Infinity';
  if (n === -Infinity) return '-Infinity';
  const r = Number(n.toPrecision(15));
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
  return localize(sign + plain, style, false);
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

/** 전체의 몇 %: part ÷ total × 100. 0 나누기나 유한하지 않은 입력이면 divzero, 결과가 표현 범위를 넘으면 range. */
export function percentRate(
  part: number,
  total: number,
): { ok: true; value: number } | { ok: false; error: 'divzero' | 'range' } {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total === 0) {
    return { ok: false, error: 'divzero' };
  }
  const value = (part * 100) / total;
  if (!Number.isFinite(value)) return { ok: false, error: 'range' };
  return { ok: true, value };
}

/** 기본 계산기 결과: 천 단위 구분 기호를 붙인다(퍼센트 결과와 같은 표기). */
export function formatResult(n: number, style: NumberStyle = DOT_STYLE): string {
  return localize(formatNumber(n), style, true);
}

/** 퍼센트 결과: 소수 둘째 자리까지 반올림(0에서 먼 쪽으로). 부동소수점 오차는 15자리로 먼저 맞춘다. 천 단위 구분 기호를 붙인다. */
export function formatPercentResult(n: number, style: NumberStyle = DOT_STYLE): string {
  if (!Number.isFinite(n)) return formatNumber(n, style);
  const scaled = Number((n * 100).toPrecision(15));
  const roundedCents = scaled < 0 ? -Math.round(-scaled) : Math.round(scaled);
  const rounded = roundedCents / 100;
  if (rounded === 0) return '0';
  return localize(formatNumber(rounded), style, true);
}

/** 안내 문구 묶음(이 쪽 언어). number는 소수점 규칙이 안 맞는 글, 나머지는 계산 오류다. */
export type CalcMessages = Record<'number' | EvalError, string>;
/** 식 칸 글의 계산 결과: ok(값과 표시 글), msg(안내), quiet(입력 도중 덜 된 식이라 아무것도 안 보인다). */
export type InputOutcome = { kind: 'ok'; value: number; text: string } | { kind: 'msg'; msg: string } | { kind: 'quiet' };

/**
 * 식 칸의 글을 계산한다. 기본 계산기 화면과 돌림판 계산 창이 같이 쓴다.
 * 소수점 규칙이 안 맞는 글이나 지수·기호 밖의 글자는 안내한다. 입력 도중(explicit 아님)에는 식이 덜 되었을 때(빈 식, 끝 연산자) 조용히 둔다.
 */
export function calcInput(src: string, style: NumberStyle, explicit: boolean, msgs: CalcMessages): InputOutcome {
  const norm = normalizeInput(src, style);
  // 지수(1e3)는 허용한다. 그 밖의 글자(쉼표 포함)가 있으면 안내만 띄운다.
  const stripped = (norm ?? '').replace(/([0-9.])[eE][+-]?\d*/g, '$1');
  if (norm === null || /[^0-9.+\-*/()\s]/.test(stripped)) return { kind: 'msg', msg: msgs.number };
  const r = evaluateExpression(norm);
  if (r.ok) return { kind: 'ok', value: r.value, text: formatResult(r.value, style) };
  if (!explicit && (r.error === 'empty' || r.error === 'syntax')) return { kind: 'quiet' };
  return { kind: 'msg', msg: msgs[r.error] };
}

/** URL 매개변수 expr(예: ?expr=2/5*100)를 읽는다. 없거나, 비었거나, 200자를 넘거나, 허용하지 않는 글자가 있으면 null. 허용 글자는 숫자, 소수점, + - * / ( ), 공백. */
const EXPR_MAX_LENGTH = 200;
const EXPR_ALLOWED = /^[0-9.+\-*/()\s]+$/;
export function exprFromSearch(search: string): string | null {
  const raw = new URLSearchParams(search).get('expr');
  if (raw === null) return null;
  if (raw.length > EXPR_MAX_LENGTH) return null;
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  if (!EXPR_ALLOWED.test(trimmed)) return null;
  return trimmed;
}
