// 계산기 화면의 동작(CalcApp.astro가 붙인다). 기본 계산기와 퍼센트 계산기 두 쪽이 있고, 저장하지 않는다.
// 계산 규칙은 lib/calc.ts, 글자는 CalcApp.astro가 #calc-strings JSON으로 실은 이 쪽 언어 문구만 쓴다(i18n.ts를 가져오지 않는다).
import { evaluateExpression, formatNumber, formatPercentResult, percentChange, percentOf, percentRate } from '../lib/calc.ts';
import { fmt, type CalcStrings } from '../lib/text.ts';

function must<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`계산기 화면에 #${id}가 없습니다`);
  return el as T;
}

function readStrings(): CalcStrings {
  const el = document.getElementById('calc-strings');
  if (!el?.textContent) throw new Error('계산기 화면에 문구(#calc-strings)가 없습니다');
  return JSON.parse(el.textContent) as CalcStrings;
}

/** 식 칸에 넣을 수 있는 글자: 숫자, 소수점, 사칙 연산자, 괄호, 공백. 다른 글자는 바로 지운다. */
const ALLOWED = /[^0-9.+\-*/()\s,]/g;

/** 칸의 커서 자리에 글자를 넣고 커서를 그 뒤로 옮긴다. */
function insertAt(el: HTMLInputElement, text: string): void {
  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? start;
  el.value = el.value.slice(0, start) + text + el.value.slice(end);
  const pos = start + text.length;
  el.setSelectionRange(pos, pos);
  el.focus();
  el.dispatchEvent(new Event('input', { bubbles: true })); // 키보드 입력과 같게, 실시간 계산이 돌도록
}

/** 커서 앞 한 글자를 지운다(선택이 있으면 선택을 지운다). */
function backspaceAt(el: HTMLInputElement): void {
  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? start;
  if (start !== end) {
    insertAt(el, '');
    return;
  }
  if (start === 0) return;
  el.value = el.value.slice(0, start - 1) + el.value.slice(end);
  el.setSelectionRange(start - 1, start - 1);
  el.focus();
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

function initBasic(str: CalcStrings): void {
  const expr = must<HTMLInputElement>('calc-expr');
  const result = must<HTMLElement>('calc-result');
  const msg = must<HTMLElement>('calc-msg');

  const clearValue = (): void => {
    result.textContent = '';
    msg.textContent = '';
  };

  // 입력할 때마다(show(false)) 식이 완성되면 결과를 보여 준다. 식이 아직 미완성(빈 식, 끝 연산자 등)이면 조용히 둔다.
  // 0 나누기와 범위 초과는 입력 도중에도 바로 알린다. =(show(true))는 모든 안내를 보여 준다.
  const show = (explicit: boolean): void => {
    msg.textContent = '';
    // 쉼표는 지우지 않고 받지 않는다(쉼표를 소수점으로 읽는 나라가 있어 2,5가 25가 되는 일을 막는다).
    if (expr.value.includes(',')) {
      result.textContent = '';
      msg.textContent = str.pctErrNumber;
      return;
    }
    const r = evaluateExpression(expr.value);
    if (r.ok) {
      result.textContent = formatNumber(r.value);
      return;
    }
    result.textContent = '';
    if (!explicit && (r.error === 'empty' || r.error === 'syntax')) return;
    const text: Record<string, string> = {
      empty: str.calcErrEmpty,
      syntax: str.calcErrSyntax,
      divzero: str.calcErrDivZero,
      range: str.calcErrRange,
    };
    msg.textContent = text[r.error] ?? str.calcErrSyntax;
  };
  const calc = (): void => show(true);

  expr.addEventListener('input', () => {
    const clean = expr.value.replace(ALLOWED, '');
    if (clean !== expr.value) expr.value = clean;
    show(false);
  });

  expr.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      calc();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      expr.value = '';
      clearValue();
    }
  });

  for (const b of document.querySelectorAll<HTMLButtonElement>('#calc-keys button')) {
    b.addEventListener('click', () => {
      const action = b.dataset.action;
      if (action === 'equals') calc();
      else if (action === 'clear') {
        expr.value = '';
        clearValue();
        expr.focus();
      } else if (action === 'back') {
        backspaceAt(expr);
      } else if (b.dataset.insert !== undefined) {
        insertAt(expr, b.dataset.insert);
      }
    });
  }
}

type PctMode = 'of' | 'change' | 'rate';
type PctDir = 'up' | 'down';

function initPercent(str: CalcStrings): void {
  const a = must<HTMLInputElement>('pct-a');
  const b = must<HTMLInputElement>('pct-b');
  const aLabel = must<HTMLElement>('pct-a-label');
  const bLabel = must<HTMLElement>('pct-b-label');
  const result = must<HTMLElement>('pct-result');
  const msg = must<HTMLElement>('pct-msg');
  const dirSeg = must<HTMLElement>('pct-dir');

  let mode: PctMode = 'of';
  let dir: PctDir = 'up';

  const press = (group: ParentNode, attr: 'mode' | 'dir', value: string): void => {
    for (const btn of group.querySelectorAll<HTMLButtonElement>(`button[data-${attr}]`)) {
      btn.setAttribute('aria-pressed', btn.dataset[attr] === value ? 'true' : 'false');
    }
  };

  /** 방식에 맞게 입력 칸 이름을 바꾼다. 몇 %인지는 부분·전체 순서, 나머지는 값·퍼센트 순서. */
  const labels = (): void => {
    if (mode === 'rate') {
      aLabel.textContent = str.pctFieldPart;
      bLabel.textContent = str.pctFieldTotal;
    } else {
      aLabel.textContent = str.pctFieldValue;
      bLabel.textContent = str.pctFieldPercent;
    }
    dirSeg.hidden = mode !== 'change';
  };

  const compute = (): void => {
    result.textContent = '';
    msg.textContent = '';
    const av = a.value.trim();
    const bv = b.value.trim();
    // 빈 칸이 있으면 결과를 숨긴다(입력 도중의 안내 문구를 띄우지 않는다).
    if (av === '' || bv === '') return;
    // 쉼표와 숫자 외 글자(1e3, 0x1F 같은 표기 포함)는 받지 않는다. 기본 계산기와 같은 규칙.
    const plain = /^-?(\d+\.?\d*|\.\d+)$/;
    if (!plain.test(av) || !plain.test(bv)) {
      msg.textContent = str.pctErrNumber;
      return;
    }
    const x = Number(av);
    const y = Number(bv);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      msg.textContent = str.pctErrNumber;
      return;
    }
    if (mode === 'rate') {
      const r = percentRate(x, y);
      if (!r.ok) {
        msg.textContent = str.pctErrTotal;
        return;
      }
      result.textContent = fmt(str.pctResultRate, { part: formatNumber(x), total: formatNumber(y), r: formatPercentResult(r.value) });
      return;
    }
    if (mode === 'of') {
      result.textContent = fmt(str.pctResultOf, { p: formatNumber(y), a: formatNumber(x), r: formatPercentResult(percentOf(y, x)) });
      return;
    }
    const r = formatPercentResult(percentChange(x, y, dir));
    const template = dir === 'up' ? str.pctResultUp : str.pctResultDown;
    result.textContent = fmt(template, { p: formatNumber(y), a: formatNumber(x), r });
  };

  for (const btn of document.querySelectorAll<HTMLButtonElement>('#pct-modes button')) {
    btn.addEventListener('click', () => {
      mode = (btn.dataset.mode as PctMode) ?? 'of';
      press(document.getElementById('pct-modes') as HTMLElement, 'mode', mode);
      labels();
      compute();
    });
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('#pct-dir button')) {
    btn.addEventListener('click', () => {
      dir = btn.dataset.dir === 'down' ? 'down' : 'up';
      press(dirSeg, 'dir', dir);
      compute();
    });
  }
  a.addEventListener('input', compute);
  b.addEventListener('input', compute);
  labels();
}

export function initCalc(): void {
  const root = document.getElementById('calc');
  if (!root) return;
  const str = readStrings();
  if (root.dataset.kind === 'percent') initPercent(str);
  else initBasic(str);
}
