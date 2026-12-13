// 검색엔진이 읽는 구조화 데이터(JSON-LD)를 만든다(2026-12-14, Ahrefs 2026-12-13 감사: Article 스키마와 기계가 읽는 날짜).
// 글(가이드)에는 Article, 돌림판·발표 순서·점심 메뉴 같은 도구 쪽에는 WebPage를 쓴다. 두 쪽 모두 날짜는 `updated`(고친 날짜) 값을 그대로 쓴다.
// 발행일(datePublished)은 사이트에 기록이 없어서 넣지 않는다(지어내지 않는다).
import { SITE_NAME, SITE_URL } from './i18n.ts';

export interface PageSchemaInput {
  /** 쪽 주소(절대 주소). */
  url: string;
  /** 쪽 언어 코드(예: en, ko, zh-hant). */
  lang: string;
  /** 쪽 제목(사이트 이름을 뺀 글 제목). */
  name: string;
  /** 쪽 설명. */
  description?: string;
  /** 마지막으로 고친 날짜(YYYY-MM-DD). */
  dateModified: string;
}

/** 가이드 글: Article. */
export function articleSchema(input: PageSchemaInput): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: input.name,
    ...(input.description ? { description: input.description } : {}),
    dateModified: input.dateModified,
    inLanguage: input.lang,
    // 대표 그림(구글 리치 결과 선택 항목, 2026-12-14). public/guide-share.png(1200×630)을 모든 가이드 글이 같이 쓴다.
    image: `${SITE_URL}/guide-share.png`,
    mainEntityOfPage: input.url,
    author: { '@type': 'Organization', name: SITE_NAME, url: `${SITE_URL}/` },
    publisher: { '@type': 'Organization', name: SITE_NAME },
  };
}

/** 도구·홈 쪽: WebPage(날짜만. 글 종류는 주지 않는다). */
export function webPageSchema(input: PageSchemaInput): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: input.name,
    ...(input.description ? { description: input.description } : {}),
    url: input.url,
    dateModified: input.dateModified,
    inLanguage: input.lang,
  };
}

/** 가이드 글인지(쪽 id가 guide-로 시작하는지). 가이드 목록(guide)은 글 묶음이라 제외한다. */
export function isGuideArticle(pageId: string): boolean {
  return pageId.startsWith('guide-');
}
