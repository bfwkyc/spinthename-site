// 짝 정하기 화면의 동작(PairApp.astro가 붙인다). 명단과 결과는 저장하지 않는다(새로 고치면 예시 명단으로 돌아온다).
// 입력 칸 규칙은 돌림판과 같다(lib/items.ts parseItems). 나누기 규칙은 lib/groups.ts, 난수는 lib/random.ts다.
import { parseItems } from '../lib/items.ts';
import { splitIntoGroups } from '../lib/groups.ts';

/** 한 조 인원 선택: 숫자 버튼이거나 직접 입력. */
type Mode = number | 'custom';

function must<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`짝 정하기 화면에 #${id}가 없습니다`);
  return el as T;
}

export function initPair(): void {
  const root = document.getElementById('pair');
  if (!root) return;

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
    countEl.textContent = `명단 ${namesNow().length}명`;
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
      h.textContent = `${i + 1}조 (${members.length}명)`;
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
      setMsg('명단에 두 명 이상 적어 주세요.');
      clearResult();
      return;
    }
    let k: number;
    if (mode === 'custom') {
      const raw = customEl.value.trim();
      const v = Number(raw);
      if (!/^\d+$/.test(raw) || v < 2 || v > n) {
        setMsg(`한 조 인원은 2명 이상 ${n}명 이하의 정수로 적어 주세요.`);
        clearResult();
        customEl.focus();
        return;
      }
      k = v;
    } else {
      k = mode;
    }
    if (k > n) {
      setMsg(`명단이 ${n}명이라 한 조 ${k}명으로 나눌 수 없습니다.`);
      clearResult();
      return;
    }
    const groups = splitIntoGroups(names, k);
    render(groups);
    setMsg(`${groups.length}개 조로 나눴습니다.`);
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
