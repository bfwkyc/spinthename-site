// 사이트 어디에도 들어가면 안 되는 문자열. 빌드 검사(check-dist), 단위 시험, 글 반영 도구가 같이 쓴다.
// 레퍼런스 사이트의 이름과 소개·FAQ 문구 조각(따라 쓰지 않기), 도박을 떠올리게 하는 "룰렛".

export const FORBIDDEN = [
  /wheelofnames/i,
  /wheel of names/i,
  /free and easy to use spinner/i,
  /used by teachers and for raffles/i,
  /customize look and feel/i,
  /without any paywalls/i,
  /payments or donations/i,
  /available in 65 languages/i,
  /룰렛/,
];

/** 초안 문장 끝의 사실 ID 표시(예: "[F: CODE-RAND-1, LAW30-2]"). 사이트 글에는 남으면 안 된다. */
export const FACT_MARK = /\[F:[^\]\n]*\]/;

/** 문자열에서 걸린 금지 패턴 목록. */
export function forbiddenHits(text) {
  return FORBIDDEN.filter((re) => re.test(text));
}
