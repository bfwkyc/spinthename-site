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
  /** null이면 기기의 "움직임 줄이기" 설정을 따른다. */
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

/** 저장된 입력 칸 글. 없거나 형식이 틀리면 null. */
export function loadItemsText(store: KeyValueStore | null, key = ITEMS_KEY): string | null {
  const v = readJson(store, key);
  if (isRecord(v) && v['v'] === 1 && typeof v['text'] === 'string') return v['text'].slice(0, MAX_STORED_CHARS);
  return null;
}

/** 입력 칸 글을 저장한다. 너무 길면 줄 경계에서 자른다. 저장 못 하면 false. */
export function saveItemsText(store: KeyValueStore | null, text: string, key = ITEMS_KEY): boolean {
  let t = text;
  if (t.length > MAX_STORED_CHARS) {
    t = t.slice(0, MAX_STORED_CHARS);
    const nl = t.lastIndexOf('\n');
    if (nl > 0) t = t.slice(0, nl);
  }
  return writeJson(store, key, { v: 1, text: t });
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
