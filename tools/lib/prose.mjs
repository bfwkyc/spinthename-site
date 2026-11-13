// 초안(research_notes) → 사이트 글(src/content) 반영에 쓰는 도우미.
// 초안 문장 끝에는 사실 ID 표시가 붙는다: "… 정해집니다. [F: CODE-RAND-1, CODE-RAND-2]", 사실이 없는 문장은 "[F: -]".
// 앞부분 값(제목·설명)은 큰따옴표로 감싸고 그 안에 표시를 단다: description: "… [F: CODE-RAND-1]".

import { FACT_MARK, FORBIDDEN } from './forbidden.mjs';

/** 파일 앞의 BOM을 지우고 줄바꿈을 LF로 맞춘다. */
export function normalizeText(text) {
  return text.replace(/^\u{FEFF}/u, '').replace(/\r\n?/g, '\n');
}

/** 사실 ID 표시와 그 앞 공백을 지운다. 다른 대괄호(링크 등)는 건드리지 않는다. */
export function stripFactMarks(text) {
  return text.replace(/[ \t]*\[F:[^\]\n]*\]/g, '');
}

/** 앞부분 값 블록과 본문으로 나눈다. 블록이 없으면 front는 null. */
export function splitFront(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  return m ? { front: m[1], body: m[2] } : { front: null, body: text };
}

/** 앞부분 값 하나를 바꾸거나(있으면) 끝에 더한다(없으면). 값은 그대로 쓴다(true, 2026-10-31 등). */
export function setFrontValue(text, key, value) {
  const { front, body } = splitFront(text);
  if (front === null) throw new Error('no front matter');
  const line = `${key}: ${value}`;
  const re = new RegExp(`^${key}:.*$`, 'm');
  const next = re.test(front) ? front.replace(re, line) : `${front}\n${line}`;
  return `---\n${next}\n---\n${body.startsWith('\n') ? '' : '\n'}${body}`;
}

/** 앞부분 값의 한 값(따옴표를 벗긴 글자). 없으면 undefined. */
export function frontValue(front, key) {
  const m = new RegExp(`^${key}:[ \\t]*(.*)$`, 'm').exec(front);
  if (!m) return undefined;
  const v = m[1].trim();
  return v.startsWith('"') && v.endsWith('"') && v.length >= 2 ? v.slice(1, -1).replace(/\\"/g, '"') : v;
}

/** 앞부분 값의 목록(sample). 없으면 undefined. */
export function frontList(front, key) {
  const lines = front.split('\n');
  const i = lines.findIndex((l) => new RegExp(`^${key}:\\s*$`).test(l));
  if (i < 0) return undefined;
  const out = [];
  for (const l of lines.slice(i + 1)) {
    const m = /^\s+-\s+(.*)$/.exec(l);
    if (!m) break;
    const v = m[1].trim();
    out.push(v.startsWith('"') && v.endsWith('"') && v.length >= 2 ? v.slice(1, -1).replace(/\\"/g, '"') : v);
  }
  return out;
}

/**
 * 앞부분 값 검사(src/content.config.ts와 같은 한도). 빌드 전에, 파일을 쓰기 전에 잡으려는 것이다.
 * kind: 'home' | 'tool' | 'text' (src/lib/pages.ts)
 */
export function frontProblems(text, kind) {
  const { front } = splitFront(text);
  if (front === null) return ['no front matter'];
  const problems = [];
  if (!/^reviewed: (true|false)$/m.test(front)) problems.push('front matter: reviewed must be true or false');
  if (!/^updated: \d{4}-\d{2}-\d{2}$/m.test(front)) problems.push('front matter: updated must be YYYY-MM-DD');
  if (kind === 'home') return problems;
  const effective = frontValue(front, 'effective');
  if (effective !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(effective)) problems.push('front matter: effective must be YYYY-MM-DD');
    const updated = /^updated: (\d{4}-\d{2}-\d{2})$/m.exec(front)?.[1];
    if (updated && /^\d{4}-\d{2}-\d{2}$/.test(effective) && updated < effective) problems.push('front matter: updated must not be before effective');
  }
  const title = frontValue(front, 'title');
  if (!title || title.length > 80) problems.push(`front matter: title needs 1..80 characters (${title?.length ?? 0})`);
  const htmlTitle = frontValue(front, 'htmlTitle');
  if (htmlTitle !== undefined && (htmlTitle.length < 1 || htmlTitle.length > 80)) problems.push('front matter: htmlTitle needs 1..80 characters');
  const description = frontValue(front, 'description');
  if (!description || description.length < 70 || description.length > 170) {
    problems.push(`front matter: description needs 70..170 characters (${description?.length ?? 0})`);
  }
  if (kind === 'tool') {
    const tagline = frontValue(front, 'tagline');
    if (!tagline || tagline.length > 200) problems.push('front matter: a tool page needs a tagline of 1..200 characters');
    const sample = frontList(front, 'sample');
    if (!sample || sample.length < 2 || sample.length > 30 || sample.some((s) => s.length < 1 || s.length > 80)) {
      problems.push('front matter: a tool page needs a sample list of 2..30 lines, each 1..80 characters');
    }
  }
  return problems;
}

/** 본문에 넣으면 안 되는 것: HTML 태그·주석·처리 명령, javascript: 링크, 각주, h1, "#"로 끝나는 제목. */
export const BODY_RULES = [
  [/<\/?[a-z][a-z0-9-]*(\s[^>]*)?>/i, 'raw HTML'],
  [/<!|<\?/, 'HTML comment or declaration'],
  [/\]\(\s*javascript:/i, 'javascript: link'],
  [/\[\^/, 'footnote'],
  [/^#\s/m, 'a "#" heading (pages start at "##")'],
  // 제목 끝의 " #"는 마크다운이 닫는 표시로 읽어 지운다("### The part after #" → "The part after").
  [/^#{2,6} .*\s#+\s*$/m, 'a heading that ends with "#" (Markdown drops it)'],
];

/** 사이트 글로 넣기 전 검사. 문제 목록(없으면 빈 배열). kind를 주면 앞부분 값 한도도 본다. */
export function proseProblems(text, kind) {
  const problems = [];
  const { front, body } = splitFront(text);
  if (front === null) problems.push('no front matter');
  if (FACT_MARK.test(text) || text.includes('[F:')) problems.push('fact-ID marker left');
  for (const re of FORBIDDEN) if (re.test(text)) problems.push(`forbidden text ${re}`);
  for (const [re, name] of BODY_RULES) if (re.test(body)) problems.push(name);
  if (front !== null && /^slug:/m.test(front)) problems.push('"slug:" in front matter');
  if (kind && front !== null) problems.push(...frontProblems(text, kind));
  return problems;
}
