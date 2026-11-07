// 글의 분량을 단위와 함께 잰다. 글의 분량은 "글자 수(문자 단위)"이고 파일 크기(바이트)와 다르다.
// 한글·일본어·중국어는 한 글자가 UTF-8 3바이트라 둘이 크게 다르다(2026-11-08 한국어 글 7,212자를 16,701바이트 값으로
// "약 1.7만 자"라고 잘못 말한 일 뒤에 만들었다). tools/measure.mjs가 이 함수를 쓴다.

import { normalizeText, splitFront, stripFactMarks } from './prose.mjs';

const chars = (s) => Array.from(s).length;

/** 글 하나를 재서 숫자들을 돌려준다. 사실 ID 표시 `[F: …]`는 세지 않는다. */
export function measure(rawText) {
  const bytes = Buffer.byteLength(rawText, 'utf8');
  const text = stripFactMarks(normalizeText(rawText));
  const { front, body } = splitFront(text);
  const titleM = front === null ? null : /^title:\s*"?(.*?)"?\s*$/m.exec(front);
  const descM = front === null ? null : /^description:\s*"?(.*?)"?\s*$/m.exec(front);
  const lines = body.split('\n');
  const headings = lines.filter((l) => /^#{1,6}\s/.test(l)).length;
  // 문장 수(근사): 제목 줄을 뺀 줄마다, 문장 끝 부호(。！？ 또는 뒤에 공백·줄 끝이 오는 . ! ?)의 수. 부호 없이 끝나는 줄은 하나로 센다.
  let sentences = 0;
  for (const raw of lines) {
    const line = raw.replace(/^\s*(?:[-*]|\d+\.)\s+/, '').trim();
    if (line === '' || /^#{1,6}\s/.test(line)) continue;
    const marks = (line.match(/[。！？]|[.!?](?=\s|$)/g) ?? []).length;
    const endsWithMark = /[。！？.!?][」』”）)"']*$/.test(line);
    sentences += marks + (endsWithMark ? 0 : 1);
  }
  return {
    bytes,
    charsAll: chars(text),
    charsBody: chars(body),
    charsBodyNoSpace: chars(body.replace(/\s+/g, '')),
    titleChars: titleM ? chars(titleM[1]) : 0,
    descriptionChars: descM ? chars(descM[1]) : 0,
    headings,
    sentences,
  };
}

/** 한 줄 설명(사람이 읽는 표시). 단위를 항상 함께 쓴다. */
export function describe(name, m) {
  return [
    `파일: ${name}`,
    `  파일 크기: ${m.bytes.toLocaleString('en-US')} 바이트(UTF-8, 글자 수가 아니다)`,
    `  글자 수(문자 단위, [F:] 표시 뺌): 전체 ${m.charsAll.toLocaleString('en-US')}자, 본문 ${m.charsBody.toLocaleString('en-US')}자, 본문 공백 뺌 ${m.charsBodyNoSpace.toLocaleString('en-US')}자`,
    `  앞부분 값: title ${m.titleChars}자, description ${m.descriptionChars}자`,
    `  제목 줄(#) ${m.headings}개, 문장 수(근사) ${m.sentences}개`,
  ].join('\n');
}

/** 기준 글 대비 비율(%) 한 줄. */
export function ratio(m, base) {
  const pct = (a, b) => (b === 0 ? 'n/a' : `${((a / b) * 100).toFixed(1)}%`);
  return `  기준 글 대비: 본문 글자 수 ${pct(m.charsBody, base.charsBody)}, 본문 공백 뺌 ${pct(m.charsBodyNoSpace, base.charsBodyNoSpace)}, 문장 수(근사) ${pct(m.sentences, base.sentences)}`;
}
