// 빌드 결과(dist/) 검사: 파일, head 태그, 금지 문자열, 배포 설정 파일, 크기 예산.
// 실행: npm run check:dist (먼저 npm run build)

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SITE = 'https://spinthename.net';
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

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

if (!existsSync(DIST)) {
  console.error('dist/ is missing. Run npm run build first.');
  process.exit(1);
}

// ---------- 파일 ----------
for (const f of ['index.html', 'ko/index.html', '404.html', '_headers', 'robots.txt', 'favicon.svg']) {
  check(existsSync(join(DIST, f)), `missing dist/${f}`);
}
for (const f of ['ko/404', '404', 'en', 'wrangler.jsonc']) {
  check(!existsSync(join(DIST, f)), `dist/${f} should not exist`);
}

// ---------- 페이지 ----------
const pages = [
  { file: 'index.html', lang: 'en', canonical: `${SITE}/` },
  { file: 'ko/index.html', lang: 'ko', canonical: `${SITE}/ko/` },
];
const expectedAlternates = { en: `${SITE}/`, ko: `${SITE}/ko/`, 'x-default': `${SITE}/` };

for (const page of pages) {
  const html = readFileSync(join(DIST, page.file), 'utf8');
  const where = `dist/${page.file}`;
  const htmlTag = tags(html, 'html')[0] ?? '';
  check(attr(htmlTag, 'lang') === page.lang, `${where}: html lang should be ${page.lang}`);
  const titles = [...html.matchAll(/<title>([^<]*)<\/title>/g)];
  check(titles.length === 1, `${where}: exactly one <title>`);
  const title = decode(titles[0]?.[1] ?? '');
  const metas = tags(html, 'meta');
  const links = tags(html, 'link');
  const meta = (key, value) => metas.find((m) => attr(m, key) === value);
  const description = decode(attr(meta('name', 'description') ?? '', 'content') ?? '');
  check(description.length >= 70 && description.length <= 170, `${where}: description length ${description.length} (want 70..170)`);
  const canonical = links.filter((l) => attr(l, 'rel') === 'canonical');
  check(canonical.length === 1 && attr(canonical[0], 'href') === page.canonical, `${where}: canonical should be ${page.canonical}`);
  const alternates = links.filter((l) => attr(l, 'rel') === 'alternate');
  check(alternates.length === 3, `${where}: expected 3 alternate links, found ${alternates.length}`);
  for (const [hreflang, href] of Object.entries(expectedAlternates)) {
    const a = alternates.find((l) => attr(l, 'hreflang') === hreflang);
    check(a && attr(a, 'href') === href, `${where}: hreflang ${hreflang} should be ${href}`);
  }
  check(attr(meta('property', 'og:url') ?? '', 'content') === page.canonical, `${where}: og:url should equal canonical`);
  check(!/http-equiv\s*=\s*["']?refresh/i.test(html), `${where}: meta refresh found`);
  check(!meta('name', 'robots'), `${where}: should not have a robots meta`);
  if (page.lang === 'ko') {
    check(title === 'Spin the Name 돌림판 – 이름·메뉴 랜덤 뽑기', `${where}: Korean title changed: ${title}`);
    const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? '';
    const h1Text = decode(h1.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
    check(h1Text === 'Spin the Name 돌림판', `${where}: h1 text is "${h1Text}"`);
  } else {
    check(/wheel spinner/i.test(title), `${where}: English title should contain "wheel spinner"`);
    check(/spin the wheel/i.test(description), `${where}: English description should contain "spin the wheel"`);
  }
  const textarea = /<textarea[^>]*>([\s\S]*?)<\/textarea>/.exec(html)?.[1] ?? '';
  check(decode(textarea).split('\n').length === 6, `${where}: sample list should have 6 lines`);
  check(html.includes('data-app="spinthename"'), `${where}: app marker missing`);
}

// ---------- 404 ----------
{
  const html = readFileSync(join(DIST, '404.html'), 'utf8');
  const metas = tags(html, 'meta');
  const links = tags(html, 'link');
  check(metas.some((m) => attr(m, 'name') === 'robots' && /noindex/.test(attr(m, 'content') ?? '')), 'dist/404.html: noindex missing');
  check(!links.some((l) => attr(l, 'rel') === 'canonical'), 'dist/404.html: should not have canonical');
  check(!links.some((l) => attr(l, 'rel') === 'alternate'), 'dist/404.html: should not have hreflang');
  check(!metas.some((m) => attr(m, 'property') === 'og:url'), 'dist/404.html: should not have og:url');
  check(html.includes('Page not found') && html.includes('페이지를 찾을 수 없습니다'), 'dist/404.html: both languages');
  const hrefs = tags(html, 'a').map((a) => attr(a, 'href'));
  check(hrefs.includes('/') && hrefs.includes('/ko/'), 'dist/404.html: links to / and /ko/');
}

// ---------- HTML 전체 규칙 ----------
const htmlFiles = walk(DIST).filter((f) => f.endsWith('.html'));
for (const f of htmlFiles) {
  const html = readFileSync(f, 'utf8');
  const where = relative(ROOT, f);
  for (const b of tags(html, 'button')) check(attr(b, 'type') === 'button', `${where}: button without type="button": ${b}`);
  check(!/\son[a-z]+\s*=/i.test(html.replace(/<script[\s\S]*?<\/script>/gi, '')), `${where}: inline on*= handler`);
  for (const a of tags(html, 'a')) {
    const href = attr(a, 'href');
    if (!href || !href.startsWith('/')) continue;
    check(href.endsWith('/') || /\.[a-z0-9]+$/i.test(href.split('#')[0]), `${where}: internal link should end with "/": ${href}`);
  }
}

// ---------- 금지 문자열 ----------
const FORBIDDEN = [/wheelofnames/i, /free and easy to use spinner/i, /used by teachers and for raffles/i, /customize look and feel/i, /룰렛/];
const textFiles = [...walk(join(ROOT, 'src')), ...walk(join(ROOT, 'public')), ...walk(DIST)].filter((f) => /\.(html|js|css|ts|astro|mjs|txt|svg)$/.test(f) || f.endsWith('_headers'));
for (const f of textFiles) {
  const text = readFileSync(f, 'utf8');
  for (const re of FORBIDDEN) check(!re.test(text), `${relative(ROOT, f)}: forbidden text ${re}`);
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
  check(!/Sitemap:/i.test(robots), 'robots.txt: no Sitemap line yet');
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
  let inline = '';
  for (const f of htmlFiles) {
    for (const m of readFileSync(f, 'utf8').matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) inline += m[1];
  }
  const jsText = js.map((f) => readFileSync(f, 'utf8')).join('\n');
  const jsRaw = Buffer.byteLength(jsText) + Buffer.byteLength(inline);
  const jsGzip = gzipSync(Buffer.from(jsText + inline), { level: 9 }).length;
  const cssRaw = css.reduce((n, f) => n + statSync(f).size, 0);
  notes.push(`JS ${jsRaw} B raw, ${jsGzip} B gzip (${js.length} files + inline); CSS ${cssRaw} B`);
  check(jsRaw <= 40 * 1024, `JS too big: ${jsRaw} B raw (budget 40 KB)`);
  check(jsGzip <= 15 * 1024, `JS too big: ${jsGzip} B gzip (budget 15 KB)`);
  check(cssRaw <= 15 * 1024, `CSS too big: ${cssRaw} B (budget 15 KB)`);
}

for (const n of notes) console.log(n);
if (failures.length) {
  console.error(`check:dist failed (${failures.length}):`);
  for (const f of failures) console.error(' - ' + f);
  process.exit(1);
}
console.log(`check:dist passed (${htmlFiles.length} HTML files)`);
