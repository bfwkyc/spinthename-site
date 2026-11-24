// 화면 문구 틀(Strings)과 문구 도우미. 브라우저 코드(client/app.ts)가 가져가는 것은 이 모듈뿐이다.
// 언어별 문구 본문(영어·한국어·일본어·번체)은 lib/i18n.ts에 있고 서버(빌드)만 읽는다. 문구가 모든 언어분량으로
// JS에 실리면 JS 예산(40KB)을 넘기 때문에, 돌림판 쪽 화면에는 그 쪽 언어의 문구만 JSON으로 실어 보낸다(SpinApp.astro).

export interface Strings {
  htmlTitle: string;
  metaDescription: string;
  tagline: string;
  /** 홈의 큰 제목에서 "Spin the Name" 뒤에 붙는 말(한국어 "돌림판"). 영어는 빈 글자. */
  titleWord: string;
  /** 언어 링크 묶음의 접근성 이름(화면 낭독기가 읽는다). */
  langMenu: string;
  spin: string;
  /** 도는 동안 돌림판 버튼의 화면 낭독기 이름(한 번 더 누르면 바로 결과). */
  skip: string;
  /** 결과 창 빼기 버튼의 화면 낭독기 이름. {name}에 뽑힌 이름이 들어간다. */
  removeAndSpin: string;
  /** 결과 창 빼기 버튼에 보이는 글자(이름 없음. 뽑힌 이름은 바로 위에 크게 있다). */
  removeAndSpinShort: string;
  optionsLabel: string;
  sound: string;
  reduceMotion: string;
  fullscreen: string;
  copyLink: string;
  showSaved: string;
  /** 공유받은 목록을 고쳐 덮어쓴 뒤, 덮어쓰기 직전의 내 목록으로 되돌리는 버튼. */
  undoSharedEdit: string;
  /** 되돌린 뒤, 방금 고친 목록으로 다시 돌아가는 버튼. */
  redoSharedEdit: string;
  /** 항목 칸 제목 오른쪽 버튼: 섞기(줄 순서만 바꿈), 목록 지우기(항목 칸을 비움). 둘 다 바로 되돌릴 수 있다. */
  shuffleList: string;
  clearList: string;
  /** 섞은 뒤·지운 뒤 되돌리는 버튼과, 되돌린 뒤 다시 돌아가는 버튼. */
  undoShuffle: string;
  redoShuffle: string;
  undoClearList: string;
  redoClearList: string;
  /** 결과 창 제목과 버튼. */
  spinAgain: string;
  /** 발표 순서 페이지: 돌림판 가운데 양옆의 두 버튼, 설명 줄, 전체 순서 창. */
  pickAll: string;
  pickOne: string;
  orderGroup: string;
  orderHint: string;
  orderTitle: string;
  orderAgain: string;
  close: string;
  itemsHeading: string;
  itemsLabel: string;
  itemsHelp: string;
  count: string;
  historyHeading: string;
  /** 기록 순서 버튼 두 개를 묶은 이름(화면 낭독기가 읽는다). */
  historyOrder: string;
  historyNewest: string;
  historyOldest: string;
  historyEmpty: string;
  clearHistory: string;
  /** 지운 기록을 되살리는 버튼. 다음에 돌릴 때까지 남는다. */
  undoClear: string;
  historyCleared: string;
  historyRestored: string;
  wheelLabel: string;
  /** 항목이 1개일 때(영어 단수형). */
  wheelLabelOne: string;
  wheelEmpty: string;
  labelsHidden: string;
  msgOverflow: string;
  /** 빠진 줄이 1개일 때(영어 단수형). */
  msgOverflowOne: string;
  msgTruncated: string;
  msgEmpty: string;
  noticeShared: string;
  noticeSharedEdited: string;
  noticeSavedShown: string;
  noticeUndone: string;
  noticeRedone: string;
  noticeShuffled: string;
  noticeShuffleUndone: string;
  noticeShuffleRedone: string;
  /** 섞어도 순서가 같아질 수밖에 없을 때(같은 항목뿐). */
  noticeShuffleNone: string;
  /** 항목이 둘보다 적을 때. */
  noticeShuffleFew: string;
  noticeCleared: string;
  noticeClearUndone: string;
  noticeClearRedone: string;
  noticeBadLink: string;
  linkCopied: string;
  linkFallback: string;
  longLink: string;
  shareTooLarge: string;
  saveFailed: string;
  loadFailed: string;
  noscript: string;
  /** 짝 정하기 화면(PairApp.astro, client/pair.ts). 돌림판 화면은 이 키를 쓰지 않는다. */
  pairNamesHeading: string;
  pairNamesLabel: string;
  /** 명단 인원. {n}에 명단 인원. */
  pairCount: string;
  pairSizeHeading: string;
  /** 한 조 인원 버튼. {n}에 인원 수. */
  pairSize: string;
  pairCustom: string;
  pairCustomLabel: string;
  pairSplit: string;
  /** 조 제목. {n}은 조 번호, {m}은 그 조의 인원. */
  pairGroup: string;
  pairNeedTwo: string;
  /** {n}에 명단 인원(한 조 인원의 최댓값). */
  pairBadSize: string;
  /** {n}에 명단 인원, {k}에 한 조 인원. */
  pairTooLarge: string;
  /** {g}에 조 개수. */
  pairDone: string;
  menuButton: string;
  donate: string;
  donateNewWindow: string;
  moreMenu: string;
  displayGroup: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;
  contactLink: string;
  calcGroup: string;
  calcExprLabel: string;
  calcResultLabel: string;
  calcKeysLabel: string;
  calcClearAll: string;
  calcBackspace: string;
  calcHistoryTitle: string;
  calcHistoryNote: string;
  calcHistoryClear: string;
  calcHelp: string;
  calcErrEmpty: string;
  calcErrSyntax: string;
  calcErrDivZero: string;
  calcErrRange: string;
  pctModeLabel: string;
  pctModeOf: string;
  pctModeChange: string;
  pctModeRate: string;
  pctDirUp: string;
  pctDirDown: string;
  pctFieldPercent: string;
  pctFieldValue: string;
  pctFieldPart: string;
  pctFieldTotal: string;
  pctResultOf: string;
  pctResultUp: string;
  pctResultDown: string;
  pctResultRate: string;
  pctErrNumber: string;
  pctErrTotal: string;
  /** 뽑힐 확률(항목 칸 아래 줄과 결과 창). probDupe는 {name}(항목 이름), {c}(줄 수), {p}(퍼센트). probRest·probSameAll·probWinner는 {p}. */
  probSameAll: string;
  probDupe: string;
  probRest: string;
  probNote: string;
  probWinner: string;
  /** 확률 줄 옆 "계산 보기" 버튼 글자. 누르면 기본 계산기를 식이 채워진 채 새 탭에서 연다. */
  probCalc: string;
  /** 계산기 쪽에서 돌림판 확률 줄로 열렸을 때 보이는 안내(반올림 차이). */
  calcFromProb: string;
  /** 인라인 계산 패널을 닫는 버튼 글자. */
  probInlineClose: string;
  /** 인라인 계산 패널 안에서 전체 계산기 페이지로 가는 링크 글자. */
  probInlineFull: string;
}

/** 짝 정하기 화면의 문구 키. 브라우저(client/pair.ts)가 쓰는 것만 JSON으로 싣는다. */
export const PAIR_KEYS = [
  'pairNamesHeading',
  'pairNamesLabel',
  'pairCount',
  'pairSizeHeading',
  'pairSize',
  'pairCustom',
  'pairCustomLabel',
  'pairSplit',
  'pairGroup',
  'pairNeedTwo',
  'pairBadSize',
  'pairTooLarge',
  'pairDone',
] as const satisfies readonly (keyof Strings)[];

export type PairStrings = Pick<Strings, (typeof PAIR_KEYS)[number]>;

/** 계산기 화면(기본 계산기, 퍼센트 계산기)이 브라우저에 싣는 문구 키(CalcApp.astro가 #calc-strings로 싣는다, 2026-11-22). */
export const CALC_KEYS = [
  'calcExprLabel',
  'calcResultLabel',
  'calcKeysLabel',
  'calcHelp',
  'calcErrEmpty',
  'calcErrSyntax',
  'calcErrDivZero',
  'calcErrRange',
  'pctModeLabel',
  'pctModeOf',
  'pctModeChange',
  'pctModeRate',
  'pctDirUp',
  'pctDirDown',
  'pctFieldPercent',
  'pctFieldValue',
  'pctFieldPart',
  'pctFieldTotal',
  'pctResultOf',
  'pctResultUp',
  'pctResultDown',
  'pctResultRate',
  'pctErrNumber',
  'pctErrTotal',
] as const satisfies readonly (keyof Strings)[];

export type CalcStrings = Pick<Strings, (typeof CALC_KEYS)[number]>;

/** 영어 단수형: n이 1이면 one, 아니면 other. 한국어·일본어·중국어는 두 문구가 같다. */
export function countText(n: number, other: string, one: string): string {
  return n === 1 ? one : other;
}

/** "{name}" 같은 자리에 값을 넣는다. 없는 자리는 그대로 둔다. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole));
}
