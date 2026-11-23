// 화면 동작: 입력 → 돌림판 그리기 → 돌리기 → 뽑힌 칸 표시와 결과 창 → 기록.
// 공유 링크, 이 브라우저에 저장, 소리, 전체 화면, 움직임 줄이기도 여기서 붙인다.

import { TAU, indexAtPointer, normalizeAngle, pickOffset, planSpin, rotationAt, type SpinPlan } from '../lib/geometry.ts';
import { countText, fmt, type Strings } from '../lib/text.ts';
import { MAX_ITEMS, MAX_LABEL, itemsToText, parseItems, removeLine, shuffleRows, swapTwoDifferentRows, type ParsedItems } from '../lib/items.ts';
import { randomFraction, randomIndex, shuffledIndices } from '../lib/random.ts';
import { LONG_LINK, decodeShare, prepareShare, shareUrl } from '../lib/share.ts';
import { createConfetti } from '../lib/confetti.ts';
import { probabilityLines, winnerPercent } from '../lib/probability.ts';
import { COMMA_STYLE, DOT_STYLE, calcInput, exprFromSearch, type NumberStyle } from '../lib/calc.ts';
import { createSound, createTickGate } from '../lib/sound.ts';
import { PREV_PAIR, getStore, itemsKey, loadItemsText, loadPrefs, loadPrevList, saveItemsText, savePrefs, swapPrevList, type HistoryOrder, type Motion, type PrevKind, type PrevList } from '../lib/storage.ts';
import { drawWheel } from '../lib/wheel.ts';

const SPIN_MS = 4500;
const TURNS = 5;
/** 결과 창은 바퀴가 멈춘 뒤 조금 있다가 띄운다(뽑힌 칸 표시가 먼저 보이게). */
const ANNOUNCE_DELAY_MS = 150;
/** 도는 중에 다시 누르면 바로 결과를 보인다. 돌리기 시작 직후의 누름은 더블클릭일 수 있어 이만큼 무시한다. */
const SKIP_GUARD_MS = 500;
const RENDER_DEBOUNCE_MS = 120;
const SAVE_DEBOUNCE_MS = 300;
const HISTORY_MAX = 50;
/** 결과 창 이름(글자 수, 눈에 보이는 글자가 아니라 코드 포인트로 센다): 이보다 길면 창을 넓히고 글자를 작게(is-long). */
const NAME_LONG = 20;
/**
 * 결과 창은 이름 길이만큼 세로로 길어진다(화면 높이 − 16px까지, global.css). 그래도 넘치면 글자를 1px씩 줄이되
 * 이 크기(css px) 아래로는 줄이지 않고, 그때만 이름 칸 안을 스크롤한다(2026-11-18 사용자 결정 "15px까지 줄여도 안 들어가는 경우에만").
 */
const NAME_MIN_PX = 15;

type Source = 'default' | 'saved' | 'shared';
type Phase = 'loading' | 'idle' | 'spinning';

function must<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el as T;
}

function mustPath(id: string): SVGPathElement {
  const el = document.querySelector<SVGPathElement>(`#${id}`);
  if (!el) throw new Error(`missing #${id}`);
  return el;
}

/** 서버(SpinApp.astro)가 이 쪽 언어의 문구만 JSON으로 실어 둔다. 모든 언어의 문구를 JS에 실으면 JS 예산을 넘긴다. */
function readStrings(): Strings {
  const el = document.getElementById('stn-strings');
  if (!el || !el.textContent) throw new Error('missing #stn-strings');
  return JSON.parse(el.textContent) as Strings;
}

function fontsReady(): Promise<void> {
  const ready = document.fonts?.ready;
  if (!ready) return Promise.resolve();
  // 글꼴 준비를 1초 넘게 기다리지는 않는다.
  return Promise.race([ready.then(() => undefined), new Promise<void>((r) => window.setTimeout(r, 1000))]);
}


function showFatal(s: Strings | null, err: unknown): void {
  console.error('[stn] could not start', err);
  const notice = document.getElementById('notice');
  // 문구를 못 읽은 경우에만 영어 문장을 쓴다.
  if (notice) notice.textContent = s ? s.loadFailed : 'Something went wrong while starting the wheel. Please reload the page.';
}

export function initApp(): void {
  let s: Strings | null = null;
  try {
    s = readStrings();
    start(s);
  } catch (err) {
    showFatal(s, err);
  }
}

function start(s: Strings): void {
  const root = must<HTMLElement>('app');
  // 목록 저장 이름: 홈은 하나, 용도 페이지는 페이지마다 따로(SpinApp의 data-list).
  const listKey = itemsKey(root.dataset.list);

  const canvas = must<HTMLCanvasElement>('wheel');
  const wheelBox = must<HTMLElement>('wheel-box');
  const tool = must<HTMLElement>('tool');
  const spinBtn = must<HTMLButtonElement>('spin');
  const spinLabel = must<HTMLElement>('spin-label');
  const dialog = must<HTMLDialogElement>('result-dialog');
  const resultName = must<HTMLElement>('result-name');
  const resultProb = must<HTMLElement>('result-prob');
  const spinAgainBtn = must<HTMLButtonElement>('spin-again');
  const closeBtn = must<HTMLButtonElement>('result-close');
  const removeBtn = must<HTMLButtonElement>('remove-winner');
  const resultConfetti = createConfetti(must<HTMLCanvasElement>('result-confetti'), dialog);
  const mark = must<HTMLElement>('winner-mark');
  const markDim = mustPath('winner-dim');
  const markEdge = mustPath('winner-edge');
  const soundBtn = must<HTMLButtonElement>('sound');
  const motionBtn = must<HTMLButtonElement>('motion');
  const fsBtn = must<HTMLButtonElement>('fullscreen');
  const shareBtn = must<HTMLButtonElement>('share');
  const shareStatus = must<HTMLElement>('share-status');
  const shareFallback = must<HTMLElement>('share-fallback');
  const shareUrlInput = must<HTMLInputElement>('share-url');
  const noticeEl = must<HTMLElement>('notice');
  const useSavedBtn = must<HTMLButtonElement>('use-saved');
  const undoEditBtn = must<HTMLButtonElement>('undo-edit');
  // 항목 칸 제목 오른쪽 버튼(섞기·목록 지우기). 돌림판이 있는 모든 페이지에 있다(SpinApp.astro).
  const shuffleBtn = document.getElementById('shuffle-list') as HTMLButtonElement | null;
  const clearListBtn = must<HTMLButtonElement>('clear-list');
  const textarea = must<HTMLTextAreaElement>('items');
  const countEl = must<HTMLElement>('items-count');
  const probEl = must<HTMLElement>('items-prob');
  // 확률 줄의 "계산 보기" 창(SpinApp.astro #inline-calc). 여기서 계산해도 돌린 기록에는 더하지 않는다.
  const inlinePanel = must<HTMLElement>('inline-calc');
  const inlineTitle = must<HTMLElement>('inline-calc-title');
  const inlineClose = must<HTMLButtonElement>('inline-calc-close');
  const inlineExpr = must<HTMLInputElement>('inline-calc-expr');
  const inlineResult = must<HTMLElement>('inline-calc-result');
  const inlineMsg = must<HTMLElement>('inline-calc-msg');
  const inlineFull = must<HTMLAnchorElement>('inline-calc-full');
  /** 창을 연 "계산 보기" 링크. 창을 닫으면 초점을 여기로 돌린다. */
  let inlineOpener: HTMLAnchorElement | null = null;
  const msgEl = must<HTMLElement>('items-msg');
  const labelsNote = must<HTMLElement>('labels-note');
  const saveNote = must<HTMLElement>('save-note');
  const historyList = must<HTMLOListElement>('history');
  const historyEmpty = must<HTMLElement>('history-empty');
  const historyOrderGroup = must<HTMLElement>('history-order');
  const historyOrderBtns = [...historyOrderGroup.querySelectorAll<HTMLButtonElement>('button[data-order]')];
  const clearHistoryBtn = must<HTMLButtonElement>('clear-history');
  const undoClearBtn = must<HTMLButtonElement>('undo-clear');
  const historyStatus = must<HTMLElement>('history-status');
  // 서버가 그려 둔 언어 링크들(다른 언어의 같은 페이지, 넓은 화면용과 좁은 화면용 두 벌, 모두 data-lang-link).
  // 공유 목록을 보는 동안에는 각 링크 뒤에 # 부분을 붙인다.
  const langLinks = [...document.querySelectorAll<HTMLAnchorElement>('a[data-lang-link]')].map((a) => ({ a, base: a.getAttribute('href') ?? '/' }));

  const store = getStore();
  const sound = createSound();
  const gate = createTickGate();
  const sampleText = textarea.value;

  const state = {
    parsed: parseItems(sampleText) as ParsedItems,
    /** 목록이 바뀔 때마다 늘어난다. 미리 만든 공유 링크가 지금 목록 것인지 확인할 때 쓴다. */
    version: 0,
    source: 'default' as Source,
    phase: 'loading' as Phase,
    rotation: 0,
    plan: null as SpinPlan | null,
    t0: 0,
    raf: 0,
    announceTimer: 0,
    result: null as { index: number; label: string } | null,
    history: [] as string[],
    /** 지운 기록. "되돌리기"로 되살릴 수 있고, 다음에 돌리면 버린다(시간 제한은 두지 않는다). */
    cleared: null as string[] | null,
    /** 되돌리기용으로 저장해 둔 바로 앞 목록(저장 항목 안의 prev). */
    prev: null as PrevList | null,
    prefs: loadPrefs(store),
    spins: 0,
    /** 한 번에 뽑기를 누른 횟수(발표 순서 페이지, 시험이 본다). */
    picks: 0,
    lastMsg: '',
    saveFailedShown: false,
    savePending: false,
    /** 돌리는 중에 주소의 # 부분이 바뀌면 끝난 뒤에 처리한다. */
    hashPending: false,
    share: null as { version: number; hash: string; ok: boolean } | null,
  };

  let renderTimer = 0;
  let renderPending = false;
  let saveTimer = 0;
  let lastSize = -1;
  let lastDpr = -1;

  const items = (): readonly string[] => state.parsed.items;
  // 기기의 움직임 줄이기 설정은 보지 않는다(2026-11-21 사용자 결정). 저장된 선택이 없으면 움직임은 켜짐이다.
  const systemMotion = (): Motion => 'full';
  const effectiveMotion = (): Motion => state.prefs.motion ?? systemMotion();

  function setRotation(rad: number): void {
    canvas.style.transform = `rotate(${rad}rad)`;
  }

  // ---------- 그리기 ----------

  function render(): void {
    renderPending = false;
    window.clearTimeout(renderTimer);
    const size = wheelBox.clientWidth;
    const dpr = window.devicePixelRatio || 1;
    const info = drawWheel(canvas, items(), size, dpr);
    lastSize = size;
    lastDpr = dpr;
    const n = items().length;
    canvas.setAttribute('aria-label', n === 0 ? s.wheelEmpty : fmt(countText(n, s.wheelLabel, s.wheelLabelOne), { n }));
    labelsNote.hidden = !info || info.labels || n === 0;
    if (info) document.dispatchEvent(new CustomEvent('stn:render', { detail: info }));
    refreshShare();
  }

  function scheduleRender(delay = RENDER_DEBOUNCE_MS): void {
    renderPending = true;
    window.clearTimeout(renderTimer);
    renderTimer = window.setTimeout(render, delay);
  }

  function onResize(): void {
    const size = wheelBox.clientWidth;
    const dpr = window.devicePixelRatio || 1;
    if (size !== lastSize || dpr !== lastDpr) scheduleRender(0);
  }

  function watchDpr(): void {
    const mq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    mq.addEventListener(
      'change',
      () => {
        onResize();
        watchDpr();
      },
      { once: true },
    );
  }

  // ---------- 공유 링크(미리 만들어 둔다) ----------

  /**
   * 목록이 바뀌면 공유 링크를 미리 만들고, 받는 쪽이 열 수 있는지 확인해 둔다.
   * 누르는 순간에 바로 복사해야 Safari가 사용자 동작으로 인정하므로 미리 만든다.
   */
  function refreshShare(): void {
    const version = state.version;
    const list = items();
    if (list.length === 0) {
      state.share = null;
      return;
    }
    prepareShare(list)
      .then((r) => {
        if (version === state.version) state.share = { version, ...r };
      })
      .catch((err) => console.error('[stn] could not prepare the share link', err));
  }

  // ---------- 항목 ----------

  /** 뽑힐 확률 줄(글)을 항목 칸 아래에 다시 그린다. updateCounts가 목록이 바뀔 때마다 부른다. */
  function renderProb(): void {
    const lines = probabilityLines(state.parsed.items);
    // 계산 보기 링크가 가는 기본 계산기 주소(이 언어의 쪽, SpinApp.astro가 data-calc-path로 준다).
    const calcPath = probEl.dataset.calcPath ?? '';
    probEl.replaceChildren(
      ...lines.map((line) => {
        const p = document.createElement('p');
        const text = document.createElement('span');
        text.textContent = fmt(s[line.key], line.vars);
        if (line.formula && calcPath) {
          // 식은 숫자와 / * 만 있어서 주소에 그대로 넣는다. 계산기 쪽이 ?expr= 을 읽어 칸을 채운다.
          p.className = 'count prob-row';
          const a = document.createElement('a');
          a.className = 'prob-calc';
          a.href = `${calcPath}?expr=${line.formula}`;
          a.target = '_blank';
          a.rel = 'noopener';
          a.textContent = s.probCalc;
          // 누르면 새 탭 대신 이 화면 안의 계산 창을 연다(주소는 링크로 남아 있어 스크립트가 없으면 계산기 쪽이 열린다).
          a.addEventListener('click', (e) => {
            e.preventDefault();
            const line0 = text.textContent ?? '';
            // 이름은 첫 콜론(: 또는 중국어의 ：) 앞 부분이다. 예: "재무팀(2줄): 50%" → "재무팀(2줄)".
            const cut = line0.search(/[:：]/);
            openInlineCalc(a, (cut >= 0 ? line0.slice(0, cut) : line0).trim());
          });
          p.append(text, a);
        } else {
          p.className = 'count';
          p.append(text);
        }
        return p;
      }),
    );
    probEl.hidden = lines.length === 0;
  }

  /** 계산 창에 쓰는 소수점 규칙: SpinApp.astro가 #items-prob의 data-decimal로 준다(vi, id는 쉼표). */
  function inlineStyle(): NumberStyle {
    return probEl.dataset.decimal === ',' ? COMMA_STYLE : DOT_STYLE;
  }

  /** 계산 보기 링크를 누르면 식(링크 주소의 expr 값)을 채우고 창을 연다. 두 번째 줄의 링크를 누르면 같은 창을 바꾼다. */
  function openInlineCalc(link: HTMLAnchorElement, name: string): void {
    inlineOpener = link;
    inlineTitle.textContent = fmt(s.probInlineTitle, { name });
    inlineExpr.value = exprFromSearch(new URL(link.href).search) ?? '';
    inlinePanel.hidden = false;
    inlineRecalc(true);
    // 제목으로 초점을 옮긴다(입력 칸으로 옮기면 휴대폰에서 키보드가 바로 올라온다). Tab으로 식 칸에 간다.
    inlineTitle.focus();
  }

  /**
   * 창 안의 식을 다시 계산한다. 계산기 화면(client/calc.ts initBasic)과 같은 규칙이다.
   * 입력 도중(explicit 아님)에는 식이 덜 되었을 때(빈 식, 끝 연산자) 안내를 띄우지 않는다.
   */
  function inlineRecalc(explicit: boolean): void {
    inlineFull.href = `${probEl.dataset.calcPath ?? ''}?expr=${encodeURIComponent(inlineExpr.value)}`;
    const o = calcInput(inlineExpr.value, inlineStyle(), explicit, {
      number: s.pctErrNumber,
      empty: s.calcErrEmpty,
      syntax: s.calcErrSyntax,
      divzero: s.calcErrDivZero,
      range: s.calcErrRange,
    });
    inlineResult.textContent = o.kind === 'ok' ? o.text : '';
    inlineMsg.textContent = o.kind === 'msg' ? o.msg : '';
  }

  function updateCounts(): void {
    const p = state.parsed;
    const n = p.items.length;
    countEl.textContent = fmt(s.count, { n, max: MAX_ITEMS });
    root.dataset.n = String(n);
    renderProb();
    const parts: string[] = [];
    if (p.overflow > 0) parts.push(fmt(countText(p.overflow, s.msgOverflow, s.msgOverflowOne), { max: MAX_ITEMS, extra: p.overflow }));
    if (p.truncated > 0) parts.push(fmt(s.msgTruncated, { len: MAX_LABEL }));
    if (n === 0) parts.push(s.msgEmpty);
    const msg = parts.join(' ');
    if (msg !== state.lastMsg) {
      msgEl.textContent = msg;
      state.lastMsg = msg;
    }
  }

  /** 지난 결과를 지운다. 목록이 바뀌면 바늘 아래 칸과 결과가 어긋나지 않게 결과 창과 뽑힌 칸 표시도 지운다. */
  function clearResult(): void {
    state.result = null;
    removeBtn.hidden = true;
    window.clearTimeout(state.announceTimer);
    if (dialog.open) dialog.close();
    resultName.textContent = '';
    resultProb.textContent = '';
    resultProb.hidden = true;
    mark.hidden = true;
  }

  /** 뽑힌 칸만 밝게 둔다: 다른 칸을 덮는 막과 뽑힌 칸 테두리를 바퀴와 같은 각도로 돌린다. 칸이 하나면 하지 않는다. */
  function showWinner(index: number, n: number): void {
    if (n < 2) return;
    const step = TAU / n;
    const a0 = index * step;
    const a1 = a0 + step;
    const at = (a: number, r = 1): string => `${(r * Math.cos(a)).toFixed(5)} ${(r * Math.sin(a)).toFixed(5)}`;
    // 다른 칸 전체: 뽑힌 칸 끝에서 시계 방향으로 돌아 시작까지(칸이 셋 이상이면 반 바퀴보다 큰 호).
    markDim.setAttribute('d', `M0 0L${at(a1)}A1 1 0 ${n > 2 ? 1 : 0} 1 ${at(a0)}Z`);
    // 테두리는 가장자리에서 잘리지 않게 조금 안쪽에 긋는다.
    markEdge.setAttribute('d', `M0 0L${at(a0, 0.985)}A0.985 0.985 0 0 1 ${at(a1, 0.985)}Z`);
    mark.style.transform = canvas.style.transform;
    mark.hidden = false;
  }

  /**
   * 이름 칸이 몇 px 넘쳐도 다 보인 것으로 본다. 글꼴의 위아래가 줄 높이보다 조금 커서(60px 글자에서 약 4px),
   * 다 들어간 이름도 scrollHeight가 clientHeight보다 조금 크다. 한 줄의 일부가 잘릴 만큼은 아니다.
   */
  function nameOverflow(): number {
    const px = parseFloat(getComputedStyle(resultName).fontSize);
    return resultName.scrollHeight - resultName.clientHeight - Math.max(2, px * 0.1);
  }

  /**
   * 결과 창은 이름 길이만큼 세로로 길어지고(화면 높이 − 16px까지, global.css), 그래도 이름이 넘치면 글자를 1px씩 줄인다.
   * NAME_MIN_PX로도 넘치면 그때만 이름 칸 안을 스크롤한다(is-scroll). 창이 열려 있어야 잴 수 있다.
   */
  function fitResultName(): void {
    resultName.style.fontSize = '';
    resultName.classList.remove('is-scroll', 'at-end');
    resultName.scrollTop = 0;
    let px = parseFloat(getComputedStyle(resultName).fontSize);
    while (px > NAME_MIN_PX && nameOverflow() > 0) {
      px -= 1;
      resultName.style.fontSize = `${px}px`;
    }
    resultName.classList.toggle('is-scroll', nameOverflow() > 0);
    markNameEnd();
  }

  /** 스크롤하는 이름은 끝까지 내리면 아래쪽 흐림을 없앤다. */
  function markNameEnd(): void {
    resultName.classList.toggle('at-end', nameOverflow() - resultName.scrollTop <= 0);
  }

  /** 결과 창을 띄우고 초점을 "다시 돌리기"에 둔다. 이름이 길면 창을 넓히고, 이름이 다 보이게 창을 길게(모자라면 글자를 작게) 한다. */
  function showResult(label: string): void {
    const bdi = document.createElement('bdi');
    bdi.textContent = label;
    resultName.replaceChildren(bdi);
    // 뽑힌 항목이 뽑힐 확률 한 줄(이름 아래). 목록에 없으면 줄을 비운다.
    const pct = winnerPercent(items(), label);
    resultProb.textContent = pct === null ? '' : fmt(s.probWinner, { p: pct });
    resultProb.hidden = pct === null;
    const chars = Array.from(label).length;
    resultName.classList.toggle('is-long', chars > NAME_LONG);
    dialog.classList.toggle('has-long-name', chars > NAME_LONG);
    if (!dialog.open) dialog.showModal();
    fitResultName();
    spinAgainBtn.focus();
    // 색종이는 움직임이 켜져 있을 때만(움직임 줄이기 버튼의 설정. 기본값은 켜짐이고 기기 설정은 보지 않는다).
    if (effectiveMotion() === 'full') resultConfetti.play();
  }

  function applyText(text: string, now = false): void {
    state.parsed = parseItems(text);
    state.version++;
    state.share = null;
    updateCounts();
    if (now) render();
    else scheduleRender();
  }

  function updateLangLink(): void {
    for (const l of langLinks) l.a.href = state.source === 'shared' && location.hash ? l.base + location.hash : l.base;
  }

  function stripHash(): void {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    updateLangLink();
  }

  function persist(): void {
    window.clearTimeout(saveTimer);
    state.savePending = false;
    const wasShared = state.source === 'shared';
    // 공유받은 목록을 고쳐 내 저장 목록을 덮어쓰기 직전에, 그때 저장돼 있던 내 목록을 바로 앞 목록으로 남긴다(되돌리기용).
    // 글이 같으면 잃는 것이 없으니 남기지 않고, 저장돼 있던 목록이 없어도 남길 것이 없다.
    let prev: PrevList | null | undefined;
    if (wasShared) {
      const old = loadItemsText(store, listKey);
      if (old !== null && old !== textarea.value) prev = { text: old, kind: 'mine' };
    }
    const ok = saveItemsText(store, textarea.value, listKey, prev);
    if (!ok && !state.saveFailedShown) {
      saveNote.hidden = false;
      state.saveFailedShown = true;
    }
    if (ok) state.prev = loadPrevList(store, listKey);
    state.source = 'saved';
    renderUndo();
    if (wasShared) {
      stripHash();
      noticeEl.textContent = s.noticeSharedEdited;
      useSavedBtn.hidden = true;
    }
    updateLangLink();
  }

  /** 되돌리기 버튼의 이름: 앞 목록 칸에 든 목록이 무엇인가(종류)에 따른다. */
  const UNDO_LABEL: Readonly<Record<PrevKind, string>> = {
    mine: s.undoSharedEdit,
    edited: s.redoSharedEdit,
    shuffle: s.undoShuffle,
    shuffled: s.redoShuffle,
    clear: s.undoClearList,
    cleared: s.redoClearList,
  };
  /** 맞바꾼 뒤 보이는 안내: 맞바꾼 뒤의 종류가 "다시 돌아가기" 쪽(edited·shuffled·cleared)이면 방금 되돌린 것이다. */
  const SWAPPED_NOTICE: Readonly<Record<PrevKind, string>> = {
    edited: s.noticeUndone,
    mine: s.noticeRedone,
    shuffled: s.noticeShuffleUndone,
    shuffle: s.noticeShuffleRedone,
    cleared: s.noticeClearUndone,
    clear: s.noticeClearRedone,
  };

  /** 되돌리기 버튼: 바로 앞 목록이 있고 공유받은 목록을 보는 중이 아닐 때만 보인다. 이름은 그 칸에 든 목록이 무엇인가에 따른다. */
  function renderUndo(): void {
    const p = state.prev;
    undoEditBtn.hidden = p === null || state.source === 'shared';
    if (p !== null) undoEditBtn.textContent = UNDO_LABEL[p.kind];
  }

  function schedulePersist(): void {
    window.clearTimeout(saveTimer);
    state.savePending = true;
    saveTimer = window.setTimeout(persist, SAVE_DEBOUNCE_MS);
  }

  /** 기다리는 저장이 있으면 지금 한다(공유 목록을 띄우기 전, 페이지를 떠날 때). */
  function flushSave(): void {
    if (state.savePending) persist();
  }

  function onEdit(): void {
    if (state.phase !== 'idle') return;
    clearResult();
    applyText(textarea.value);
    schedulePersist();
  }

  function showShared(parsed: ParsedItems): void {
    // 사용자가 방금 고친 자기 목록이 저장을 기다리고 있으면, 공유 목록으로 바꾸기 전에 먼저 저장한다.
    flushSave();
    textarea.value = itemsToText(parsed.items);
    state.source = 'shared';
    renderUndo();
    clearResult();
    noticeEl.textContent = s.noticeShared;
    useSavedBtn.hidden = loadItemsText(store, listKey) === null;
    updateLangLink();
  }

  // ---------- 섞기·목록 지우기 ----------

  /**
   * 입력 칸 글을 바로 바꿔 저장한다. 바꾸기 직전 목록은 바로 앞 목록(kind)으로 남겨 "되돌리기"로 되살릴 수 있다.
   * 공유받은 목록을 보는 중이면 보통 수정과 같이 처리한다: 내 저장 목록을 덮어쓰기 직전의 내 목록이 앞 목록('mine')으로 남고 안내가 나온다.
   */
  function replaceList(newText: string, kind: 'shuffle' | 'clear', notice: string): void {
    window.clearTimeout(saveTimer);
    state.savePending = false;
    const old = textarea.value;
    clearResult();
    textarea.value = newText;
    applyText(newText, true);
    if (state.source === 'shared') {
      persist();
      return;
    }
    const prev: PrevList = { text: old, kind };
    const ok = saveItemsText(store, newText, listKey, prev);
    if (!ok && !state.saveFailedShown) {
      saveNote.hidden = false;
      state.saveFailedShown = true;
    }
    // 저장하지 못해도 이 화면 안에서는 되돌릴 수 있게 앞 목록을 메모리에 둔다.
    state.prev = ok ? loadPrevList(store, listKey) : prev;
    state.source = 'saved';
    renderUndo();
    noticeEl.textContent = notice;
    updateLangLink();
  }

  /**
   * 섞기: 돌림판에 올라가는 줄끼리만 순서를 무작위로 바꾼다(항목마다 뽑힐 확률은 그대로). 순서가 그대로면 몇 번 다시 섞는다.
   * 그래도 그대로이고 글이 서로 다른 줄이 있으면 그 두 줄의 자리를 바꾼다(항목이 둘뿐일 때 약 0.1%로 일어나던 잘못된 안내를 막는다).
   * 글이 서로 다른 줄이 없을 때만 "다른 순서가 없다"는 안내가 나온다.
   */
  function shuffleList(): void {
    if (state.phase !== 'idle') return;
    const text = textarea.value;
    const parsed = parseItems(text);
    const n = parsed.items.length;
    if (n < 2) {
      noticeEl.textContent = s.noticeShuffleFew;
      return;
    }
    let next = text;
    for (let attempt = 0; attempt < 10 && next === text; attempt++) next = shuffleRows(text, parsed.lines, shuffledIndices(n));
    if (next === text) next = swapTwoDifferentRows(text, parsed.lines, randomIndex);
    if (next === text) {
      noticeEl.textContent = s.noticeShuffleNone;
      return;
    }
    replaceList(next, 'shuffle', s.noticeShuffled);
  }

  /** 목록 지우기: 입력 칸을 비운다. 저장된 목록도 비지만 바로 앞 목록으로 남아 "되돌리기"로 되살릴 수 있다. */
  function clearList(): void {
    if (state.phase !== 'idle') return;
    if (textarea.value === '') {
      textarea.focus();
      return;
    }
    replaceList('', 'clear', s.noticeCleared);
  }

  // ---------- 돌리기 ----------

  function spin(): void {
    // 도는 중에 다시 누르면(Enter·Space 포함) 바로 결과를 보인다. 시작 직후의 누름은 무시한다.
    if (state.phase === 'spinning') {
      if (performance.now() - state.t0 >= SKIP_GUARD_MS) finish(true);
      return;
    }
    if (state.phase !== 'idle') return;
    if (renderPending) render();
    const n = items().length;
    if (n === 0) {
      textarea.focus();
      return;
    }
    if (state.prefs.sound) sound.unlock();
    clearResult();
    forgetClearedHistory();

    const target = randomIndex(n);
    const plan = planSpin({
      from: state.rotation,
      n,
      target,
      offset: pickOffset(randomFraction()),
      turns: TURNS,
      durationMs: SPIN_MS,
    });
    state.plan = plan;

    if (effectiveMotion() === 'reduce') {
      finish(true);
      return;
    }

    state.phase = 'spinning';
    root.dataset.state = 'spinning';
    // 발표 순서 페이지: 도는 동안 두 버튼이 사라지므로(CSS) 초점이 거기 있었다면 돌림판으로 옮겨 초점을 잃지 않게 한다.
    if (document.activeElement instanceof HTMLElement && document.activeElement.closest('.order-actions')) spinBtn.focus();
    spinLabel.textContent = s.skip;
    textarea.readOnly = true;
    gate.prime(indexAtPointer(state.rotation, n));
    state.t0 = performance.now();
    state.raf = requestAnimationFrame(frame);
  }

  function frame(now: number): void {
    const plan = state.plan;
    if (!plan || state.phase !== 'spinning') return;
    const progress = Math.max(0, (now - state.t0) / plan.durationMs);
    if (progress >= 1) {
      finish(true);
      return;
    }
    const rot = rotationAt(plan, progress);
    setRotation(rot);
    if (state.prefs.sound && gate.check(now, indexAtPointer(rot, plan.n))) sound.tick();
    state.raf = requestAnimationFrame(frame);
  }

  function finish(withSound: boolean): void {
    const plan = state.plan;
    if (!plan) return;
    cancelAnimationFrame(state.raf);
    state.raf = 0;
    state.plan = null;

    state.rotation = normalizeAngle(plan.to);
    setRotation(state.rotation);
    const landed = indexAtPointer(state.rotation, plan.n);
    if (landed !== plan.target) console.error(`[stn] wheel stopped on ${landed} but the result is ${plan.target}`);

    const index = plan.target;
    const label = items()[index] ?? '';
    state.phase = 'idle';
    state.spins += 1;
    root.dataset.state = 'idle';
    root.dataset.resultIndex = String(index);
    root.dataset.spins = String(state.spins);
    state.result = { index, label };
    state.history.unshift(label);
    if (state.history.length > HISTORY_MAX) state.history.length = HISTORY_MAX;
    renderHistory();
    // 새 결과가 보이게: 최신순이면 맨 위, 뽑은 순이면 맨 아래로 기록 칸을 굴린다.
    historyList.scrollTop = state.prefs.historyOrder === 'oldest' ? historyList.scrollHeight : 0;

    spinLabel.textContent = s.spin;
    textarea.readOnly = false;
    showWinner(index, plan.n);
    // 화면에는 "빼고 다시 돌리기"만 보이고(뽑힌 이름은 바로 위에 크게 있다), 화면 낭독기에는 이름까지 읽힌다(2026-11-17 사용자 결정).
    removeBtn.textContent = s.removeAndSpinShort;
    removeBtn.setAttribute('aria-label', s.removeAndSpin.split('{name}').join(label));
    removeBtn.hidden = false;
    if (withSound && state.prefs.sound) sound.chime();

    window.clearTimeout(state.announceTimer);
    state.announceTimer = window.setTimeout(() => {
      showResult(label);
      document.dispatchEvent(new CustomEvent('stn:spin-end', { detail: { index, label } }));
    }, ANNOUNCE_DELAY_MS);

    if (state.hashPending) {
      state.hashPending = false;
      onHashChange().catch((err) => console.error('[stn] hash change failed', err));
    }
  }

  // state.history는 늘 최신이 맨 앞이다. 보이는 순서만 설정을 따르고,
  // 번호는 늘 뽑힌 차례다(최신순이면 <ol reversed>로 맨 위가 가장 큰 번호).
  function renderHistory(): void {
    const oldest = state.prefs.historyOrder === 'oldest';
    const shown = oldest ? [...state.history].reverse() : state.history;
    historyList.reversed = !oldest;
    historyList.replaceChildren(
      ...shown.map((label) => {
        const li = document.createElement('li');
        const bdi = document.createElement('bdi');
        bdi.textContent = label;
        li.append(bdi);
        return li;
      }),
    );
    historyEmpty.hidden = state.history.length > 0 || state.cleared !== null;
    clearHistoryBtn.hidden = state.history.length === 0;
    undoClearBtn.hidden = state.cleared === null;
    historyOrderGroup.hidden = state.history.length === 0;
    for (const b of historyOrderBtns) b.setAttribute('aria-pressed', String(b.dataset.order === state.prefs.historyOrder));
  }

  function forgetClearedHistory(): void {
    historyStatus.textContent = '';
    if (state.cleared === null) return;
    state.cleared = null;
    renderHistory();
  }

  // ---------- 설정 ----------

  function applyPrefs(): void {
    const m = effectiveMotion();
    document.documentElement.dataset.motion = m;
    motionBtn.setAttribute('aria-pressed', String(m === 'reduce'));
    soundBtn.setAttribute('aria-pressed', String(state.prefs.sound));
    soundBtn.hidden = !sound.supported;
  }

  // ---------- 공유 ----------

  function copyLink(hash: string): Promise<void> {
    const url = shareUrl(location, hash);
    shareUrlInput.value = url;
    const extra = url.length > LONG_LINK ? ' ' + fmt(s.longLink, { n: url.length }) : '';
    const showFallback = (): void => {
      shareFallback.hidden = false;
      shareStatus.textContent = s.linkFallback + extra;
      shareUrlInput.focus();
      shareUrlInput.select();
    };
    if (!navigator.clipboard) {
      showFallback();
      return Promise.resolve();
    }
    // 누른 순간 바로 복사를 요청한다(앞에 await를 두지 않는다).
    return navigator.clipboard.writeText(url).then(
      () => {
        shareFallback.hidden = true;
        shareStatus.textContent = s.linkCopied + extra;
      },
      showFallback,
    );
  }

  async function share(): Promise<void> {
    if (renderPending) render();
    if (items().length === 0) {
      shareStatus.textContent = s.msgEmpty;
      return;
    }
    const cached = state.share && state.share.version === state.version ? state.share : null;
    const ready = cached ?? { version: state.version, ...(await prepareShare(items())) };
    if (!ready.ok) {
      shareFallback.hidden = true;
      shareStatus.textContent = s.shareTooLarge;
      return;
    }
    await copyLink(ready.hash);
  }

  // ---------- 처음 불러오기 ----------

  async function load(): Promise<void> {
    const [decoded] = await Promise.all([decodeShare(location.hash), fontsReady()]);
    state.prev = loadPrevList(store, listKey);
    if (decoded.kind === 'ok') {
      showShared(decoded.parsed);
    } else {
      if (decoded.kind === 'error') {
        noticeEl.textContent = s.noticeBadLink;
        stripHash();
      }
      const saved = loadItemsText(store, listKey);
      if (saved !== null) {
        textarea.value = saved;
        state.source = 'saved';
      } else {
        textarea.value = sampleText;
        state.source = 'default';
      }
      updateLangLink();
    }
    renderUndo();
    applyText(textarea.value, true);
    applyPrefs();
    textarea.readOnly = false;
    // 입력 칸을 고칠 수 있게 된 뒤에야 항목 칸 제목 오른쪽 버튼을 보인다.
    if (shuffleBtn) shuffleBtn.hidden = false;
    clearListBtn.hidden = false;
    state.phase = 'idle';
    root.dataset.state = 'idle';
    document.documentElement.dataset.ready = '1';
    document.dispatchEvent(new CustomEvent('stn:ready'));
  }

  async function onHashChange(): Promise<void> {
    if (state.phase !== 'idle') {
      state.hashPending = true;
      return;
    }
    const r = await decodeShare(location.hash);
    // 푸는 동안 돌리기를 눌렀으면 끝난 뒤에 다시 처리한다.
    if (state.phase !== 'idle') {
      state.hashPending = true;
      return;
    }
    if (r.kind === 'ok') {
      showShared(r.parsed);
      applyText(textarea.value, true);
    } else if (r.kind === 'error') {
      noticeEl.textContent = s.noticeBadLink;
      stripHash();
    }
  }

  // ---------- 이벤트 ----------

  spinBtn.addEventListener('click', spin);
  // Enter를 누르고 있으면 반복 입력으로 다시 눌려 회전이 저절로 끝나므로, 반복 입력은 무시한다.
  spinBtn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.repeat) e.preventDefault();
  });
  textarea.addEventListener('input', onEdit);
  shuffleBtn?.addEventListener('click', shuffleList);
  clearListBtn.addEventListener('click', clearList);

  // 이름 칸을 스크롤하면 끝에서 흐림을 없애고, 창이 열린 채 화면 크기가 바뀌면(휴대폰 돌리기 등) 글자 크기를 다시 맞춘다.
  resultName.addEventListener('scroll', markNameEnd, { passive: true });
  window.addEventListener('resize', () => {
    if (dialog.open) fitResultName();
  });

  // 결과 창: "다시 돌리기"는 창을 닫고 돌린다. 닫기(×)·Esc(브라우저 기본)·바깥 누르기는 닫기만 한다.
  spinAgainBtn.addEventListener('click', () => {
    dialog.close();
    spinBtn.focus();
    spin();
  });
  closeBtn.addEventListener('click', () => dialog.close());

  inlineExpr.addEventListener('input', () => inlineRecalc(false));
  inlineClose.addEventListener('click', () => {
    inlinePanel.hidden = true;
    if (inlineOpener?.isConnected) inlineOpener.focus();
  });

  // ---------- 발표 순서 페이지: 한 번에 뽑기 / 하나씩 뽑기 ----------
  // 이 페이지에만 있는 요소다(SpinApp.astro). 하나씩 뽑기는 돌림판을 누른 것과 같고,
  // 한 번에 뽑기는 돌지 않고 전체 순서를 한 번에 정해 창에 번호 순서대로 보인다(돌린 기록에도 차례대로 쌓는다).
  const pickAllBtn = document.getElementById('pick-all') as HTMLButtonElement | null;
  const pickOneBtn = document.getElementById('pick-one') as HTMLButtonElement | null;
  const orderDialog = document.getElementById('order-dialog') as HTMLDialogElement | null;
  const orderList = document.getElementById('order-list') as HTMLOListElement | null;
  const orderAgainBtn = document.getElementById('order-again') as HTMLButtonElement | null;
  const orderCloseBtn = document.getElementById('order-close') as HTMLButtonElement | null;
  const orderConfettiCanvas = document.getElementById('order-confetti') as HTMLCanvasElement | null;
  if (pickAllBtn && pickOneBtn && orderDialog && orderList && orderAgainBtn && orderCloseBtn && orderConfettiCanvas) {
    const orderConfetti = createConfetti(orderConfettiCanvas, orderDialog);
    const pickAll = (): void => {
      if (state.phase !== 'idle') return;
      if (renderPending) render();
      const names = items();
      if (names.length === 0) {
        textarea.focus();
        return;
      }
      if (state.prefs.sound) sound.unlock();
      clearResult();
      forgetClearedHistory();
      const order = shuffledIndices(names.length).map((i) => names[i] ?? '');
      // 기록에는 뽑힌 차례대로 쌓는다(마지막 순서가 가장 새것). 50개를 넘으면 기록은 최근 50개만 남고, 아래 창에는 전체가 나온다.
      for (const label of order) state.history.unshift(label);
      if (state.history.length > HISTORY_MAX) state.history.length = HISTORY_MAX;
      renderHistory();
      historyList.scrollTop = state.prefs.historyOrder === 'oldest' ? historyList.scrollHeight : 0;
      orderList.replaceChildren(
        ...order.map((label) => {
          const li = document.createElement('li');
          const bdi = document.createElement('bdi');
          bdi.textContent = label;
          li.append(bdi);
          return li;
        }),
      );
      orderList.scrollTop = 0;
      state.picks += 1;
      root.dataset.picks = String(state.picks);
      if (!orderDialog.open) orderDialog.showModal();
      orderAgainBtn.focus();
      if (state.prefs.sound) sound.chime();
      if (effectiveMotion() === 'full') orderConfetti.play();
    };
    pickAllBtn.addEventListener('click', pickAll);
    pickOneBtn.addEventListener('click', () => {
      if (state.phase === 'idle') spin();
    });
    orderAgainBtn.addEventListener('click', () => {
      orderDialog.close();
      pickAll();
    });
    orderCloseBtn.addEventListener('click', () => orderDialog.close());
    orderDialog.addEventListener('click', (e) => {
      if (e.target !== orderDialog) return;
      const r = orderDialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) orderDialog.close();
    });
    orderDialog.addEventListener('close', () => {
      orderConfetti.stop();
      const active = document.activeElement;
      if (!active || active === document.body || orderDialog.contains(active)) pickAllBtn.focus();
    });
  }
  // 창 바깥(어두운 막)을 누르면 닫는다. 창 안의 빈 곳을 누른 것은 무시한다.
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  // 닫은 뒤 초점이 닫힌 창 안이나 페이지 바탕에 남으면 돌림판으로 보낸다.
  // (브라우저는 창을 열기 전 초점 자리로 돌려주지만, 그 자리가 없으면 초점이 바탕으로 떨어진다.)
  dialog.addEventListener('close', () => {
    resultConfetti.stop();
    const active = document.activeElement;
    if (!active || active === document.body || dialog.contains(active)) spinBtn.focus();
  });

  removeBtn.addEventListener('click', () => {
    const r = state.result;
    if (!r || state.phase !== 'idle') return;
    const line = state.parsed.lines[r.index];
    if (state.parsed.items[r.index] !== r.label || line === undefined) {
      clearResult();
      return;
    }
    // 창이 열려 있으면 돌림판이 비활성이라 초점을 옮길 수 없으므로 먼저 닫는다.
    dialog.close();
    spinBtn.focus();
    textarea.value = removeLine(textarea.value, line);
    clearResult();
    applyText(textarea.value, true);
    // 공유받은 목록에서 빼는 것은 내 저장 목록을 바꾸지 않는다(직접 고칠 때만 내 목록으로 저장한다).
    if (state.source !== 'shared') persist();
    if (items().length > 0) spin();
    else textarea.focus();
  });

  // 지우기는 묻지 않고 바로 하고, 같은 자리의 "되돌리기"로 실수를 되살린다. 초점은 그 버튼으로 옮긴다.
  // 돌리는 중에 지우면 그 회전 결과가 지운 뒤에 들어온다. 그래서 다시 지우거나 되돌릴 때 버리지 않고 합친다(새것이 위).
  clearHistoryBtn.addEventListener('click', () => {
    state.cleared = [...state.history, ...(state.cleared ?? [])].slice(0, HISTORY_MAX);
    state.history = [];
    renderHistory();
    historyStatus.textContent = s.historyCleared;
    undoClearBtn.focus();
  });

  undoClearBtn.addEventListener('click', () => {
    if (state.cleared === null) return;
    state.history = [...state.history, ...state.cleared].slice(0, HISTORY_MAX);
    state.cleared = null;
    renderHistory();
    historyStatus.textContent = s.historyRestored;
    clearHistoryBtn.focus();
  });

  for (const b of historyOrderBtns) {
    b.addEventListener('click', () => {
      const order = b.dataset.order as HistoryOrder;
      if (order === state.prefs.historyOrder) return;
      state.prefs = { ...state.prefs, historyOrder: order };
      savePrefs(store, state.prefs);
      renderHistory();
      historyList.scrollTop = 0;
    });
  }

  soundBtn.addEventListener('click', () => {
    state.prefs = { ...state.prefs, sound: !state.prefs.sound };
    savePrefs(store, state.prefs);
    if (state.prefs.sound) sound.unlock();
    applyPrefs();
  });

  motionBtn.addEventListener('click', () => {
    const next: Motion = effectiveMotion() === 'reduce' ? 'full' : 'reduce';
    state.prefs = { ...state.prefs, motion: next === systemMotion() ? null : next };
    savePrefs(store, state.prefs);
    applyPrefs();
    if (next === 'reduce' && state.phase === 'spinning') finish(true);
  });

  shareBtn.addEventListener('click', () => {
    share().catch((err) => console.error('[stn] share failed', err));
  });

  useSavedBtn.addEventListener('click', () => {
    if (state.phase !== 'idle') return;
    const saved = loadItemsText(store, listKey);
    useSavedBtn.hidden = true;
    spinBtn.focus();
    if (saved === null) return;
    textarea.value = saved;
    state.source = 'saved';
    renderUndo();
    stripHash();
    clearResult();
    applyText(saved, true);
    noticeEl.textContent = s.noticeSavedShown;
  });

  // 되돌리기: 지금 목록과 바로 앞 목록을 맞바꾼다. 맞바꾼 뒤에도 앞 목록이 남으므로 버튼은 그대로 있고 이름만 바뀐다(되돌리기 ↔ 방금 고친 목록으로 돌아가기).
  undoEditBtn.addEventListener('click', () => {
    if (state.phase !== 'idle') return;
    flushSave();
    let r = swapPrevList(store, listKey);
    if (r === null && state.prev !== null) {
      // 저장소를 쓸 수 없어 앞 목록이 이 화면 안에만 있을 때: 화면 안에서 맞바꾸고, 저장은 한 번 더 시도한다.
      r = { text: state.prev.text, prev: { text: textarea.value, kind: PREV_PAIR[state.prev.kind] } };
      saveItemsText(store, r.text, listKey, r.prev);
    }
    if (r === null) {
      state.prev = loadPrevList(store, listKey);
      renderUndo();
      spinBtn.focus();
      return;
    }
    textarea.value = r.text;
    state.source = 'saved';
    state.prev = r.prev;
    clearResult();
    applyText(r.text, true);
    renderUndo();
    noticeEl.textContent = SWAPPED_NOTICE[r.prev.kind];
  });

  if (document.fullscreenEnabled && typeof tool.requestFullscreen === 'function') {
    fsBtn.hidden = false;
    fsBtn.addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
      else tool.requestFullscreen().catch(() => undefined);
    });
    document.addEventListener('fullscreenchange', () => {
      fsBtn.setAttribute('aria-pressed', String(document.fullscreenElement === tool));
      onResize();
    });
  }

  // "본문으로 건너뛰기"가 주소의 # 부분(공유 목록)을 바꾸지 않게 한다.
  const skipLink = document.querySelector<HTMLAnchorElement>('.skip-link');
  const main = document.getElementById('main');
  if (skipLink && main) {
    skipLink.addEventListener('click', (e) => {
      e.preventDefault();
      main.focus();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.phase === 'spinning') {
      e.preventDefault();
      finish(true);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && state.phase === 'spinning') finish(false);
  });

  window.addEventListener('pagehide', flushSave);

  window.addEventListener('hashchange', () => {
    onHashChange().catch((err) => console.error('[stn] hash change failed', err));
  });

  new ResizeObserver(onResize).observe(wheelBox);
  window.addEventListener('resize', onResize);
  watchDpr();

  load().catch((err) => showFatal(s, err));
}
