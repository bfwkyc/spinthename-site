// 글을 바꿨는데 앞부분 값 updated(화면의 "마지막 수정")를 안 바꾼 것을 잡는 검사의 순수 함수.
// 가져오기 도구(import-prose.mjs)는 가져온 글의 날짜를 알아서 바꾸지만, 손으로 고친 글은 그렇지 않다.
// 2026-11-08 일본어·번체 처리방침에 문단을 더하고도 날짜를 안 고쳐 약 1시간 동안 어제 날짜로 보인 일 뒤에 만들었다.
// 기준은 마지막 배포(git 태그 last-deploy)에 올라간 글이다. tools/check-updated.mjs가 이 함수를 쓴다.

import { normalizeText, splitFront } from './prose.mjs';

/**
 * reviewed·updated·effective 줄을 뺀 글(내용이 바뀌었는지 비교할 때 쓴다).
 * effective(시행일)는 날짜 표시라 글 내용으로 세지 않는다. 시행일만 더한 글이 개정일까지 바뀌어 보이지 않게 한다(2026-11-13).
 */
export function withoutStamps(text) {
  return normalizeText(text).replace(/^(reviewed|updated|effective):.*\n/gm, '');
}

/** 앞부분 값 updated(YYYY-MM-DD). 없거나 형식이 다르면 null. */
export function updatedOf(text) {
  const { front } = splitFront(normalizeText(text));
  const m = front === null ? null : /^updated:\s*(\d{4}-\d{2}-\d{2})\s*$/m.exec(front);
  return m ? m[1] : null;
}

/**
 * 한 파일의 문제를 한 문장으로 돌려준다. 문제가 없으면 null.
 * - oldText: 마지막 배포 때의 글. 없으면(새 글) null.
 * - today: 오늘 날짜(YYYY-MM-DD).
 * 글이 그대로면(reviewed·updated 빼고 같으면) 날짜를 안 바꿔도 된다.
 * 글이 바뀌었으면 updated가 마지막 배포 때보다 늦거나, 같더라도 그 날짜가 오늘이어야 한다
 * (마지막 배포와 같은 날 다시 고친 경우).
 */
export function updatedProblem({ newText, oldText, today }) {
  const nu = updatedOf(newText);
  if (nu === null) return 'updated 날짜가 없거나 YYYY-MM-DD 형식이 아니다';
  if (oldText === null) return null;
  if (withoutStamps(newText) === withoutStamps(oldText)) return null;
  const ou = updatedOf(oldText);
  if (ou === null) return null;
  if (nu > ou) return null;
  if (nu === ou && nu === today) return null;
  return `글이 바뀌었는데 updated(${nu})가 마지막 배포 때(${ou})와 같거나 이르다(오늘 ${today})`;
}
