// 계산기 화면의 동작(CalcApp.astro가 붙인다). 기본 계산기와 퍼센트 계산기 두 쪽이 있고, 저장하지 않는다.
// 계산 규칙은 lib/calc.ts, 글자는 CalcApp.astro가 #calc-strings JSON으로 실은 이 쪽 언어 문구만 쓴다(i18n.ts를 가져오지 않는다).
import { evaluateExpression, formatNumber, formatPercentResult, formatResult, percentChange, percentOf, percentRate } from '../lib/calc.ts';
import { fmt, type CalcStrings } from '../lib/text.ts';
import { addHistoryEntry, clearHistory, formatHistoryLine, type HistoryList } from '../lib/calc-history.ts';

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

/**
 * 계산 기록 패널(기본 계산기). 기록은 이 화면의 메모리에만 두고 저장하지 않는다(페이지를 떠나면 사라진다).
 * 넓은 화면은 CSS가 패널을 항상 보이고, 좁은 화면은 토글로 여닫는다. 휴대폰 가로(짧은 높이)는 처음에 접어 둔다.
 */
function initHistory(): { add: (expr: string, result: string) => void } {
  const panel = document.getElementById('calc-history');
  const list = document.getElementById('calc-history-list');
  const toggle = document.getElementById('calc-history-toggle');
  const clear = document.getElementById('calc-history-clear');
  const close = document.getElementById('calc-history-close');
  const shortLandscape = window.matchMedia('(max-height: 500px) and (orientation: landscape)');

  let history: HistoryList = [];
  let open = !shortLandscape.matches;

  const paint = (): void => {
    panel?.classList.toggle('is-collapsed', !open);
    toggle?.setAttribute('aria-expanded', open ? 'true' : 'false');
  };

  const render = (): void => {
    if (!list) return;
    list.textContent = '';
    for (const entry of history) {
      const li = document.createElement('li');
      li.textContent = formatHistoryLine(entry);
      list.appendChild(li);
    }
  };

  toggle?.addEventListener('click', () => {
    open = !open;
    paint();
  });
  close?.addEventListener('click', () => {
    open = false;
    paint();
    toggle?.focus();
  });
  clear?.addEventListener('click', () => {
    history = clearHistory();
    render();
  });
  shortLandscape.addEventListener('change', (e) => {
    open = !e.matches;
    paint();
  });
  paint();

  return {
    add(expr: string, result: string): void {
      const next = addHistoryEntry(history, { expr, result });
      if (next === history) return; // 빈 식·빈 결과·바로 앞 기록과 같은 계산은 더하지 않는다.
      history = next;
      render();
    },
  };
}

function initBasic(str: CalcStrings): void {
  const expr = must<HTMLInputElement>('calc-expr');
  const result = must<HTMLElement>('calc-result');
  const msg = must<HTMLElement>('calc-msg');
  const history = initHistory();

  const clearValue = (): void => {
    result.textContent = '';
    msg.textContent = '';
  };

  // 입력할 때마다(show(false)) 식이 완성되면 결과를 보여 준다. 식이 아직 미완성(빈 식, 끝 연산자 등)이면 조용히 둔다.
  // 0 나누기와 범위 초과는 입력 도중에도 바로 알린다. =(show(true))는 모든 안내를 보여 준다.
  const show = (explicit: boolean): void => {
    msg.textContent = '';
    // 지수(1e3)와 숫자·기호 외의 글자(쉼표 포함)는 지우지 않는다. 다른 글자가 있으면 안내만 띄운다.
    const stripped = expr.value.replace(/([0-9.])[eE][+-]?\d*/g, '$1');
    if (/[^0-9.+\-*/()\s]/.test(stripped)) {
      result.textContent = '';
      msg.textContent = str.pctErrNumber;
      return;
    }
    const r = evaluateExpression(expr.value);
    if (r.ok) {
      const shown = formatResult(r.value);
      result.textContent = shown;
      // 기록은 =나 Enter로 계산이 성공했을 때만 남긴다(explicit). 입력 도중의 실시간 결과는 남기지 않는다.
      if (explicit) history.add(expr.value, shown);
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

/** 결과가 너무 커서 표시할 수 없는 경우(계산 한계 1000조 이상). */
function tooBig(v: number): boolean {
  return !Number.isFinite(v) || Math.abs(Number(v.toPrecision(15))) >= 1e15;
}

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
    // 글자·쉼표·가운데 마이너스는 안내한다. 덜 쓴 값(예: "-", "1e")은 조용히 둔다.
    const bad = (v: string): boolean => /[^0-9.eE+\-]/.test(v) || v.replace(/[eE][+-]/g, 'E').slice(1).includes('-');
    if (bad(av) || bad(bv)) {
      msg.textContent = str.pctErrNumber;
      return;
    }
    const plain = /^-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;
    if (!plain.test(av) || !plain.test(bv)) return;
    const x = Number(av);
    const y = Number(bv);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      msg.textContent = str.pctErrNumber;
      return;
    }
    if (mode === 'rate') {
      const r = percentRate(x, y);
      if (!r.ok) {
        msg.textContent = r.error === 'range' ? str.calcErrRange : str.pctErrTotal;
        return;
      }
      if (tooBig(r.value)) {
        msg.textContent = str.calcErrRange;
        return;
      }
      result.textContent = fmt(str.pctResultRate, { part: formatNumber(x), total: formatNumber(y), r: formatPercentResult(r.value) });
      return;
    }
    if (mode === 'of') {
      if (tooBig(percentOf(y, x))) {
        msg.textContent = str.calcErrRange;
        return;
      }
      result.textContent = fmt(str.pctResultOf, { p: formatNumber(y), a: formatNumber(x), r: formatPercentResult(percentOf(y, x)) });
      return;
    }
    if (tooBig(percentChange(x, y, dir))) {
      msg.textContent = str.calcErrRange;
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
