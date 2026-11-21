// 사이트의 페이지 목록. head 태그(canonical·hreflang), 언어 링크, 머리말·꼬리말 링크, 사이트맵,
// 빌드 검사(tools/check-dist.mjs), 화면 시험(tools/e2e.mjs)이 모두 이 목록을 따른다.
// 빌드와 Node 도구만 가져다 쓴다. 브라우저 코드(src/client/)는 가져오지 않는다(글이 JS에 실리지 않게).
// Node가 타입만 지우고 바로 읽으므로 지울 수 있는 TypeScript 문법만 쓰고, astro:* 모듈은 가져오지 않는다.
//
// 어느 페이지가 어느 언어에 있는지는 nav에 그 언어 키가 있는지로 정한다(별도 목록을 두지 않아 어긋나지 않는다).
// 영어·한국어는 모든 페이지가 있고, 일본어·번체는 점심 메뉴 페이지만 빼고 다 있다: 홈, 작동 방식(요약판), 가이드 목록, 발표 순서, 글 페이지 4개(소개·문의·이용약관·처리방침), 가이드 글 5편
// 베트남어·태국어·인도네시아어(2026-11-21 추가)는 홈, 가이드 목록, 가이드 글 5편만 있다. 작동 방식·발표 순서·점심 메뉴·글 페이지 4개는 번역 초안이 없어 만들지 않았다.
// 짝 정하기(pair, 2026-11-21)는 일곱 언어 모두에 있는 도구 페이지다(돌림판이 아니고, 머리말 돌림판 메뉴에 링크한다).
// 그 언어에 없는 페이지의 언어 링크는 그 언어의 홈으로 간다.
// (기획서 14절 2026-11-07. 발표 순서와 작동 방식은 같은 날 뒤에 더함. 꼬리말이 네 언어에서 같아지도록 작동 방식을 더했다.
//  가이드 목록과 가이드 글 5편은 기획서 14절 2026-11-21 결정으로 네 언어 모두에 더했다. 일본어·번체 점심 메뉴 글은 점심 메뉴 페이지 없이 쓴 글이다).

import { LANGS, absoluteUrl, localePath, type Lang } from './i18n.ts';

export type PageKind = 'home' | 'tool' | 'text' | 'pair' | 'calc';

export interface PageDef {
  /** 영구 이름. 도구 페이지는 목록 저장 이름(stn.items.<id>.v1)에도 쓰므로 바꾸지 않는다. */
  readonly id: string;
  /** home: 언어별 첫 화면, tool: 돌림판 + 그 용도 글, text: 글만, pair: 돌림판이 아닌 도구(짝 정하기, 명단을 조로 나눈다. 저장하지 않는다. 2026-11-21). */
  readonly kind: PageKind;
  /** 주소 조각. 홈은 ''. 주소는 localePath(lang, slug)이고 모든 언어가 같은 조각을 쓴다. */
  readonly slug: string;
  /** 머리말·꼬리말 링크에 보이는 이름. 이 페이지가 있는 언어마다 하나(없는 언어는 키가 없다). */
  readonly nav: Readonly<Partial<Record<Lang, string>>>;
  /** 광고·동의 스크립트를 영원히 넣지 않는 페이지(개인정보 처리방침: 애드센스 처리방침 주소 규칙). */
  readonly noAds?: true;
  /** 검색 결과에 내지 않는 페이지: head에 robots noindex, 사이트맵에서 뺀다. 사람은 그대로 들어오고 꼬리말 링크도 그대로다.
   *  robots.txt로 막지 않는다(막으면 검색 로봇이 noindex를 읽지 못한다). 기획서 14절 2026-11-14. */
  readonly noIndex?: true;
  /** 머리말·꼬리말 링크에 올리지 않는 글 페이지(가이드 글 5편). 주소·hreflang·사이트맵·검색은 다른 페이지와 같다.
   *  가이드 목록 쪽(guide)이 이 글들로 가는 링크를 쓴다. 기획서 14절 2026-11-21. */
  readonly unlisted?: true;
}

export const PAGES = [
  { id: 'home', kind: 'home', slug: '', nav: { en: 'Home', ko: '홈', ja: 'ホーム', 'zh-Hant': '首頁', vi: 'Trang chủ', th: 'หน้าแรก', id: 'Beranda' } },
  { id: 'how', kind: 'text', slug: 'how-it-works', nav: { en: 'How it works', ko: '작동 방식', ja: '仕組み', 'zh-Hant': '運作方式', vi: 'Cách hoạt động', th: 'วิธีการทำงาน', id: 'Cara kerja' } },
  // 가이드 목록(네 언어). 꼬리말에 네 언어 모두 보인다(기획서 14절 2026-11-21).
  { id: 'guide', kind: 'text', slug: 'guide', nav: { en: 'Guide', ko: '가이드', ja: 'ガイド', 'zh-Hant': '使用指南', vi: 'Hướng dẫn', th: 'คู่มือ', id: 'Panduan' } },
  { id: 'order', kind: 'tool', slug: 'presentation-order', nav: { en: 'Presentation order', ko: '발표 순서', ja: '発表順', 'zh-Hant': '發表順序', vi: 'Thứ tự thuyết trình', th: 'ลำดับการนำเสนอ', id: 'Urutan presentasi' } },
  { id: 'lunch', kind: 'tool', slug: 'lunch-menu', nav: { en: 'Lunch menu', ko: '점심 메뉴', vi: 'Thực đơn bữa trưa', th: 'เมนูอาหารกลางวัน', id: 'Menu makan siang', ja: '昼食メニュー', 'zh-Hant': '午餐菜單' } },
  // 짝 정하기(2026-11-21 사용자 승인, 2026-11-21 일곱 언어로 확대). 돌림판 메뉴에 있고(꼬리말에는 없다), 명단은 저장하지 않는다.
  { id: 'pair', kind: 'pair', slug: 'pair-picker', nav: { en: 'Pair picker', ko: '짝 정하기', ja: 'ペア決め', 'zh-Hant': '配對', vi: 'Chọn cặp', th: 'จับคู่', id: 'Pemilih pasangan' }, noAds: true },
  // 계산기 두 쪽(기획서 14절, 2026-11-22 구현 1차). 머리말 "계산기 ▾" 묶음에 있고 꼬리말에는 없다.
  // 검색 노출 전이라 noIndex(사이트맵에서도 뺀다). 광고는 넣지 않는다(noAds). 사용자 확인 뒤 검색에 낼지 정한다.
  {
    id: 'calculator',
    kind: 'calc',
    slug: 'calculator',
    nav: { en: 'Calculator', ko: '기본 계산기', ja: '基本計算機', 'zh-Hant': '基本計算機', vi: 'Máy tính cơ bản', th: 'เครื่องคิดเลขพื้นฐาน', id: 'Kalkulator dasar' },
    noAds: true,
    noIndex: true,
  },
  {
    id: 'percent-calculator',
    kind: 'calc',
    slug: 'percent-calculator',
    nav: { en: 'Percent calculator', ko: '퍼센트 계산기', ja: 'パーセント計算機', 'zh-Hant': '百分比計算機', vi: 'Máy tính phần trăm', th: 'เครื่องคิดเลขเปอร์เซ็นต์', id: 'Kalkulator persen' },
    noAds: true,
    noIndex: true,
  },
  { id: 'about', kind: 'text', slug: 'about', nav: { en: 'About', ko: '소개', ja: 'このサイトについて', 'zh-Hant': '關於', vi: 'Giới thiệu', th: 'เกี่ยวกับ', id: 'Tentang' }, noAds: true, noIndex: true },
  { id: 'contact', kind: 'text', slug: 'contact', nav: { en: 'Contact', ko: '문의', ja: 'お問い合わせ', 'zh-Hant': '聯絡方式', vi: 'Liên hệ', th: 'ติดต่อ', id: 'Kontak' }, noAds: true, noIndex: true },
  { id: 'terms', kind: 'text', slug: 'terms', nav: { en: 'Terms of use', ko: '이용약관', ja: '利用規約', 'zh-Hant': '使用條款', vi: 'Điều khoản sử dụng', th: 'ข้อกำหนดการใช้งาน', id: 'Ketentuan layanan' }, noAds: true, noIndex: true },
  // 개인정보위 작성지침: 한국어 명칭은 반드시 "개인정보 처리방침"(띄어 씀). 일본어·번체는 법정 명칭이 아니라 일반 용례다.
  {
    id: 'privacy',
    kind: 'text',
    slug: 'privacy',
    nav: { en: 'Privacy Policy', ko: '개인정보 처리방침', ja: 'プライバシーポリシー', 'zh-Hant': '隱私權政策', vi: 'Chính sách xử lý thông tin cá nhân', th: 'นโยบายความเป็นส่วนตัว', id: 'Kebijakan Privasi' },
    noAds: true,
    noIndex: true,
  },
  // 가이드 글 5편(src/content/pages/<언어>/guide-*.md, 네 언어). 머리말·꼬리말에는 없고, 가이드 목록 쪽에서만 연결된다.
  {
    id: 'guide-group-pairs',
    kind: 'text',
    slug: 'guide-group-pairs',
    nav: { en: 'Split into groups', ko: '모둠 나누기', ja: 'グループ分け', 'zh-Hant': '分組', vi: 'Chia nhóm', th: 'แบ่งกลุ่ม', id: 'Membagi kelompok' },
    unlisted: true,
  },
  {
    id: 'guide-presentation-order',
    kind: 'text',
    slug: 'guide-presentation-order',
    nav: {
      en: 'Draw presentation order',
      ko: '발표 순서 뽑기',
      ja: '発表順を決める',
      'zh-Hant': '選出發表順序',
      vi: 'Rút thứ tự thuyết trình',
      th: 'สุ่มลำดับการนำเสนอ',
      id: 'Memilih urutan presentasi',
    },
    unlisted: true,
  },
  {
    id: 'guide-lunch-menu',
    kind: 'text',
    slug: 'guide-lunch-menu',
    nav: { en: 'Choose a lunch menu', ko: '점심 메뉴 고르기', ja: '昼食メニューを選ぶ', 'zh-Hant': '選午餐菜單', vi: 'Chọn thực đơn bữa trưa', th: 'เลือกเมนูอาหารกลางวัน', id: 'Memilih menu makan siang' },
    unlisted: true,
  },
  {
    id: 'guide-item-list',
    kind: 'text',
    slug: 'guide-item-list',
    nav: { en: 'Build an item list', ko: '항목 목록 만들기', ja: '項目リストを作る', 'zh-Hant': '製作項目清單', vi: 'Tạo danh sách mục', th: 'ทำรายการตัวเลือก', id: 'Membuat daftar item' },
    unlisted: true,
  },
  {
    id: 'guide-history-share',
    kind: 'text',
    slug: 'guide-history-share',
    nav: {
      en: 'History and share links',
      ko: '기록과 공유 링크',
      ja: '履歴と共有リンク',
      'zh-Hant': '紀錄與分享連結',
      vi: 'Lịch sử và liên kết chia sẻ',
      th: 'ประวัติและลิงก์แชร์',
      id: 'Riwayat dan tautan berbagi',
    },
    unlisted: true,
  },
] as const satisfies readonly PageDef[];

export type PageId = (typeof PAGES)[number]['id'];

export function getPage(id: string): PageDef {
  const p = PAGES.find((page) => page.id === id);
  if (!p) throw new Error(`unknown page: ${id}`);
  return p;
}

/** 이 페이지가 있는 언어(LANGS 순서). */
export function pageLangs(page: PageDef): Lang[] {
  return LANGS.filter((l) => l in page.nav);
}

export function hasPage(page: PageDef, lang: Lang): boolean {
  return lang in page.nav;
}

/** 머리말·꼬리말에 보이는 이름. 그 언어에 없는 페이지면 오류(목록 실수를 빌드에서 잡는다). */
export function navLabel(page: PageDef, lang: Lang): string {
  const label = page.nav[lang];
  if (!label) throw new Error(`page ${page.id} has no ${lang} version`);
  return label;
}

export function pagePath(page: PageDef, lang: Lang): string {
  return localePath(lang, page.slug);
}

export function pageUrl(page: PageDef, lang: Lang): string {
  return absoluteUrl(lang, page.slug);
}

/** 언어 링크가 가는 곳: 그 언어에 같은 페이지가 있으면 그 페이지, 없으면(또는 목록 밖 페이지면) 그 언어의 홈. */
export function switchPath(page: PageDef | undefined, lang: Lang): string {
  return page && hasPage(page, lang) ? pagePath(page, lang) : localePath(lang);
}

/** hreflang 목록: 이 페이지가 있는 언어마다 하나, 그리고 x-default는 영어 페이지(영어 판이 있을 때만. 한국어만 있는 가이드 글에는 없다). */
export function alternates(page: PageDef): { hreflang: string; href: string }[] {
  return [
    ...pageLangs(page).map((l) => ({ hreflang: l, href: pageUrl(page, l) })),
    ...(hasPage(page, 'en') ? [{ hreflang: 'x-default', href: pageUrl(page, 'en') }] : []),
  ];
}

/** 머리말 메뉴에 늘어놓는 페이지(홈, 용도 페이지, 짝 정하기, 목록 순서). 짝 정하기는 2026-11-21 사용자 승인으로 머리말에 넣었다. */
export const WHEEL_PAGES: readonly PageDef[] = PAGES.filter((p) => p.kind === 'home' || p.kind === 'tool' || p.kind === 'pair');

/** 머리말 "계산기 ▾" 묶음에 넣는 페이지(기본 계산기, 퍼센트 계산기). 돌림판 메뉴(WHEEL_PAGES)와 따로 둔다(2026-11-22). */
export const CALC_PAGES: readonly PageDef[] = PAGES.filter((p) => p.kind === 'calc');

/** 꼬리말에 늘어놓는 페이지(글 페이지, 목록 순서). 돌림판 페이지와 짝 정하기는 머리말 메뉴에 있고, unlisted 글은 어디에도 링크로 올리지 않는다. 짝 정하기는 2026-11-21 사용자 "권장대로함"으로 꼬리말에서 뺐다(전에는 꼬리말에도 있었다). */
export const FOOTER_PAGES: readonly PageDef[] = PAGES.filter((p: PageDef) => p.kind === 'text' && p.unlisted !== true);

/** 그 언어에 있는 돌림판 메뉴 페이지. 한 개뿐이면 머리말에서 메뉴를 숨긴다(일본어·번체도 발표 순서가 생겨 이제는 둘이다). */
export function wheelPagesFor(lang: Lang): PageDef[] {
  return WHEEL_PAGES.filter((p) => hasPage(p, lang));
}

/** 그 언어에 있는 계산기 묶음 페이지. */
export function calcPagesFor(lang: Lang): PageDef[] {
  return CALC_PAGES.filter((p) => hasPage(p, lang));
}

/** 그 언어의 꼬리말 페이지. */
export function footerPagesFor(lang: Lang): PageDef[] {
  return FOOTER_PAGES.filter((p) => hasPage(p, lang));
}

export const PRIVACY: PageDef = getPage('privacy');

/** 머리말·꼬리말과 글 페이지의 짧은 문구. 브라우저 JS에 실리지 않게 i18n.ts가 아니라 여기 둔다. */
export const SITE_TEXT: Record<
  Lang,
  { wheelNav: string; footerNav: string; footerNote: string; updated: string; effective: string; revised: string; skip: string }
> = {
  en: {
    wheelNav: 'Wheels',
    footerNav: 'Site pages',
    footerNote:
      "Your list is saved only in this browser, and the site's code contains nothing that sends it over the network. A share link carries the list inside the link itself.",
    updated: 'Last updated',
    effective: 'Effective date',
    revised: 'Last revised',
    skip: 'Skip to content',
  },
  ko: {
    wheelNav: '돌림판 메뉴',
    footerNav: '사이트 안내',
    footerNote: '목록은 이 브라우저에만 저장되며, 이 사이트의 코드에는 목록을 네트워크로 보내는 부분이 없습니다. 공유 링크는 목록을 링크 안에 담아 전달합니다.',
    updated: '마지막 수정',
    effective: '시행일',
    revised: '개정일',
    skip: '본문으로 건너뛰기',
  },
  ja: {
    wheelNav: 'ホイールのメニュー',
    footerNav: 'サイト案内',
    footerNote:
      'リストはこのブラウザにだけ保存され、このサイトのコードにはリストをネットワークへ送る部分がありません。共有リンクは、リストをリンクの中に入れて渡します。',
    updated: '最終更新',
    effective: '施行日',
    revised: '改定日',
    skip: '本文へ移動',
  },
  'zh-Hant': {
    wheelNav: '轉盤選單',
    footerNav: '網站導覽',
    footerNote: '清單只會儲存在這個瀏覽器中，這個網站的程式碼裡沒有把清單傳送到網路上的部分。分享連結會把清單放在連結裡傳遞。',
    updated: '最後更新',
    effective: '生效日期',
    revised: '修訂日期',
    skip: '跳到主要內容',
  },
  // 베트남어·태국어·인도네시아어(2026-11-21 추가). 꼬리말 문구는 번역 감수 전.
  vi: {
    wheelNav: 'Menu vòng quay',
    footerNav: 'Thông tin trang',
    footerNote:
      'Danh sách chỉ được lưu trong trình duyệt này, và mã của trang không có phần nào gửi danh sách qua mạng. Liên kết chia sẻ chứa danh sách ngay trong liên kết.',
    updated: 'Cập nhật lần cuối',
    effective: 'Ngày có hiệu lực',
    revised: 'Sửa đổi lần cuối',
    skip: 'Chuyển đến nội dung',
  },
  th: {
    wheelNav: 'เมนูวงล้อ',
    footerNav: 'ข้อมูลเว็บไซต์',
    footerNote: 'รายการจะถูกบันทึกไว้ในเบราว์เซอร์นี้เท่านั้น และโค้ดของเว็บไซต์นี้ไม่มีส่วนที่ส่งรายการออกไปทางเครือข่าย ลิงก์แชร์จะบรรจุรายการไว้ในตัวลิงก์เอง',
    updated: 'อัปเดตล่าสุด',
    effective: 'วันที่มีผลบังคับใช้',
    revised: 'แก้ไขล่าสุด',
    skip: 'ข้ามไปยังเนื้อหา',
  },
  id: {
    wheelNav: 'Menu roda',
    footerNav: 'Info situs',
    footerNote:
      'Daftar hanya disimpan di peramban ini, dan kode situs ini tidak memuat bagian yang mengirim daftar lewat jaringan. Tautan berbagi membawa daftar di dalam tautannya sendiri.',
    updated: 'Terakhir diperbarui',
    effective: 'Tanggal berlaku',
    revised: 'Terakhir direvisi',
    skip: 'Lewati ke konten',
  },
};

/** 검색 결과에 내는 페이지(noIndex가 아닌 것, 목록 순서): 홈, 작동 방식, 가이드 목록과 가이드 글 5편, 발표 순서, 점심 메뉴. 네이버에는 한국어 쪽만 낸다(public/robots.txt). */
export const SEARCH_PAGES: readonly PageDef[] = PAGES.filter((p: PageDef) => p.noIndex !== true);

/** sitemap.xml 본문. 검색에 내는 페이지 × 그 페이지가 있는 언어마다 <url> 하나, 각각 그 페이지의 hreflang 전부.
 *  사이트맵은 검색 결과에 보이고 싶은 주소를 넣는 곳이라 noIndex 페이지는 넣지 않는다. 주소 조각은 [a-z0-9-]라 이스케이프가 필요 없다. */
export function sitemapXml(): string {
  const urls = SEARCH_PAGES.flatMap((p) =>
    pageLangs(p).map((lang) => {
      const links = alternates(p)
        .map((a) => `<xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}"/>`)
        .join('');
      return `<url><loc>${pageUrl(p, lang)}</loc>${links}</url>`;
    }),
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}
