// 배포 뒤 확인: 지금 사이트(spinthename.net)가 정상인지 한꺼번에 본다. 페이지 목록은 dist에서 만든다(쪽이나 언어를 더해도 고칠 필요 없다).
// 실행: node tools/live-check.mjs [--dist=dist] [--origin=https://spinthename.net] [--probe=<주소>|<글>]... [--absent=<주소>|<글>]...
//   --probe: 그 주소의 응답에 이 글이 있어야 한다(이번에 올린 새 글 문구). --absent: 있으면 안 된다(없어졌어야 할 옛 문구).
// 확인 목록: 모든 페이지 200과 canonical, sitemap.xml이 검색에 내는 페이지 목록과 같음, robots.txt, ads.txt 한 줄, favicon.ico,
//   http·www → https 301, 머리 응답(CSP, nosniff), 네이버 확인 태그가 홈 하나에만, noindex는 빌드에서 noindex인 페이지에만(홈은 절대 아님), 처리방침 광고 꺼짐.
//   (2026-11-14부터 글 페이지 5종은 noindex이고 사이트맵에서 빠진다. 그 목록은 빌드 HTML에서 읽는다)
// 하나라도 틀리면 종료 코드 1. 파일이 빌드와 같은지는 tools/live-compare.mjs --after가 본다. (규칙: .claude/rules/deploy-rules.md)

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { badPathArg, distFiles, hasNoindex, pageUrls, parseProbe, sitemapLocs } from './lib/live.mjs';
import { allowedEverywhere } from './lib/robots.mjs';

const args = process.argv.slice(2);
const arg = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const all = (name) => args.filter((a) => a.startsWith(`--${name}=`)).map((a) => a.slice(name.length + 3));
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = resolve(ROOT, arg('dist') ?? 'dist');
const ORIGIN = (arg('origin') ?? 'https://spinthename.net').replace(/\/$/, '');
const HOST = new URL(ORIGIN).host;
const stamp = Date.now();

const results = [];
const check = (ok, text) => results.push({ ok, text });

async function get(path, { origin = ORIGIN, bust = true } = {}) {
  const url = origin + path + (bust ? `?chk=${stamp}` : '');
  try {
    const res = await fetch(url, { redirect: 'manual', headers: { 'cache-control': 'no-cache' } });
    const type = res.headers.get('content-type') ?? '';
    const body = res.status === 200 && /text|xml|json|javascript/.test(type) ? await res.text() : '';
    if (res.status === 200 && !body) await res.arrayBuffer();
    return { status: res.status, headers: res.headers, body, type };
  } catch (e) {
    return { status: -1, headers: new Headers(), body: '', type: '', error: String(e.message ?? e) };
  }
}

const files = distFiles(DIST);
const pages = pageUrls(files);
const bodies = new Map();
// 빌드에서 검색 제외(noindex)인 페이지. 사이트맵과 살아 있는 페이지의 noindex를 이것과 맞춰 본다.
const distNoindex = files.filter((f) => pages.includes(f.url) && hasNoindex(readFileSync(f.file, 'utf8'))).map((f) => f.url);

// 1. 모든 페이지: 200, canonical이 자기 주소
for (const url of pages) {
  const r = await get(url);
  bodies.set(url, r.body);
  const canon = /<link rel="canonical" href="([^"]*)"/.exec(r.body)?.[1];
  check(r.status === 200, `${url} 응답 ${r.status}`);
  if (r.status === 200) check(canon === ORIGIN + url, `${url} canonical = ${canon ?? '없음'} (기대 ${ORIGIN + url})`);
}

// 2. sitemap.xml = 검색에 내는 페이지 목록(빌드에서 noindex가 아닌 페이지)
{
  const r = await get('/sitemap.xml');
  const locs = sitemapLocs(r.body);
  const want = pages.filter((u) => !distNoindex.includes(u)).map((u) => ORIGIN + u);
  const missing = want.filter((u) => !locs.includes(u));
  const extra = locs.filter((u) => !want.includes(u));
  check(r.status === 200 && missing.length === 0 && extra.length === 0, `sitemap.xml 응답 ${r.status}, 주소 ${locs.length}개(페이지 ${want.length}개), 빠진 것 ${missing.join(',') || '없음'}, 남는 것 ${extra.join(',') || '없음'}`);
}

// 3. robots.txt, ads.txt, favicon
{
  const robots = await get('/robots.txt');
  // 구글·빙은 전부 열림, 네이버는 한국어 홈과 영어 홈이 열림(네 가지 읽는 방식 모두). 자세한 쪽별 검사는 빌드 검사(check-dist)가 한다.
  const robotsOpen =
    allowedEverywhere(robots.body, 'Googlebot', '/') === true &&
    allowedEverywhere(robots.body, 'bingbot', '/ja/') === true &&
    allowedEverywhere(robots.body, 'Yeti', '/') === true &&
    allowedEverywhere(robots.body, 'Yeti', '/ko/') === true;
  check(robots.status === 200 && /^Sitemap: /m.test(robots.body) && robotsOpen, `robots.txt 응답 ${robots.status}, Sitemap 줄 ${/^Sitemap: /m.test(robots.body)}, 구글·빙·네이버 열림 ${robotsOpen}`);
  const ads = await get('/ads.txt');
  const adsLines = ads.body.split(/\r?\n/).filter((l) => l.trim() !== '');
  check(ads.status === 200 && adsLines.length === 1, `ads.txt 응답 ${ads.status}, 줄 ${adsLines.length}개(1개여야 함)`);
  const ico = await get('/favicon.ico');
  check(ico.status === 200 && /icon/.test(ico.type), `favicon.ico 응답 ${ico.status}, 종류 ${ico.type || '없음'}`);
  for (const f of ['/favicon.svg', '/favicon-96.png']) {
    const r = await get(f);
    check(r.status === 200, `${f} 응답 ${r.status}`);
  }
}

// 4. http, www → https 본 도메인 301
{
  const http = await get('/', { origin: `http://${HOST}`, bust: false });
  check(http.status === 301 && (http.headers.get('location') ?? '') === `${ORIGIN}/`, `http://${HOST}/ → ${http.status} ${http.headers.get('location') ?? ''}`);
  const www = await get('/', { origin: `https://www.${HOST}`, bust: false });
  check(www.status === 301 && (www.headers.get('location') ?? '') === `${ORIGIN}/`, `https://www.${HOST}/ → ${www.status} ${www.headers.get('location') ?? ''}`);
}

// 5. 머리 응답: CSP, nosniff
{
  const r = await get('/');
  check(Boolean(r.headers.get('content-security-policy')), `홈 content-security-policy ${r.headers.get('content-security-policy') ?? '없음'}`);
  check((r.headers.get('x-content-type-options') ?? '').toLowerCase() === 'nosniff', `홈 x-content-type-options ${r.headers.get('x-content-type-options') ?? '없음'}`);
}

// 6. 네이버 확인 태그는 영어 홈 하나에만
{
  const withTag = pages.filter((u) => (bodies.get(u) ?? '').includes('naver-site-verification'));
  check(withTag.length === 1 && withTag[0] === '/', `네이버 확인 태그가 있는 페이지: ${withTag.join(', ') || '없음'} (홈 하나여야 함)`);
}

// 7. noindex(검색 제외)는 빌드에서 noindex인 페이지에만 있고, 홈에는 절대 없다. 없는 주소는 404
{
  const withNoindex = pages.filter((u) => hasNoindex(bodies.get(u) ?? ''));
  check(
    JSON.stringify(withNoindex) === JSON.stringify(distNoindex),
    `noindex가 있는 페이지 ${withNoindex.length}개: ${withNoindex.join(', ') || '없음'} (빌드와 같아야 함: ${distNoindex.length}개 ${distNoindex.join(', ') || '없음'})`,
  );
  check(!withNoindex.includes('/'), `홈(/)에 noindex ${withNoindex.includes('/') ? '있음 (없어야 함)' : '없음'}`);
  const missing = await get('/__no_such_page__/');
  check(missing.status === 404, `없는 주소 응답 ${missing.status} (404여야 함)`);
}

// 8. 처리방침은 광고 꺼짐 표시가 있다
for (const url of pages.filter((u) => u.endsWith('/privacy/'))) {
  check((bodies.get(url) ?? '').includes('data-ads="off"'), `${url} 광고 꺼짐 표시(data-ads="off")`);
}

// 9. 이번에 올린 새 글 문구(--probe)와 없어졌어야 할 옛 문구(--absent)
for (const raw of all('probe')) {
  const p = parseProbe(raw);
  if (p === null) { check(false, `--probe 형식이 틀림: ${raw} (주소|글)`); continue; }
  if (badPathArg(p.path) !== null) { check(false, `--probe ${badPathArg(p.path)}`); continue; }
  const r = bodies.has(p.path) ? { body: bodies.get(p.path) ?? '' } : await get(p.path);
  check(r.body.includes(p.text), `${p.path} 에 "${p.text}" 있음`);
}
for (const raw of all('absent')) {
  const p = parseProbe(raw);
  if (p === null) { check(false, `--absent 형식이 틀림: ${raw} (주소|글)`); continue; }
  if (badPathArg(p.path) !== null) { check(false, `--absent ${badPathArg(p.path)}`); continue; }
  const r = bodies.has(p.path) ? { body: bodies.get(p.path) ?? '' } : await get(p.path);
  check(!r.body.includes(p.text), `${p.path} 에 "${p.text}" 없음`);
}

const failed = results.filter((r) => !r.ok);
for (const r of results) if (!r.ok) console.log(`FAIL ${r.text}`);
console.log(`live-check: 확인 ${results.length}개 중 통과 ${results.length - failed.length}, 실패 ${failed.length} (페이지 ${pages.length}개, 대상 ${ORIGIN})`);
if (failed.length > 0) {
  console.error('live-check failed');
  process.exit(1);
}
console.log('live-check passed');
