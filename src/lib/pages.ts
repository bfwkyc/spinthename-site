// 사이트의 페이지 목록. head 태그(canonical·hreflang), 언어 링크, 머리말·꼬리말 링크, 사이트맵,
// 빌드 검사(tools/check-dist.mjs), 화면 시험(tools/e2e.mjs)이 모두 이 목록을 따른다.
// 빌드와 Node 도구만 가져다 쓴다. 브라우저 코드(src/client/)는 가져오지 않는다(글이 JS에 실리지 않게).
// Node가 타입만 지우고 바로 읽으므로 지울 수 있는 TypeScript 문법만 쓰고, astro:* 모듈은 가져오지 않는다.

import { LANGS, absoluteUrl, localePath, type Lang } from './i18n.ts';

export type PageKind = 'home' | 'tool' | 'text';

export interface PageDef {
  /** 영구 이름. 도구 페이지는 목록 저장 이름(stn.items.<id>.v1)에도 쓰므로 바꾸지 않는다. */
  readonly id: string;
  /** home: 언어별 첫 화면, tool: 돌림판 + 그 용도 글, text: 글만. */
  readonly kind: PageKind;
  /** 주소 조각. 홈은 ''. 주소는 localePath(lang, slug)이고 한·영이 같은 조각을 쓴다. */
  readonly slug: string;
  /** 머리말·꼬리말 링크에 보이는 이름. */
  readonly nav: Readonly<Record<Lang, string>>;
  /** 광고·동의 스크립트를 영원히 넣지 않는 페이지(개인정보 처리방침: 애드센스 처리방침 주소 규칙). */
  readonly noAds?: true;
}

export const PAGES = [
  { id: 'home', kind: 'home', slug: '', nav: { en: 'Home', ko: '홈' } },
  { id: 'how', kind: 'text', slug: 'how-it-works', nav: { en: 'How it works', ko: '작동 방식' } },
  { id: 'order', kind: 'tool', slug: 'presentation-order', nav: { en: 'Presentation order', ko: '발표 순서' } },
  { id: 'lunch', kind: 'tool', slug: 'lunch-menu', nav: { en: 'Lunch menu', ko: '점심 메뉴' } },
  { id: 'about', kind: 'text', slug: 'about', nav: { en: 'About', ko: '소개' } },
  { id: 'contact', kind: 'text', slug: 'contact', nav: { en: 'Contact', ko: '문의' } },
  { id: 'terms', kind: 'text', slug: 'terms', nav: { en: 'Terms of use', ko: '이용약관' } },
  // 개인정보위 작성지침: 명칭은 반드시 "개인정보 처리방침"(띄어 씀).
  { id: 'privacy', kind: 'text', slug: 'privacy', nav: { en: 'Privacy Policy', ko: '개인정보 처리방침' }, noAds: true },
] as const satisfies readonly PageDef[];

export type PageId = (typeof PAGES)[number]['id'];

export function getPage(id: string): PageDef {
  const p = PAGES.find((page) => page.id === id);
  if (!p) throw new Error(`unknown page: ${id}`);
  return p;
}

export function pagePath(page: PageDef, lang: Lang): string {
  return localePath(lang, page.slug);
}

export function pageUrl(page: PageDef, lang: Lang): string {
  return absoluteUrl(lang, page.slug);
}

/** hreflang 목록: 언어마다 하나, 그리고 x-default는 영어 페이지. */
export function alternates(page: PageDef): { hreflang: string; href: string }[] {
  return [...LANGS.map((l) => ({ hreflang: l, href: pageUrl(page, l) })), { hreflang: 'x-default', href: pageUrl(page, 'en') }];
}

/** 머리말 돌림판 메뉴에 늘어놓는 페이지(홈과 용도 페이지, 목록 순서). */
export const WHEEL_PAGES: readonly PageDef[] = PAGES.filter((p) => p.kind !== 'text');

/** 꼬리말에 늘어놓는 페이지(글 페이지, 목록 순서). 돌림판 페이지는 머리말 메뉴에 있다. */
export const FOOTER_PAGES: readonly PageDef[] = PAGES.filter((p) => p.kind === 'text');

export const PRIVACY: PageDef = getPage('privacy');

/** 머리말·꼬리말과 글 페이지의 짧은 문구. 브라우저 JS에 실리지 않게 i18n.ts가 아니라 여기 둔다. */
export const SITE_TEXT: Record<Lang, { wheelNav: string; footerNav: string; footerNote: string; updated: string }> = {
  en: {
    wheelNav: 'Wheels',
    footerNav: 'Site pages',
    footerNote:
      "Your list is saved only in this browser, and the site's code contains nothing that sends it over the network. A share link carries the list inside the link itself.",
    updated: 'Last updated',
  },
  ko: {
    wheelNav: '돌림판 메뉴',
    footerNav: '사이트 안내',
    footerNote: '목록은 이 브라우저에만 저장되며, 이 사이트의 코드에는 목록을 네트워크로 보내는 부분이 없습니다. 공유 링크는 목록을 링크 안에 담아 전달합니다.',
    updated: '마지막 수정',
  },
};

/** sitemap.xml 본문. 페이지 × 언어마다 <url> 하나, 각각 hreflang 3개. 주소 조각은 [a-z0-9-]라 이스케이프가 필요 없다. */
export function sitemapXml(): string {
  const urls = PAGES.flatMap((p) =>
    LANGS.map((lang) => {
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
