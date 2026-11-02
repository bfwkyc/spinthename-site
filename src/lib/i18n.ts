// 돌림판 화면 문구(영어·한국어)와 언어별 주소. 문구는 이 사이트용으로 새로 썼다(임시본).
// 이 모듈은 브라우저 코드(client/app.ts)가 가져가므로 문구가 모두 JS에 실린다.
// 페이지 글·꼬리말처럼 브라우저에서 쓰지 않는 글은 여기 두지 않는다(lib/pages.ts, src/content/).

export const SITE_URL = 'https://spinthename.net';
export const SITE_NAME = 'Spin the Name';
export const LANGS = ['en', 'ko'] as const;
export type Lang = (typeof LANGS)[number];

/** 언어별 주소. 영어는 "/", 한국어는 "/ko/". slug("about")를 주면 "/about/", "/ko/about/". */
export function localePath(lang: Lang, slug = ''): string {
  return (lang === 'ko' ? '/ko/' : '/') + (slug ? `${slug}/` : '');
}

export function absoluteUrl(lang: Lang, slug = ''): string {
  return SITE_URL + localePath(lang, slug);
}

export function otherLang(lang: Lang): Lang {
  return lang === 'ko' ? 'en' : 'ko';
}

export const OG_LOCALE: Record<Lang, string> = { en: 'en_US', ko: 'ko_KR' };

export interface Strings {
  htmlTitle: string;
  metaDescription: string;
  tagline: string;
  /** 다른 언어 링크에 보이는 이름(그 언어로 적는다). */
  langName: string;
  /** 언어 링크의 접근성 이름. */
  langLinkLabel: string;
  spin: string;
  /** 도는 동안 돌림판 버튼의 화면 낭독기 이름(한 번 더 누르면 바로 결과). */
  skip: string;
  removeAndSpin: string;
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
  resultTitle: string;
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
}

const en: Strings = {
  htmlTitle: 'Spin the Name – Wheel Spinner & Random Name Picker',
  metaDescription:
    'Spin the wheel to pick a random name or option. A free wheel spinner you can use with a keyboard, with the result also given as text for screen readers.',
  tagline: 'Type names or choices, one per line, then spin to pick one at random.',
  langName: '한국어',
  langLinkLabel: '한국어로 보기',
  spin: 'Spin',
  skip: 'Skip animation',
  removeAndSpin: 'Remove “{name}” and spin again',
  optionsLabel: 'Wheel options',
  sound: 'Sound',
  reduceMotion: 'Reduce motion',
  fullscreen: 'Full screen',
  copyLink: 'Copy share link',
  showSaved: 'Show my saved list',
  undoSharedEdit: 'Restore my previous list',
  redoSharedEdit: 'Back to the list I just edited',
  shuffleList: 'Shuffle',
  clearList: 'Clear list',
  undoShuffle: 'Undo shuffle',
  redoShuffle: 'Back to the shuffled order',
  undoClearList: 'Undo clear',
  redoClearList: 'Clear again',
  resultTitle: 'Result',
  spinAgain: 'Spin again',
  pickAll: 'Pick all at once',
  pickOne: 'Pick one at a time',
  orderGroup: 'How to pick the order',
  orderHint: 'Pick all at once sets the whole order in one go; pick one at a time draws one team per press.',
  orderTitle: 'Speaking order',
  orderAgain: 'Pick again',
  close: 'Close',
  itemsHeading: 'Items',
  itemsLabel: 'Items (one per line)',
  itemsHelp: 'Up to {max} items. Blank lines are skipped.',
  count: '{n} / {max}',
  historyHeading: 'Spin history',
  historyOrder: 'History order',
  historyNewest: 'Newest first',
  historyOldest: 'Order drawn',
  historyEmpty: 'No spins yet.',
  clearHistory: 'Clear history',
  undoClear: 'Undo',
  historyCleared: 'History cleared.',
  historyRestored: 'History restored.',
  wheelLabel: 'Wheel with {n} items',
  wheelLabelOne: 'Wheel with {n} item',
  wheelEmpty: 'The wheel is empty',
  labelsHidden: 'With this many items the names do not fit on the wheel; the list is in the box above.',
  msgOverflow: 'Only the first {max} lines are on the wheel; {extra} more are left out.',
  msgOverflowOne: 'Only the first {max} lines are on the wheel; {extra} more is left out.',
  msgTruncated: 'Lines longer than {len} characters are cut to {len}.',
  msgEmpty: 'Add at least one item to spin.',
  noticeShared: 'You are viewing a shared list. Your saved list has not changed.',
  noticeSharedEdited: 'You edited the shared list, so it is now saved as your list in this browser.',
  noticeSavedShown: 'Showing your saved list.',
  noticeUndone: 'Your previous list is back.',
  noticeRedone: 'The list you just edited is back.',
  noticeShuffled: 'List shuffled.',
  noticeShuffleUndone: 'The list is back in its order from before the shuffle.',
  noticeShuffleRedone: 'The shuffled order is back.',
  noticeShuffleNone: 'There is no other order to shuffle to.',
  noticeShuffleFew: 'Add at least two items to shuffle.',
  noticeCleared: 'List cleared.',
  noticeClearUndone: 'The list from before you cleared it is back.',
  noticeClearRedone: 'List cleared again.',
  noticeBadLink: 'This shared link could not be opened, so your own list is shown.',
  linkCopied: 'Link copied. Anyone who opens it sees this list.',
  linkFallback: 'Copy this link:',
  longLink: 'This link is {n} characters long; some apps may cut long links.',
  shareTooLarge: 'This list is too large to fit in a share link. Remove some items or shorten long ones.',
  saveFailed: 'This browser is not saving your list, so it will be lost when you close the page.',
  loadFailed: 'Something went wrong while starting the wheel. Please reload the page.',
  noscript: 'This wheel needs JavaScript. Please turn it on to spin.',
};

const ko: Strings = {
  htmlTitle: 'Spin the Name 돌림판 – 이름·메뉴 랜덤 뽑기',
  metaDescription:
    '이름이나 메뉴를 한 줄에 하나씩 적고 돌림판을 돌려 하나를 무작위로 뽑으세요. 무료로 쓸 수 있고 키보드로도 조작할 수 있으며, 결과는 화면 낭독기가 읽을 수 있는 글로도 나옵니다.',
  tagline: '이름이나 메뉴를 한 줄에 하나씩 적고, 돌려서 하나를 무작위로 뽑으세요.',
  langName: 'English',
  langLinkLabel: 'View in English',
  spin: '돌리기',
  skip: '바로 결과 보기',
  removeAndSpin: '“{name}” 빼고 다시 돌리기',
  optionsLabel: '돌림판 설정',
  sound: '소리',
  reduceMotion: '움직임 줄이기',
  fullscreen: '전체 화면',
  copyLink: '공유 링크 복사',
  showSaved: '내 저장 목록 보기',
  undoSharedEdit: '내 이전 목록으로 되돌리기',
  redoSharedEdit: '방금 고친 목록으로 돌아가기',
  shuffleList: '섞기',
  clearList: '목록 지우기',
  undoShuffle: '섞기 전으로 되돌리기',
  redoShuffle: '섞은 순서로 돌아가기',
  undoClearList: '지우기 전으로 되돌리기',
  redoClearList: '다시 지우기',
  resultTitle: '결과',
  spinAgain: '다시 돌리기',
  pickAll: '한 번에 뽑기',
  pickOne: '하나씩 뽑기',
  orderGroup: '순서 뽑는 방법',
  orderHint: '한 번에 뽑기는 전체 순서를 한꺼번에 정하고, 하나씩 뽑기는 한 팀씩 뽑습니다.',
  orderTitle: '발표 순서',
  orderAgain: '다시 뽑기',
  close: '닫기',
  itemsHeading: '항목',
  itemsLabel: '항목 (한 줄에 하나씩)',
  itemsHelp: '최대 {max}개까지 넣을 수 있습니다. 빈 줄은 건너뜁니다.',
  count: '{n} / {max}',
  historyHeading: '돌린 기록',
  historyOrder: '기록 순서',
  historyNewest: '최신순',
  historyOldest: '뽑은 순',
  historyEmpty: '아직 돌린 기록이 없습니다.',
  clearHistory: '기록 지우기',
  undoClear: '되돌리기',
  historyCleared: '기록을 지웠습니다.',
  historyRestored: '기록을 되돌렸습니다.',
  wheelLabel: '항목 {n}개가 있는 돌림판',
  wheelLabelOne: '항목 {n}개가 있는 돌림판',
  wheelEmpty: '돌림판이 비어 있습니다',
  labelsHidden: '항목이 많아 돌림판에 이름을 다 쓸 수 없습니다. 목록은 위 입력 칸에 있습니다.',
  msgOverflow: '처음 {max}줄만 돌림판에 들어가고 나머지 {extra}줄은 빠집니다.',
  msgOverflowOne: '처음 {max}줄만 돌림판에 들어가고 나머지 {extra}줄은 빠집니다.',
  msgTruncated: '{len}자보다 긴 줄은 {len}자까지만 씁니다.',
  msgEmpty: '돌리려면 항목을 하나 이상 적어 주세요.',
  noticeShared: '공유받은 목록을 보고 있습니다. 내 저장 목록은 그대로입니다.',
  noticeSharedEdited: '공유받은 목록을 고쳐서, 이제 이 브라우저에 내 목록으로 저장합니다.',
  noticeSavedShown: '내 저장 목록을 보여 줍니다.',
  noticeUndone: '내 이전 목록으로 되돌렸습니다.',
  noticeRedone: '방금 고친 목록으로 돌아왔습니다.',
  noticeShuffled: '목록을 섞었습니다.',
  noticeShuffleUndone: '섞기 전 목록으로 되돌렸습니다.',
  noticeShuffleRedone: '섞은 목록으로 돌아왔습니다.',
  noticeShuffleNone: '섞을 수 있는 다른 순서가 없습니다.',
  noticeShuffleFew: '섞으려면 항목이 두 개 이상 있어야 합니다.',
  noticeCleared: '목록을 지웠습니다.',
  noticeClearUndone: '지우기 전 목록으로 되돌렸습니다.',
  noticeClearRedone: '목록을 다시 지웠습니다.',
  noticeBadLink: '공유 링크를 열 수 없어 내 목록을 보여 줍니다.',
  linkCopied: '링크를 복사했습니다. 링크를 연 사람은 이 목록을 봅니다.',
  linkFallback: '이 링크를 복사하세요:',
  longLink: '이 링크는 {n}자입니다. 일부 앱은 긴 링크를 자를 수 있습니다.',
  shareTooLarge: '목록이 너무 커서 공유 링크에 담을 수 없습니다. 항목을 줄이거나 긴 항목을 짧게 해 주세요.',
  saveFailed: '이 브라우저는 목록을 저장하지 않고 있어, 페이지를 닫으면 목록이 사라집니다.',
  loadFailed: '돌림판을 여는 중에 문제가 생겼습니다. 페이지를 새로 고쳐 주세요.',
  noscript: '이 돌림판은 자바스크립트가 필요합니다. 켜야 돌릴 수 있습니다.',
};

export const STRINGS: Record<Lang, Strings> = { en, ko };

export function t(lang: Lang): Strings {
  return STRINGS[lang];
}

/** 영어 단수형: n이 1이면 one, 아니면 other. 한국어는 두 문구가 같다. */
export function countText(n: number, other: string, one: string): string {
  return n === 1 ? one : other;
}

/** "{name}" 같은 자리에 값을 넣는다. 없는 자리는 그대로 둔다. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole));
}

/** 홈에서 처음 보여 줄 예시 항목(이름). 용도 페이지는 자기 예시를 글 앞부분 값(sample)에 둔다. */
export const SAMPLES: Record<Lang, readonly string[]> = {
  en: ['Avery', 'Jordan', 'Riley', 'Sam', 'Taylor', 'Morgan'],
  ko: ['창민', '유림', '상혁', '현숙', '우석'],
};
