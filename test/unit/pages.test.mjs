import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTENT_DIR, LANGS, SITE_URL } from '../../src/lib/i18n.ts';
import {
  CALC_PAGES,
  FOOTER_PAGES,
  PAGES,
  PRIVACY,
  SEARCH_PAGES,
  SITE_TEXT,
  WHEEL_PAGES,
  alternates,
  calcPagesFor,
  footerPagesFor,
  getPage,
  hasPage,
  navLabel,
  pageLangs,
  pagePath,
  pageUrl,
  sitemapXml,
  switchPath,
  wheelPagesFor,
} from '../../src/lib/pages.ts';
import { FACT_MARK, FORBIDDEN } from '../../tools/lib/forbidden.mjs';
import { BODY_RULES, frontProblems } from '../../tools/lib/prose.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const CONTENT = join(ROOT, 'src', 'content');
/** 가이드 글 5편(기획서 14절 2026-11-21, 네 언어 모두에 있다). */
const GUIDE_ARTICLES = ['guide-group-pairs', 'guide-presentation-order', 'guide-lunch-menu', 'guide-item-list', 'guide-history-share'];
/** 일본어·번체에 있는 페이지: 점심 메뉴 페이지만 빼고 전부(기획서 14절 2026-11-07, 2026-11-21). 짝 정하기는 2026-11-21에 일곱 언어로 늘렸다. */
const SHORT_SET = ['home', 'how', 'guide', 'order', 'pair', 'about', 'contact', 'terms', 'privacy', ...GUIDE_ARTICLES];
/** 계산기 두 쪽(2026-11-22): 일곱 언어 모두 있고, 머리말 "계산기 ▾" 묶음에만 든다. */
const CALC_IDS = ['calculator', 'percent-calculator'];

test('page list: unique ids and slugs, exactly one home, safe slugs, every page has Korean and English (except Korean-only pages)', () => {
  const ids = PAGES.map((p) => p.id);
  const slugs = PAGES.map((p) => p.slug);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
  assert.equal(new Set(slugs).size, slugs.length, 'slugs are unique');
  const homes = PAGES.filter((p) => p.kind === 'home');
  assert.equal(homes.length, 1);
  assert.equal(homes[0].slug, '');
  for (const p of PAGES) {
    assert.match(p.id, /^[a-z][a-z0-9-]*$/, `id ${p.id}`);
    if (p.kind !== 'home') assert.match(p.slug, /^[a-z][a-z0-9-]*$/, `slug ${p.slug}`);
    for (const dir of ['ko', 'ja', 'zh-hant', 'vi', 'th', 'id']) assert.notEqual(p.slug, dir, `a slug must not shadow the ${dir} home`);
    assert.ok(hasPage(p, 'ko'), `${p.id} has Korean`);
    assert.ok(hasPage(p, 'en'), `${p.id} has English`);
    for (const lang of pageLangs(p)) assert.ok(navLabel(p, lang).trim().length > 0, `${p.id} nav.${lang}`);
    for (const key of Object.keys(p.nav)) assert.ok(LANGS.includes(key), `${p.id}: unknown language key ${key}`);
  }
  assert.throws(() => getPage('nope'), /unknown page/);
  assert.throws(() => navLabel({ id: 'probe', nav: { en: 'x' } }, 'ko'), /no ko version/);
});

test('Japanese and Traditional Chinese have every page (2026-11-21 lunch menu and pair picker added)', () => {
  for (const lang of ['ja', 'zh-Hant']) {
    assert.deepEqual(
      PAGES.filter((p) => hasPage(p, lang)).map((p) => p.id),
      PAGES.map((p) => p.id).filter((id) => SHORT_SET.includes(id) || id === 'lunch' || CALC_IDS.includes(id)),
      lang,
    );
  }
  assert.deepEqual(
    PAGES.filter((p) => !hasPage(p, 'ja')).map((p) => p.id),
    [],
  );
});

test('paths and URLs per language', () => {
  const about = getPage('about');
  assert.equal(pagePath(getPage('home'), 'en'), '/');
  assert.equal(pagePath(getPage('home'), 'ko'), '/ko/');
  assert.equal(pagePath(getPage('home'), 'ja'), '/ja/');
  assert.equal(pagePath(getPage('home'), 'zh-Hant'), '/zh-hant/');
  assert.equal(pagePath(about, 'en'), '/about/');
  assert.equal(pagePath(about, 'ko'), '/ko/about/');
  assert.equal(pagePath(about, 'ja'), '/ja/about/');
  assert.equal(pagePath(about, 'zh-Hant'), '/zh-hant/about/');
  assert.equal(pageUrl(about, 'ko'), `${SITE_URL}/ko/about/`);
  assert.equal(pageUrl(about, 'zh-Hant'), `${SITE_URL}/zh-hant/about/`);
  const prefix = { en: '/', ko: '/ko/', ja: '/ja/', 'zh-Hant': '/zh-hant/', vi: '/vi/', th: '/th/', id: '/id/' };
  for (const p of PAGES) {
    for (const lang of pageLangs(p)) {
      const path = pagePath(p, lang);
      assert.ok(path.startsWith(prefix[lang]) && path.endsWith('/'), path);
      for (const other of LANGS.filter((l) => l !== lang && l !== 'en')) assert.ok(!path.startsWith(prefix[other]), `${path} must not look like ${other}`);
    }
  }
});

test('hreflang: every language the page has, plus x-default pointing at English (every page has English now)', () => {
  for (const p of PAGES) {
    const langs = pageLangs(p);
    const xDefault = hasPage(p, 'en') ? [{ hreflang: 'x-default', href: pageUrl(p, 'en') }] : [];
    assert.deepEqual(alternates(p), [...langs.map((l) => ({ hreflang: l, href: pageUrl(p, l) })), ...xDefault]);
    // 같은 페이지의 어느 언어 판에서 보아도 hreflang 목록이 같다(서로 가리킨다).
    assert.ok(alternates(p).some((a) => a.hreflang === 'ko'));
    if (hasPage(p, 'en')) assert.ok(alternates(p).some((a) => a.hreflang === 'en'));
  }
  for (const id of ['guide', ...GUIDE_ARTICLES]) {
    assert.deepEqual(
      alternates(getPage(id)).map((a) => a.hreflang),
      ['en', 'ko', 'ja', 'zh-Hant', 'vi', 'th', 'id', 'x-default'],
      id,
    );
  }
  assert.deepEqual(
    alternates(getPage('home')).map((a) => a.hreflang),
    ['en', 'ko', 'ja', 'zh-Hant', 'vi', 'th', 'id', 'x-default'],
  );
  assert.deepEqual(
    alternates(getPage('lunch')).map((a) => a.hreflang),
    ['en', 'ko', 'ja', 'zh-Hant', 'vi', 'th', 'id', 'x-default'],
  );
  assert.deepEqual(
    alternates(getPage('how')).map((a) => a.hreflang),
    ['en', 'ko', 'ja', 'zh-Hant', 'vi', 'th', 'id', 'x-default'],
  );
});

test('language switch target: the same page when it exists, otherwise that language home', () => {
  assert.equal(switchPath(getPage('about'), 'ja'), '/ja/about/');
  assert.equal(switchPath(getPage('about'), 'ko'), '/ko/about/');
  assert.equal(switchPath(getPage('how'), 'ko'), '/ko/how-it-works/');
  assert.equal(switchPath(getPage('how'), 'ja'), '/ja/how-it-works/');
  assert.equal(switchPath(getPage('how'), 'zh-Hant'), '/zh-hant/how-it-works/');
  assert.equal(switchPath(getPage('lunch'), 'ja'), '/ja/lunch-menu/');
  assert.equal(switchPath(getPage('lunch'), 'zh-Hant'), '/zh-hant/lunch-menu/');
  assert.equal(switchPath(getPage('order'), 'ja'), '/ja/presentation-order/');
  assert.equal(switchPath(getPage('order'), 'zh-Hant'), '/zh-hant/presentation-order/');
  assert.equal(switchPath(getPage('home'), 'zh-Hant'), '/zh-hant/');
  assert.equal(switchPath(getPage('guide-item-list'), 'en'), '/guide-item-list/');
  assert.equal(switchPath(getPage('guide-item-list'), 'ko'), '/ko/guide-item-list/');
  assert.equal(switchPath(getPage('guide-item-list'), 'ja'), '/ja/guide-item-list/');
  assert.equal(switchPath(getPage('guide-item-list'), 'zh-Hant'), '/zh-hant/guide-item-list/');
  assert.equal(switchPath(getPage('lunch'), 'ja'), '/ja/lunch-menu/');
  assert.equal(switchPath(undefined, 'ja'), '/ja/');
  assert.equal(switchPath(undefined, 'en'), '/');
  // 베트남어·태국어·인도네시아어(2026-11-21): 홈과 가이드 목록·가이드 글은 같은 쪽, 나머지는 그 언어의 홈.
  assert.equal(switchPath(getPage('home'), 'vi'), '/vi/');
  assert.equal(switchPath(getPage('guide'), 'th'), '/th/guide/');
  assert.equal(switchPath(getPage('guide-item-list'), 'id'), '/id/guide-item-list/');
  assert.equal(switchPath(getPage('how'), 'vi'), '/vi/how-it-works/');
  assert.equal(switchPath(getPage('order'), 'th'), '/th/presentation-order/');
  assert.equal(switchPath(getPage('about'), 'id'), '/id/about/');
  assert.equal(switchPath(getPage('lunch'), 'vi'), '/vi/lunch-menu/');
  assert.equal(switchPath(getPage('lunch'), 'ja'), '/ja/lunch-menu/');
});

test('privacy page: never carries ads, exact names per language', () => {
  assert.equal(PRIVACY.id, 'privacy');
  assert.equal(PRIVACY.noAds, true);
  // 2026-11-21 사용자 "광고를 뺄게": 소개·문의·이용약관·짝 정하기도 광고 없음.
  assert.equal(PRIVACY.nav.ko, '개인정보 처리방침'); // 개인정보위 지침: 띄어 쓴 이름
  assert.equal(PRIVACY.nav.en, 'Privacy Policy');
  assert.equal(PRIVACY.nav.ja, 'プライバシーポリシー');
  assert.equal(PRIVACY.nav['zh-Hant'], '隱私權政策');
  assert.deepEqual(
    PAGES.filter((p) => p.noAds).map((p) => p.id),
    ['pair', 'about', 'contact', 'terms', 'privacy'],
  );
});

test('header menu: home, the use-case pages and the pair picker; footer: the text pages with the privacy policy, minus the unlisted guide articles; each page once', () => {
  assert.deepEqual(
    WHEEL_PAGES.map((p) => p.id),
    PAGES.filter((p) => p.kind === 'home' || p.kind === 'tool' || p.kind === 'pair').map((p) => p.id),
  );
  assert.deepEqual(
    FOOTER_PAGES.map((p) => p.id),
    PAGES.filter((p) => p.kind === 'text' && p.unlisted !== true).map((p) => p.id),
  );
  assert.ok(FOOTER_PAGES.includes(PRIVACY), 'the privacy policy link stays in the footer');
  // 짝 정하기는 머리말 메뉴에만 있고 꼬리말에는 없다(한국어만). 2026-11-21 사용자 "권장대로함".
  assert.ok(WHEEL_PAGES.some((p) => p.id === 'pair') && !FOOTER_PAGES.some((p) => p.id === 'pair'), 'pair is in the header menu only');
  // 가이드 글 5편은 머리말·꼬리말 어디에도 없다(가이드 목록 쪽에서만 연결).
  for (const id of GUIDE_ARTICLES) {
    assert.equal(getPage(id).unlisted, true, id);
    assert.ok(!FOOTER_PAGES.some((p) => p.id === id) && !WHEEL_PAGES.some((p) => p.id === id), `${id} is not in the header or footer`);
  }
  // 빠짐없이: 글 빼고 모든 쪽은 머리말이나 꼬리말 가운데 하나 이상에 있다.
  for (const p of PAGES.filter((q) => q.unlisted !== true)) {
    assert.ok(WHEEL_PAGES.includes(p) || FOOTER_PAGES.includes(p) || CALC_PAGES.includes(p), `${p.id} is in the header or the footer`);
  }
  // 계산기 묶음(2026-11-22): 돌림판 메뉴·꼬리말에는 없고 계산기 묶음에만 있으며, 일곱 언어 모두 있다.
  assert.deepEqual(CALC_PAGES.map((p) => p.id), CALC_IDS);
  for (const lang of LANGS) assert.deepEqual(calcPagesFor(lang).map((p) => p.id), CALC_IDS, lang);
  for (const p of CALC_PAGES) assert.ok(!WHEEL_PAGES.includes(p) && !FOOTER_PAGES.includes(p), `${p.id} is only in the calculator menu`);
});

test('menus per language: Japanese and Chinese have a two-item wheel menu (home and presentation order) and all four footer pages', () => {
  assert.equal(wheelPagesFor('en').length, 4); // 홈·발표 순서·점심 메뉴·짝 정하기(2026-11-21 일곱 언어)
  assert.equal(wheelPagesFor('ko').length, 4);
  for (const lang of ['ja', 'zh-Hant']) {
    assert.deepEqual(
      wheelPagesFor(lang).map((p) => p.id),
      ['home', 'order', 'lunch', 'pair'],
      lang,
    );
  }
  // 꼬리말은 모든 언어가 같다: 작동 방식, 가이드 목록, 글 페이지 4개(소개·문의·이용약관·처리방침). 가이드 글 5편은 없다.
  // 베트남어·태국어·인도네시아어(2026-11-21)도 같은 여섯 쪽을 가진다.
  for (const lang of LANGS) {
    // 짝 정하기는 한국어 꼬리말에만 있다(2026-11-21).
    const expected = ['how', 'guide', 'about', 'contact', 'terms', 'privacy'];
    assert.deepEqual(
      footerPagesFor(lang).map((p) => p.id),
      expected,
      lang,
    );
    // 처리방침 링크가 모든 페이지 꼬리말에 있어야 한다는 규칙(기획서 14절 2026-11-21: 세 언어에도 처리방침 쪽을 만든다).
    assert.ok(footerPagesFor(lang).includes(PRIVACY), `${lang}: the privacy policy link is on every page footer`);
  }
});

test('site text: same keys in every language, nothing empty, no forbidden words', () => {
  const keys = Object.keys(SITE_TEXT.en).sort();
  for (const lang of LANGS) {
    assert.deepEqual(Object.keys(SITE_TEXT[lang]).sort(), keys, lang);
    for (const [k, v] of Object.entries(SITE_TEXT[lang])) {
      assert.ok(v.trim().length > 0, `${lang}.${k}`);
      for (const re of FORBIDDEN) assert.doesNotMatch(v, re, `${lang}.${k}`);
    }
  }
});

test('search pages: home, how it works, guide list and its five articles, presentation order, lunch menu, pair picker (seven languages); about, contact, terms and privacy are noIndex (2026-11-21)', () => {
  assert.deepEqual(SEARCH_PAGES.map((p) => p.id), ['home', 'how', 'guide', 'order', 'lunch', 'pair', 'calculator', 'percent-calculator', ...GUIDE_ARTICLES]);
  assert.deepEqual(PAGES.filter((p) => p.noIndex === true).map((p) => p.id), ['about', 'contact', 'terms', 'privacy']);
  // 글 페이지 중 검색에 내는 것은 작동 방식과 가이드(목록과 글 5편)뿐이다. 새 글 페이지를 더하면 검색에 낼지 여기서 정하게 한다.
  assert.deepEqual(
    PAGES.filter((p) => p.kind === 'text' && p.noIndex !== true).map((p) => p.id),
    ['how', 'guide', ...GUIDE_ARTICLES],
  );
  // 검색에 내는 주소(2026-11-21 베트남어·태국어·인도네시아어 추가): 홈 7개 언어(7), 작동 방식 7개 언어(7), 가이드 목록 7개 언어(7),
  // 발표 순서 7개 언어(7), 점심 메뉴 5개 언어(영어·한국어·베트남어·태국어·인도네시아어, 5), 가이드 글 5편 각 7개 언어(35) = 68개.
  // 짝 정하기는 2026-11-21에 일곱 언어로 늘어 7개를 더해 모두 77개(이전 한국어 1개 짝 정하기만 있던 71개에서 +6).
  // 2026-11-22 계산기 두 쪽(각 7개 언어, 14개)을 검색에 열었다: 77 + 14 = 91.
  assert.equal(SEARCH_PAGES.reduce((n, p) => n + pageLangs(p).length, 0), 91);
});

test('sitemap: one URL per search page and language it exists in, each with that page\'s alternates; noIndex pages are left out', () => {
  const xml = sitemapXml();
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n'));
  const urls = [...xml.matchAll(/<url><loc>([^<]+)<\/loc>((?:<xhtml:link [^>]+\/>)+)<\/url>/g)];
  assert.equal(urls.length, 91);
  for (const p of PAGES.filter((x) => x.noIndex === true)) {
    for (const lang of LANGS) assert.ok(!urls.some((m) => m[1] === pageUrl(p, lang)), `${p.id} (${lang}) is noIndex and must not be listed`);
  }
  for (const p of SEARCH_PAGES) {
    for (const lang of pageLangs(p)) {
      const u = urls.find((m) => m[1] === pageUrl(p, lang));
      assert.ok(u, pageUrl(p, lang));
      assert.equal([...u[2].matchAll(/<xhtml:link /g)].length, alternates(p).length);
    }
    for (const lang of LANGS.filter((l) => !hasPage(p, l))) assert.ok(!urls.some((m) => m[1] === pageUrl(p, lang)), `${p.id} must not be listed for ${lang}`);
  }
});

/** 글 파일의 앞부분 값 블록과 본문. */
function splitFront(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  return m ? { front: m[1], body: m[2] } : { front: '', body: text };
}

test('page text files: one per page and language it exists in, no extras, clean Markdown', () => {
  const expected = new Set();
  for (const p of PAGES) {
    for (const lang of pageLangs(p)) expected.add(p.kind === 'home' ? `home/${CONTENT_DIR[lang]}.md` : `pages/${CONTENT_DIR[lang]}/${p.slug}.md`);
  }
  const found = new Set([
    ...readdirSync(join(CONTENT, 'home')).map((n) => `home/${n}`),
    ...LANGS.flatMap((lang) => readdirSync(join(CONTENT, 'pages', CONTENT_DIR[lang])).map((n) => `pages/${CONTENT_DIR[lang]}/${n}`)),
  ]);
  assert.deepEqual([...found].sort(), [...expected].sort());

  for (const rel of expected) {
    const text = readFileSync(join(CONTENT, rel), 'utf8');
    const { front, body } = splitFront(text);
    assert.ok(front, `${rel}: front matter`);
    assert.match(front, /^reviewed: (true|false)$/m, `${rel}: reviewed`);
    assert.match(front, /^updated: \d{4}-\d{2}-\d{2}$/m, `${rel}: updated`);
    assert.doesNotMatch(front, /^slug:/m, `${rel}: no slug key`);
    for (const re of FORBIDDEN) assert.doesNotMatch(text, re, `${rel}: forbidden ${re}`);
    assert.doesNotMatch(text, FACT_MARK, `${rel}: fact-ID marker`);
    for (const [re, name] of BODY_RULES) assert.doesNotMatch(body, re, `${rel}: ${name}`);
    const kind = rel.startsWith('home/') ? 'home' : PAGES.find((p) => rel.endsWith(`/${p.slug}.md`))?.kind;
    assert.deepEqual(frontProblems(text, kind), [], `${rel}: front matter`);
    // 시행일은 이용약관·처리방침에만(제목 아래 "시행일 · 개정일", 2026-11-13)
    const legal = /\/(terms|privacy)\.md$/.test(rel);
    if (legal) assert.match(front, /^effective: \d{4}-\d{2}-\d{2}$/m, `${rel}: terms and privacy need an effective date`);
    else assert.doesNotMatch(front, /^effective:/m, `${rel}: only terms and privacy have an effective date`);
  }

  for (const p of PAGES.filter((page) => page.kind === 'tool')) {
    for (const lang of pageLangs(p)) {
      const { front } = splitFront(readFileSync(join(CONTENT, 'pages', CONTENT_DIR[lang], `${p.slug}.md`), 'utf8'));
      assert.match(front, /^tagline: /m, `${lang}/${p.slug}: tool page needs a tagline`);
      assert.match(front, /^sample:\s*$/m, `${lang}/${p.slug}: tool page needs a sample list`);
    }
  }
});
