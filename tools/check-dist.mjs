// 빌드 결과(dist/) 검사: 파일, 페이지마다 head 태그·머리말·꼬리말, 링크, 금지 문자열, 사이트맵,
// 배포 설정 파일, 크기 예산. 페이지 목록은 빌드와 같은 src/lib/pages.ts를 따른다.
// 실행: npm run check:dist (먼저 npm run build)
// 배포 전: npm run release-check (빌드한 뒤 --release로 검사. 사용자가 확인하지 않은 글 reviewed: false가 있으면 실패)

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { LANGS, SAMPLES, SITE_NAME, SITE_URL, otherLang } from '../src/lib/i18n.ts';
import { FOOTER_PAGES, PAGES, PRIVACY, SITE_TEXT, WHEEL_PAGES, alternates, pagePath, pageUrl } from '../src/lib/pages.ts';
import { FACT_MARK, FORBIDDEN } from './lib/forbidden.mjs';
import { BODY_RULES } from './lib/prose.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const CONTENT = join(ROOT, 'src', 'content');
const RELEASE = process.argv.includes('--release');
const failures = [];
const notes = [];

const fail = (msg) => failures.push(msg);
const check = (cond, msg) => {
  if (!cond) fail(msg);
};

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

function tags(html, name) {
  return [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map((m) => m[0]);
}

function attr(tag, name) {
  const m = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag);
  return m ? (m[2] ?? m[3] ?? m[4] ?? '') : null;
}

const decode = (s) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
/** 태그를 지운 보이는 글(공백은 하나로). */
const textOf = (fragment) => decode(fragment.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

/** <a>마다 { tag, href, text }. */
function anchors(html) {
  return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map((m) => {
    const tag = `<a${m[1]}>`;
    return { tag, href: attr(tag, 'href'), text: textOf(m[2]) };
  });
}

/** 페이지의 모든 id(나오는 순서대로, 겹침 포함). */
const idsOf = (html) => [...html.matchAll(/\sid="([^"]*)"/g)].map((m) => decode(m[1]));

const safeDecode = (s) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/** 주소("/ko/about/")에 해당하는 dist 파일. 확장자가 있으면 그 파일. */
function distFile(path) {
  const parts = path.split('/').filter(Boolean);
  if (parts.length && /\.[a-z0-9]+$/i.test(parts[parts.length - 1])) return join(DIST, ...parts);
  return join(DIST, ...parts, 'index.html');
}

const where = (f) => relative(ROOT, f).replaceAll('\\', '/');

if (!existsSync(DIST)) {
  console.error('dist/ is missing. Run npm run build first.');
  process.exit(1);
}

const htmlFiles = walk(DIST).filter((f) => f.endsWith('.html'));
const htmlCache = new Map();
const readHtml = (f) => {
  if (!htmlCache.has(f)) htmlCache.set(f, readFileSync(f, 'utf8'));
  return htmlCache.get(f);
};

// ---------- 파일 ----------
const expectedPages = PAGES.flatMap((page) => LANGS.map((lang) => ({ page, lang, path: pagePath(page, lang) })));
const expectedFiles = new Set(expectedPages.map((e) => distFile(e.path)));
for (const f of [...expectedFiles, ...['404.html', '_headers', 'robots.txt', 'ads.txt', 'favicon.svg', 'favicon-96.png', 'favicon.ico', 'sitemap.xml'].map((n) => join(DIST, n))]) {
  check(existsSync(f), `missing ${where(f)}`);
}
// favicon.ico: 검색 로봇과 옛 브라우저가 주소 /favicon.ico를 직접 요청한다. 없으면 404였고 네이버 서치어드바이저가 "수집 제한"으로 셌다(2026-11-07).
// 파일은 favicon-96.png와 같은 로고를 담은 아이콘 파일(PNG 그림 16·32·48·96px)이어야 한다.
{
  const f = join(DIST, 'favicon.ico');
  if (existsSync(f)) {
    const b = readFileSync(f);
    const count = b.length >= 6 ? b.readUInt16LE(4) : 0;
    check(b.length >= 6 && b.readUInt16LE(0) === 0 && b.readUInt16LE(2) === 1 && count >= 1, 'dist/favicon.ico is not an ICO file');
    const sizes = [];
    for (let i = 0; i < count && b.length >= 6 + 16 * (i + 1); i++) {
      const at = 6 + 16 * i;
      const len = b.readUInt32LE(at + 8);
      const off = b.readUInt32LE(at + 12);
      sizes.push(b[at] || 256);
      check(off + len <= b.length && b.subarray(off, off + 8).toString('hex') === '89504e470d0a1a0a', `dist/favicon.ico entry ${i} should hold a PNG inside the file`);
    }
    check([16, 32, 48, 96].every((s) => sizes.includes(s)), `dist/favicon.ico should hold 16, 32, 48 and 96 px pictures, found ${sizes.join(',')}`);
  }
}
// 파비콘 PNG: 구글이 지원한다고 적은 형식에 SVG가 없어 96px PNG를 함께 둔다(2026-11-02).
{
  const f = join(DIST, 'favicon-96.png');
  if (existsSync(f)) {
    const b = readFileSync(f);
    check(b.length >= 24 && b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a', 'dist/favicon-96.png is not a PNG');
    check(b.length >= 24 && b.readUInt32BE(16) === 96 && b.readUInt32BE(20) === 96, 'dist/favicon-96.png should be 96x96');
  }
}
for (const f of ['ko/404', '404', 'en', 'wrangler.jsonc']) {
  check(!existsSync(join(DIST, f)), `dist/${f} should not exist`);
}
for (const f of walk(DIST)) check(!f.endsWith('.md'), `${where(f)}: Markdown source copied into dist`);
for (const f of htmlFiles) {
  if (f.endsWith('index.html')) check(expectedFiles.has(f), `${where(f)}: page is not in src/lib/pages.ts`);
}

// ---------- 페이지마다 ----------
const AD_STRINGS = /adsbygoogle|googlesyndication|doubleclick|fundingchoices|googletagmanager/i;
for (const { page, lang, path } of expectedPages) {
  const file = distFile(path);
  if (!existsSync(file)) continue;
  const html = readHtml(file);
  const at = where(file);
  const other = otherLang(lang);
  const htmlTag = tags(html, 'html')[0] ?? '';
  check(attr(htmlTag, 'lang') === lang, `${at}: html lang should be ${lang}`);
  check((attr(htmlTag, 'data-ads') === 'off') === (page.noAds === true), `${at}: data-ads="off" only on noAds pages`);

  // head
  const titles = [...html.matchAll(/<title>([^<]*)<\/title>/g)];
  check(titles.length === 1, `${at}: exactly one <title>`);
  const title = decode(titles[0]?.[1] ?? '');
  const metas = tags(html, 'meta');
  const links = tags(html, 'link');
  const meta = (key, value) => metas.find((m) => attr(m, key) === value);
  const description = decode(attr(meta('name', 'description') ?? '', 'content') ?? '');
  check(description.length >= 70 && description.length <= 170, `${at}: description length ${description.length} (want 70..170)`);
  const canonical = links.filter((l) => attr(l, 'rel') === 'canonical');
  check(canonical.length === 1 && attr(canonical[0], 'href') === pageUrl(page, lang), `${at}: canonical should be ${pageUrl(page, lang)}`);
  const alts = links.filter((l) => attr(l, 'rel') === 'alternate');
  const wantAlts = alternates(page);
  check(alts.length === wantAlts.length, `${at}: expected ${wantAlts.length} alternate links, found ${alts.length}`);
  for (const { hreflang, href } of wantAlts) {
    const a = alts.find((l) => attr(l, 'hreflang') === hreflang);
    check(a && attr(a, 'href') === href, `${at}: hreflang ${hreflang} should be ${href}`);
  }
  check(attr(meta('property', 'og:url') ?? '', 'content') === pageUrl(page, lang), `${at}: og:url should equal canonical`);
  check(!/http-equiv\s*=\s*["']?refresh/i.test(html), `${at}: meta refresh found`);
  check(!meta('name', 'robots'), `${at}: should not have a robots meta`);
  // 제목에 사이트 이름은 한 번만(구글은 반복되는 사이트 이름을 제목에서 뺄 수 있다고 한다, 2026-11-02).
  check(title.split(SITE_NAME).length - 1 <= 1, `${at}: site name repeated in <title>: ${title}`);
  // 파비콘: 전체 주소의 PNG(96px)와 SVG.
  const icons = links.filter((l) => attr(l, 'rel') === 'icon');
  const iconPng = icons.find((l) => attr(l, 'type') === 'image/png');
  check(
    iconPng && attr(iconPng, 'href') === `${SITE_URL}/favicon-96.png` && attr(iconPng, 'sizes') === '96x96',
    `${at}: <link rel="icon"> PNG should be ${SITE_URL}/favicon-96.png with sizes 96x96`,
  );
  check(
    icons.some((l) => attr(l, 'type') === 'image/svg+xml' && attr(l, 'href') === `${SITE_URL}/favicon.svg`),
    `${at}: <link rel="icon"> SVG should be ${SITE_URL}/favicon.svg`,
  );
  // 구조화 데이터(JSON-LD): 영어 홈에만 WebSite 하나. 다른 페이지에는 없다.
  const ld = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  if (page.kind === 'home' && lang === 'en') {
    check(ld.length === 1, `${at}: expected exactly one JSON-LD block, found ${ld.length}`);
    let data = null;
    try {
      data = JSON.parse(ld[0]?.[1] ?? '');
    } catch {
      fail(`${at}: JSON-LD is not valid JSON`);
    }
    if (data) {
      check(data['@context'] === 'https://schema.org' && data['@type'] === 'WebSite', `${at}: JSON-LD should be a schema.org WebSite`);
      check(data.name === SITE_NAME, `${at}: JSON-LD name should be "${SITE_NAME}"`);
      check(data.url === `${SITE_URL}/`, `${at}: JSON-LD url should be ${SITE_URL}/`);
      check(data.alternateName === new URL(SITE_URL).hostname, `${at}: JSON-LD alternateName should be ${new URL(SITE_URL).hostname}`);
    }
  } else {
    check(ld.length === 0, `${at}: JSON-LD should only be on the English home page`);
  }

  // 제목, 머리말, 꼬리말
  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => textOf(m[1]));
  check(h1s.length === 1, `${at}: exactly one <h1>, found ${h1s.length}`);
  const all = anchors(html);
  const langLink = all.find((a) => attr(a.tag, 'id') === 'lang-link');
  check(langLink?.href === pagePath(page, other), `${at}: #lang-link should go to ${pagePath(page, other)}, got ${langLink?.href}`);
  check(langLink && attr(langLink.tag, 'hreflang') === other, `${at}: #lang-link hreflang should be ${other}`);
  // 머리말의 돌림판 메뉴: 목록 순서, 지금 페이지에만 aria-current. 처리방침 링크는 꼬리말에만 둔다(2026-11-01 결정).
  const header = /<header class="site-header">([\s\S]*?)<\/header>/.exec(html)?.[1] ?? '';
  const menuLinks = anchors(/<nav class="wheel-nav"[^>]*>([\s\S]*?)<\/nav>/.exec(header)?.[1] ?? '');
  check(
    JSON.stringify(menuLinks.map((a) => a.href)) === JSON.stringify(WHEEL_PAGES.map((p) => pagePath(p, lang))),
    `${at}: wheel menu links should be ${WHEEL_PAGES.map((p) => pagePath(p, lang)).join(' ')}`,
  );
  check(JSON.stringify(menuLinks.map((a) => a.text)) === JSON.stringify(WHEEL_PAGES.map((p) => p.nav[lang])), `${at}: wheel menu link names`);
  check(
    JSON.stringify(menuLinks.map((a) => attr(a.tag, 'aria-current'))) === JSON.stringify(WHEEL_PAGES.map((p) => (p.id === page.id ? 'page' : null))),
    `${at}: wheel menu should mark only this page with aria-current`,
  );
  check(!anchors(header).some((a) => a.href === pagePath(PRIVACY, lang)), `${at}: the header should not link the privacy policy (footer only)`);
  const footerNav = /<ul class="footer-nav">([\s\S]*?)<\/ul>/.exec(html)?.[1] ?? '';
  const footerLinks = anchors(footerNav);
  check(
    JSON.stringify(footerLinks.map((a) => a.href)) === JSON.stringify(FOOTER_PAGES.map((p) => pagePath(p, lang))),
    `${at}: footer links should be ${FOOTER_PAGES.map((p) => pagePath(p, lang)).join(' ')}`,
  );
  check(JSON.stringify(footerLinks.map((a) => a.text)) === JSON.stringify(FOOTER_PAGES.map((p) => p.nav[lang])), `${at}: footer link names`);
  const footerPrivacy = footerLinks.find((a) => a.href === pagePath(PRIVACY, lang));
  check(footerPrivacy && /\bprivacy-link\b/.test(attr(footerPrivacy.tag, 'class') ?? ''), `${at}: footer privacy link should be bold (class privacy-link)`);
  const footerNote = /<p class="footer-note">([\s\S]*?)<\/p>/.exec(html)?.[1];
  check(footerNote !== undefined && textOf(footerNote) === SITE_TEXT[lang].footerNote, `${at}: footer note missing or changed`);

  // 종류별
  const hasApp = html.includes('data-app="spinthename"');
  const textarea = /<textarea[^>]*>([\s\S]*?)<\/textarea>/.exec(html)?.[1];
  const sampleLines = textarea === undefined ? 0 : decode(textarea).split('\n').filter((l) => l.trim()).length;
  if (page.kind === 'home') {
    check(hasApp, `${at}: app marker missing`);
    check(!/data-list=/.test(html), `${at}: home uses the home list (no data-list)`);
    check(sampleLines === SAMPLES[lang].length, `${at}: home sample list should have ${SAMPLES[lang].length} lines (src/lib/i18n.ts SAMPLES), found ${sampleLines}`);
    if (lang === 'ko') {
      check(title === 'Spin the Name 돌림판 – 이름·메뉴 랜덤 뽑기', `${at}: Korean title changed: ${title}`);
      check(h1s[0] === 'Spin the Name 돌림판', `${at}: h1 text is "${h1s[0]}"`);
    } else {
      check(/wheel spinner/i.test(title), `${at}: English title should contain "wheel spinner"`);
      check(/spin the wheel/i.test(description), `${at}: English description should contain "spin the wheel"`);
    }
  } else if (page.kind === 'tool') {
    check(hasApp, `${at}: app marker missing`);
    check(html.includes(`data-list="${page.id}"`), `${at}: data-list="${page.id}" missing`);
    check(sampleLines >= 2, `${at}: sample list should have at least 2 lines, found ${sampleLines}`);
  } else {
    check(!hasApp, `${at}: text page should not contain the wheel`);
    check(!/<script/i.test(html), `${at}: text page should have no <script>`);
  }

  // 항목 칸 제목 오른쪽 버튼: 돌림판이 있는 페이지마다 "목록 지우기"가 있고, "섞기"는 발표 순서 페이지만 빼고 있다.
  if (hasApp) {
    check(html.includes('id="clear-list"'), `${at}: the Clear list button is missing`);
    check(html.includes('id="shuffle-list"') === (page.id !== 'order'), `${at}: the Shuffle button should ${page.id === 'order' ? 'not exist on the presentation order page' : 'exist'}`);
  }

  // 고정 문자: 페이지 목록에 오타가 있어도 통과하지 않게 직접 적는다.
  if (page.id === 'privacy') {
    const name = lang === 'ko' ? '개인정보 처리방침' : 'Privacy Policy';
    check(h1s[0] === name, `${at}: h1 should be exactly "${name}", got "${h1s[0]}"`);
    check(footerPrivacy?.text === name, `${at}: footer privacy link should read "${name}"`);
    check(title.startsWith(name), `${at}: <title> should start with "${name}"`);
  }
  if (page.id === 'contact') {
    check(html.includes('href="mailto:contact@spinthename.net"'), `${at}: mailto:contact@spinthename.net link missing`);
  }
}

// ---------- 광고·동의 스크립트를 넣지 않는 페이지(처리방침, 404) ----------
const noAdsFiles = [
  ...expectedPages.filter((e) => e.page.noAds).map((e) => distFile(e.path)),
  join(DIST, '404.html'),
];
for (const f of noAdsFiles) {
  if (!existsSync(f)) continue;
  const html = readHtml(f);
  check(attr(tags(html, 'html')[0] ?? '', 'data-ads') === 'off', `${where(f)}: data-ads="off" missing`);
  check(!/<script/i.test(html), `${where(f)}: no <script> allowed`);
  check(!/<iframe/i.test(html), `${where(f)}: no <iframe> allowed`);
  check(!AD_STRINGS.test(html), `${where(f)}: ad or consent code found`);
}

// ---------- 404 ----------
{
  const html = readHtml(join(DIST, '404.html'));
  const metas = tags(html, 'meta');
  const links = tags(html, 'link');
  check(metas.some((m) => attr(m, 'name') === 'robots' && /noindex/.test(attr(m, 'content') ?? '')), 'dist/404.html: noindex missing');
  check(!links.some((l) => attr(l, 'rel') === 'canonical'), 'dist/404.html: should not have canonical');
  check(!links.some((l) => attr(l, 'rel') === 'alternate'), 'dist/404.html: should not have hreflang');
  check(!metas.some((m) => attr(m, 'property') === 'og:url'), 'dist/404.html: should not have og:url');
  check(html.includes('Page not found') && html.includes('페이지를 찾을 수 없습니다'), 'dist/404.html: both languages');
  const hrefs = anchors(html).map((a) => a.href);
  check(hrefs.includes('/') && hrefs.includes('/ko/'), 'dist/404.html: links to / and /ko/');
}

// ---------- HTML 전체 규칙 ----------
for (const f of htmlFiles) {
  const html = readHtml(f);
  const at = where(f);
  for (const b of tags(html, 'button')) check(attr(b, 'type') === 'button', `${at}: button without type="button": ${b}`);
  check(!/\son[a-z]+\s*=/i.test(html.replace(/<script[\s\S]*?<\/script>/gi, '')), `${at}: inline on*= handler`);
  check(!/<style/i.test(html), `${at}: <style> found (CSS belongs in src/styles/global.css)`);
  check(!/data-footnotes/.test(html), `${at}: footnotes found (not supported in page text)`);
  for (const s of tags(html, 'script')) {
    const src = attr(s, 'src');
    check(src === null || src.startsWith('/_astro/'), `${at}: external script ${src}`);
  }
  // 마크다운 제목 id와 돌림판 id가 부딪히지 않게 한 페이지 안의 id는 하나씩만.
  const ids = idsOf(html);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  check(dup.length === 0, `${at}: duplicate id ${[...new Set(dup)].join(', ')}`);
  const idSet = new Set(ids);
  // 상대 주소("privacy/")도 이 페이지 주소를 기준으로 풀어서 본다. 사이트 밖 주소와 mailto:는 건너뛴다.
  const relDir = relative(DIST, dirname(f)).replaceAll('\\', '/');
  const pageBase = `${SITE_URL}/${relDir ? `${relDir}/` : ''}`;
  for (const { href } of anchors(html)) {
    if (!href) continue;
    if (/^\s*javascript:/i.test(href)) {
      fail(`${at}: javascript: link ${href}`);
      continue;
    }
    if (href.startsWith('#')) {
      const id = safeDecode(href.slice(1));
      check(id === '' || idSet.has(id), `${at}: link to missing #${id}`);
      continue;
    }
    let url;
    try {
      url = new URL(href, pageBase);
    } catch {
      fail(`${at}: unreadable link ${href}`);
      continue;
    }
    if (url.origin !== new URL(SITE_URL).origin) continue;
    const path = safeDecode(url.pathname);
    const frag = url.hash.slice(1);
    check(path.endsWith('/') || /\.[a-z0-9]+$/i.test(path), `${at}: internal link should end with "/": ${href}`);
    const target = distFile(path);
    if (!existsSync(target)) {
      fail(`${at}: link to a page that does not exist: ${href}`);
      continue;
    }
    if (frag && target.endsWith('.html')) {
      check(idsOf(readHtml(target)).includes(safeDecode(frag)), `${at}: link to missing id ${href}`);
    }
  }
}

// ---------- 금지 문자열, 마크다운 원본 규칙 ----------
const textFiles = [...walk(join(ROOT, 'src')), ...walk(join(ROOT, 'public')), ...walk(DIST)].filter(
  (f) => /\.(html|js|css|ts|astro|mjs|txt|svg|md|xml)$/.test(f) || f.endsWith('_headers'),
);
for (const f of textFiles) {
  const text = readFileSync(f, 'utf8');
  for (const re of FORBIDDEN) check(!re.test(text), `${where(f)}: forbidden text ${re}`);
}
const mdFiles = walk(CONTENT).filter((f) => f.endsWith('.md'));
const unreviewed = [];
for (const f of mdFiles) {
  const text = readFileSync(f, 'utf8');
  const at = where(f);
  check(!FACT_MARK.test(text), `${at}: fact-ID marker left in the page text`);
  const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---/, '');
  for (const [re, name] of BODY_RULES) check(!re.test(body), `${at}: ${name}`);
  const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '';
  check(!/^slug:/m.test(front), `${at}: "slug:" in front matter (it would change the page address)`);
  const reviewed = /^reviewed:\s*(true|false)\s*$/m.exec(front)?.[1];
  check(reviewed !== undefined, `${at}: front matter needs reviewed: true|false`);
  if (reviewed !== 'true') unreviewed.push(at);
}
for (const f of walk(DIST).filter((n) => /\.(html|xml|js)$/.test(n))) {
  check(!FACT_MARK.test(readFileSync(f, 'utf8')), `${where(f)}: fact-ID marker in the built site`);
}
if (unreviewed.length) {
  const msg = `${unreviewed.length} page text file(s) not reviewed by the user yet (reviewed: false): ${unreviewed.join(', ')}`;
  if (RELEASE) fail(`--release: ${msg}`);
  else notes.push(`note: ${msg}`);
}

// ---------- 사이트맵 ----------
{
  const xml = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  check(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), 'sitemap.xml: XML declaration');
  check(xml.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'), 'sitemap.xml: sitemap namespace');
  check(xml.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'), 'sitemap.xml: xhtml namespace');
  const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => ({
    loc: /<loc>([^<]*)<\/loc>/.exec(m[1])?.[1],
    alts: [...m[1].matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\/>/g)].map((a) => ({ hreflang: a[1], href: a[2] })),
  }));
  const want = expectedPages.map((e) => ({ loc: pageUrl(e.page, e.lang), alts: alternates(e.page) }));
  check(entries.length === want.length, `sitemap.xml: ${entries.length} URLs, expected ${want.length}`);
  for (const w of want) {
    const e = entries.find((x) => x.loc === w.loc);
    check(e, `sitemap.xml: missing ${w.loc}`);
    if (e) check(JSON.stringify(e.alts) === JSON.stringify(w.alts), `sitemap.xml: alternates of ${w.loc}`);
  }
  check(!xml.includes('404'), 'sitemap.xml: the 404 page must not be listed');
  check(entries.every((e) => e.loc?.startsWith(`${SITE_URL}/`)), 'sitemap.xml: absolute URLs on the site');
}

// ---------- 배포 설정 파일 ----------
{
  const headers = readFileSync(join(DIST, '_headers'), 'utf8');
  for (const line of [
    'X-Content-Type-Options: nosniff',
    'Referrer-Policy: strict-origin-when-cross-origin',
    'X-Frame-Options: DENY',
    "Content-Security-Policy: frame-ancestors 'none'",
    'Permissions-Policy: camera=(), microphone=(), geolocation=()',
    'Cache-Control: public, max-age=31536000, immutable',
  ]) {
    check(headers.includes(line), `_headers: missing "${line}"`);
  }
  check(!/Referrer-Policy:\s*no-referrer\s*$/im.test(headers), '_headers: Referrer-Policy must not be no-referrer');
  const robots = readFileSync(join(DIST, 'robots.txt'), 'utf8');
  check(/User-agent: \*/.test(robots) && /Allow: \//.test(robots), 'robots.txt: should allow all');
  check(robots.split(/\r?\n/).includes(`Sitemap: ${SITE_URL}/sitemap.xml`), 'robots.txt: Sitemap line missing');
  // ads.txt: 애드센스 소유 확인용(2026-11-02, 발행자 번호 pub-1667889158233608). 이 줄 하나만 있어야 한다.
  if (existsSync(join(DIST, 'ads.txt'))) {
    const adsLines = readFileSync(join(DIST, 'ads.txt'), 'utf8').split(/\r?\n/).filter((l) => l.trim());
    check(adsLines.length === 1 && adsLines[0] === 'google.com, pub-1667889158233608, DIRECT, f08c47fec0942fa0', 'ads.txt: should be exactly the one AdSense line');
  }
  const wranglerText = readFileSync(join(ROOT, 'wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  const wrangler = JSON.parse(wranglerText);
  check(wrangler.name === 'spinthename', 'wrangler.jsonc: name');
  check(wrangler.assets?.directory === './dist', 'wrangler.jsonc: assets.directory');
  check(wrangler.assets?.not_found_handling === '404-page', 'wrangler.jsonc: not_found_handling');
  check(/^\d{4}-\d{2}-\d{2}$/.test(wrangler.compatibility_date ?? ''), 'wrangler.jsonc: compatibility_date');
}

// ---------- 크기 예산 ----------
{
  const assets = walk(DIST);
  const js = assets.filter((f) => f.endsWith('.js'));
  const css = assets.filter((f) => f.endsWith('.css'));
  // 같은 인라인 스크립트(움직임 설정)는 페이지마다 똑같으므로 한 번만 센다.
  const inline = new Set();
  for (const f of htmlFiles) {
    // 구조화 데이터(type="application/ld+json")는 실행되는 코드가 아니라 크기 예산에서 뺀다.
    for (const m of readHtml(f).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (m[2].trim() && !/type="application\/ld\+json"/i.test(m[1])) inline.add(m[2]);
    }
  }
  const inlineText = [...inline].join('\n');
  const jsText = js.map((f) => readFileSync(f, 'utf8')).join('\n');
  const jsRaw = Buffer.byteLength(jsText) + Buffer.byteLength(inlineText);
  const jsGzip = gzipSync(Buffer.from(jsText + inlineText), { level: 9 }).length;
  const cssRaw = css.reduce((n, f) => n + statSync(f).size, 0);
  notes.push(`JS ${jsRaw} B raw, ${jsGzip} B gzip (${js.length} files + ${inline.size} distinct inline); CSS ${cssRaw} B`);
  check(jsRaw <= 40 * 1024, `JS too big: ${jsRaw} B raw (budget 40 KB)`);
  check(jsGzip <= 15 * 1024, `JS too big: ${jsGzip} B gzip (budget 15 KB)`);
  check(cssRaw <= 15 * 1024, `CSS too big: ${cssRaw} B (budget 15 KB)`);
  // 페이지 글과 꼬리말 문구가 브라우저 JS에 섞이지 않았는지(페이지 목록·글은 빌드 때만 쓴다).
  for (const s of ['개인정보 처리방침', SITE_TEXT.en.footerNote, SITE_TEXT.ko.footerNote]) {
    check(!jsText.includes(s), `JS bundle contains page text: "${s.slice(0, 30)}…"`);
  }
}

for (const n of notes) console.log(n);
if (failures.length) {
  console.error(`check:dist failed (${failures.length}):`);
  for (const f of failures) console.error(' - ' + f);
  process.exit(1);
}
console.log(`check:dist passed (${htmlFiles.length} HTML files${RELEASE ? ', release' : ''})`);
