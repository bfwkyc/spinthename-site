// 짝 정하기 화면의 동작(PairApp.astro가 붙인다). 명단과 결과는 저장하지 않는다(새로 고치면 예시 명단으로 돌아온다).
// 입력 칸 규칙은 돌림판과 같다(lib/items.ts parseItems). 나누기 규칙은 lib/groups.ts, 난수는 lib/random.ts다.
// 글자는 PairApp.astro가 #pair-strings JSON으로 실은 것(짝 정하기 문구만)을 읽는다. 여기서 i18n.ts를 가져오지 않는다.
import { parseItems } from '../lib/items.ts';
import { splitIntoGroups } from '../lib/groups.ts';
import { fmt, type PairStrings } from '../lib/text.ts';

/** 한 조 인원 선택: 숫자 버튼이거나 직접 입력. */
type Mode = number | 'custom';

function must<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`짝 정하기 화면에 #${id}가 없습니다`);
  return el as T;
}

function readStrings(): PairStrings {
  const el = document.getElementById('pair-strings');
  if (!el?.textContent) throw new Error('짝 정하기 화면에 문구(#pair-strings)가 없습니다');
  return JSON.parse(el.textContent) as PairStrings;
}

export function initPair(): void {
  const root = document.getElementById('pair');
  if (!root) return;

  const str = readStrings();
  const namesEl = must<HTMLTextAreaElement>('names');
  const countEl = must<HTMLElement>('names-count');
  const msgEl = must<HTMLElement>('names-msg');
  const customWrap = must<HTMLElement>('custom-wrap');
  const customEl = must<HTMLInputElement>('custom-size');
  const splitBtn = must<HTMLButtonElement>('split');
  const resultEl = must<HTMLElement>('result');
  const sizeButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('.pair-seg button[data-size]'));

  let mode: Mode = 2;

  function namesNow(): string[] {
    return parseItems(namesEl.value).items;
  }

  function updateCount(): void {
    countEl.textContent = fmt(str.pairCount, { n: namesNow().length });
  }

  function setMsg(text: string): void {
    msgEl.textContent = text;
  }

  function clearResult(): void {
    resultEl.replaceChildren();
  }

  function choose(next: Mode): void {
    mode = next;
    for (const b of sizeButtons) {
      const v = b.dataset.size === 'custom' ? 'custom' : Number(b.dataset.size);
      b.setAttribute('aria-pressed', String(v === next));
    }
    customWrap.hidden = next !== 'custom';
    if (next === 'custom') customEl.focus();
  }

  function render(groups: string[][]): void {
    const frag = document.createDocumentFragment();
    groups.forEach((members, i) => {
      const section = document.createElement('section');
      section.className = 'pair-group';
      const h = document.createElement('h3');
      h.textContent = fmt(str.pairGroup, { n: i + 1, m: members.length });
      const ul = document.createElement('ul');
      for (const m of members) {
        const li = document.createElement('li');
        li.textContent = m;
        ul.append(li);
      }
      section.append(h, ul);
      frag.append(section);
    });
    resultEl.replaceChildren(frag);
  }

  function split(): void {
    const names = namesNow();
    const n = names.length;
    updateCount();
    if (n < 2) {
      setMsg(str.pairNeedTwo);
      clearResult();
      return;
    }
    let k: number;
    if (mode === 'custom') {
      const raw = customEl.value.trim();
      const v = Number(raw);
      if (!/^\d+$/.test(raw) || v < 2 || v > n) {
        setMsg(fmt(str.pairBadSize, { n }));
        clearResult();
        customEl.focus();
        return;
      }
      k = v;
    } else {
      k = mode;
    }
    if (k > n) {
      setMsg(fmt(str.pairTooLarge, { n, k }));
      clearResult();
      return;
    }
    const groups = splitIntoGroups(names, k);
    render(groups);
    setMsg(fmt(str.pairDone, { g: groups.length }));
  }

  for (const b of sizeButtons) {
    b.addEventListener('click', () => {
      choose(b.dataset.size === 'custom' ? 'custom' : Number(b.dataset.size));
    });
  }
  namesEl.addEventListener('input', () => {
    updateCount();
    setMsg('');
  });
  splitBtn.addEventListener('click', split);
  updateCount();
}
