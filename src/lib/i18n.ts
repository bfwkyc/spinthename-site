// 화면 문구(영어·한국어)와 언어별 주소. 문구는 이 사이트용으로 새로 썼다(임시본).

export const SITE_URL = 'https://spinthename.net';
export const SITE_NAME = 'Spin the Name';
export const LANGS = ['en', 'ko'] as const;
export type Lang = (typeof LANGS)[number];

/** 언어별 주소. 영어는 "/", 한국어는 "/ko/". */
export function localePath(lang: Lang): string {
  return lang === 'ko' ? '/ko/' : '/';
}

export function absoluteUrl(lang: Lang): string {
  return SITE_URL + localePath(lang);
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
  skip: string;
  removeAndSpin: string;
  optionsLabel: string;
  sound: string;
  reduceMotion: string;
  fullscreen: string;
  copyLink: string;
  showSaved: string;
  result: string;
  itemsHeading: string;
  itemsLabel: string;
  itemsHelp: string;
  count: string;
  historyHeading: string;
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
  noticeBadLink: string;
  linkCopied: string;
  linkFallback: string;
  longLink: string;
  shareTooLarge: string;
  saveFailed: string;
  loadFailed: string;
  aboutHeading: string;
  aboutRandom: string;
  aboutPrivacy: string;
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
  result: 'Result: {name}',
  itemsHeading: 'Items',
  itemsLabel: 'Items (one per line)',
  itemsHelp: 'Up to {max} items. Blank lines are skipped.',
  count: '{n} / {max}',
  historyHeading: 'Spin history',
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
  noticeBadLink: 'This shared link could not be opened, so your own list is shown.',
  linkCopied: 'Link copied. Anyone who opens it sees this list.',
  linkFallback: 'Copy this link:',
  longLink: 'This link is {n} characters long; some apps may cut long links.',
  shareTooLarge: 'This list is too large to fit in a share link. Remove some items or shorten long ones.',
  saveFailed: 'This browser is not saving your list, so it will be lost when you close the page.',
  loadFailed: 'Something went wrong while starting the wheel. Please reload the page.',
  aboutHeading: 'How the pick works',
  aboutRandom:
    'The result is chosen before the wheel moves, using your browser’s cryptographically secure random number generator (crypto.getRandomValues) with rejection sampling, so every line has the same chance. The spin only shows that result.',
  aboutPrivacy: 'Your list is saved only in this browser and is not sent to our server. A share link carries the list inside the link itself.',
  noscript: 'This wheel needs JavaScript. Please turn it on to spin.',
};

const ko: Strings = {
  htmlTitle: 'Spin the Name 돌림판 – 이름·메뉴 랜덤 뽑기',
  metaDescription:
    '이름이나 메뉴를 한 줄에 하나씩 적고 돌림판을 돌려 하나를 무작위로 뽑으세요. 키보드로 조작할 수 있고, 결과는 화면 낭독기가 읽을 수 있는 글로도 나옵니다.',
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
  result: '결과: {name}',
  itemsHeading: '항목',
  itemsLabel: '항목 (한 줄에 하나씩)',
  itemsHelp: '최대 {max}개까지 넣을 수 있습니다. 빈 줄은 건너뜁니다.',
  count: '{n} / {max}',
  historyHeading: '돌린 기록',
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
  noticeBadLink: '공유 링크를 열 수 없어 내 목록을 보여 줍니다.',
  linkCopied: '링크를 복사했습니다. 링크를 연 사람은 이 목록을 봅니다.',
  linkFallback: '이 링크를 복사하세요:',
  longLink: '이 링크는 {n}자입니다. 일부 앱은 긴 링크를 자를 수 있습니다.',
  shareTooLarge: '목록이 너무 커서 공유 링크에 담을 수 없습니다. 항목을 줄이거나 긴 항목을 짧게 해 주세요.',
  saveFailed: '이 브라우저는 목록을 저장하지 않고 있어, 페이지를 닫으면 목록이 사라집니다.',
  loadFailed: '돌림판을 여는 중에 문제가 생겼습니다. 페이지를 새로 고쳐 주세요.',
  aboutHeading: '어떻게 뽑나요',
  aboutRandom:
    '결과는 바퀴가 움직이기 전에 브라우저의 암호학적으로 안전한 난수 생성기(crypto.getRandomValues)와 거절 샘플링으로 정해지므로 모든 줄이 똑같은 확률을 가집니다. 회전은 그 결과를 보여 줄 뿐입니다.',
  aboutPrivacy: '목록은 이 브라우저에만 저장되고 서버로 보내지 않습니다. 공유 링크는 목록을 링크 안에 담아 전달합니다.',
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

/** 처음 보여 줄 예시 항목(점심 메뉴). */
export const SAMPLES: Record<Lang, readonly string[]> = {
  en: ['Pizza', 'Tacos', 'Sushi', 'Ramen', 'Falafel', 'Curry'],
  ko: ['김치찌개', '비빔밥', '짜장면', '칼국수', '돈가스', '떡볶이'],
};
