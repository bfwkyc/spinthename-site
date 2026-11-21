// 이 브라우저에만 저장(localStorage). 사생활 모드, 저장 공간 가득 참, 차단된 경우에도 오류를 던지지 않는다.

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const ITEMS_KEY = 'stn.items.v1';
export const PREFS_KEY = 'stn.prefs.v1';

/**
 * 목록을 저장할 이름. 홈은 처음부터 쓰던 ITEMS_KEY 그대로라 이미 저장된 목록이 이어진다.
 * 용도 페이지는 페이지 id마다 따로(stn.items.lunch.v1). id를 바꾸면 사용자의 저장 목록을 잃으니 바꾸지 않는다.
 * 소리·움직임·기록 순서 설정(PREFS_KEY)은 사이트 전체에 하나다.
 */
export function itemsKey(list?: string): string {
  if (list === undefined || list === '' || list === 'home') return ITEMS_KEY;
  if (!/^[a-z][a-z0-9-]*$/.test(list)) throw new RangeError(`bad list name: ${list}`);
  return `stn.items.${list}.v1`;
}
/** 저장할 입력 칸 글의 최대 길이. 항목 200개 × 400 코드 단위(약 8만)보다 넉넉하게. */
export const MAX_STORED_CHARS = 200_000;

export type Motion = 'reduce' | 'full';

/** "돌린 기록"을 보이는 순서. newest는 가장 최근 것이 맨 위, oldest는 처음 뽑은 것이 맨 위. */
export type HistoryOrder = 'newest' | 'oldest';

export interface Prefs {
  sound: boolean;
  /** null이면 기본값(움직임 켜짐)을 쓴다. 기기의 "움직임 줄이기" 설정은 보지 않는다(2026-11-21 사용자 결정). */
  motion: Motion | null;
  historyOrder: HistoryOrder;
}

export const DEFAULT_PREFS: Prefs = { sound: false, motion: null, historyOrder: 'newest' };

/** 쓸 수 있는 저장소. 읽기·쓰기가 막혀 있으면 null. */
export function getStore(): KeyValueStore | null {
  try {
    const s = globalThis.localStorage;
    if (!s) return null;
    const probe = 'stn.probe';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

function readJson(store: KeyValueStore | null, key: string): unknown {
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    return raw == null ? null : (JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

function writeJson(store: KeyValueStore | null, key: string, value: unknown): boolean {
  if (!store) return false;
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

/**
 * 되돌리기용으로 남겨 둔 바로 앞 목록(한 단계). 같은 저장 항목 안에 `prev`로 들어가서 저장 이름은 늘지 않는다.
 * kind는 prev 칸에 든 것이 무엇인가다. 짝으로 움직인다(PREV_PAIR): 되돌리면 짝 종류가 되어 "다시 돌아가기"가 된다.
 * - 'mine': 공유받은 목록을 고치기 직전의 내 목록 / 'edited': 그렇게 되돌린 뒤 밀려난 방금 고친 목록
 * - 'shuffle': 섞기 직전의 목록 / 'shuffled': 그렇게 되돌린 뒤 밀려난 섞은 목록
 * - 'clear': 목록 지우기 직전의 목록 / 'cleared': 그렇게 되돌린 뒤 밀려난 빈 목록
 */
export type PrevKind = 'mine' | 'edited' | 'shuffle' | 'shuffled' | 'clear' | 'cleared';

/** 앞 목록과 지금 목록을 맞바꾸면 prev 칸의 종류가 짝으로 바뀐다. */
export const PREV_PAIR: Readonly<Record<PrevKind, PrevKind>> = {
  mine: 'edited',
  edited: 'mine',
  shuffle: 'shuffled',
  shuffled: 'shuffle',
  clear: 'cleared',
  cleared: 'clear',
};

export interface PrevList {
  text: string;
  kind: PrevKind;
}

/** 저장된 입력 칸 글. 없거나 형식이 틀리면 null. */
export function loadItemsText(store: KeyValueStore | null, key = ITEMS_KEY): string | null {
  const v = readJson(store, key);
  if (isRecord(v) && v['v'] === 1 && typeof v['text'] === 'string') return v['text'].slice(0, MAX_STORED_CHARS);
  return null;
}

/** 저장된 바로 앞 목록. 없거나 형식이 틀리면 null. 예전에 저장한 항목(prev 없음)도 null이다. */
export function loadPrevList(store: KeyValueStore | null, key = ITEMS_KEY): PrevList | null {
  const v = readJson(store, key);
  if (!isRecord(v) || v['v'] !== 1 || typeof v['text'] !== 'string') return null;
  const p = v['prev'];
  if (!isRecord(p) || typeof p['text'] !== 'string') return null;
  // 모르는 종류(예전 코드가 저장한 값, 손으로 고친 값)는 'mine'으로 읽는다.
  const k = p['kind'];
  const kind: PrevKind = typeof k === 'string' && Object.hasOwn(PREV_PAIR, k) ? (k as PrevKind) : 'mine';
  return { text: p['text'].slice(0, MAX_STORED_CHARS), kind };
}

/** 너무 길면 줄 경계에서 자른다. */
function clipText(text: string): string {
  let t = text;
  if (t.length > MAX_STORED_CHARS) {
    t = t.slice(0, MAX_STORED_CHARS);
    const nl = t.lastIndexOf('\n');
    if (nl > 0) t = t.slice(0, nl);
  }
  return t;
}

/**
 * 입력 칸 글을 저장한다. 너무 길면 줄 경계에서 자른다. 저장 못 하면 false.
 * prev: 생략하면 지금 저장된 바로 앞 목록을 그대로 둔다. PrevList면 그것으로 바꾸고, null이면 지운다.
 */
export function saveItemsText(store: KeyValueStore | null, text: string, key = ITEMS_KEY, prev?: PrevList | null): boolean {
  const keep = prev === undefined ? loadPrevList(store, key) : prev;
  const record: Record<string, unknown> = { v: 1, text: clipText(text) };
  if (keep) record['prev'] = { text: clipText(keep.text), kind: keep.kind };
  return writeJson(store, key, record);
}

/**
 * 지금 목록과 바로 앞 목록을 맞바꿔 저장한다(되돌리기). 바로 앞 목록이 없거나 저장하지 못하면 null.
 * 돌려주는 값은 맞바꾼 뒤의 지금 목록(text)과 바로 앞 목록(prev, 방금까지의 지금 목록)이다.
 */
export function swapPrevList(store: KeyValueStore | null, key = ITEMS_KEY): { text: string; prev: PrevList } | null {
  const prev = loadPrevList(store, key);
  const current = loadItemsText(store, key);
  if (!prev || current === null) return null;
  const nextPrev: PrevList = { text: current, kind: PREV_PAIR[prev.kind] };
  if (!saveItemsText(store, prev.text, key, nextPrev)) return null;
  return { text: clipText(prev.text), prev: { text: clipText(nextPrev.text), kind: nextPrev.kind } };
}

export function loadPrefs(store: KeyValueStore | null): Prefs {
  const v = readJson(store, PREFS_KEY);
  if (!isRecord(v) || v['v'] !== 1) return { ...DEFAULT_PREFS };
  const sound = typeof v['sound'] === 'boolean' ? v['sound'] : DEFAULT_PREFS.sound;
  const m = v['motion'];
  const motion: Motion | null = m === 'reduce' || m === 'full' ? m : null;
  // 기록 순서는 나중에 더한 값이라, 예전에 저장한 설정(이 값 없음)은 기본값(최신순)으로 읽는다.
  const o = v['historyOrder'];
  const historyOrder: HistoryOrder = o === 'newest' || o === 'oldest' ? o : DEFAULT_PREFS.historyOrder;
  return { sound, motion, historyOrder };
}

export function savePrefs(store: KeyValueStore | null, prefs: Prefs): boolean {
  return writeJson(store, PREFS_KEY, { v: 1, sound: prefs.sound, motion: prefs.motion, historyOrder: prefs.historyOrder });
}
