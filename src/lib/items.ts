// 입력 칸(한 줄에 하나)을 돌림판 항목으로 바꾼다.

export const MAX_ITEMS = 200;
/** 한 항목의 최대 길이(글자 단위. 이모지 묶음 하나를 한 글자로 센다). */
export const MAX_LABEL = 80;
/**
 * 한 항목의 최대 길이(UTF-16 코드 단위). 글자 하나에 결합 문자를 수천 개 붙이면 글자 수는 1이어도
 * 아주 길어지므로 함께 제한한다. 200개 × 400 단위 × 3바이트 = 약 240KB로 공유 링크 상한 안에 든다.
 */
export const MAX_LABEL_UNITS = 400;
/** 정리하기 전에 한 줄에서 앞부분만 본다. 아주 긴 줄을 붙여 넣어도 느려지지 않게. */
const RAW_SLICE = 2000;

export interface ParsedItems {
  /** 돌림판에 올라가는 항목(최대 MAX_ITEMS개). */
  items: string[];
  /** items[i]가 입력 칸의 몇 번째 줄(0부터)인지. 당첨 항목을 뺄 때 그 줄만 지우려고 쓴다. */
  lines: number[];
  /** MAX_ITEMS개를 넘어 빠진 줄 수(빈 줄 제외). */
  overflow: number;
  /** 너무 길어 잘린 항목 수. */
  truncated: number;
}

type Segmenter = { segment(input: string): Iterable<{ segment: string }> };

function defaultSegmenter(): Segmenter | null {
  try {
    return new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  } catch {
    return null;
  }
}

const SEGMENTER = defaultSegmenter();
const LINE_BREAK = /\r\n|\r|\n/;
// 제어 문자(C0, DEL, C1)와 줄·문단 구분 문자(U+2028, U+2029)는 빈칸으로 바꾼다.
// U+2028·U+2029는 소스에 글자 그대로 두면 정규식이 끊기므로 \u{...} 표기로 쓴다.
const CONTROL = /[\u{0}-\u{1f}\u{7f}-\u{9f}\u{2028}\u{2029}]/gu;
// 글자 방향을 바꾸는 문자(U+202A..202E, U+2066..2069)와 보이지 않는 문자(U+200B, U+2060..2064, U+FEFF, U+00AD)는 지운다.
// 이모지 묶음에 쓰이는 U+200D(ZWJ)와 일부 언어에 필요한 U+200C(ZWNJ)는 남긴다.
const INVISIBLE = /[\u{202a}-\u{202e}\u{2066}-\u{2069}\u{200b}\u{2060}-\u{2064}\u{feff}\u{ad}]/gu;
/** 눈에 보이는 글자(문자, 숫자, 문장 부호, 기호·이모지)가 하나라도 있는지. */
const VISIBLE = /[\p{L}\p{N}\p{P}\p{S}]/u;

/** 글자(눈에 보이는 한 글자) 단위로 나눈다. Intl.Segmenter가 없으면 코드 포인트 단위. */
export function graphemes(s: string, seg: Segmenter | null = SEGMENTER): string[] {
  if (seg) return Array.from(seg.segment(s), (x) => x.segment);
  return Array.from(s);
}

/** 한 줄 정리: 한글 등 정규화(NFC), 제어·방향·보이지 않는 문자 제거, 연속 공백 하나로, 앞뒤 공백 제거. */
export function cleanLabel(s: string): string {
  return s.normalize('NFC').replace(CONTROL, ' ').replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
}

/** 보이는 글자가 하나도 없으면 false(빈 칸이 생기지 않게). */
export function hasVisible(s: string): boolean {
  return VISIBLE.test(s);
}

/**
 * 글자 max개, 코드 단위 maxUnits개를 넘지 않게 자른다. 이모지 묶음을 쪼개지 않는다.
 * 앞에서부터 필요한 만큼만 나눠 세므로 긴 줄도 빠르다.
 */
export function truncateGraphemes(
  s: string,
  max: number,
  seg: Segmenter | null = SEGMENTER,
  maxUnits: number = Number.POSITIVE_INFINITY,
): { text: string; cut: boolean } {
  let out = '';
  let count = 0;
  const parts: Iterable<string> = seg ? (function* () {
    for (const x of seg.segment(s)) yield x.segment;
  })() : s;
  for (const g of parts) {
    if (count >= max) return { text: out, cut: true };
    if (out.length + g.length > maxUnits) {
      // 글자 하나가 단위 제한보다 크면(결합 문자를 아주 많이 붙인 경우) 코드 포인트 단위로 잘라 빈 항목이 되지 않게 한다.
      if (out === '') {
        for (const cp of g) {
          if (out.length + cp.length > maxUnits) break;
          out += cp;
        }
      }
      return { text: out, cut: true };
    }
    out += g;
    count++;
  }
  return { text: out, cut: false };
}

export function parseItems(text: string, seg: Segmenter | null = SEGMENTER): ParsedItems {
  const items: string[] = [];
  const lines: number[] = [];
  let overflow = 0;
  let truncated = 0;
  const rows = text.split(LINE_BREAK);
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    if (items.length >= MAX_ITEMS) {
      if (row.trim() !== '') overflow++;
      continue;
    }
    const tooLongRaw = row.length > RAW_SLICE && row.slice(RAW_SLICE).trim() !== '';
    const clean = cleanLabel(row.length > RAW_SLICE ? row.slice(0, RAW_SLICE) : row);
    if (clean === '' || !hasVisible(clean)) continue;
    const { text: label, cut } = truncateGraphemes(clean, MAX_LABEL, seg, MAX_LABEL_UNITS);
    if (cut || tooLongRaw) truncated++;
    items.push(label);
    lines.push(i);
  }
  return { items, lines, overflow, truncated };
}

/** 입력 칸 글에서 lineIndex번째 줄만 지운다(다른 줄은 그대로). */
export function removeLine(text: string, lineIndex: number): string {
  const rows = text.split(LINE_BREAK);
  if (lineIndex < 0 || lineIndex >= rows.length) return text;
  rows.splice(lineIndex, 1);
  return rows.join('\n');
}

export function itemsToText(items: readonly string[]): string {
  return items.join('\n');
}

/**
 * 돌림판에 올라가는 줄(lines, parseItems의 lines)끼리만 자리를 바꾼다: i번째 자리에 order[i]번째 항목의 줄이 온다.
 * 빈 줄, 보이는 글자가 없는 줄, 200개를 넘어 빠진 줄은 제자리에 그대로 두고, 줄의 글자는 한 글자도 고치지 않는다.
 * order가 항목 수와 다르면 글을 그대로 돌려준다.
 */
export function shuffleRows(text: string, lines: readonly number[], order: readonly number[]): string {
  if (order.length !== lines.length) return text;
  const rows = text.split(LINE_BREAK);
  const moved = order.map((from) => rows[lines[from] ?? -1] ?? '');
  lines.forEach((at, i) => {
    rows[at] = moved[i] ?? '';
  });
  return rows.join('\n');
}

/**
 * 섞기가 몇 번을 다시 섞어도 원래 순서만 나올 때를 위한 마지막 수단: 글이 서로 다른 돌림판 줄 두 개의 자리를 바꾼다.
 * 글이 서로 다른 줄이 둘 이상이면 언제나 글이 바뀌고, 돌림판 줄이 모두 같은 글이면 바꿀 수 없어 글을 그대로 돌려준다.
 * pick(n)은 0..n-1 가운데 하나를 같은 확률로 고른다.
 */
export function swapTwoDifferentRows(text: string, lines: readonly number[], pick: (n: number) => number): string {
  if (lines.length < 2) return text;
  const rows = text.split(LINE_BREAK);
  const a = pick(lines.length);
  const lineA = lines[a];
  if (lineA === undefined) return text;
  const textA = rows[lineA];
  const others: number[] = [];
  lines.forEach((at, i) => {
    if (rows[at] !== textA) others.push(i);
  });
  // 글이 서로 다른 줄이 없으면 바꿀 수 없다. pick(0)은 부르지 않는다(randomIndex는 n이 1보다 작으면 오류를 낸다).
  if (others.length === 0) return text;
  const b = others[pick(others.length)];
  if (b === undefined) return text;
  const order = lines.map((_, i) => i);
  order[a] = b;
  order[b] = a;
  return shuffleRows(text, lines, order);
}
