// 빌드 결과(dist/) 검사: 파일, 페이지마다 head 태그·머리말·꼬리말, 링크, 금지 문자열, 사이트맵,
// 배포 설정 파일, 크기 예산. 페이지 목록은 빌드와 같은 src/lib/pages.ts를 따른다.
// 실행: npm run check:dist (먼저 npm run build)
// 배포 전: npm run release-check (빌드한 뒤 --release로 검사. 사용자가 확인하지 않은 글 reviewed: false가 있으면 실패)

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { LANGS, LANG_NAMES, SAMPLES, SITE_NAME, SITE_URL, otherLangs, t } from '../src/lib/i18n.ts';
import { PAGES, PRIVACY, SITE_TEXT, alternates, footerPagesFor, navLabel, pageLangs, pagePath, pageUrl, switchPath, wheelPagesFor } from '../src/lib/pages.ts';
import { FACT_MARK, FORBIDDEN } from './lib/forbidden.mjs';
import { BODY_RULES } from './lib/prose.mjs';
import { allowedEverywhere } from './lib/robots.mjs';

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
// 어느 페이지가 어느 언어에 있는지는 src/lib/pages.ts가 정한다(일본어·번체는 홈과 글 페이지 4개).
const expectedPages = PAGES.flatMap((page) => pageLangs(page).map((lang) => ({ page, lang, path: pagePath(page, lang) })));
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
for (const f of ['ko/404', 'ja/404', 'zh-hant/404', '404', 'en', 'wrangler.jsonc']) {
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
  // 검색에 내지 않는 페이지(noIndex)만 robots noindex가 하나 있고, 나머지(홈·발표 순서·점심 메뉴)는 robots 메타가 없어야 한다.
  const robotsMetas = metas.filter((m) => attr(m, 'name') === 'robots');
  if (page.noIndex) check(robotsMetas.length === 1 && attr(robotsMetas[0], 'content') === 'noindex', `${at}: noIndex page needs one <meta name="robots" content="noindex">`);
  else check(robotsMetas.length === 0, `${at}: should not have a robots meta`);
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
  // 구조화 데이터(JSON-LD, 2026-12-14 Ahrefs 감사 대응). 영어 홈: WebSite + WebPage. 다른 홈·도구 쪽: WebPage 하나(날짜).
  // 가이드 글: Article 하나(날짜). 나머지 글 쪽: 없음.
  const ld = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  const parsed = ld.map((m, i) => {
    try {
      return JSON.parse(m[1] ?? '');
    } catch {
      fail(`${at}: JSON-LD block ${i + 1} is not valid JSON`);
      return null;
    }
  });
  const byType = (type) => parsed.filter((d) => d?.['@type'] === type);
  const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const isGuide = page.id.startsWith('guide-');
  const expectWebSite = page.kind === 'home' && lang === 'en';
  const expectWebPage = page.kind === 'home' || page.kind === 'tool';
  check(byType('WebSite').length === (expectWebSite ? 1 : 0), `${at}: expected ${expectWebSite ? 1 : 0} WebSite JSON-LD, found ${byType('WebSite').length}`);
  check(byType('WebPage').length === (expectWebPage ? 1 : 0), `${at}: expected ${expectWebPage ? 1 : 0} WebPage JSON-LD, found ${byType('WebPage').length}`);
  check(byType('Article').length === (isGuide ? 1 : 0), `${at}: expected ${isGuide ? 1 : 0} Article JSON-LD, found ${byType('Article').length}`);
  check(ld.length === parsed.length && ld.length === byType('WebSite').length + byType('WebPage').length + byType('Article').length, `${at}: JSON-LD has a block with an unexpected @type`);
  const webSite = byType('WebSite')[0];
  if (webSite) {
    check(webSite['@context'] === 'https://schema.org', `${at}: JSON-LD WebSite @context`);
    check(webSite.name === SITE_NAME, `${at}: JSON-LD name should be "${SITE_NAME}"`);
    check(webSite.url === `${SITE_URL}/`, `${at}: JSON-LD url should be ${SITE_URL}/`);
    check(webSite.alternateName === new URL(SITE_URL).hostname, `${at}: JSON-LD alternateName should be ${new URL(SITE_URL).hostname}`);
  }
  for (const d of [...byType('WebPage'), ...byType('Article')]) {
    check(d['@context'] === 'https://schema.org', `${at}: ${d['@type']} JSON-LD @context`);
    check(isDate(d.dateModified), `${at}: ${d['@type']} dateModified must be YYYY-MM-DD, got ${d.dateModified}`);
    check(d.inLanguage === lang, `${at}: ${d['@type']} inLanguage should be ${lang}`);
    check(typeof d.url === 'string' || typeof d.mainEntityOfPage === 'string', `${at}: ${d['@type']} needs url`);
  }
  const article = byType('Article')[0];
  if (article) check(typeof article.headline === 'string' && article.headline.length > 0, `${at}: Article needs headline`);
  if (article) check(article.author?.url === `${SITE_URL}/`, `${at}: Article author.url should be ${SITE_URL}/`);
  if (article) check(article.image === `${SITE_URL}/guide-share.png` && existsSync(join(DIST, 'guide-share.png')), `${at}: Article image should be ${SITE_URL}/guide-share.png and that file must be in dist`);

  // 제목, 머리말, 꼬리말
  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => textOf(m[1]));
  check(h1s.length === 1, `${at}: exactly one <h1>, found ${h1s.length}`);
  const all = anchors(html);
  const header = /<header class="site-header">([\s\S]*?)<\/header>/.exec(html)?.[1] ?? '';
  // 언어 메뉴는 접는 메뉴 하나(.lang-narrow, 모든 화면 폭)이고, 다른 언어마다 링크 하나씩이다(기획서 14절 2026-11-21).
  // 링크는 그 언어에 같은 페이지가 있으면 그 페이지, 없으면 그 언어의 홈으로 간다. 지금 언어는 summary에 이름으로 보인다.
  const others = otherLangs(lang);
  const langLinks = all.filter((a) => /\sdata-lang-link[\s=>]/.test(a.tag));
  check(langLinks.length === others.length, `${at}: expected ${others.length} language links, found ${langLinks.length}`);
  for (const o of others) {
    const want = switchPath(page, o);
    const mine = langLinks.filter((a) => attr(a.tag, 'hreflang') === o);
    check(
      mine.length === 1 && mine.every((a) => a.href === want && attr(a.tag, 'lang') === o && a.text === LANG_NAMES[o]),
      `${at}: the link to ${o} should go to ${want} named ${LANG_NAMES[o]}, got ${JSON.stringify(mine.map((a) => [a.href, a.text]))}`,
    );
  }
  const narrowSet = /<nav class="lang-narrow"[^>]*>([\s\S]*?)<\/nav>/.exec(header)?.[1] ?? '';
  check(narrowSet !== '', `${at}: the language menu (lang-narrow) should be in the header`);
  check(!/lang-wide|lang-nav/.test(html), `${at}: the old two-row language set (lang-wide, lang-nav) should be gone`);
  // 언어 이름은 <span class="lang-name">에 든다. 휴대폰(700px 미만)에서는 지구 아이콘만 보인다(기획서 14절 2026-11-24).
  check(new RegExp(`<summary lang="${lang}"[^>]*>[\\s\\S]*?<span class="lang-name">${LANG_NAMES[lang]}</span></summary>`).test(narrowSet), `${at}: the language menu should show the current language name`);
  check(anchors(narrowSet).length === others.length, `${at}: the language menu should link the other ${others.length} languages`);
  // 머리말의 돌림판 메뉴: 그 언어에 있는 페이지만, 목록 순서, 지금 페이지에만 aria-current. 한 개뿐이면(일본어·번체는 홈만) 메뉴를 그리지 않는다.
  // 처리방침 링크는 꼬리말에만 둔다(2026-11-01 결정).
  const wheelPages = wheelPagesFor(lang);
  const menuHtml = /<nav class="wheel-nav"[^>]*>([\s\S]*?)<\/nav>/.exec(header)?.[1];
  if (wheelPages.length > 1) {
    const menuLinks = anchors(menuHtml ?? '');
    check(
      JSON.stringify(menuLinks.map((a) => a.href)) === JSON.stringify(wheelPages.map((p) => pagePath(p, lang))),
      `${at}: wheel menu links should be ${wheelPages.map((p) => pagePath(p, lang)).join(' ')}`,
    );
    check(JSON.stringify(menuLinks.map((a) => a.text)) === JSON.stringify(wheelPages.map((p) => navLabel(p, lang))), `${at}: wheel menu link names`);
    check(
      JSON.stringify(menuLinks.map((a) => attr(a.tag, 'aria-current'))) === JSON.stringify(wheelPages.map((p) => (p.id === page.id ? 'page' : null))),
      `${at}: wheel menu should mark only this page with aria-current`,
    );
  } else {
    check(menuHtml === undefined, `${at}: a wheel menu with one page should not be drawn`);
  }
  check(!anchors(header).some((a) => a.href === pagePath(PRIVACY, lang)), `${at}: the header should not link the privacy policy (footer only)`);
  const footerPages = footerPagesFor(lang);
  const footerNav = /<ul class="footer-nav">([\s\S]*?)<\/ul>/.exec(html)?.[1] ?? '';
  const footerLinks = anchors(footerNav);
  check(
    JSON.stringify(footerLinks.map((a) => a.href)) === JSON.stringify(footerPages.map((p) => pagePath(p, lang))),
    `${at}: footer links should be ${footerPages.map((p) => pagePath(p, lang)).join(' ')}`,
  );
  check(JSON.stringify(footerLinks.map((a) => a.text)) === JSON.stringify(footerPages.map((p) => navLabel(p, lang))), `${at}: footer link names`);
  // 일본어·번체 화면은 그 언어로만 쓴다: 보이는 글에 한글이 없고, 번체에는 가나가 없고, 일본어에는 가나가 있다(한국어 글이 남는 사고를 막는다).
  if (lang === 'ja' || lang === 'zh-Hant') {
    // 언어 링크 묶음에는 다른 언어의 이름(한국어, 日本語 등)이 있으니 빼고 본다. "메뉴 ▾"(.site-menu) 안의 언어 목록도 같다(2026-11-22).
    const bodyText = textOf(
      (/<body[^>]*>([\s\S]*)<\/body>/.exec(html)?.[1] ?? '')
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<nav class="lang-narrow"[\s\S]*?<\/nav>/g, '')
        .replace(/<details class="site-menu"[\s\S]*?<\/details>/g, ''),
    );
    check(!/[ᄀ-ᇿ㄰-㆏가-힯]/.test(bodyText), `${at}: Hangul found in the ${lang} page text`);
    if (lang === 'zh-Hant') check(!/[぀-ゟ゠-ヿ]/.test(bodyText), `${at}: kana found in the Traditional Chinese page text`);
    else check(/[぀-ゟ゠-ヿ]/.test(bodyText), `${at}: no kana found in the Japanese page text`);
  }
  const footerPrivacy = footerLinks.find((a) => a.href === pagePath(PRIVACY, lang));
  check(footerPrivacy && /\bprivacy-link\b/.test(attr(footerPrivacy.tag, 'class') ?? ''), `${at}: footer privacy link should be bold (class privacy-link)`);
  const footerNote = /<p class="footer-note">([\s\S]*?)<\/p>/.exec(html)?.[1];
  check(footerNote !== undefined && textOf(footerNote) === SITE_TEXT[lang].footerNote, `${at}: footer note missing or changed`);
  // 글 페이지 제목 아래 날짜: 이용약관·처리방침은 "시행일 · 개정일"(같은 날이어도 둘 다, 2026-11-14), 다른 글은 "마지막 수정"(2026-11-13).
  if (page.kind === 'text') {
    const line = /<p class="updated">([\s\S]*?)<\/p>/.exec(html)?.[1];
    const t = SITE_TEXT[lang];
    const dates = line === undefined ? [] : [...line.matchAll(/<time datetime="(\d{4}-\d{2}-\d{2})">\1<\/time>/g)].map((m) => m[1]);
    if (page.id === 'terms' || page.id === 'privacy') {
      const want = `${t.effective}: ${dates[0]} · ${t.revised}: ${dates[1]}`;
      check(line !== undefined && dates.length === 2 && dates[0] <= dates[1] && textOf(line) === want, `${at}: date line should be "${t.effective}: date · ${t.revised}: same or later date"`);
    } else {
      check(line !== undefined && dates.length === 1 && textOf(line) === `${t.updated}: ${dates[0]}`, `${at}: date line should be "${t.updated}: date"`);
    }
  }

  // 종류별
  const hasApp = html.includes('data-app="spinthename"');
  const textarea = /<textarea[^>]*>([\s\S]*?)<\/textarea>/.exec(html)?.[1];
  const sampleLines = textarea === undefined ? 0 : decode(textarea).split('\n').filter((l) => l.trim()).length;
  if (page.kind === 'home') {
    check(hasApp, `${at}: app marker missing`);
    check(!/data-list=/.test(html), `${at}: home uses the home list (no data-list)`);
    check(sampleLines === SAMPLES[lang].length, `${at}: home sample list should have ${SAMPLES[lang].length} lines (src/lib/i18n.ts SAMPLES), found ${sampleLines}`);
    check(title === t(lang).htmlTitle, `${at}: title should be ${t(lang).htmlTitle} (src/lib/i18n.ts), got ${title}`);
    check(description === t(lang).metaDescription, `${at}: description should be the home meta description (src/lib/i18n.ts)`);
    const word = t(lang).titleWord;
    check(h1s[0] === (word ? `${SITE_NAME} ${word}` : SITE_NAME), `${at}: h1 text is "${h1s[0]}"`);
    if (lang === 'ko') check(title === 'Spin the Name 돌림판 – 이름·메뉴 랜덤 뽑기', `${at}: Korean title changed: ${title}`);
    if (lang === 'en') {
      check(/wheel spinner/i.test(title), `${at}: English title should contain "wheel spinner"`);
      check(/spin the wheel/i.test(description), `${at}: English description should contain "spin the wheel"`);
    }
  } else if (page.kind === 'tool') {
    check(hasApp, `${at}: app marker missing`);
    check(html.includes(`data-list="${page.id}"`), `${at}: data-list="${page.id}" missing`);
    check(sampleLines >= 2, `${at}: sample list should have at least 2 lines, found ${sampleLines}`);
  } else if (page.kind === 'pair') {
    // 짝 정하기(2026-11-21): 돌림판이 아니다. 명단 칸, 한 조 인원 버튼, 나누기 버튼이 있고, 자기 스크립트 하나만 붙는다.
    check(!hasApp, `${at}: pair page should not contain the wheel`);
    check(html.includes('id="pair"') && html.includes('id="names"') && html.includes('id="split"'), `${at}: pair page markup (names, split) missing`);
    check(sampleLines === 7, `${at}: pair page sample list should have 7 names, found ${sampleLines}`);
    check(!/<canvas/i.test(html), `${at}: pair page should have no canvas (no wheel)`);
  } else if (page.kind === 'calc') {
    // 계산기(2026-11-22): 돌림판이 아니다. 기본 계산기는 식 칸과 키판, 퍼센트 계산기는 방식 버튼과 두 칸이 있고, 자기 스크립트 하나와 문구 JSON이 붙는다.
    check(!hasApp, `${at}: calculator page should not contain the wheel`);
    check(!/<canvas/i.test(html), `${at}: calculator page should have no canvas`);
    if (page.id === 'calculator') check(html.includes('id="calc-expr"') && html.includes('id="calc-keys"'), `${at}: calculator markup (expression box, keys) missing`);
    else check(html.includes('id="pct-a"') && html.includes('id="pct-b"') && html.includes('id="pct-modes"'), `${at}: percent calculator markup missing`);
    check(html.includes('id="calc-strings"'), `${at}: calculator strings (#calc-strings) missing`);
    check(!/<textarea/i.test(html), `${at}: calculator page should have no textarea`);
  } else {
    check(!hasApp, `${at}: text page should not contain the wheel`);
    // 글 페이지는 스크립트를 두지 않는다(기획서 14절 2026-11-24 "스크립트 기본 금지"). 허용 목록: 머리말 메뉴 스크립트 하나(data-allow="header-menus").
    // 구조화 데이터 블록(type="application/ld+json")은 실행되지 않는 글 조각이라 여기서 뺀다(위 JSON-LD 검사가 따로 본다).
    const scripts = [...html.matchAll(/<script\b([^>]*)>/gi)].map((m) => m[1]).filter((a) => !/type="application\/ld\+json"/.test(a));
    check(scripts.every((a) => /data-allow="(header-menus|theme-init)"/.test(a) && !/\ssrc=/i.test(a)), `${at}: text page should have no <script> except the allowed header menu and theme scripts`);
  }

  // 항목 칸 제목 오른쪽 버튼: 돌림판이 있는 페이지마다 "목록 지우기"와 "섞기"가 있다(발표 순서 페이지도, 2026-11-07 사용자 결정).
  if (hasApp) {
    check(html.includes('id="clear-list"'), `${at}: the Clear list button is missing`);
    check(html.includes('id="shuffle-list"'), `${at}: the Shuffle button is missing`);
    // 브라우저 코드가 읽는 문구: 이 쪽 언어의 문구가 JSON으로 한 번만 실려 있어야 한다(모든 언어를 JS에 싣지 않는다).
    const jsonBlocks = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter((m) => attr(`<script${m[1]}>`, 'id') === 'stn-strings');
    check(jsonBlocks.length === 1 && /type="application\/json"/.test(jsonBlocks[0]?.[1] ?? ''), `${at}: expected one <script id="stn-strings" type="application/json">, found ${jsonBlocks.length}`);
    let strings = null;
    try {
      strings = JSON.parse(jsonBlocks[0]?.[2] ?? '');
    } catch {
      fail(`${at}: #stn-strings is not valid JSON`);
    }
    if (strings) check(JSON.stringify(strings) === JSON.stringify(t(lang)), `${at}: #stn-strings should equal the ${lang} strings in src/lib/i18n.ts`);
  } else {
    check(!/id="stn-strings"/.test(html), `${at}: a page without the wheel should not carry the strings JSON`);
  }

  // 고정 문자: 페이지 목록에 오타가 있어도 통과하지 않게 직접 적는다.
  if (page.id === 'privacy') {
    const name = { en: 'Privacy Policy', ko: '개인정보 처리방침', ja: 'プライバシーポリシー', 'zh-Hant': '隱私權政策', vi: 'Chính sách xử lý thông tin cá nhân', th: 'นโยบายความเป็นส่วนตัว', id: 'Kebijakan Privasi' }[lang];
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
  // 처리방침과 404는 스크립트를 전혀 넣지 않는다. 짝 정하기는 사이트 자체 스크립트(/_astro/)만 허용하고, 외부 스크립트는 막는다.
  const scriptTags = [...html.matchAll(/<script\b[^>]*>/gi)].map((m) => m[0]);
  const strictNoScript = f === join(DIST, '404.html') || f.endsWith('privacy/index.html');
  // 머리말 메뉴 스크립트(data-allow="header-menus")만 허용한다. 광고·동의 스크립트는 여전히 금지.
  if (strictNoScript) check(scriptTags.every((s) => /data-allow="(header-menus|theme-init)"/.test(s) && !/\ssrc=/i.test(s)), `${where(f)}: only the header menu and theme scripts are allowed`);
  else check(scriptTags.every((s) => !/\ssrc=/i.test(s) || /\ssrc=["']\/_astro\//i.test(s)), `${where(f)}: only the site's own script allowed`);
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
  check(
    html.includes('Page not found') && html.includes('페이지를 찾을 수 없습니다') && html.includes('ページが見つかりません') && html.includes('找不到頁面'),
    'dist/404.html: all four languages',
  );
  const hrefs = anchors(html).map((a) => a.href);
  check(['/', '/ko/', '/ja/', '/zh-hant/'].every((h) => hrefs.includes(h)), 'dist/404.html: links to /, /ko/, /ja/ and /zh-hant/');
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
  // 사이트맵에는 검색에 내는 페이지만(noIndex 페이지는 뺀다).
  const want = expectedPages.filter((e) => !e.page.noIndex).map((e) => ({ loc: pageUrl(e.page, e.lang), alts: alternates(e.page) }));
  check(entries.length === want.length, `sitemap.xml: ${entries.length} URLs, expected ${want.length}`);
  for (const w of want) {
    const e = entries.find((x) => x.loc === w.loc);
    check(e, `sitemap.xml: missing ${w.loc}`);
    if (e) check(JSON.stringify(e.alts) === JSON.stringify(w.alts), `sitemap.xml: alternates of ${w.loc}`);
  }
  for (const e of expectedPages.filter((x) => x.page.noIndex)) check(!entries.some((x) => x.loc === pageUrl(e.page, e.lang)), `sitemap.xml: noIndex page listed ${pageUrl(e.page, e.lang)}`);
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
  check(/^User-agent: \*$/m.test(robots), 'robots.txt: needs a "User-agent: *" group');
  // Allow 줄은 쓰지 않는다: 네이버 검사기가 "Allow: /"를 Disallow보다 앞세웠다(2026-11-14, 성과 45절). "모두 허용"은 빈 "Disallow:"로 쓴다.
  check(!/^Allow:/im.test(robots), 'robots.txt: no "Allow:" lines (Naver let them win); write allow-all as an empty "Disallow:"');
  check(robots.split(/\r?\n/).includes(`Sitemap: ${SITE_URL}/sitemap.xml`), 'robots.txt: Sitemap line missing');
  // 검색에 내는 쪽: 구글·빙(그 밖의 로봇)은 전부 읽고, 네이버(Yeti)는 한국어 쪽과 영어 홈만 읽는다(2026-11-14, 기획서 14절).
  // 표준(가장 긴 규칙)·차례대로·묶음 합쳐 차례대로 세 방식 모두 같은 답이어야 한다(네이버 검사기가 표준과 다르게 읽은 일 뒤, 성과 45절).
  for (const page of PAGES.filter((p) => p.noIndex !== true)) {
    for (const lang of pageLangs(page)) {
      const path = pagePath(page, lang);
      check(allowedEverywhere(robots, 'Googlebot', path) === true && allowedEverywhere(robots, 'bingbot', path) === true, `robots.txt: ${path} must stay open to Google and Bing in every reading`);
      const naverWant = lang === 'ko' || path === '/';
      check(allowedEverywhere(robots, 'Yeti', path) === naverWant, `robots.txt: ${path} should be ${naverWant ? 'open' : 'closed'} to Naver (Yeti) in every reading`);
    }
  }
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
    // 구조화 데이터(type="application/ld+json")와 문구 JSON(type="application/json")은 실행되는 코드가 아니라 크기 예산에서 뺀다.
    for (const m of readHtml(f).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      if (m[2].trim() && !/type="application\/(ld\+)?json"/i.test(m[1])) inline.add(m[2]);
    }
  }
  const inlineText = [...inline].join('\n');
  const jsText = js.map((f) => readFileSync(f, 'utf8')).join('\n');
  const jsRaw = Buffer.byteLength(jsText) + Buffer.byteLength(inlineText);
  const jsGzip = gzipSync(Buffer.from(jsText + inlineText), { level: 9 }).length;
  const cssRaw = css.reduce((n, f) => n + statSync(f).size, 0);
  notes.push(`JS ${jsRaw} B raw, ${jsGzip} B gzip (${js.length} files + ${inline.size} distinct inline); CSS ${cssRaw} B`);
  check(jsRaw <= 45 * 1024, `JS too big: ${jsRaw} B raw (budget 45 KB)`);
  check(jsGzip <= 16 * 1024, `JS too big: ${jsGzip} B gzip (budget 16 KB)`);
  check(cssRaw <= 18 * 1024, `CSS too big: ${cssRaw} B (budget 18 KB)`);
  // 페이지 글과 꼬리말 문구가 브라우저 JS에 섞이지 않았는지(페이지 목록·글은 빌드 때만 쓴다).
  for (const s of ['개인정보 처리방침', 'プライバシーポリシー', '隱私權政策', ...LANGS.map((l) => SITE_TEXT[l].footerNote)]) {
    check(!jsText.includes(s), `JS bundle contains page text: "${s.slice(0, 30)}…"`);
  }
  // 문구는 이 쪽 언어 것만 JSON으로 실으므로 JS에는 다른 언어의 문구 표가 없어야 한다(언어를 늘려도 JS가 커지지 않게).
  for (const lang of LANGS) {
    check(!jsText.includes(t(lang).metaDescription), `JS bundle contains the ${lang} strings table (strings belong in the page JSON)`);
  }
}

for (const n of notes) console.log(n);
if (failures.length) {
  console.error(`check:dist failed (${failures.length}):`);
  for (const f of failures) console.error(' - ' + f);
  process.exit(1);
}
console.log(`check:dist passed (${htmlFiles.length} HTML files${RELEASE ? ', release' : ''})`);
