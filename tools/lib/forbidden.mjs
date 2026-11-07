// 사이트 어디에도 들어가면 안 되는 문자열. 빌드 검사(check-dist), 단위 시험, 글 반영 도구가 같이 쓴다.
// 레퍼런스 사이트의 이름과 소개·FAQ 문구 조각(따라 쓰지 않기), 도박을 떠올리게 하는 말.
// 한국어 "룰렛"과 같은 기준으로 일본어 "ルーレット", 중국어 "輪盤"·"轮盘"도 막는다(기획서 14절 2026-11-07).
// 일본어·번체 글에서 쓰지 않기로 한 도박·상금 연상어도 막는다. 일본어 "抽選"은 사전상 중립이라 쓸 수 있고, "抽籤"은 막는다.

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
  /ルーレット/,
  /輪盤|轮盘/,
  /ギャンブル|カジノ|賭博|賭け|宝くじ|賞金|当選金|景品|抽籤/,
  /抽籤|抽签|抽獎|抽奖|獎品|獎金|博弈|彩券|樂透|下注|彩金/,
];

/** 초안 문장 끝의 사실 ID 표시(예: "[F: CODE-RAND-1, LAW30-2]"). 사이트 글에는 남으면 안 된다. */
export const FACT_MARK = /\[F:[^\]\n]*\]/;

/** 문자열에서 걸린 금지 패턴 목록. */
export function forbiddenHits(text) {
  return FORBIDDEN.filter((re) => re.test(text));
}
