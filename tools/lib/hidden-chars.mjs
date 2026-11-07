// 소스·시험·글 파일에 들어간 보이지 않는 글자를 찾는 순수 함수.
// 대상: 제어 문자(탭·줄바꿈 빼고), 줄·문단 구분(U+2028·U+2029), 방향 조절 글자, 폭 없는 글자, 소프트 하이픈, BOM.
// 이모지에 쓰이는 ZWJ(U+200D)와 이모지 모양 선택자(U+FE0F)는 정상이라 잡지 않는다.
// 셸 heredoc이나 Python 문자열로 코드를 쓰다가 `\n`·`U+200B` 이스케이프가 진짜 글자로 바뀌어 들어간 일(2026-11-07)과,
// 편집 도구가 U+2028을 진짜 글자로 바꿔 정규식이 끊긴 일(2026-10-31) 뒤에 만들었다. tools/check-hidden.mjs가 이 함수를 쓴다.
// 일부러 진짜 글자를 넣은 줄은 그 줄에 `hidden-ok`라는 낱말을 적으면 건너뛴다.
// 소스에는 이 글자들을 진짜로 쓰지 않고 코드 번호로만 적는다.

const RANGES = [
  [0x0, 0x8, '제어 문자'],
  [0xb, 0xc, '제어 문자'],
  [0xe, 0x1f, '제어 문자'],
  [0x7f, 0x9f, '제어 문자'],
  [0xad, 0xad, '소프트 하이픈'],
  [0x200b, 0x200c, '폭 없는 글자'],
  [0x200e, 0x200f, '방향 표시'],
  [0x2028, 0x2029, '줄·문단 구분'],
  [0x202a, 0x202e, '방향 조절'],
  [0x2060, 0x2064, '폭 없는 글자'],
  [0x2066, 0x2069, '방향 조절'],
  [0xfeff, 0xfeff, 'BOM·폭 없는 공백'],
];

export const ALLOW_MARK = 'hidden-ok';

/** 잡아야 하는 글자면 종류 이름, 아니면 null. */
export function hiddenKind(codePoint) {
  for (const [from, to, name] of RANGES) if (codePoint >= from && codePoint <= to) return name;
  return null;
}

/** "U+200B" 꼴. */
export function codeLabel(codePoint) {
  return `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`;
}

/**
 * 글 속 숨은 글자 목록 [{ line, column, code, kind }]. line·column은 1부터.
 * 줄바꿈은 \n, \r\n, \r을 한 줄바꿈으로 센다. U+2028·U+2029는 줄바꿈으로 세지 않고 잡을 글자로 센다.
 */
export function findHiddenChars(text) {
  const found = [];
  const rows = String(text).split(/\r\n|\r|\n/);
  rows.forEach((row, i) => {
    if (row.includes(ALLOW_MARK)) return;
    let column = 0;
    for (const ch of row) {
      column += 1;
      const cp = ch.codePointAt(0);
      const kind = cp === undefined ? null : hiddenKind(cp);
      if (kind !== null && cp !== undefined) found.push({ line: i + 1, column, code: codeLabel(cp), kind });
    }
  });
  return found;
}
